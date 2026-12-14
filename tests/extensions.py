"""Probe Clang's acceptance of vendor syntax, without the experimental flag."""
import subprocess
import sys

cases = {
    "GNU statement expression": "int f(){return ({int a=1; a+1;});}",
    "GNU case range": "int f(int i){switch(i){case 1 ... 9: return 1;}return 0;}",
    "GNU vector_size": "using V = int __attribute__((vector_size(16))); V f(V x){return x+x;}",
    "C compound literal": "struct S{int x;}; S f(){return (S){1};}",
    "reordered designators": "struct S{int x,y;}; S s{.y=2,.x=1};",
    "Clang swizzle": "typedef float V __attribute__((ext_vector_type(4))); V f(V v){return v.wzyx;}",
    "Clang Block": "int f(){int (^b)(int)=^(int n){return n+1;};return b(1);}",
    "MS property": "struct S{int get(); __declspec(property(get=get)) int x;}; int f(S& s){return s.x;}",
    "MS __if_exists": "struct S{int x;}; void f(){__if_exists(S::x){int i=1;}}",
    "MS __finally": "void f(int& n){__try {++n;} __finally {--n;}}",
}
modes = {
    "pedantic": ["-std=c++23", "-pedantic-errors", "-fno-ms-extensions"],
    "GNU": ["-std=gnu++23", "-fno-ms-extensions"],
    "MS": ["-std=c++23", "-fms-extensions"],
    "Blocks": ["-std=c++23", "-fblocks", "-fno-ms-extensions"],
}
print("probe", *modes, sep="\t")
for label, code in cases.items():
    cells = []
    for flags in modes.values():
        proc = subprocess.run([sys.argv[1], "-fsyntax-only", "-x", "c++", *flags, "-"],
                              input=code, capture_output=True, text=True, timeout=15)
        if proc.returncode not in (0, 1) or "PLEASE submit" in proc.stderr:
            raise SystemExit(proc.stderr)
        cells.append("reject" if proc.returncode else
                     "warn" if "warning:" in proc.stderr else "accept")
    print(label, *cells, sep="\t", flush=True)
