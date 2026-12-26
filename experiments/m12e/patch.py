"""M12e: exact card/globe core extraction and demand-only share renderers.
Source moved verbatim apart from exports/imports. Records remain synchronous.
No runtime or user data change outside the isolated preview.
"""
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b)
def take(s,start,end):
    assert s.count(start)==1 and s.count(end)==1,(start,end)
    a=s.index(start);b=s.index(end,a);return s[:a]+s[b:],s[a:b]
def cards(s):
    parts=[]
    # Move shared dimensions and cityDot wrapper, leaving the other wrapper and imports untouched.
    s=rep(s,"const cityDot = (...a) => inBrand(() => cityDot0(...a)), placeDrop = (...a) => inBrand(() => placeDrop0(...a));","const placeDrop = (...a) => inBrand(() => placeDrop0(...a));")
    parts.append("export const cityDot = (...a) => inBrand(() => cityDot0(...a));\n")
    size="const PW = 1000, PH = 1520, PRAD = 56, PEX = PH - 1400;"
    s=rep(s,size,"");parts.append("export "+size+"\n")
    free="export const freeCanvas = (...cs) => { for (const c of cs) if (c && 'width' in c) { try { c.width = c.height = 0; } catch { } } };"
    s=rep(s,free,"");parts.append(free+"\n")
    # These unchanged constants and seven drawing helpers are used by passports and records.
    s,tmp=take(s,"const D2 = Math.PI / 180;","const HERO = 180;")
    parts.append(tmp.replace("const ","export const ",3))
    s,tmp=take(s,"const PGR = 575, PGX = 500, PGY = 710 + PEX * 0.55;","// флаги сеткой с центровкой")
    parts.append(tmp.replace("const PGR","export const PGR",1))
    s,tmp=take(s,"function viewAt(lon0, lat0) {","// фото профиля в неоновом круге")
    for name in ["viewAt","arcPts","gratPath","passHalo","passGlobe","passRoutes"]:
        tmp=rep(tmp,"function "+name+"(","export function "+name+"(")
    tmp=rep(tmp,"const arcGeo =","export const arcGeo =")
    parts.append(tmp)
    a=s.index("export function drawRecordGlobe(canvas,store,rings,point,acc) {")
    assert s[a:].rstrip().endswith('}')
    parts.append(s[a:]);s=s[:a]
    imports="import { PW, PH, PRAD, PEX, D2, MAPT, ownFill, ownEdge, PGR, PGX, PGY, viewAt, arcGeo, arcPts, gratPath, passHalo, passGlobe, passRoutes, cityDot, freeCanvas } from './cards-core.js';\nexport { drawRecordGlobe, freeCanvas } from './cards-core.js';\n"
    s=rep(s,"import { flag, allYears, firstYear, plural, CONTINENTS, isTransit } from './store.js';","import { flag, allYears, firstYear, plural, CONTINENTS, isTransit } from './store.js';\n"+imports)
    core="// Extracted shared card/record drawing functions; original algorithms unchanged.\nimport { Globe, toVec, cityDot as cityDot0, inBrand } from './globe.js';\nimport { rgba as trgba } from './theme.js';\n"+"\n".join(parts)
    return s,core
def app(s):
    s=rep(s,"import { drawRecordGlobe, passportCard, countryCard, cityCard, tipsCard, freeCanvas, yearCard } from './cards.js';","""import { drawRecordGlobe, freeCanvas } from './cards-core.js';
// Share operations already return Promises and display the original loading UI.
// Do not delay synchronous records rendering or execute sharing code at startup.
let m12eCardsPromise;
function m12eCards(){
  if(!m12eCardsPromise){
    performance.mark('w-m12e-cards-request');
    m12eCardsPromise=import('./cards.js').then(m=>{performance.mark('w-m12e-cards-ready');return m;}).catch(e=>{m12eCardsPromise=null;throw e;});
  }
  return m12eCardsPromise;
}
const passportCard=(...args)=>m12eCards().then(m=>m.passportCard(...args));
const countryCard=(...args)=>m12eCards().then(m=>m.countryCard(...args));
const cityCard=(...args)=>m12eCards().then(m=>m.cityCard(...args));
const tipsCard=(...args)=>m12eCards().then(m=>m.tipsCard(...args));
const yearCard=(...args)=>m12eCards().then(m=>m.yearCard(...args));""")
    return s
def index(s):
    return rep(s,'<link rel="modulepreload" href="js/cards.js">','<link rel="modulepreload" href="js/cards-core.js">')
def sw(s):
    # Cache the lazy module too: offline first share must work after install.
    return rep(s,"'js/store.js', 'js/cards.js',","'js/store.js', 'js/cards-core.js', 'js/cards.js',")
