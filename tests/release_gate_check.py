#!/usr/bin/env python3
"""W-202: offline regression tests in temporary Git repos; no network/browser."""
from pathlib import Path
import os
import subprocess
import sys
import tempfile
import unittest

GATE = Path(__file__).with_name("release_gate.py").resolve()
RELEASE = GATE.parent.parent / "release.sh"


class ReleaseGateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "W202")
        self.git("config", "user.email", "w202@example.invalid")
        self.git("config", "commit.gpgSign", "false")
        self.write_pair("375", "375")
        self.put("css/app.css", "body {}\n")
        self.put("README.md", "docs\n")
        self.put("data/catalog.json", "[]\n")
        self.base = self.save("v375")
        self.git("switch", "-q", "-c", "night/test")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, text=True).strip()

    def put(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value, encoding="utf-8")

    def write_pair(self, app, sw):
        self.put("js/app.js", f"const VERSION = '{app}'; // current\n// VERSION = '374';\n")
        self.put("sw.js", f"const VERSION = 'world-v{sw}';\n" + "// service worker\n" * 50)

    def save(self, msg):
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", msg)
        return self.git("rev-parse", "HEAD")

    def candidate(self):
        # Reproduce GitHub's synthetic merge result with main as first parent.
        self.save("night work")
        self.git("switch", "-q", "--detach", self.base)
        self.git("merge", "-q", "--no-ff", "--no-edit", "night/test")
        return self.git("rev-parse", "HEAD")

    def run_gate(self, expected, message, base=None, head=None):
        head = head or self.candidate()
        result = subprocess.run(
            [sys.executable, str(GATE), base or self.base, head],
            cwd=self.root, text=True, capture_output=True,
        )
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        self.assertIn(message, result.stdout + result.stderr)

    def test_night_code_same_version(self):
        self.put("css/app.css", "body {color:red}\n")
        self.run_gate(1, "не больше")

    def test_night_code_older_version(self):
        self.write_pair("365", "365")
        self.run_gate(1, "не больше")

    def test_release_both_bumped(self):
        self.put("css/app.css", "body {color:red}\n")
        self.write_pair("376", "376")
        self.run_gate(0, "world-v376")

    def test_existing_release_sh_then_gate(self):
        # The real release.sh must keep working, not just hand-edited fixtures.
        self.put("release.sh", RELEASE.read_text(encoding="utf-8"))
        self.git("update-ref", "refs/remotes/origin/main", self.base)
        self.put("css/app.css", "body {color:red}\n")
        env = dict(os.environ, RELEASE_NOFETCH="1")
        release = subprocess.run(
            ["sh", "release.sh", "-m", "W-202 fixture"], cwd=self.root,
            env=env, text=True, capture_output=True,
        )
        self.assertEqual(release.returncode, 0, release.stdout + release.stderr)
        self.assertEqual(release.stdout.strip(), "376")
        verify = subprocess.run(
            ["sh", "release.sh", "--check"], cwd=self.root,
            env=env, text=True, capture_output=True,
        )
        self.assertEqual(verify.returncode, 0, verify.stdout + verify.stderr)
        self.run_gate(0, "world-v376")

    def test_release_skip_reserved_numbers(self):
        self.write_pair("380", "380")
        self.run_gate(0, "world-v380")

    def test_only_app_bumped(self):
        self.write_pair("376", "375")
        self.run_gate(1, "не совпадает")

    def test_only_sw_bumped(self):
        self.write_pair("375", "376")
        self.run_gate(1, "не совпадает")

    def test_both_rolled_back(self):
        self.write_pair("374", "374")
        self.run_gate(1, "не больше")

    def test_docs_ci_tests_tools_only(self):
        for path in ("README.md", "DESIGN.md", "check.sh", ".github/workflows/work-check.yml",
                     "tests/regression.py", "tools/geo/example.py"):
            self.put(path, "# test\n")
        self.run_gate(0, "номер выпуска не нужен")

    def test_docs_and_runtime_mixed(self):
        self.put("README.md", "new docs\n")
        self.put("data/catalog.json", "[1]\n")
        self.run_gate(1, "не больше")

    def test_removed_runtime(self):
        (self.root / "css/app.css").unlink()
        self.run_gate(1, "не больше")

    def test_rename_runtime_to_ignored_path(self):
        (self.root / "tests").mkdir()
        self.git("mv", "css/app.css", "tests/app.css")
        self.run_gate(1, "не больше")

    def test_sw_code_changed_without_cache_bump(self):
        with (self.root / "sw.js").open("a") as out:
            out.write("// changed service worker\n")
        self.run_gate(1, "не больше")

    def test_missing_app_version(self):
        self.put("js/app.js", "// VERSION = '376';\n")
        self.run_gate(1, "js/app.js")

    def test_missing_sw_version(self):
        self.put("sw.js", "// VERSION = 'world-v376';\n")
        self.run_gate(1, "sw.js")

    def test_duplicate_version(self):
        self.put("js/app.js", "const VERSION = '376';\nconst VERSION = '377';\n")
        self.run_gate(1, "ровно одна")

    def test_invalid_leading_zero(self):
        self.write_pair("0376", "0376")
        self.run_gate(1, "корректная строка")

    def test_invalid_too_long(self):
        self.write_pair("1000000", "1000000")
        self.run_gate(1, "корректная строка")

    def test_stale_merge_result(self):
        self.write_pair("376", "376")
        head = self.candidate()
        self.git("switch", "-q", "main")
        self.write_pair("376", "376")
        fresh = self.save("v376 another release")
        self.run_gate(1, "main изменился", base=fresh, head=head)

    def test_fresh_merge_result_same_number_as_new_main(self):
        self.git("switch", "-q", "main")
        self.write_pair("376", "376")
        self.base = self.save("v376 another release")
        self.git("switch", "-q", "night/test")
        self.git("merge", "-q", "--ff-only", "main")
        self.put("css/app.css", "body {color:red}\n")
        self.run_gate(1, "не больше")

    def test_unknown_base_fails_closed(self):
        self.run_gate(1, "::error::", base="not-a-commit")

    def test_filename_with_newline_cannot_hide_runtime(self):
        self.put("css/new\nREADME.md", "runtime\n")
        self.run_gate(1, "не больше")


if __name__ == "__main__":
    unittest.main(verbosity=2)
