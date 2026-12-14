"""Fetch the pinned LLVM tree, apply the patch, build Clang, and run the tests."""
import argparse
import hashlib
from pathlib import Path
import os
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TAG = "llvmorg-20.1.8"
PATCH = ROOT / "clang-invoke.patch"
UPGRADE = ROOT / "clang-scope-exit.patch"
REVIVAL = ROOT / "clang-revival.patch"
ARCHIVE_SHA256 = "a6cbad9b2243b17e87795817cfff2107d113543a12486586f8a055a2bb044963"


def run(*args):
    print("+", *args, flush=True)
    subprocess.run(args, check=True)


def checkout(src):
    if not src.exists():
        run("git", "-c", "core.autocrlf=false", "clone", "--depth=1", "-b", TAG,
            "https://github.com/llvm/llvm-project.git", src)
    if not (src / ".git").exists():
        sys.exit(f"Expected a Git checkout at {src}")
    git = ["git", "-C", src]
    head = subprocess.check_output(git + ["rev-parse", "HEAD"]).strip()
    target = subprocess.check_output(git + ["rev-parse", TAG + "^{commit}"]).strip()
    if head != target:
        sys.exit(f"Expected {TAG} at {src}. Choose a fresh --out directory.")


def unpack(archive, src):
    # Accept only the exact GitHub tag snapshot used for the native build.
    digest = hashlib.sha256()
    with archive.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            digest.update(chunk)
    if digest.hexdigest() != ARCHIVE_SHA256:
        sys.exit(f"Expected GitHub's {TAG} source code (tar.gz) archive.")
    stamp = src / ".archive-sha256"
    if stamp.is_file() and stamp.read_text() == ARCHIVE_SHA256:
        return
    if src.exists() and any(src.iterdir()):
        sys.exit(f"Unverified source directory {src}. Choose a fresh --out directory.")
    src.mkdir(exist_ok=True)
    run("tar", "-xzf", archive.resolve(), "-C", src, "--strip-components", "1",
        "--exclude", "*/test/*", "--exclude", "*/unittests/*",
        *(f"llvm-project-{TAG}/{part}" for part in ("llvm", "clang", "cmake", "third-party")))
    stamp.write_text(ARCHIVE_SHA256)


def patch_sources(src):
    git = ["git", "-C", src, "apply"]

    def matches(patch, *options):
        return subprocess.run([*git, "--check", *options, patch],
                              stderr=subprocess.DEVNULL).returncode == 0

    if matches(REVIVAL, "--reverse"):
        return
    # Start from upstream, the @-only tree, or the scope destructor tree.
    if not matches(PATCH, "--reverse"):
        patch = PATCH if matches(PATCH) else UPGRADE
        run(*git, "--check", patch)
        run(*git, patch)
        run(*git, "--reverse", "--check", PATCH)
    run(*git, "--check", REVIVAL)
    run(*git, REVIVAL)
    run(*git, "--reverse", "--check", REVIVAL)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "out",
                        help="dedicated build directory, preferably a short path on Windows")
    parser.add_argument("--archive", type=Path, help="local GitHub tag snapshot (.tar.gz)")
    parser.add_argument("-j", type=int, default=4, help="maximum concurrent build jobs")
    args = parser.parse_args()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    if args.archive:
        src, build = out / "src", out / "native"
        unpack(args.archive, src)
    else:
        src, build = out / "llvm-project", out / "build"
        checkout(src)
    patch_sources(src)
    run("cmake", "-S", src / "llvm", "-B", build, "-G", "Ninja",
        "-DCMAKE_TRY_COMPILE_CONFIGURATION=Release", f"-DPython3_EXECUTABLE={sys.executable}",
        "-DCMAKE_BUILD_TYPE=Release", "-DLLVM_ENABLE_PROJECTS=clang",
        "-DLLVM_TARGETS_TO_BUILD=Native", "-DLLVM_INCLUDE_TESTS=OFF",
        "-DLLVM_INCLUDE_BENCHMARKS=OFF", "-DLLVM_ENABLE_ASSERTIONS=ON",
        "-DLLVM_PARALLEL_LINK_JOBS=1")
    run("cmake", "--build", build, "--target", "clang", "clang-resource-headers",
        "--parallel", str(args.j))
    suffix = ".exe" if os.name == "nt" else ""
    clang = build / "bin" / ("clang" + suffix)
    cxx = build / "bin" / ("clang++" + suffix)
    if not cxx.exists():
        # A clang-only build need not generate the clang++ driver alias.
        os.link(clang, cxx)
    if not os.path.samefile(clang, cxx):
        # On Windows a previous build may have left an outdated driver copy.
        shutil.copy2(clang, cxx)
    test = src / "clang/test/Parser/experimental-invoke.cpp"
    for flags in (["-std=c++23", "-fexperimental-invoke", "-verify"],
                  ["-std=c++23", "-verify=off", "-DOFF"],
                  ["-std=c++20", "-fexperimental-invoke", "-verify=off", "-DOFF"]):
        run(clang, "-cc1", *flags, "-fsyntax-only", test)
    run(sys.executable, ROOT / "tests/run.py", "--native", "--compiler", cxx)
    print("Built and tested", cxx)


if __name__ == "__main__":
    main()
