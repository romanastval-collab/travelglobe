#!/usr/bin/env python3
"""W-202: mandatory pre-merge gate (fresh main vs tested merge result)."""
import re
import subprocess
import sys

# Keep the original check.yml exemption list; anything else is release content.
NON_APP_PREFIXES = (b".github/", b"tests/", b"tools/")
NON_APP_FILES = {b"check.sh", b"README.md", b"DESIGN.md"}
VERSION = rb"([1-9][0-9]{0,5})"  # release.sh: 1–6 digits, no leading zero


class GateError(Exception):
    pass


def git(*args):
    return subprocess.check_output(["git", *args])


def commit(ref):
    return git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").strip().decode("ascii")


def version(ref, path, prefix=b""):
    source = git("show", f"{ref}:{path}")
    matches = re.findall(rb"^const VERSION = '" + prefix + VERSION + rb"';", source, re.M)
    if len(matches) != 1:
        raise GateError(f"{path}: нужна ровно одна корректная строка VERSION (1–6 цифр)")
    return int(matches[0])


def pair(ref):
    app = version(ref, "js/app.js")
    sw = version(ref, "sw.js", b"world-v")
    if app != sw:
        raise GateError(f"VERSION не совпадает: js/app.js v{app}, sw.js world-v{sw}")
    return app


def check(base_ref, head_ref):
    base, head = commit(base_ref), commit(head_ref)
    # This is the first parent of GitHub's tested PR merge commit. If main
    # advanced before the fetch, don't approve a candidate tested on old main.
    if commit(head + "^1") != base:
        raise GateError("main изменился: обновите ветку и повторите проверку выпуска")
    old, new = pair(base), pair(head)
    # Compare trees, not a merge-base diff of the working branch. Do not let a
    # rename to an exempt path hide removal of a published file.
    paths = git("diff", "--name-only", "--no-renames", "-z", base, head, "--").split(b"\0")
    app = [p for p in paths if p and p not in NON_APP_FILES and not p.startswith(NON_APP_PREFIXES)]
    if not app:
        return "ok: только проверки/документы, номер выпуска не нужен"
    if new <= old:
        raise GateError(
            f"VERSION {new} не больше, чем в main ({old}). "
            "Рабочая ветка может не менять номер; перед вливанием выполните sh release.sh "
            "после разрешения на выпуск и проверьте js/app.js + sw.js."
        )
    return f"ok: выпуск v{old} → v{new}, кэш world-v{new}"


def main():
    if len(sys.argv) != 3:
        print("usage: python3 tests/release_gate.py BASE_SHA MERGE_SHA", file=sys.stderr)
        return 2
    try:
        print(check(sys.argv[1], sys.argv[2]))
    except (GateError, subprocess.CalledProcessError, OSError) as exc:
        print(f"::error::{exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
