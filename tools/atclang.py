"""Preview @ and ~{...} on stock Clang, or pass sources to the native compiler."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from typing import NamedTuple


class Token(NamedTuple):
    spelling: bytes
    start: int
    line: int
    column: int

    @property
    def end(self):
        return self.start + len(self.spelling)


def lex(compiler, source, data):
    # Clang reports byte columns. Work on bytes even when comments are UTF-8.
    result = subprocess.run([compiler, "-std=c++23", "-x", "c++", "-fsyntax-only",
                             "-Xclang", "-dump-raw-tokens", str(source)],
                            stderr=subprocess.PIPE)
    if result.returncode:
        sys.stderr.buffer.write(result.stderr)
        raise SystemExit(result.returncode)
    lines = [0] + [m.end() for m in re.finditer(b"\n", data)]
    pattern = rb"(?ms)^(\w+) '(.*?)'\t[^\n]*?\tLoc=<[^\n]*?:(\d+):(\d+)>\r?$"
    consumed = 0
    for m in re.finditer(pattern, result.stderr):
        kind, spelling, line, col = m.groups()
        line, col = int(line), int(col)
        start = lines[line - 1] + col - 1
        consumed += 1
        if kind == b"comment" or (kind == b"unknown" and spelling != b"@"):
            continue
        yield Token(spelling, start, line, col)
    if data.strip() and not consumed:
        raise ValueError("cannot read the Clang raw token dump")


def translate(tokens, data):
    """Edit only operator punctuation. Nested calls keep their source positions."""
    pairs = {b"(": b")", b"[": b"]", b"{": b"}"}
    ends, stack, local = {}, [], []
    spelling = [t.spelling for t in tokens]
    n = len(tokens)

    def at(i):
        return spelling[i] if 0 <= i < n else b""

    def fail(i, message):
        t = tokens[min(i, n - 1)]
        raise ValueError(f"{t.line}:{t.column}: error: {message}")

    # This preview only handles balanced source files. Classify ordinary
    # function bodies and nested scopes separately from namespace initializers.
    in_function = False
    for i, s in enumerate(spelling):
        local.append(in_function)
        if s in pairs:
            stack.append((i, in_function))
            if s == b"{" and not in_function:
                j = i - 1
                while j >= 0 and at(j) not in (b";", b"{", b"}"):
                    if at(j) in (b")", b"]", b"@"):
                        in_function = True
                        break
                    j -= 1
        elif s in pairs.values() and stack and pairs[at(stack[-1][0])] == s:
            start, in_function = stack.pop()
            ends[start] = i

    def after(i):
        if i not in ends:
            fail(i, "unclosed delimiter in @ expression")
        return ends[i] + 1

    def name(i):
        if at(i) == b"template":
            i += 1
        if not re.match(rb"[a-zA-Z_$\x80-\xff]", at(i)):
            fail(i, "expected a callable or block after '@'")
        i += 1
        # Support simple explicit template-ids. Parenthesize ambiguous
        # expressions in the preview, e.g. @(ns::f<int, long>)(x).
        if at(i) == b"<":
            depth, j = 1, i + 1
            while j < n and at(j) != b";":
                if at(j) in pairs:
                    j = after(j)
                    continue
                depth += {b"<": 1, b">": -1, b">>": -2}.get(at(j), 0)
                j += 1
                if depth <= 0:
                    return j
        return i

    edits = []
    for i, s in enumerate(spelling):
        if s == b"~" and at(i + 1) == b"{":
            close = tokens[after(i + 1) - 1].end
            # Keep the callback outside the helper's body so it captures
            # directly from the user's scope. Each site owns a distinct guard.
            prefix = f"auto __scope_exit_{tokens[i].start} = [__fn = [&]() -> void "
            suffix = (b"] { struct __scope_guard { decltype(__fn) __action; "
                      b"constexpr ~__scope_guard() noexcept { __action(); } }; "
                      b"return __scope_guard{__fn}; }();")
            edits.append((tokens[i].start, tokens[i].end, prefix.encode()))
            edits.append((close, close, suffix))
            continue
        if s != b"@":
            continue
        op = tokens[i]
        j = i + 1
        if at(j) == b"{":
            close = tokens[after(j) - 1].end
            edits.append((op.start, op.end, b"([&]" if local[i] else b"([]"))
            edits.append((close, close, b"())"))
            continue
        if at(j) == b"(":
            j = after(j)
        elif at(j) == b"[":
            j = after(j)
            while j < n and at(j) not in (b"{", b";"):
                j = after(j) if at(j) in pairs else j + 1
            if at(j) != b"{":
                fail(i, "expected a lambda body")
            j = after(j)
        else:
            j = name(j + (at(j) == b"::"))
        while at(j) in (b"::", b".", b"->", b"["):
            j = after(j) if at(j) == b"[" else name(j + 1)
        edits.append((op.start, op.end, b"(::std::invoke)("))
        if at(j) == b"(":
            after(j)
            edits.append((tokens[j].start, tokens[j].end,
                          b"" if at(j + 1) == b")" else b","))
        else:
            end = tokens[j - 1].end
            edits.append((end, end, b")"))

    out = bytearray()
    cursor = 0
    for start, end, replacement in sorted(edits):
        out.extend(data[cursor:start])
        out.extend(replacement)
        cursor = end
    out.extend(data[cursor:])
    return bytes(out)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--compiler", default=os.environ.get("CXX", "clang++"))
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--native", action="store_true", help="use patched Clang directly")
    mode.add_argument("--emit-cxx", action="store_true", help="print the preview lowering")
    cli.add_argument("source", type=Path)
    cli.add_argument("flags", nargs=argparse.REMAINDER, help="arguments passed to Clang")
    args = cli.parse_args()
    compiler, src = args.compiler, args.source.resolve()
    cmd = [compiler, "-std=c++23"]
    if args.native:
        return subprocess.call(cmd + ["-fexperimental-invoke", str(src)] + args.flags)
    data = src.read_bytes()
    try:
        output = translate(list(lex(compiler, src, data)), data)
    except ValueError as error:
        print(f"{src}:{error}", file=sys.stderr)
        return 1
    if args.emit_cxx:
        sys.stdout.buffer.write(output)
        return 0
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / src.name
        label = src.as_posix().replace('"', '\\"')
        path.write_bytes(f'#line 1 "{label}"\n'.encode() + output)
        return subprocess.call(cmd + ["-iquote", str(src.parent), str(path)] + args.flags)


if __name__ == "__main__":
    sys.exit(main())
