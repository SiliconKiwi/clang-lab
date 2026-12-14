// Five ways to simplify C++23 with @. Each pair shares the same tests.
//   .\native.cmd examples\simplify.cpp -o simplify.exe
//   clang++ -std=c++23 -DSTANDARD_CPP examples/simplify.cpp -o standard.exe
#include <algorithm>
#include <array>
#include <cstdio>
#include <functional>
#include <mutex>
#include <span>
#include <utility>
#include <vector>

// 1. Read a MIDI value, apply a curve, then write it to a synth.
// The caller can mix data members, member functions and ordinary callables.
struct Note { int key, velocity; };
struct Synth {
    int level = 0;
    constexpr void setLevel(int value) { level = value; }
};

constexpr void route(const Note& note, Synth& synth, auto read, auto curve, auto write) {
#ifdef STANDARD_CPP
    std::invoke(write, synth, std::invoke(curve, std::invoke(read, note)));
#else
    @write(synth, @curve(@read(note)));
#endif
}

// 2. A control surface selects which parameter to edit.
// Invoking a data member preserves the reference, so the result is assignable.
struct Mix { int gain, pan, send; };
constexpr std::array controls{&Mix::gain, &Mix::pan, &Mix::send};

constexpr void turn(auto&& target, unsigned knob, int delta) {
    const auto field = controls.at(knob);
#ifdef STANDARD_CPP
    std::invoke(field, target) += delta;
#else
    @field(target) += delta;
#endif
}

// 3. Select both meter channels in one expression. The return statements
// finish the initialiser. Processing continues at the peak calculation.
struct Stereo { int left, right; };
enum class Mode { stereo, mono, leftOnly };

constexpr int peak(Stereo input, Mode mode) {
#ifdef STANDARD_CPP
    const auto [left, right] = [&] {
        if (mode == Mode::stereo) return input;
        if (mode == Mode::leftOnly) return Stereo{input.left, input.left};
        const int mono = (input.left + input.right) / 2;
        return Stereo{mono, mono};
    }();
#else
    const auto [left, right] = @{
        if (mode == Mode::stereo) return input;
        if (mode == Mode::leftOnly) return Stereo{input.left, input.left};
        const int mono = (input.left + input.right) / 2;
        return Stereo{mono, mono};
    };
#endif
    // Inputs are signed 16-bit samples promoted to int.
    const auto magnitude = [](int n) { return n < 0 ? -n : n; };
    return std::max(magnitude(left), magnitude(right));
}

// 4. Drain an editor's pending changes. Only the exchange needs the lock.
// The callback can enqueue new edits, so it must run after the guard dies.
struct Editor {
    std::mutex mutex;
    std::vector<int> pending;

    void enqueue(int edit) {
        std::lock_guard guard(mutex);
        pending.push_back(edit);
    }

    void drain(auto apply) {
#ifdef STANDARD_CPP
        const auto batch = [&] {
            std::lock_guard guard(mutex);
            return std::exchange(pending, {});
        }();
#else
        const auto batch = @{
            std::lock_guard guard(mutex);
            return std::exchange(pending, {});
        };
#endif
        for (int edit : batch) apply(edit);
    }
};

// 5. Combine both extensions. Reuse a free synth voice, otherwise ask
// the caller which voice to steal. Only the exhausted path calls steal.
struct Voice {
    int key = -1;
    constexpr bool free() const { return key == -1; }
};

constexpr void play(std::span<Voice> voices, int key, auto available, auto steal) {
#ifdef STANDARD_CPP
    auto* selected = [&] {
        for (auto& voice : voices)
            if (std::invoke(available, voice)) return &voice;
        return std::invoke(steal);
    }();
#else
    auto* selected = @{
        for (auto& voice : voices)
            if (@available(voice)) return &voice;
        return @steal;
    };
#endif
    if (selected) selected->key = key;
}

// The same compile-time and runtime checks run in both language modes.
constexpr bool checkRouting() {
    Synth synth;
    route({60, 100}, synth, &Note::velocity, [](int v) { return v * v / 127; },
          &Synth::setLevel);
    if (synth.level != 78) return false;
    Mix mix{80, 0, 25};
    turn(&mix, 1, -12);
    turn(std::ref(mix), 2, 5);
    return mix.gain == 80 && mix.pan == -12 && mix.send == 30;
}
static_assert(checkRouting());
static_assert(peak({-200, 800}, Mode::stereo) == 800);
static_assert(peak({-200, 800}, Mode::mono) == 300);
static_assert(peak({-200, 800}, Mode::leftOnly) == 200);

constexpr bool checkVoices() {
    Voice voices[]{{60}, {-1}};
    int steals = 0;
    auto oldest = [&] { ++steals; return &voices[0]; };
    play(voices, 64, &Voice::free, oldest);
    if (steals != 0 || voices[0].key != 60 || voices[1].key != 64) return false;
    play(voices, 67, &Voice::free, oldest);
    return steals == 1 && voices[0].key == 67 && voices[1].key == 64;
}
static_assert(checkVoices());

int main() {
    Editor editor;
    editor.enqueue(10);
    editor.enqueue(20);
    int total = 0;
    editor.drain([&](int edit) {
        total += edit;
        if (edit == 10) editor.enqueue(40);
    });
    if (total != 30) return 1;
    editor.drain([&](int edit) { total += edit; });
    if (total != 70) return 2;
    std::puts("PASS 1  MIDI routing with mixed callables");
    std::puts("PASS 2  Writable mixer parameters");
    std::puts("PASS 3  Stereo meter routing");
    std::printf("PASS 4  Editor batches (total %d)\n", total);
    std::puts("PASS 5  Voice allocation with lazy fallback");
}
