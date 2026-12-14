// 1. Lift the overloads into a constrained, forwarding callable.
inline constexpr auto decode = ^audio::sample;

// 2. Read the MIDI velocity mapping in processing order.
constexpr int map_velocity(int raw) {
    return raw |> gate(8) |> gain(3, 2) |> clip(127);
}

// 3. Consume even a single-pass source without probing it first.
template<class Range>
int peak_or_hold(Range&& source, int previous) {
    int peak = 0;
    if (auto sample : source) {
        peak = std::max(peak, std::abs(sample));
    } else {
        return previous;
    }
    return peak;
}
