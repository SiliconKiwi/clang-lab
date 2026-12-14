// Build from the project directory with
// .\native.cmd examples\scope_exit.cpp -o scope-exit.exe
#include <cstdio>

struct Synth {
    int patch = 7;
    bool sounding = false;
    void noteOn(int key) { sounding = true; std::printf("note on %d\n", key); }
    void noteOff(int key) { sounding = false; std::printf("note off %d\n", key); }
};

bool audition(Synth& synth, int patch, int key, bool cancelled) {
    const int original = synth.patch;
    synth.patch = patch;
    ~{
        synth.patch = original;
        std::printf("restored patch %d\n", original);
    }

    if (key < 0 || key > 127) return false;

    synth.noteOn(key);
    ~{ synth.noteOff(key); }

    if (cancelled) return false;
    std::puts("audition complete");
    return true;
}

int main() {
    Synth synth;
    auto restored = [&] { return synth.patch == 7 && !synth.sounding; };
    std::puts("Invalid key");
    if (audition(synth, 11, 128, false) || !restored()) return 1;
    std::puts("Cancelled");
    if (audition(synth, 12, 60, true) || !restored()) return 2;
    std::puts("Completed");
    if (!audition(synth, 13, 64, false) || !restored()) return 3;
}
