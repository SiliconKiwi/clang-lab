#include <cstdio>
#include <functional>

struct Counter {
    int value;
    int add(int n) { return value += n; }
};

struct Change { int before, after; };

int main() {
    Counter counter{35};
    auto read = [&] { return counter.value; };
    auto add = &Counter::add;
    auto field = &Counter::value;

    auto [before, after] = @{
        int start = @read;
        if (start >= 42)
            return Change{start, start};
        return Change{start, @add(counter, 7)};
    };

    @field(counter) += 1;
    std::printf("%d -> %d -> %d\n", before, after, @read());
    return before == 35 && after == 42 && counter.value == 43 ? 0 : 1;
}
