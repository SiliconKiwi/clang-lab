// Intentionally header-free.
struct Trace {
    int value = 0;
    constexpr void push(int digit) { value = value * 10 + digit; }
    constexpr void member() { ~{ push(7); } }
};

struct Local {
    Trace& trace;
    constexpr ~Local() { trace.push(4); }
};

constexpr int order() {
    Trace trace;
    int digit = 0;
    {
        ~{ trace.push(digit); }
        Local obj{trace};
        ~{ trace.push(3); }
        { ~{ trace.push(2); } trace.push(1); }
        digit = 5;
    }
    trace.member();
    return trace.value;
}
static_assert(order() == 123457);

template<class T>
constexpr int onReturn(T& trace, bool early) {
    ~{ trace.push(3); }
    if (early) return trace.value;
    ~{ trace.push(2); }
    trace.push(1);
    return trace.value;
}
constexpr bool returns() {
    Trace a, b;
    return onReturn(a, true) == 0 && a.value == 3 &&
           onReturn(b, false) == 1 && b.value == 123;
}
static_assert(returns());

constexpr int loop() {
    Trace trace;
    for (int i = 1; i < 5; ++i) {
        ~{ trace.push(i); }
        if (i == 1) continue;
        if (i == 3) break;
        trace.push(9);
    }
    return trace.value;
}
static_assert(loop() == 1923);

constexpr int nested() {
    Trace trace;
    {
        ~{
            ~{ trace.push(3); }
            trace.push(2);
            return;
        }
        trace.push(1);
    }
    trace.push(4);
    return trace.value;
}
static_assert(nested() == 1234);
static_assert(~0u == 0xffffffffu);

int main() {
    Trace trace;
    try {
        ~{ trace.push(2); }
        { ~{ trace.push(1); } throw 42; }
    } catch (int n) {
        if (n != 42 || trace.value != 12) return 1;
    }
    {
        ~{ trace.push(3); }
        goto outside;
    }
outside:
    if (trace.value != 123) return 2;
    if (true) ~{ trace.push(4); }
    else trace.push(0);
    if (trace.value != 1234) return 3;
    const int answer = @{
        ~{ trace.push(5); }
        return 42;
    };
    return answer == 42 && trace.value == 12345 ? 0 : 4;
}
