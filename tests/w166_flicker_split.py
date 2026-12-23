"""Run each original flicker view in its own browser so slow CPU cannot time out the full sequence."""
import sys
from pathlib import Path
part=sys.argv[1]
assert part in {"flicker-g-6","flicker-g-12","flicker-b-6","flicker-b-12"}
_,skin,k=part.split("-"); k=int(k)
path=Path(__file__).with_name("ui_flicker.py").resolve()
src=path.read_text()
mark="async def main():"
assert src.count(mark)==1
src=src.replace(mark,f"SKINS = [s for s in SKINS if s[0] == {skin!r}]\nVIEWS = [v for v in VIEWS if v[0] == {k}]\nassert len(SKINS) == len(VIEWS) == 1\n\n"+mark)
sys.argv=[str(path)]
sys.path.insert(0,str(path.parent))
print("W-166 unchanged assertions:",part,flush=True)
exec(compile(src,str(path),"exec"),{"__file__":str(path),"__name__":"__main__"})
