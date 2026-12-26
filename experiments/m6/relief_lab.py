"""Reference material lab using the app's original Alps height and hillshade.
Three.js scene is intentionally separate from raw WebGL Travel Lights.
A/B visual study, not a production renderer or device benchmark.
"""
import asyncio, json, os, re, shutil, pathlib, tempfile, functools, http.server, threading
from PIL import Image
import numpy as np
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
HOME=pathlib.Path(os.getenv('GRAPHICS_MCP_HOME',str(pathlib.Path.home()/'.local/share/world-graphics-mcp')));NPM=HOME/'npm/node_modules';NODE=shutil.which('node')
# The exact app asset encodes top-half hillshade and bottom-half height /4600 m.
a=Image.open(ROOT/'img/pk/alps.webp');n=129
height=np.array(a.crop((0,1024,1024,2048)).resize((n,n),Image.Resampling.BOX))[:,:,0]
shade=np.array(a.crop((0,0,1024,1024)).resize((n,n),Image.Resampling.BOX))[:,:,0]
DATA={'n':n,'height':height.ravel().tolist(),'shade':shade.ravel().tolist(),'hmax':4600,'asset':'img/pk/alps.webp'}
HTML='''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#0b0e16;color:#edf0f7;font:14px system-ui}header{position:absolute;top:14px;left:22px;right:22px;display:flex;justify-content:space-between}canvas{display:block}footer{position:absolute;bottom:15px;left:22px;color:#aab3c4}</style></head><body><header><span>Альпы · исходный мягкий материал</span><span>Альпы · более читаемые склоны</span></header><footer>Референс. Реальный атлас высот приложения; не итоговый вид глобуса.</footer><script type="module">
import * as THREE from './three.module.js';
const d=await (await fetch('terrain.json')).json();const n=d.n;
const scene=new THREE.Scene();scene.name='TravelLightsAlpsReference';scene.background=new THREE.Color(0x0b0e16);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;document.body.append(renderer.domElement);
const camera=new THREE.OrthographicCamera(-4,4,4*innerHeight/innerWidth,-4*innerHeight/innerWidth,.1,100);camera.position.set(0,7,10);camera.lookAt(0,0,0);camera.name='MatchedCamera';
const sun=new THREE.DirectionalLight(0xfff3e7,2.4);sun.position.set(-5,8,2);sun.name='NorthWestKey';scene.add(sun);const fill=new THREE.HemisphereLight(0xc8ddff,0x353544,1.3);fill.name='SkyFill';scene.add(fill);
for(let v=0;v<2;v++){
 const geom=new THREE.PlaneGeometry(3.55,3.55,n-1,n-1);geom.rotateX(-Math.PI/2);const pos=geom.attributes.position,colors=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const h=d.height[i]/255*d.hmax,shade=d.shade[i]/255, snow=THREE.MathUtils.smoothstep(h,2550,3250),color=new THREE.Color(0x635d5b).lerp(new THREE.Color(0xc6d4e5),snow);
  pos.setY(i,h/4600*.72);const k=v?1+(shade-.5)*(.23+.17*snow):1+(shade-.5)*.11;color.multiplyScalar(k);color.toArray(colors,3*i);
 }
 geom.setAttribute('color',new THREE.BufferAttribute(colors,3));geom.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0});material.name=v?'ExistingSlopeContrast':'SoftReference';const mesh=new THREE.Mesh(geom,material);mesh.name=v?'AlpsContrastCandidate':'AlpsSoftReference';mesh.position.x=v?1.88:-1.88;scene.add(mesh);
}
if(window.__THREE_DEVTOOLS__)for(const obj of [scene,camera,renderer])window.__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent('observe',{detail:obj}));
window.lab={vertices:2*n*n,triangles:4*(n-1)*(n-1),asset:d.asset,grid:n,hmax:d.hmax};renderer.setAnimationLoop(()=>renderer.render(scene,camera));
</script></body></html>'''
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
async def main():
 with tempfile.TemporaryDirectory(prefix='m6-alps-lab-') as temp:
  temp=pathlib.Path(temp);(temp/'index.html').write_text(HTML);(temp/'terrain.json').write_text(json.dumps(DATA));
  for n in ('three.module.js','three.core.js'):shutil.copyfile(NPM/'three/build'/n,temp/n)
  guard=temp/'loopback.cjs';guard.write_text("const net=require('node:net');const listen=net.Server.prototype.listen;net.Server.prototype.listen=function(...a){if(typeof a[0]==='number'&&(a.length===1||typeof a[1]==='function'))a.splice(1,0,'127.0.0.1');return listen.apply(this,a)};")
  server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(temp)));threading.Thread(target=server.serve_forever,daemon=True).start();port=server.server_port
  three=StdioServerParameters(command=NODE,args=['--require',str(guard),str(NPM/'threejs-devtools-mcp/dist/index.js')],env={**os.environ,'BROWSER':'none','DEV_PORT':str(port),'BRIDGE_PORT':'19322','THREEJS_DEVTOOLS_NO_OVERLAY':'1'},cwd=str(HOME))
  chrome=StdioServerParameters(command=NODE,args=[str(NPM/'chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--executablePath='+os.environ.get('CHROME_PATH','/tmp/chromium'),'--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader'],env={**os.environ,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'},cwd=str(HOME))
  def txt(x):return '\n'.join(getattr(v,'text','') for v in x.content if v.type=='text')
  report={'asset':DATA['asset'],'grid':DATA['n'],'heightEncoding':'lower half byte / 255 × 4600 m; area averaged; top half is hillshade'}
  try:
   with open(OUT/'relief-three.log','w') as tlog,open(OUT/'relief-chrome.log','w') as clog:
    async with stdio_client(three,errlog=tlog) as (tr,tw),stdio_client(chrome,errlog=clog) as (cr,cw):
     async with ClientSession(tr,tw) as t,ClientSession(cr,cw) as c:
      await t.initialize();await c.initialize();report['threeTools']=len((await t.list_tools()).tools)
      async def cc(name,args):
       v=await c.call_tool(name,args);assert not v.isError,txt(v);return txt(v)
      p=await cc('new_page',{'url':'http://127.0.0.1:19322/','isolatedContext':'M6ReliefLab'});ids=re.findall(r'(?m)^\s*(\d+):\s+http://127.0.0.1:19322/.*?\[selected\]',p)
      if not ids:ids=re.findall(r'(?m)^\s*(\d+):\s+http://127.0.0.1:19322/.*?\[selected\]',await cc('list_pages',{}))
      assert ids,p;pid=int(ids[-1]);await cc('emulate',{'pageId':pid,'viewport':'1100x680x1'});await cc('navigate_page',{'pageId':pid,'type':'reload','timeout':60000})
      connected=False
      for _ in range(10):
       r=await t.call_tool('bridge_status',{});report['bridge']=txt(r)
       if 'Bridge: connected' in report['bridge']:connected=True;break
       await asyncio.sleep(.8)
      assert connected,report['bridge']
      r=await t.call_tool('scene_tree',{});report['scene']=txt(r);assert not r.isError and 'AlpsContrastCandidate' in report['scene'] and 'AlpsSoftReference' in report['scene'],report['scene']
      r=await cc('evaluate_script',{'pageId':pid,'function':'()=>window.lab','waitForStableDom':False});report['browser']=r
      await cc('take_screenshot',{'pageId':pid,'format':'png','filePath':'/tmp/world-m6-relief-lab.png'});shutil.copyfile('/tmp/world-m6-relief-lab.png',OUT/'relief-lab.png')
      print('THREE LAB PASS',report['threeTools'],report['scene'][:800],flush=True)
   (OUT/'relief-lab-results.json').write_text(json.dumps(report,indent=2))
  finally:server.shutdown()
if __name__=='__main__':asyncio.run(main())
