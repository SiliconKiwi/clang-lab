# Clang Lab

Clang Lab adds six opt-in extensions to [Clang 20.1.8](https://github.com/llvm/llvm-project/tree/llvmorg-20.1.8). Start with the [build instructions](#build-from-a-github-checkout) or try the [browser playground](#browser-playground).

## Original Clang Lab extensions

These three features were developed independently of the [WG21-inspired experiments](#wg21-inspired-experiments). Their syntax and behaviour are specific to Clang Lab.

| Extension | Syntax | What it does |
|---|---|---|
| [Scope destructors](#scope-destructors) | `~{ release(); }` | Register cleanup for the end of the current scope. |
| [Invoke operator](#invoke-operator) | `@f(x)` | Call a function, callable object or member pointer through `std::invoke`. |
| [Immediate block expressions](#immediate-block-expressions) | `auto n = @{ return 42; };` | Run a block immediately and use its return value as an expression. |

### Scope destructors

```cpp
bool audition(Synth& synth, int patch, int key, bool cancelled) {
    const int original = synth.patch;
    synth.patch = patch;
    ~{ synth.patch = original; }

    if (key < 0 || key > 127) return false;

    synth.noteOn(key);
    ~{ synth.noteOff(key); }
    if (cancelled) return false;
    return true;
}
```

An invalid key restores the patch. Cancellation and normal completion both stop the note first, then restore the patch. Run the complete example from the project directory.

```powershell
.\native.cmd examples\scope_exit.cpp -o scope-exit.exe
.\scope-exit.exe
```

- Reaching `~{ ... }` registers a cleanup in the current lexical scope. It needs no header or trailing semicolon. It is a statement and produces no value.
- Cleanups run once in reverse order with automatic objects. An object created after the registration is destroyed before that cleanup. Each loop iteration has its own scope. An unbraced conditional body such as `if (ready) ~{ release(); }` exits its own scope immediately.
- Captures follow `[&]` rules. The cleanup sees subsequent changes to locals. Keep referenced objects alive until cleanup. Save an explicit copy first when you need the original value.
- The result of a return expression is initialised before cleanup. Exiting by fallthrough, early return, break, continue, a jump out, or exception unwinding runs the corresponding cleanups. Abrupt termination that skips automatic destructors also skips these blocks.
- A bare `return;` ends the cleanup alone. Returning a value or jumping across its boundary is ill-formed. The native compiler rejects jumps that bypass registration. The guard destructor is `noexcept`, so an exception escaping the cleanup terminates the program.
- The parser builds a by-reference void lambda from the original body and inserts a local RAII guard around it. There is no runtime registry. Ordinary bitwise complement and named C++ destructors retain their meaning.

### Invoke operator

| Expression | Meaning |
| --- | --- |
| `@f` or `@f()` | `::std::invoke(f)` |
| `@f(a, b)` | `::std::invoke(f, a, b)` |
| `@table[i].op(a)` | Invoke the selected callable with `a` |
| `@(&Counter::add)(c, 7)` | Call the member on the supplied object |
| `@field(c) = 10` | Assign through a pointer to a data member |
| `@factory(x)(y)` | Invoke the factory with `x`, then call its result with `y` |
| `@(factory(x))(y)` | Call the factory normally, then invoke the result with `y` |

The first argument list belongs to `@`. Member selection and subscripting before that list select the callable. Parenthesize complex operands, including literal member pointers. A lambda can be the operand directly, for example `@[](int i) { return i + 1; }(41)`.

Include `<functional>` for callable invocation. The patch performs qualified lookup of `::std::invoke` and builds a regular call via Clang Sema. This preserves the library's forwarding, reference categories, constraints, exception specification and member-pointer dispatch. As with the library function, an unresolved overload set needs disambiguation. Ordinary call syntax is unchanged.

### Immediate block expressions

The expression `@{ statements }` behaves like `[&]{ statements }()` inside a function and `[]{ statements }()` at namespace scope.

Blocks do not require a header. Clang parses them as lambdas with an implicit introducer and builds the immediate call. An ordinary `return` exits only the block. Normal lambda return deduction applies, including by-value deduction, `void`, and the requirement for consistent return types. Use a typed aggregate or `std::pair` for structured bindings. An untyped `return {x, y};` cannot deduce a type. Control flow cannot jump across the lambda boundary. Ordinary `do ... while` retains its meaning.

### Combining invocation and immediate blocks

```cpp
#include <functional>

struct Change { int before, after; };
struct Counter { int n; int add(int x) { return n += x; } };

int main() {
    Counter c{35};
    auto read = [&] { return c.n; };
    auto add = &Counter::add;
    auto field = &Counter::n;

    auto [before, after] = @{
        int start = @read;
        if (start >= 42) return Change{start, start};
        return Change{start, @add(c, 7)};
    };
    @field(c) += 1;
    return before == 35 && after == 42 && @read() == 43 ? 0 : 1;
}
```

## WG21-inspired experiments

These three prototypes explore selected ideas from WG21 papers. Clang Lab implements a subset of each design. The [five-year WG21 review](WG21-review.md) explains the design differences, committee polls and measured results.

| Experiment | Paper | Clang Lab syntax | What it does |
|---|---|---|---|
| Overload lifting | [P3312R1](https://wg21.link/p3312r1) | `auto decode = ^audio::sample;` | Wrap a named overload set in a forwarding callable. Disabled in Blocks mode. |
| Pipeline operator | [P2672R0](https://wg21.link/p2672r0) | `raw \|> gate(8) \|> clip(127)` | Pass the preceding expression as the first argument of each named call. |
| Range-if | [P3784R1](https://wg21.link/p3784r1) | `if (auto x : input) { use(x); } else { empty(); }` | Iterate over all elements or run the fallback once on an empty range. |

### Run the WG21-inspired examples

Use an x64 Visual Studio Developer PowerShell with the MSVC standard library and Windows SDK installed. From the extracted Windows package or a local build, run the following commands.

```powershell
.\native.cmd -DREVIVAL examples\revival.cpp -O2 -o revival.exe
.\revival.exe
.\native.cmd test
```

See the [experimental header](examples/revival/experimental.hpp) beside the [standard C++23 version](examples/revival/standard.hpp). The program checks PCM conversion, all 128 MIDI velocities and an input stream. Without `-DREVIVAL`, the same example uses only standard C++23. The native launcher sets `-std=c++23 -fexperimental-invoke`.

To reproduce the measurements, use Python 3.9+ from the same developer shell.

```powershell
python tests\revival.py --compiler out\native\bin\clang++.exe --report evidence
python tests\extensions.py out\native\bin\clang++.exe
```

## Build from a GitHub checkout

This repository contains the Clang patches, build scripts, examples, tests and local playground. The compiler and LLVM source tree are generated locally. Follow the [native compiler build instructions](#native-compiler) before launching the playground from a fresh checkout. The upstream [Clang](licenses/clang-LICENSE.txt) and [LLVM](licenses/llvm-LICENSE.txt) licence notices are included.

## Browser playground

Run `playground.bat` or `playground.cmd` from the project root. Both use the project's Clang executable. On Windows the server prefers MSVC v143 14.44 x64/x86 even when started from a newer Visual Studio developer shell. The launcher prints both paths. Hover over the compiler version in the footer to see them. If you see STL1000 requesting Clang 22, install the 14.44 toolset with Visual Studio Installer and restart the server. Keep the launcher window open while using the playground.

On Windows x64, install Node.js 18 or newer and the Visual Studio C++ build tools with a Windows SDK. Double-click **playground.cmd** from the extracted compiler package. The launcher detects the local Visual Studio toolchain, starts the server and opens [Clang Lab](http://127.0.0.1:8765/). No npm install or external web assets are needed. If detection fails, run the launcher from an x64 Developer Command Prompt.

Choose an example or create a snippet. Run with Ctrl+Enter or check syntax with Ctrl+Shift+Enter. Click a diagnostic to go to that location. The Assembly and LLVM IR tabs compile without executing. Select C++23 or C++26 and enable Extensions to try the new syntax. C++20 always runs with the extensions disabled. Turn off Extensions to check the same program against ordinary Clang.

Ctrl+S saves a named copy. Drafts, snippets and standard input are kept in this browser profile for the local address. Use Download to keep a separate source file. Each compilation uses one translation unit in a fresh temporary folder. Local project headers and interactive terminal prompts are outside the scope of this playground. Add standard input before running.

**Use trusted code only.** Both compilation and execution run with the permissions of the account that launched the server. The playground listens only on IPv4 loopback and is not a sandbox. Do not expose it through a tunnel or reverse proxy. The unmodified scope destructor example runs when first opened with the default settings. Imported files and personal snippets require an explicit run. Limits are 30 seconds to compile, 5 seconds to run, 128 KiB for source and each process's output, 32 KiB for input and 512 KiB for assembly or IR.

Press Esc to stop an active job or Ctrl+C in the launcher to stop the server. Set CLANG_LAB_PORT for a different port or use `playground.cmd --no-open` to skip opening a tab. To run the integration tests, start the server and run `node tests/playground.mjs` in another terminal from the project root.

## Run native Clang on Windows

From the extracted Windows package or after a local build, run the commands below in PowerShell. The launcher uses the existing x64 Visual Studio environment or loads MSVC 14.44 from Visual Studio Insiders on the original machine. On another machine, open an x64 Developer Command Prompt with compatible MSVC headers, libraries and Windows SDK first. The compiler reads the original source directly. Only the test runner requires Python.

```powershell
.\native.cmd
.\native.cmd test
.\native.cmd -O2 examples\demo.cpp -o my-demo.exe
```

The demo should print `35 -> 42 -> 43`. The launcher supplies `-std=c++23 -fexperimental-invoke`. It uses `out/native/bin/clang++.exe` for the archive build or `out/build/bin/clang++.exe` for the Git build.

## Stock Clang preview

The preview supports only the [three original Clang Lab extensions](#original-clang-lab-extensions). The WG21-inspired experiments require the patched compiler.

On the original Windows machine, run these in PowerShell from this directory.

```powershell
.\preview.cmd
.\preview.cmd test
.\preview.cmd --emit-cxx examples\demo.cpp
```

The first command builds and runs the demo. Expect `35 -> 42 -> 43`. The launcher uses the installed Emscripten Clang 17 with its native x64 target and the MSVC 14.29 headers. The newest installed MSVC headers require a newer Clang. Set `CXX` and `PYTHON` to choose other executables.

For a normal Clang installation and Python 3.9+, use the portable commands below. Pass compiler arguments after the source path.

```sh
python tools/atclang.py examples/demo.cpp -O2 -o demo
python tools/atclang.py --emit-cxx examples/demo.cpp
python tests/run.py
```

## Native compiler

Use Git, Python 3.9+, CMake, Ninja, and a C++ host toolchain. On Windows, use an x64 Developer Command Prompt with a standard library compatible with Clang 20, such as MSVC 14.44. Choose a short build path. A full LLVM build needs significant disk space and memory. Reduce the job count if necessary.

```sh
python tools/build.py --out out -j 4
out/build/bin/clang++ -std=c++23 -fexperimental-invoke examples/demo.cpp -o demo
```

The script shallow-clones `llvmorg-20.1.8` under the specified directory, checks the tag, applies `clang-invoke.patch` followed by `clang-revival.patch`, builds host Clang, runs the embedded compiler checks and then runs the main suite. It also accepts a pre-existing Git checkout at `out/llvm-project` on the same tag. It uses `clang-scope-exit.patch` only to upgrade the previous @-only experiment. Reruns detect the patches. No system compiler installation is changed.

To use a separately built compiler, run `python tests/run.py --native --compiler /path/to/clang++`. This passes the original C++ file directly to the patched driver. The extension is opt-in, for C++23 and newer. Objective-C++ retains its usual `@` grammar.

For an offline build, download the [GitHub tag snapshot](https://github.com/llvm/llvm-project/archive/refs/tags/llvmorg-20.1.8.tar.gz) and use the following command with `tar` on your path. The script checks the archive's SHA-256 against the snapshot used here, extracts the required projects under `out/src`, and builds in `out/native`. The separately packaged release archive with an `.xz` suffix has different contents.

```sh
python tools/build.py --archive llvm-project-llvmorg-20.1.8.tar.gz --out out -j 4
```

## Verification and limits

- Built the modified Clang 20.1.8 for Windows x64 with MSVC 14.44, Release mode and LLVM assertions enabled. The source was the GitHub tag snapshot at commit `87f0227cb60147a26a1eeb4fb06e3b505e9c7261`. The Windows package includes the modified C++ driver and its resource headers. It uses the system MSVC toolchain for standard library headers and linking.
- All three embedded Clang parser checks and the native and preview project suites passed. They exercise both demos, compile-time and runtime semantics, mode restrictions and invalid programs. The native tests also cover skipping a registration and macro-generated scope destructors. The full upstream LLVM and Clang test suites were not run.
- The preview uses Clang's raw token dump and rewrites the main file before compilation. It preserves comments and literals. It infers capture scope and simple template arguments from tokens. Macros, conditional compilation, unusual declarators, ambiguous angle brackets and syntax inside included headers can differ from native parsing. Use `--emit-cxx` to inspect the result.
- No new AST nodes or code generation paths are introduced. AST printers and debugging tools can show the underlying calls and lambdas. Editor tooling and clang-format have no dedicated support for this extension.
