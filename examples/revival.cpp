// Compile unmodified C++23 by default, or add -fexperimental-invoke -DREVIVAL.
#include <algorithm>
#include <array>
#include <concepts>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <ranges>
#include <sstream>
#include <utility>

namespace audio {
constexpr float sample(std::int16_t pcm) noexcept { return pcm / 32768.0f; }
constexpr float sample(float normalized) noexcept { return normalized; }
}
constexpr int gate(int n, int threshold) { return n < threshold ? 0 : n; }
constexpr int gain(int n, int num, int den) { return n * num / den; }
constexpr int clip(int n, int limit) { return std::clamp(n, 0, limit); }

#ifdef REVIVAL
#include "revival/experimental.hpp"
#else
#include "revival/standard.hpp"
#endif

static_assert(!std::invocable<decltype(decode), const char*>);
static_assert(noexcept(decode(0.25f)));
static_assert(map_velocity(7) == 0 && map_velocity(8) == 12 && map_velocity(90) == 127);

// Small externally visible kernels for the code generation comparison.
extern "C" float pcm_kernel(std::int16_t n) { return decode(n); }
extern "C" int midi_kernel(unsigned char n) { return map_velocity(n); }
extern "C" int meter_kernel(const std::int16_t* data, std::size_t count, int last) {
    return peak_or_hold(std::ranges::subrange(data, data + count), last);
}

int main() {
    std::array<std::int16_t, 3> pcm{-32768, 0, 16384};
    std::array<float, 3> normalized{-1.f, 0.f, .5f};
    std::array<float, 3> a{}, b{};
    std::ranges::transform(pcm, a.begin(), decode);
    std::ranges::transform(normalized, b.begin(), decode);
    if (a != normalized || b != a) return 1;
    std::printf("Decoded PCM and float  %.1f %.1f %.1f\n", a[0], a[1], a[2]);

    int sum = 0;
    for (int n = 0; n != 128; ++n) {
        const int mapped = map_velocity(n);
        if (mapped != (n < 8 ? 0 : std::min(n * 3 / 2, 127))) return 2;
        sum += mapped;
    }
    std::printf("MIDI velocities  128 checked, sum %d\n", sum);

    // Reading begin() on an istream_view extracts the next integer.
    auto meter = [](const char* text) {
        std::istringstream input{text};
        return peak_or_hold(std::ranges::istream_view<int>(input), 23);
    };
    int empty = meter(""), silence = meter("0 0"), signal = meter("-90 5 8");
    if (empty != 23 || silence != 0 || signal != 90) return 3;
    if (meter_kernel(pcm.data(), pcm.size(), 23) != 32768) return 4;
    std::printf("Peak meter  empty %d, silence %d, signal %d\n", empty, silence, signal);
}
