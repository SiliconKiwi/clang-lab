"""Compare C++23 and the three native syntax experiments. Python 3.9+."""
import argparse
import difflib
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "examples/revival.cpp"
EXPERIMENT = ["-fexperimental-invoke", "-DREVIVAL"]


def compile_case(cmd, reject=False):
    proc = subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=90)
    good = (proc.returncode == 1 and "error:" in proc.stderr and
            "PLEASE submit" not in proc.stderr and "frontend command failed" not in proc.stderr
            if reject else proc.returncode == 0)
    if not good:
        raise SystemExit(f"Unexpected compiler result {proc.returncode}: {cmd}\n{proc.stderr}")


def kernel(ir, name):
    return re.search(r"^define [^\n]*@" + name + r"\(.*?^\}", ir, re.M | re.S)[0]


def sizes(version):
    code = (ROOT / f"examples/revival/{version}.hpp").read_text(encoding="utf-8")
    return [len(re.sub(r"\s+", "", block)) for block in
            re.split(r"^// [123]\. .*\n", code, flags=re.M)[1:]]


def verify(cxx, tmp, report):
    cmd = [cxx, "-std=c++23", "-pedantic-errors", "-Wall", "-Wextra", "-Werror"]
    compile_case(cmd + EXPERIMENT + ["-fsyntax-only", ROOT / "tests/revival.cpp"])
    probe = tmp / "negative.cpp"
    disabled = ["int f(int); auto h = ^f;", "int f(int); int i = 1 |> f();",
                "void f() { int a[1]{}; if (auto x : a) { (void)x; } }"]
    for text in disabled:
        probe.write_text(text)
        for flags in (["-std=c++23"], ["-std=c++20", "-fexperimental-invoke"],
                      ["-std=c++23", "-fexperimental-invoke", "-x", "objective-c++"]):
            compile_case([cxx, *flags, "-fsyntax-only", probe], True)
    for text in ("auto f = ^42;", "int f(int); int i = 1 |> f;",
                 "int f(int); int i = 1 |> f(2);", "auto f = ^missing::bad;",
                 "void f() { int a[2]; if(auto n : a) (void)n; }",
                 "void f() { int a[2]; if(auto n : a) {} else { (void)n; } }"):
        probe.write_text(text)
        compile_case([cxx, "-std=c++23", *EXPERIMENT, "-fsyntax-only", probe], True)
    print("PASS compile-time semantics, 9 mode checks, 6 invalid forms")

    results = {}
    for name, flags in (("standard", []), ("experimental", EXPERIMENT)):
        exe, ll = tmp / (name + ".exe"), tmp / (name + ".ll")
        options = cmd + flags + ["-O2", DEMO]
        compile_case(options + ["-o", exe])
        output = subprocess.check_output([exe], text=True, timeout=15)
        compile_case(options + ["-S", "-emit-llvm", "-fdiscard-value-names", "-o", ll])
        results[name] = (output, ll.read_text(encoding="utf-8"))
    (before, first), (after, second) = results.values()
    if before != after:
        raise SystemExit(f"Output differs\n{before}\n{after}")
    print("PASS identical checked output\n" + after, end="")
    if report:
        report.mkdir(exist_ok=True, parents=True)
    for name, a, b in zip(("pcm_kernel", "midi_kernel", "meter_kernel"),
                          sizes("standard"), sizes("experimental")):
        left, right = kernel(first, name), kernel(second, name)
        print(f"{name}: {a} -> {b} non-whitespace characters, "
              f"LLVM IR {'identical' if left == right else 'different'}")
        if report:
            for version, body in (("standard", left), ("experimental", right)):
                (report / f"{name}.{version}.txt").write_text(body + "\n")
            diff = difflib.unified_diff(left.splitlines(), right.splitlines(), lineterm="")
            (report / f"{name}.diff").write_text("\n".join(diff))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", default="clang++")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory:
        verify(args.compiler, Path(directory), args.report)
