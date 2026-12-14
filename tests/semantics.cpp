#include <functional>
#include <memory>
#include <type_traits>
#include <utility>

constexpr int answer() noexcept { return 42; }
constexpr int plus(int x, int y) noexcept { return x + y; }
constexpr auto factory(int x) { return [x](int y) { return x * y; }; }

constexpr auto global_value = @{ return 6 * 7; };
static_assert(global_value == 42);
static_assert(@answer == @answer());
static_assert(noexcept(@answer));
static_assert(@plus(1, 2) * 3 == 9);
static_assert(@factory(6)(7) == 42);
static_assert(@(factory(6))(7) == 42);
static_assert(@[](int x) { return x + 1; }(41) == 42);
static_assert(@{ return [] { return 42; }; }() == 42);

namespace test {
struct Callable {
    constexpr int operator()(int i) & { return i; }
    constexpr int operator()(int i) && { return i + 1; }
};
int invoke(Callable, int) = delete; // ADL must not find this.
template<class T> constexpr T identity(T value) { return value; }
}
static_assert(@test::identity<int>(42) == 42);

template<class F, class... A>
constexpr decltype(auto) call(F&& f, A&&... args) {
    return @(std::forward<F>(f))(std::forward<A>(args)...);
}
static_assert(call(test::Callable{}, 41) == 42);

struct Item {
    int value;
    constexpr int incr(int delta) & noexcept { return value += delta; }
    constexpr int get() const { return @{ return value; }; }
};
struct Derived : Item {};
constexpr auto field = &Item::value;
constexpr auto method = &Item::incr;
static_assert(std::is_same_v<decltype(@field(std::declval<Item&>())), int&>);
static_assert(std::is_same_v<decltype(@field(std::declval<const Item&>())), const int&>);
static_assert(std::is_same_v<decltype(@field(std::declval<Item&&>())), int&&>);

struct Pair { int first, second; };
constexpr int blocks(int x) {
    int calls = 0;
    auto [a, b] = @{
        ++calls;
        if (x == 0) return Pair{0, 1};
        auto y = @{ return @plus(x, x); };
        return Pair{x, y};
    };
    @{ ++calls; }; // void
    return calls == 2 ? a + b : -1;
}
static_assert(blocks(0) == 1 && blocks(14) == 42);
static_assert(@{ return Pair{42, 0}; }.first == 42);

constexpr bool dispatch() {
    Derived d{{36}};
    @field(d) += 1;
    @method(&d, 2);
    @(&Item::incr)(d, 3);
    test::Callable fn;
    struct Entry { int (*op)(int, int) noexcept; } table[] = {{plus}};
    int i = 0;
    return @fn(42) == 42 && d.get() == 42 &&
           @table[i++].op(40, 2) == 42 && i == 1 &&
           @plus(@answer, @{ return 0; }) == 42;
}
static_assert(dispatch());

struct Guard {
    int &count;
    ~Guard() { ++count; }
};

int main() {
    auto p = std::make_unique<Item>(Item{40});
    int destroyed = 0;
    int result = @{
        Guard g{destroyed};
        @field(p) += 1;
        return @method(std::ref(*p), 1);
    };
    if (result != 42 || p->value != 42 || destroyed != 1) return 1;
    int outer = 0;
    for (int i = 0; i < 3; ++i) {
        outer += @{ if (i == 1) return 10; return 1; };
    }
    if (outer != 12) return 2;
    // @bad({ unbalanced tokens here are just a comment
    constexpr auto text = R"demo(@{ "}" @foo })demo";
    return text[0] != '@' || '@' == 'x';
}
