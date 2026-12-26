"""Actual app A/B: keep current palette/lighting, compare 28px and 18px halo.
Test-only, no geometry, shader, pin, route or user data changes.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def render(source: str) -> str:
    s=source
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,a[:120]
        s=s.replace(a,b)
    rep("const lx = -0.69 / 0.9967, ly = -0.72 / 0.9967, s0 = 7, e0 = 2, RO = R + 28;", """const thin=window.__m3Halo==='thin';
    window.__m3HaloRendered=thin?'thin':'current';
    const lx = -0.69 / 0.9967, ly = -0.72 / 0.9967, s0 = thin?5:7, e0 = thin?1.5:2, RO = R + (thin?18:28);""")
    rep("for (const [t, al] of [[0, 0.45], [0.18, 0.26], [0.45, 0.1], [0.75, 0.03], [1, 0]]) g.addColorStop(t, rgba(HC, al));", """for (const [t, al] of (thin?[[0,0.42],[0.18,0.23],[0.45,0.08],[0.75,0.02],[1,0]]:[[0, 0.45], [0.18, 0.26], [0.45, 0.1], [0.75, 0.03], [1, 0]])) g.addColorStop(t, rgba(HC, al));""")
    rep("ctx.lineWidth = 0.75; ctx.strokeStyle = haloMask(ctx, cx, cy, 0.5, mix(HC, '#FFFFFF', 0.4));","ctx.lineWidth = thin?0.65:0.75; ctx.strokeStyle = haloMask(ctx, cx, cy, 0.5, mix(HC, '#FFFFFF', 0.4));")
    rep("this.stars && this.stars.length, PASS.skin].join('|');","this.stars && this.stars.length, PASS.skin, window.__m3Halo||'current'].join('|');")
    return s
if __name__=='__main__':
    out=ROOT/'.baseline-out'/'m3';out.mkdir(parents=True,exist_ok=True)
    (out/'globe-halo.js').write_text(render((ROOT/'js/globe.js').read_text()))
