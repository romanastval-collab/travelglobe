"""Generate the exact isolated early-ownership patch; no live app writes."""
import hashlib
import difflib
import sys
from pathlib import Path
SOURCE = "js/fields-early-m3.js"
BASE = "ffc48b7295aa1355531eead1794fe177dfa0bb0e88a925cb4f972b52edb53d0d"
def sha(b):
    return hashlib.sha256(b).hexdigest()
def fix(raw):
    if sha(raw) != BASE:
        raise ValueError("M12k original early loader drift")
    s = raw.decode("utf-8")
    a = "    if(claimed||disposed)return;disposed=true;"
    b = "    claimed=true;clearTimeout(timer);delete window.__m3Early;mark('claim');"
    if s.count(a) != 1 or s.count(b) != 1:
        raise ValueError("Unexpected ownership sites")
    s = s.replace(a, a+"\n    clearTimeout(timer);window.removeEventListener('pagehide',dispose);")
    s = s.replace(b, "    claimed=true;clearTimeout(timer);window.removeEventListener('pagehide',dispose);delete window.__m3Early;mark('claim');")
    return s.encode("utf-8")
if __name__ == "__main__":
    raw = (Path(sys.argv[1])/SOURCE).read_bytes()
    out = fix(raw)
    print("".join(difflib.unified_diff(raw.decode().splitlines(True),out.decode().splitlines(True),fromfile="a/"+SOURCE,tofile="b/"+SOURCE)),end="")
