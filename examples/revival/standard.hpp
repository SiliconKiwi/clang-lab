// 1. Lift the overloads into a constrained, forwarding callable.
inline constexpr auto decode = [](auto&&... args)
    noexcept(noexcept(audio::sample(std::forward<decltype(args)>(args)...)))
    -> decltype(audio::sample(std::forward<decltype(args)>(args)...)) {
    return audio::sample(std::forward<decltype(args)>(args)...);
};

// 2. Read the MIDI velocity mapping in processing order.
constexpr int map_velocity(int raw) {
    const auto gated = gate(raw, 8);
    const auto boosted = gain(gated, 3, 2);
    return clip(boosted, 127);
}

// 3. Consume even a single-pass source without probing it first.
template<class Range>
int peak_or_hold(Range&& source, int previous) {
    int peak = 0;
    bool seen = false;
    for (auto sample : source) {
        seen = true;
        peak = std::max(peak, std::abs(sample));
    }
    if (!seen) return previous;
    return peak;
}
