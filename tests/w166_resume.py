import sys
from pathlib import Path
part=sys.argv[1]
path=Path('tests/ui_flicker.py' if part.startswith('flicker') else 'tests/ui_pins_style.py').resolve()
src=path.read_text()
if part.startswith('flicker'):
    mark='async def main():'
    assert src.count(mark)==1
    k=int(part.removeprefix('flicker-'))
    src=src.replace(mark,f"SKINS = [s for s in SKINS if s[0] == 'b']\nVIEWS = [v for v in VIEWS if v[0] == {k}]\nassert len(SKINS) == len(VIEWS) == 1\n\n"+mark)
else:
    a=src.index('    ctx, pg, errs = await page(b, \'flag\')',src.index('async def run(p):'))
    p9=src.index('    # ——— 9) v344 (приёмка')
    p10=src.index('    # ——— 10) W-188')
    p10b=src.index('    # 10б) «Булавка»')
    end=src.index("    chk('ошибок страницы и консоли нет'")
    lo,hi={'pins-9':(p9,p10),'pins-10ac':(p10,p10b),'pins-10b':(p10b,end)}[part]
    src=src[:a]+'    e1 = []\n'+src[lo:hi]+src[end:]
print('W-166 partial resume, original checks and thresholds:',part,flush=True)
code=compile(src,str(path),'exec')
if '--compile-only' not in sys.argv:
    sys.path.insert(0,str(path.parent))
    exec(code,{'__file__':str(path),'__name__':'__main__'})
