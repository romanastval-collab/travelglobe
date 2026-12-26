"""M5 instrument startup and lazily initialize the disabled satellite renderer.
Applied only to the separate M4 experimental overlay.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def instrument(s):
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,a[:120]
        s=s.replace(a,b)
    # Strictly bound profiling marks around synchronous init, including
    # actual hidden satellite constructor and initial mask generation.
    for name,a in [
        ('globe',"  { const c0 = introHub() || NO_HUB;"),
        ('rings',"  globe.lo = prepareRings(lo);"),
        ('pass',"  applyPass();\n  globe.detail = new Detail();"),
        ('earth',"  setupEarth();\n  setupSheet();"),
        ('sheet',"  setupSheet();\n  layout();"),
        ('layout',"  layout();\n  syncGlobe();"),
        ('sync',"  syncGlobe();\n  setupGestures();"),
        ('gestures',"  setupGestures();\n  setupPages();"),
        ('pages',"  setupPages();\n  setupFlagHold();"),
        ('flags',"  setupFlagHold();\n  renderSheet();"),
        ('render-sheet',"  renderSheet();\n  store.onChange"),
        ('debug',"  window._dbg = { globe, store, orbitPlan"),
        ('loop',"  setSheetY(0);           // на заставке"),
        ('intro-call',"  const introP = runIntro().catch")
    ]:
        rep(a,f"  MARK('m5-{name}');\n"+a)
    rep("  window.worldUp?.();","  MARK('m5-worldup');\n  window.worldUp?.();")
    rep("  const src = globe.hi || globe.lo;\n  const key = store.all.map", "  const m5MaskT=performance.now();\n  const src = globe.hi || globe.lo;\n  const key = store.all.map")
    rep("  earth.setMask(maskCanvas);\n  globe.dirty = true;", "  earth.setMask(maskCanvas);\n  window.__m5MaskMs=(window.__m5MaskMs||[]).concat(performance.now()-m5MaskT);\n  globe.dirty = true;")
    return s

def app(s):
    """No satellite context unless one is actually requested.
    Keep the existing snapshot path (including exact country mask) available.
    """
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,a[:120]
        s=s.replace(a,b)
    rep("const MAP_MODES_ON = false;\nfunction setupEarth() {", """const MAP_MODES_ON = false;
let m5EarthInitTried=false;
function m5EnsureEarth(){
  if(earth?.ok)return earth;
  if(m5EarthInitTried)return null;
  m5EarthInitTried=true;
  const t=performance.now();
  try { earth = new Earth($('#earth')); } catch(e) { console.warn('webgl',e);earthErr=String(e&&e.message||e).slice(0,120);earth=null; }
  if(!earth||!earth.ok){earth=null;return null;}
  earth.onchange=onEarthChange;
  // Disabled satellite modes are still available to the existing share
  // snapshot. Keep the canvas tiny until a card draws into it.
  if(!MAP_MODES_ON){
    earth.mode='scheme';earth.light=isLight();earth.baked=bakedURL();
    performance.mark('w-m5-earth-created');
  }
  window.__m5EarthInitMs=performance.now()-t;
  return earth;
}
function setupEarth() {""")
    rep("  try { earth = new Earth($('#earth')); } catch (e) { console.warn('webgl', e); earthErr = String(e && e.message || e).slice(0, 120); earth = null; }\n  if (!earth || !earth.ok) { earth = null; mode = 'scheme'; }\n  if (earth) earth.onchange = onEarthChange;",
        "  if(MAP_MODES_ON)m5EnsureEarth();\n  if (!earth || !earth.ok) { earth = null; mode = 'scheme'; }")
    rep("if (earth) { earth.draw(g); g.textured = earth.active ? earth.drawMode : false; } pickPlaceCard();", "if (earth) { earth.draw(g); g.textured = earth.active ? earth.drawMode : false; } else g.textured=false; pickPlaceCard();")
    # Explicitly keep mask fresh on first on-demand card, not just first
    # initialization; baseline uses exactly the same drawMask/camera path.
    rep("async function earthSnapshot() {\n  try {\n    if (!earth || !earth.ok) return null;",
        """async function earthSnapshot() {
  try {
    if(!earth && !MAP_MODES_ON)m5EnsureEarth();
    if (!earth || !earth.ok) return null;
    if(!MAP_MODES_ON)drawMask();""")
    # The original profile fallback is keyed to the invisible satellite
    # context. On the active Fields-only renderer, check Fields capability.
    rep("!earth || !earth.ok ? h('div',{class:'note prof-foot',style:'text-align:center'},'Глобус показан схематично') : null,",
        "((MAP_MODES_ON && (!earth || !earth.ok)) || (!MAP_MODES_ON && !fields().ok)) ? h('div',{class:'note prof-foot',style:'text-align:center'},'Глобус показан схематично') : null,")
    return s

def expose_card_probe(s):
    # Test-only function, never included in the exported preview; compare
    # actual snapshot RGBA from the existing card renderer.
    a="  window._dbg = { globe, store, orbitPlan"
    assert s.count(a)==1
    return s.replace(a,"  window.__m5CardSnapshot=earthSnapshot;\n"+a)
