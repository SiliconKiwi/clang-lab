# Three C++ ideas worth reopening

**Five years of WG21 work · 13 December 2021 to 13 December 2026 · Clang 20.1.8 · Windows x64**

My first choice is **explicit overload lifting**. It cuts the most repetitive code, and a programmer can use it at one call site without changing deduction across the rest of a codebase. I'd take a first-argument pipeline to a larger readability trial. I'd keep the empty-range behaviour of range-if and test a spelling that looks like a loop before proposing it.

The strongest finding is about the size of the decision. WG21 considered a new deducible type, a family of pipeline rewrites, and a conditional statement that iterates. A smaller change can be useful even when the larger design has no consensus. These are my assessments of the trade-offs. Polls record what was put to a group and the outcome. They don't establish why individual members voted.

## What I examined

I screened the public WG21 P-paper indexes for [December 2021](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2021/#mailing2021-12), [2022](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2022/), [2023](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2023/), [2024](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2024/), [2025](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2025/) and [2026](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2026/). The last indexed mailing in this snapshot was October 2026. I also checked later public meeting records, including November in Búzios.

| Index | Entries within the window | Distinct P numbers within that index |
|---|---:|---:|
| 2021 tail | 25 | 24 |
| 2022 | 508 | 317 |
| 2023 | 704 | 394 |
| 2024 | 930 | 532 |
| 2025 | 806 | 493 |
| 2026 to cutoff | 723 | 454 |
| **All, deduplicating families across years** | **3,696** | **1,687** |

There were 3,691 different paper/revision pairs. Some appear more than once. A P number can also represent slides, process work or library work. The counts measure coverage of the index, not the number of language proposals.

I used title and group metadata to flag 729 families, looking for core language and Evolution work and subjects such as calls, expressions, initialisation, control flow and lifetime. I then selected cases for closer reading and checked 26 [public issue histories](https://github.com/cplusplus/papers/issues) for outcomes, successors and counterexamples. Selection favoured recurring C++23 problems with a plausible standalone experiment. It was a targeted review, not a full-text audit of every revision. It can miss ideas in other groups, private minutes or papers with uninformative titles.

The package contains the dated rows in `evidence/entries.tsv`, grouped revision and screening flags in `evidence/families.tsv`, and paper, issue and selected comment links in `evidence/trackers.tsv`. A tracker marked closed can indicate a duplicate or inactive author. An open tracker can have a failed poll. An encouragement poll is distinct from forwarding wording or voting it into a standard.

## Ranking

I ranked directions where at least one important version had stalled, lost support, been withdrawn from active work, or encountered a specific unresolved obstacle. The unit being scored is the change described in each row. In particular, the first three are reduced experiments. I excluded ideas with clear recent support for substantially the same change from this ranking and cover them separately.

- **U** measures utility from 1 (rare convenience) to 5 (frequent across domains or eliminates error-prone boilerplate).
- **E** estimates implementation effort from 1 (local grammar change) to 5 (deep changes to deduction, evaluation, lifetime or lookup). Lower is better. It includes diagnostics and tooling beyond the prototype.
- **C** measures compatibility from 1 (valid programs may silently change) to 5 (previously invalid syntax with little collision risk). It assumes a future implementation enabled for ordinary C++.
- The score is `10U + 5(6 − E) + 5C` out of 100. Utility carries half the weight. Scores are engineering judgement. Ties favour compatibility, then evidence of a viable path.

| Rank | Direction | U | E | C | Score | Disposition and recommendation |
|---:|---|---:|---:|---:|---:|---|
| 1 | [P3312R1](https://wg21.link/p3312r1) explicit overload lift | 5 | 2 | 4 | **90** | Closed after [no consensus](https://github.com/cplusplus/papers/issues/1963#issuecomment-2983219733). Try the opt-in callable first. |
| 2 | [P2672R0](https://wg21.link/p2672r0) first-argument pipeline | 5 | 3 | 4 | **85** | [Split poll](https://github.com/cplusplus/papers/issues/1338#issuecomment-1424953967), still open. Compare a single rule with the placeholder design. |
| 3 | [P3784R1](https://wg21.link/p3784r1) empty-range fallback | 4 | 3 | 5 | **80** | Closed after [no consensus](https://github.com/cplusplus/papers/issues/2392#issuecomment-4141532353). Keep the one-pass semantics and revisit the keyword. |
| 4 | [P3776R1](https://wg21.link/p3776r1) more trailing commas | 3 | 2 | 5 | **75** | Closed after a [split poll](https://github.com/cplusplus/papers/issues/2421#issuecomment-3483600779). Start with generated calls and parameter lists. |
| 5 | [P2481R2](https://wg21.link/p2481r2) forwarding a specific type | 4 | 5 | 4 | **65** | [Spelling stalled](https://github.com/cplusplus/papers/issues/1137#issuecomment-2002986657). High payoff for generic library authors. |
| 6 | [P3405R0](https://wg21.link/p3405r0) reordered designators | 4 | 4 | 3 | **65** | [Mixed support](https://github.com/cplusplus/papers/issues/2078#issuecomment-2493748230). Test pure initialisers before relaxing order generally. |
| 7 | [P2917R1](https://wg21.link/p2917r1) defaulted destructor retains move | 3 | 3 | 2 | **55** | [Author inactive](https://github.com/cplusplus/papers/issues/1597#issuecomment-1964699110). Prefer an explicit opt-in. |
| 8 | [P3439R3](https://wg21.link/p3439r3) mathematical comparison chains | 4 | 5 | 1 | **50** | [Poll](https://github.com/cplusplus/papers/issues/2103#issuecomment-2983883012) supports deprecation. Direct reinterpretation has a high migration cost. |
| 9 | [P3021R0](https://wg21.link/p3021r0) unified function call syntax | 4 | 5 | 1 | **50** | [Revision pending](https://github.com/cplusplus/papers/issues/1682#issuecomment-2908793836). Prefer a separate operator over changing member lookup. |
| 10 | [P2174R1](https://wg21.link/p2174r1) compound literals | 2 | 4 | 2 | **40** | [Closed](https://github.com/cplusplus/papers/issues/883#issuecomment-1312357689). Require a concrete C interoperability case. |
| 11 | [P2601R1](https://wg21.link/p2601r1) omit redundant empty angle brackets | 2 | 4 | 2 | **40** | [Consensus against](https://github.com/cplusplus/papers/issues/1265#issuecomment-2987172893). Little return for another deduction rule. |

**The ranking is sensitive to the goal.** Giving effort twice the weight of utility and compatibility moves trailing commas ahead of range-if. I give range-if the third build slot because a test can expose a lost first sample, while a comma test mainly establishes whether the grammar accepts it. A code generator team could rationally choose the other way.

## 1 · Pass overloads to algorithms

[P3312R1](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2025/p3312r1.pdf) would let placeholder deduction produce an overload-set type. It also addresses overload visibility and conversion to function pointers. In [Sofia, June 2025](https://github.com/cplusplus/papers/issues/1963#issuecomment-2983219733), Evolution recorded **6 / 11 / 12 / 4 / 1** on encouraging more work. That is 17 in favour, 12 neutral and 5 against, with no consensus. All five-way polls here use strongly favour, favour, neutral, against, strongly against.

An important use case survives without implicit deduction. Suppose `audio::sample` normalises int16 PCM and passes floats through. A generic algorithm cannot simply deduce its callable parameter from that overloaded name.

```cpp
inline constexpr auto decode = ^audio::sample;
std::ranges::transform(pcm, a.begin(), decode);
std::ranges::transform(normalized, b.begin(), decode);
```

The matched C++23 wrapper preserves return references, overload viability, value categories and conditional exception specification.

```cpp
inline constexpr auto decode = [](auto&&... args)
    noexcept(noexcept(audio::sample(std::forward<decltype(args)>(args)...)))
    -> decltype(audio::sample(std::forward<decltype(args)>(args)...)) {
    return audio::sample(std::forward<decltype(args)>(args)...);
};
```

For just these two arithmetic inputs, `[](auto x) { return audio::sample(x); }` is sensible. What makes the extension worthwhile is getting the generic behaviour without maintaining three copies of a call expression. The tests also assign through a returned reference, distinguish throwing from nonthrowing overloads and reject a string argument through `std::invocable`.

**Implementation.** A prefix caret and a simple, optionally qualified name produce a captureless generic lambda. Clang parses its trailing return type and exception specification, then applies ordinary call resolution when instantiated. Binary XOR is unchanged. The lift is disabled with Clang Blocks, which already use caret. There is no new type category or change to plain `auto f = name`.

**Boundary.** The lambda uses ordinary dependent lookup. Unqualified calls can find candidates via argument-dependent lookup (ADL). It does not freeze a set of declarations, provide P3312's function-pointer conversion model, or accept arbitrary member expressions, operator names or explicit template argument lists. Forwarding through a lambda can also lose guaranteed copy elision for an immovable by-value argument. A future paper should compare this against expression aliases and test dependent lookup across modules before choosing a spelling.

## 2 · Make data flow readable without adaptor objects

[P2672R0](https://open-std.org/JTC1/SC22/WG21/docs/papers/2022/p2672r0.html) explored several alternatives and ultimately preferred a mandatory placeholder. The [Issaquah discussion in February 2023](https://github.com/cplusplus/papers/issues/1338#issuecomment-1424953967) split **3 / 3 / 2 / 5 / 1** on the direction and **4 / 3 / 4 / 1 / 2** on preferring placeholders to first-argument threading. Neither carried. I tested the paper's simpler first-argument alternative, also related to the earlier [P2011R1](https://wg21.link/p2011r1).

```cpp
// Standard C++23, explicit processing stages
const auto gated = gate(raw, 8);
const auto boosted = gain(gated, 3, 2);
return clip(boosted, 127);

// Experiment
return raw |> gate(8) |> gain(3, 2) |> clip(127);

// Standard C++23, nested
return clip(gain(gate(raw, 8), 3, 2), 127);
```

The final line is the shortest. The experiment earns its place when changing stage order or reviewing a long signal chain. Each stage reads like the function declaration with the data parameter removed. No adapter class, closure factory or overloaded bitwise OR is required.

**Implementation.** The binary-expression parser recognises adjacent `|` and `>` tokens. It inserts the original left expression once as argument zero of a named call, then asks Clang Sema to form that call. The parser chains stages left to right, at the conditional precedence level, below logical OR and above assignment. Parenthesise mixed conditional and pipeline expressions. A stage needs parentheses, including `x |> f()`. A probe passes a prvalue whose copy and move constructors are deleted by value. Another checks a side-effecting reference input is evaluated once.

**Boundary.** This is nested-call semantics. Additional argument evaluations do not gain a sequencing guarantee. Do not infer an execution timeline for independent side effects from the visual order. Non-first data arguments, repeated inputs and arbitrary right-hand expressions are outside the experiment. Those are strong arguments for the paper's more expressive design. Before expanding the grammar I'd count how many calls in real pipelines fit the first-argument rule and measure comprehension against ordinary nesting.

## 3 · Distinguish an empty input from a silent one

[P3784R1](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2025/p3784r1.pdf) had no implementation experience recorded in the paper. [Croydon, March 2026](https://github.com/cplusplus/papers/issues/2392#issuecomment-4141532353) recorded **4 / 6 / 6 / 7 / 4** on further language work, with no consensus. This is the closest call in my ranking.

A meter should hold its previous value if no samples arrived. It should read zero if samples arrived and all were zero. A range backed by a stream can extract an element each time `begin()` is called. Probing a fresh iterator to decide whether to run a second range-for can lose the loudest sample.

```cpp
// C++23
bool seen = false;
for (auto sample : source) {
    seen = true;
    peak = std::max(peak, std::abs(sample));
}
if (!seen) return previous;

// Experiment
if (auto sample : source) {
    peak = std::max(peak, std::abs(sample));
} else {
    return previous;
}
```

The first arm processes **every** element. The second runs once only when there are zero iterations. Breaking on the first item suppresses the fallback. For a vector with a cheap `empty()`, an ordinary guard followed by a range-for is already clear. The better argument for the new form is generic input ranges.

**Implementation.** The parser lowers to a scoped flag, ordinary range-for and conditional fallback. The flag is set before user code, so `continue` or `break` cannot misreport emptiness. A one-iteration guard around the fallback keeps its jumps local, following P3784. The range expression and `begin()` are each evaluated once. Simple `auto`, const and reference forms work with braced bodies. The optional fallback cannot access the element variable.

**Boundary.** This experiment destroys the loop's temporary range and iterators before the fallback. The paper keeps them alive through the fallback. That difference matters for observable destructors, locks and resource ownership. It must be resolved before relying on the paper's exact semantics. There are no structured bindings, initialiser statements or `if constexpr` forms here. The spelling also hides iteration behind an `if`. I'd compare it with an explicitly marked empty arm on a loop, testing in particular whether readers mistake emptiness for completion without a break.

## What else merits another hearing?

**Trailing commas and forwarding.** The [Kona poll](https://github.com/cplusplus/papers/issues/2421#issuecomment-3483600779) on [P3776R1](https://wg21.link/p3776r1) was 9 / 8 / 4 / 8 / 9, an exact split between support and opposition. Appending a parameter in a generated function or macro is a concrete use case. The downside is that a missing final argument can turn into a valid call when defaults exist. Measure that failure mode before widening every list grammar. On [P2481R2](https://wg21.link/p2481r2) the [Tokyo poll](https://github.com/cplusplus/papers/issues/1137#issuecomment-2002986657) failed to forward `&&&` by 3 / 8 / 6 / 7 / 3, then supported solving the problem with better syntax by 10 / 14 / 0 / 3 / 0. It would be a mistake to discard the goal. Deducing just cv/ref while fixing a type or template could reduce overload families, but derived-to-base conversions and deduction interactions need more work than the three local rewrites.

**Initialisation and special members.** [P3405R0](https://wg21.link/p3405r0) matters to evolving configuration structs. I question whether field order should be exposed when all initialisers are constants. For general expressions, however, lexical evaluation order, declaration-order construction and exception cleanup can conflict. The [poll](https://github.com/cplusplus/papers/issues/2078#issuecomment-2493748230) gave no consensus to the trivially destructible option and weak support to two alternatives. For [P2917R1](https://wg21.link/p2917r1) the [original poll wording was lost](https://github.com/cplusplus/papers/issues/1597#issuecomment-1964698299) and the [record](https://github.com/cplusplus/papers/issues/1597#issuecomment-1964699110) shows inactivity. A defaulted destructor suppressing implicit moves is surprising. Changing that silently could move from an object that existing code expects to be copied. I'd start with a diagnostic suggesting explicit defaulted operations.

**Cases where restraint is justified.** The [poll](https://github.com/cplusplus/papers/issues/2103#issuecomment-2983883012) supports deprecating problematic comparison chains. Reinterpreting `a < b < c` now could change working programs and must still handle an expensive middle expression exactly once. For [P3021R0](https://wg21.link/p3021r0), [P3027R0](https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2023/p3027r0.html) gives a stronger compatibility objection than aesthetic disagreement. Bringing free functions into existing call syntax can silently change lookup. An explicit pipeline avoids that choice. [P2174R1](https://wg21.link/p2174r1) has a real C interoperability audience, but a C block-lifetime object and a C++ temporary have different dangling-reference risks. Finally, the [poll](https://github.com/cplusplus/papers/issues/1265#issuecomment-2987172893) on optional empty angle brackets was 1 / 7 / 6 / 13 / 3, explicit consensus against. Saving two characters rarely justifies more interaction between class template argument deduction and defaults.

## Deferred, active and duplicate proposals

These records are a useful check against treating every delay as rejection.

| Work | Evidence and assessment |
|---|---|
| [P2688R6](https://wg21.link/p2688r6) pattern matching | [R5 failed to advance for C++26](https://github.com/cplusplus/papers/issues/1353#issuecomment-2659441311). The [poll](https://github.com/cplusplus/papers/issues/1353#issuecomment-7019509541) in November 2026 supported more work 33 / 11 / 2 / 0 / 0. A live, much larger language project. |
| [P2806R5](https://wg21.link/p2806r5) do expressions | The [poll](https://github.com/cplusplus/papers/issues/1462#issuecomment-7020834811) failed to forward R5 for C++29 by 9 / 6 / 4 / 5 / 6 but favoured excluding non-local uses by 7 / 15 / 8 / 4 / 0. The existing `@{...}` here uses a lambda boundary. It cannot provide general enclosing control flow. |
| [P2561R3](https://wg21.link/p2561r3) control flow | The [poll](https://github.com/cplusplus/papers/issues/1276#issuecomment-1588635653) encouraged R2 by 18 / 16 / 7 / 5 / 1. R3 appeared in September 2026. Error propagation is valuable, but `.try?` involves enclosing returns and customisation, far beyond visual piping. |
| [P2608R0](https://wg21.link/p2608r0) multiple init-statements | Scheduling gaps appear in the [issue](https://github.com/cplusplus/papers/issues/1270), followed by a favourable [poll](https://github.com/cplusplus/papers/issues/1270#issuecomment-2987582431) of 4 / 18 / 7 / 5 / 5. No basis for calling this abandoned. |
| [P4040R2](https://wg21.link/p4040r2) case ranges | The [record](https://github.com/cplusplus/papers/issues/2697#issuecomment-5607154493) shows SG22 support on R1, with enum-class details left to C++ review. R2 exists. A good standardisation candidate with vendor practice. |
| [P3667R0](https://wg21.link/p3667r0) range-for expression statement and [P3588R1](https://wg21.link/p3588r1) static data members | The [range-for poll](https://github.com/cplusplus/papers/issues/2297#issuecomment-2983828185) and [static member polls](https://github.com/cplusplus/papers/issues/2231#issuecomment-2983322972) both encouraged more work. Lower priority for an attempt to reopen failed directions. |
| [P3628R0](https://wg21.link/p3628r0) labelled jumps and [P2635R0](https://wg21.link/p2635r0) enhanced break | The [summary](https://github.com/cplusplus/papers/issues/2268#issuecomment-2739650038) and [earlier discussion](https://github.com/cplusplus/papers/issues/1296#issuecomment-4136522880) point to [issue 2212](https://github.com/cplusplus/papers/issues/2212). Counting the closed summary as a rejection would double-count a design discussion. |
| [P4353R0](https://wg21.link/p4353r0) partially mutable captures | The [record](https://github.com/cplusplus/papers/issues/2890#issuecomment-6894549193) redirects to [P2034](https://github.com/cplusplus/papers/issues/764). A duplicate closure. |
| [P2666R0](https://wg21.link/p2666r0) last-use optimisation | The [record](https://github.com/cplusplus/papers/issues/1332#issuecomment-1594735394) shows feedback without a poll. Implicitly moving on presumed last use needs convincing alias and exception analysis. |
| [P2826R4](https://wg21.link/p2826r4) expression aliases, [P3817R1](https://wg21.link/p3817r1) structured binding assignments, [P3549R1](https://wg21.link/p3549r1) diverging expressions and [P4307R1](https://wg21.link/p4307r1) infix calls | All had open trackers at the snapshot. These are related alternatives for boilerplate or composition. I found insufficient evidence to label any of these four abandoned. |

## What vendor extensions tell us

I checked the vendor documentation linked below and compiled ten independent snippets with Clang 20.1.8 targeting Windows x64, with the experimental switch off. Each cell is a syntax-only result from `tests/extensions.py`. **Y** means accepted, **W** accepted with a warning and **–** rejected. These are Clang compatibility modes. They don't establish actual GCC or MSVC behaviour, portable conformance or runtime support.

| Documented facility | Strict | GNU | MS | Blocks | Practical lesson |
|---|:---:|:---:|:---:|:---:|---|
| [GNU statement expressions](https://gcc.gnu.org/onlinedocs/gcc/Statement-Exprs.html) | – | Y | Y | Y | Multi-step expressions are useful. Temporary destruction and class results need precise rules. |
| [GNU case ranges](https://gcc.gnu.org/onlinedocs/gcc/Case-Ranges.html) | – | Y | Y | Y | Useful for character and MIDI dispatch. Specify overlap diagnostics and enum handling. |
| [GNU vector_size](https://gcc.gnu.org/onlinedocs/gcc/Vector-Extensions.html) | Y | Y | Y | Y | Good for DSP kernels. Alignment, target width and ABI complicate portable types. |
| [C compound literals in GNU C++](https://gcc.gnu.org/onlinedocs/gcc/Compound-Literals.html) | – | Y | Y | Y | Treat lifetime as part of the feature, particularly for arrays. |
| [Reordered designators](https://gcc.gnu.org/onlinedocs/gcc/Designated-Inits.html) | – | W | W | W | The linked GNU facility is for C. Clang's C++ acceptance with a warning is distinct. |
| [Clang extended vector swizzles](https://clang.llvm.org/docs/LanguageExtensions.html) | Y | Y | Y | Y | Concise lane rearrangement. Library shuffles avoid a new family of pseudo-members. |
| [Clang Blocks](https://clang.llvm.org/docs/BlockLanguageSpec.html) | – | – | – | Y | A real prefix-caret collision. Keep the lift out of Blocks mode. |
| [MS property](https://learn.microsoft.com/en-us/cpp/cpp/property-cpp?view=msvc-170) | – | – | Y | – | Convenient binding syntax, but field-like access can conceal calls and costs. |
| [MS __if_exists](https://learn.microsoft.com/en-us/cpp/cpp/if-exists-statement?view=msvc-170) | – | – | Y | – | For many generic checks, dependent requires-expressions and constexpr branching already work. |
| [MS __finally](https://learn.microsoft.com/en-us/cpp/cpp/try-finally-statement?view=msvc-170) | – | – | Y | – | Lexical cleanup is useful. RAII and this fork's scope destructors have different exit rules from Windows SEH. |

The strict probe used `-std=c++23 -pedantic-errors -fno-ms-extensions`. GNU used `-std=gnu++23 -fno-ms-extensions`. MS used `-std=c++23 -fms-extensions`. Blocks used `-std=c++23 -fblocks -fno-ms-extensions`. No single extension mode is a portability test. The two successful vector probes in strict mode make this especially clear.

## Reproduction and results

The package contains a native Windows x64 build of [Clang 20.1.8](https://github.com/llvm/llvm-project/tree/87f0227cb60147a26a1eeb4fb06e3b505e9c7261), its Clang resource headers and the source patches. It needs the standard library, linker and Windows SDK from Visual Studio C++ Build Tools. I used MSVC 14.44. Use an x64 Developer PowerShell in the extracted project root. Python 3.9+ is required for the test scripts.

```powershell
.\native.cmd -DREVIVAL examples\revival.cpp -O2 -o revival.exe
.\revival.exe
.\native.cmd test
python tests\revival.py --compiler out\native\bin\clang++.exe --report evidence
python tests\extensions.py out\native\bin\clang++.exe
```

The driver flag `-fexperimental-invoke` enables the parser extensions in C++23 and newer outside Objective-C++. The Windows launcher supplies it. `-DREVIVAL` only chooses which example header to include. The compiler requires no source translation step. To check the baseline directly, compile `examples/revival.cpp` with an ordinary C++23 compiler and no macro. I also ran the baseline with MSVC 14.44 in `/std:c++latest /permissive- /O2` mode.

| Example | C++23 characters | Prototype | Reduction | Runtime checks | Optimised kernel IR |
|---|---:|---:|---:|---|---|
| PCM and floating-point decode | 241 | 41 | 83.0% | Both formats produced −1, 0, 0.5 | Identical |
| MIDI velocity chain | 118 | 75 | 36.4% | All 128 velocities matched the reference, sum 10,755 | Identical |
| Meter | 195 | 166 | 14.9% | Empty held 23, silence returned 0, −90 5 8 yielded 90 | Identical |

The counts include each full declaration in `examples/revival/standard.hpp` and `experimental.hpp` after removing the numbered heading and whitespace. They do not count shared scaffolding. They are sensitive to the chosen baselines. In particular, the MIDI baseline names stages and the overload baseline is fully generic.

Both versions of the example compiled with Clang used `-std=c++23 -O2 -Wall -Wextra -Werror -pedantic-errors`. The runner compares stdout and checks independent expected values. It separately emits LLVM IR with `-S -emit-llvm -fdiscard-value-names` and compares the text from each `define` through its closing brace. The six extracted functions are in `evidence/`. The comparison covers a scalar decode, scalar velocity map and a contiguous int16 meter. The stream checks ran at runtime. Function bodies exclude external metadata, attributes and surrounding translation-unit code. These results establish parity for three kernels in one build, with no claim about overall binary identity, compile speed or general runtime cost.

The compiler tests also passed nine disabled-mode probes and six invalid syntax or semantic cases. The original invoke, immediate-block and scope-destructor regressions passed. I did not run the full upstream LLVM suite, measure long-term code comprehension, or test module interfaces and cross-platform ABIs. These are parser prototypes using existing AST nodes. Diagnostics, formatting and refactoring tools can expose the lowered syntax.

### Source map

- `clang-revival.patch` changes the native expression and statement parsers and adds `ExperimentalSyntax.h`. Generated scaffolding is lexed inside Clang. Reused user tokens keep their locations and are not macro-expanded twice.
- `tools/build.py` handles a fresh upstream tree, the older invoke-only experiment, or the scope-destructor version. On fresh sources it applies `clang-invoke.patch` and then `clang-revival.patch`. The separate scope-exit patch is only for upgrading an older tree.
- `examples/revival.cpp` supplies the shared functions, reference checks and test inputs. `tests/revival.cpp` exercises overloads, macros, nesting, ADL, cleanup, references, copy elision and single evaluation.
- The package README covers the build, older language extensions and optional preview. Use the native compiler for these three new experiments.

**Decision.** Take the overload lift to a broader corpus first. Keep the pipeline if a meaningful share of real call chains fit its first-argument convention. Rework range-if's lifetime and loop spelling before expanding its grammar. Of the unbuilt ideas, targeted forwarding deserves the next serious design effort, while trailing commas are the cheapest next compiler experiment.
