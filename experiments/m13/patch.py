"""Six independently opt-in M13 candidates; no extra hot-path raster passes."""
def replace(s,a,b,n=1):
    assert s.count(a)==n,(a[:120],s.count(a),n)
    return s.replace(a,b)
def globe(s):
    s=replace(s,'let m10HaloStops=null;',"""let m10HaloStops=null;
const M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;
const m13Flag=k=>M13_GLOBE_Q?.get(k)==='1'||M13_GLOBE_Q?.get('m13visual')==='1';
const M13_GLOBE=m13Flag('m13globe'), M13_MODES=m13Flag('m13modes'), M13_ROUTES=m13Flag('m13routes');
// Only existing skin tokens; cache seven final CSS colors per skin, not per frame.
const m13HaloCache=new Map();
function m13HaloColors(hc){
  let row=m13HaloCache.get(hc);if(row)return row;
  const skin=hc==='#8C93A2'&&M13_MODES;
  row=[0,.08,.2,.4,.65,.82,1].map(t=>[t,rgba(mix(hc,'#D6E4FF',(skin?.16:.23)*Math.exp(-12*t)),.46*(.79*Math.exp(-8.6*t)+.21*Math.exp(-2.15*t))*(1-t*t))]);
  m13HaloCache.set(hc,row);return row;
}""")
    s=replace(s,"for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));","if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));")
    s=replace(s,"const sk = PSL ? (onLight ? '#EAF1FA' : 'rgba(4,5,8,0.7)') : G.labelHalo;","const sk = PSL ? (onLight ? '#EAF1FA' : M13_ROUTES ? 'rgba(4,5,8,0.82)' : 'rgba(4,5,8,0.7)') : G.labelHalo;")
    return s
def sky(s):
    s=replace(s,' let dWidths=null;',""" let dWidths=null;
 const m13q=new URLSearchParams(location.search),m13All=m13q.get('m13visual')==='1';
 const m13Sky=m13All||m13q.get('m13sky')==='1',m13Comets=m13All||m13q.get('m13comets')==='1';
 // Immutable curve, same five stops and same 17 ribbon samples.
 const m13CometStops=[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]];""")
    s=replace(s,'d?.14+.37*p*p:.16+.41*p*p','d?(m13Sky?.12+.43*p*p:.14+.37*p*p):.16+.41*p*p')
    s=replace(s,'.61*Math.pow(1-j/16,1.48)','.61*Math.pow(1-j/16,m13Comets?1.31:1.48)')
    s=replace(s,'d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:','d?(m13Comets?m13CometStops:[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]):')
    return s
def app(s):
    where='function strokeArc(ctx, xy, color, alpha, { endDot = false, dash = false, w = 2 } = {}) {'
    s=replace(s,where,"""// M13: independent route and map-mode candidates; no change to style widths or geometry.
const m13RouteQ=new URLSearchParams(location.search),m13RouteAll=m13RouteQ.get('m13visual')==='1';
const M13_ROUTE=m13RouteAll||m13RouteQ.get('m13routes')==='1',M13_MAP=m13RouteAll||m13RouteQ.get('m13modes')==='1';
"""+where)
    # Map seam and non-seam use the same mid-stop when the map flag is enabled.
    s=replace(s,'[0.6, [205, 185, 255, 0.45]]','[0.6, [205, 185, 255, M13_MAP ? 0.52 : 0.45]]')
    s=replace(s,"lg.addColorStop(0.6, 'rgba(205,185,255,0.45)')","lg.addColorStop(0.6, (globe.mapMode ? M13_MAP : M13_ROUTE) ? 'rgba(205,185,255,0.52)' : 'rgba(205,185,255,0.45)')")
    return s
def still(s):
    return replace(s,"document.documentElement.classList.add('still388');","if(q.get('m13visual')==='1'||q.get('m13splash')==='1')document.documentElement.classList.add('m13-splash');\n  document.documentElement.classList.add('still388');")
def css(s):
    return s+"""
/* M13: existing opacity animations only; identical duration, delay and layers. */
html.still388.m13-splash #splash::before {animation-timing-function:cubic-bezier(.36,0,.24,1)}
html.still388.m13-splash #splash .wm,html.still388.m13-splash body .lights {animation-timing-function:cubic-bezier(.4,0,.2,1)}
"""
FILES={'js/globe.js':globe,'js/sky401.js':sky,'js/app.js':app,'js/still396.js':still,'css/still388.css':css}
