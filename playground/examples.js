export const examples = [
  {
    id: 'scope_exit', title: 'Scope destructor', token: '~{}',
    hint: 'Run a block on scope exit, including early returns. Multiple blocks run in reverse order.',
    source: String.raw`#include <cstdio>

void playTrack(bool muted) {
    std::puts("Opening track");

    // Always close the track on exit
    ~{ std::puts("Closing track"); }

    if (muted) {
        std::puts("Track muted");
        return;
    }

    std::puts("Playing audio");
    ~{ std::puts("Stopping audio"); }
}

int main() {
    playTrack(false);
    std::puts("---");
    playTrack(true);
}
`
  },
  {
    id: 'invoke', title: 'Invoke operator', token: '@',
    hint: 'Invoke functions, lambdas and member pointers using std::invoke. Include <functional>.',
    source: String.raw`#include <cstdio>
#include <functional>

struct Channel {
    int level = 10;
    int boost(int gain) { return level += gain; }
};

int main() {
    Channel channel;
    auto level = &Channel::level;
    auto boost = &Channel::boost;
    auto read = [&] { return channel.level; };

    @level(channel) = 30;
    @boost(channel, 12);

    std::printf("Level: %d\n", @read);
}
`
  },
  {
    id: 'block', title: 'Block expression', token: '@{}',
    hint: 'Evaluate a block immediately. Locals are captured by reference and return supplies the result.',
    source: String.raw`#include <cstdio>

int main() {
    const int velocity = 96;

    const char* dynamic = @{
        if (velocity < 32) return "piano";
        if (velocity < 80) return "mezzo";
        return "forte";
    };

    std::printf("Dynamic: %s\n", dynamic);
}
`
  },
  {
    id: 'lift', title: 'Overload lifting', token: '^',
    hint: 'Turn a named overload set into a forwarding callable. Overload resolution occurs at the call.',
    source: String.raw`#include <cstdio>
#include <algorithm>

namespace audio {
    float sample(short pcm) { return pcm / 32768.f; }
    float sample(float value) { return value; }
}

int main() {
    auto decode = ^audio::sample;

    short pcm[] = {-16384, 0, 8192};
    float output[3];
    std::ranges::transform(pcm, output, decode);

    for (float x : output)
        std::printf("%.2f\n", decode(x));
}
`
  },
  {
    id: 'pipeline', title: 'Pipeline operator', token: '|>',
    hint: 'Pass the left expression as argument zero of each named call. The input is evaluated once.',
    source: String.raw`#include <cstdio>
#include <algorithm>

int gate(int x, int floor) {
    return x < floor ? 0 : x;
}
int gain(int x, int factor) { return x * factor; }
int clip(int x, int max) { return std::clamp(x, 0, max); }

int main() {
    for (int raw : {4, 24, 64, 100}) {
        int value = raw
            |> gate(8)
            |> gain(2)
            |> clip(127);

        std::printf("%3d -> %3d\n", raw, value);
    }
}
`
  },
  {
    id: 'range_if', title: 'Range-if', token: 'if:',
    hint: 'Visit every element. The else block runs only for an empty range. Try clearing standard input.',
    input: '24 67 18 42',
    source: String.raw`#include <iostream>
#include <ranges>

int main() {
    auto notes = std::ranges::istream_view<int>(std::cin);

    if (auto key : notes) {
        std::cout << "Note " << key << '\n';
    } else {
        std::cout << "No notes received\n";
    }
}
`
  }
];

export const template = `#include <cstdio>

int main() {
    std::puts("Hello, Clang!");
}
`;
