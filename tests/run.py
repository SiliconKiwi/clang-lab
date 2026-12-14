"""Run the same acceptance and diagnostic checks with either compiler path."""
from pathlib import Path
import argparse
import os
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def run(cmd, expected=None):
    result = subprocess.run(cmd, text=True, errors="replace", capture_output=True)
    if expected is None:
        passed = result.returncode == 0
    else:
        passed = result.returncode == 1 and expected in result.stderr
    if not passed:
        print("FAILED", *cmd, file=sys.stderr)
        print(result.stdout + result.stderr, file=sys.stderr)
        raise SystemExit(1)
    return result.stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--native", action="store_true")
    parser.add_argument("--compiler", default=os.environ.get("CXX", "clang++"))
    args = parser.parse_args()
    driver = [sys.executable, str(ROOT / "tools/atclang.py"), "--compiler", args.compiler]
    if args.native:
        driver.append("--native")
    print(run([args.compiler, "--version"]).splitlines()[0],
          "(native)" if args.native else "(stock Clang preview)", flush=True)

    if args.native:
        subprocess.run([sys.executable, ROOT / "tests/revival.py",
                        "--compiler", args.compiler], check=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        exe = str(tmp / ("program.exe" if os.name == "nt" else "program"))
        for name in ("examples/demo.cpp", "tests/semantics.cpp", "tests/scope_exit.cpp",
                     "examples/scope_exit.cpp"):
            run(driver + [str(ROOT / name), "-Wall", "-Wextra", "-pedantic-errors",
                          "-O2", "-o", exe])
            result = run([exe]).strip()
            if name == "examples/demo.cpp" and result != "35 -> 42 -> 43":
                raise SystemExit(f"unexpected demo output: {result}")
            print("PASS", name, result, flush=True)

        source = tmp / "check.cpp"
        source.write_text("static_assert(@{ return 42; } == 42);\n", encoding="utf-8")
        run(driver + [str(source), "-fsyntax-only"])
        run([args.compiler, "-std=c++23", "-fsyntax-only", str(source)], "expected expression")
        print("PASS header-free blocks and disabled-by-default syntax")
        if args.native:
            run([args.compiler, "-std=c++20", "-fexperimental-invoke",
                 "-fsyntax-only", str(source)], "expected expression")
            run([args.compiler, "-std=c++23", "-fexperimental-invoke",
                 "-x", "objective-c++", "-fsyntax-only", str(source)], "error:")
            source.write_text("int f(); int n = @f;\n", encoding="utf-8")
            run(driver + [str(source), "-fsyntax-only"], "include <functional>")
            print("PASS mode gates and missing header")
            source.write_text("void f() { ~{} }\n", encoding="utf-8")
            for flags in (["-std=c++23"], ["-std=c++20", "-fexperimental-invoke"]):
                run([args.compiler, *flags, "-fsyntax-only", str(source)], "expected expression")
            source.write_text("void f() { goto done; ~{} done: return; }\n", encoding="utf-8")
            run(driver + [str(source), "-fsyntax-only"], "jump bypasses registration")
            print("PASS scope destructor mode gates and jump protection")

        failures = [
            ("break", "for (;;) { @{ break; }; }", "not in loop"),
            ("continue", "for (;;) { @{ continue; }; }", "not in loop"),
            ("goto", "@{ goto outer; }; outer: return;", "undeclared label"),
            ("return deduction", "auto x = @{ if (n) return 1; return 1.5; };",
             "return type"),
            ("bad arity", "auto f = [](int) {}; @f();", "no matching function"),
            ("missing operand", "@;", "expected"),
            ("scope break", "for (;;) { ~{ break; } break; }", "not in loop"),
            ("scope continue", "for (;;) { ~{ continue; } break; }", "not in loop"),
            ("scope goto", "~{ goto outer; } outer: return;", "undeclared label"),
            ("scope return value", "~{ return 1; }", "should not return a value"),
            ("scope later local", "~{ ++later; } int later = 0;", "undeclared identifier"),
        ]
        for label, body, diagnostic in failures:
            source.write_text("#include <functional>\nvoid f(int n) {" + body + "}\n",
                              encoding="utf-8")
            run(driver + [str(source), "-fsyntax-only"], diagnostic)
            print("PASS rejected", label, flush=True)


if __name__ == "__main__":
    main()
