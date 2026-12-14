// Header-free semantic checks for the native parser, including the old syntax.
namespace dsp {
constexpr int& select(int& n) noexcept { return n; }
constexpr int select(int&& n) { return n + 2; }
constexpr int add(int n, int bias = 1) { return n + bias; }
constexpr double add(double n, double bias) { return n + bias; }
template<class T> constexpr T twice(T n) { return n + n; }
struct Voice { int n; };
constexpr int key(Voice v) { return v.n; }
}
constexpr auto pick = ^dsp::select;
constexpr auto twice = ^::dsp::twice;
static_assert(twice(21) == 42 && pick(40) == 42);
static_assert(!noexcept(pick(1)));
static_assert((^dsp::add)(41) == 42);
static_assert((40 + 1 |> dsp::add()) == 42);
static_assert((dsp::Voice{21} |> key() |> twice()) == 42);
static_assert((1 |> dsp::add(2 |> dsp::twice())) == 5);
static_assert((1 ^ 3) == 2 && (3 | 4) == 7);
constexpr bool refs() {
    int x = 1, calls = 0;
    static_assert(noexcept(pick(x)));
    pick(x) = 9;
    auto read = [&]() -> int& { ++calls; return x; };
    (read() |> dsp::select()) += 12;
    int n = 0;
    n = x |> twice();
    return calls == 1 && x == 21 && n == 42;
}
static_assert(refs());
struct Linear {
    int value;
    constexpr explicit Linear(int n) : value(n) {}
    Linear(const Linear&) = delete;
    Linear(Linear&&) = delete;
};
constexpr int consume(Linear x) { return x.value; }
static_assert((Linear{42} |> consume()) == 42);

struct Source {
    int data[3] = {1, 2, 3};
    int count = 3;
    int starts = 0;
    constexpr int* begin() { ++starts; return data; }
    constexpr int* end() { return data + count; }
};
constexpr bool ranges() {
    Source source;
    int enters = 0, exits = 0, misses = 0, sum = 0;
    auto get = [&]() -> Source& { ++enters; return source; };
    if (auto& n : get()) {
        ~{ ++exits; }
        n *= 2;
        if (n == 2) continue;
        if (n == 4) break;
    } else { ++misses; }
    if (enters != 1 || source.starts != 1 || exits != 2 || misses) return false;
    if (const auto& n : source.data) { sum += n; }
    source.count = 0;
    if (auto&& n : get()) { sum += n; } else { ++misses; }
    if (auto x = true ? 3 : 2; x == 3) ++sum;
    return sum == 10 && enters == 2 && source.starts == 2 && misses == 1;
}
static_assert(ranges());
template<class R> constexpr int matrix(R& rows) {
    int total = 0;
    if (auto& row : rows) {
        if (auto n : row) { total += n |> twice(); }
        else { return -1; }
    } else { return -2; }
    return total;
}
constexpr int rows[][2] = {{1, 2}, {8, 10}};
static_assert(matrix(rows) == 42);
#define CHAIN(X) X |> dsp::twice() |> dsp::add(2)
static_assert(CHAIN(20) == 42);
static_assert(@{ int i = 0; { ~{ i = 21 |> twice(); } } return i; } == 42);
