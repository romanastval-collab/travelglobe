"""Actual restored MCP tools. Three.js only in a local reference scene; Chrome on actual preview.
Blender handshake + scene request, records failure rather than claiming success.
"""
import asyncio, os, sys, json, pathlib, shutil, threading, functools, http.server, re
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
base=pathlib.Path.home()/'.local/share/world-graphics-mcp';preview=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
reference=out/'reference';reference.mkdir(exist_ok=True)
for f in ['three.module.js','three.core.js']:
 if not (reference/f).exists():shutil.copyfile(base/'test-scene'/f,reference/f)
(reference/'index.html').write_text('''<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#040508}</style><script type=module>
import * as THREE from './three.module.js';
const scene=new THREE.Scene();scene.name='M13_reference_not_app';
const camera=new THREE.PerspectiveCamera(42,1.8,.1,100);camera.position.z=6.4;
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(800,445);document.body.append(renderer.domElement);
for(const [x,skin] of [[-1.42,0x308edf],[1.42,0x8c93a2]]){
 const globe=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.MeshStandardMaterial({color:skin,roughness:.83,metalness:0}));globe.name=x<0?'Blue approved hue':'Graphite approved hue';globe.position.x=x;scene.add(globe);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new THREE.Color(skin)}},vertexShader:'varying vec3 n; varying vec3 v; void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float t=clamp(abs(dot(normalize(n),normalize(v))),0.,1.);float a=.46*(.79*exp(-8.6*t)+.21*exp(-2.15*t))*(1.-t*t);gl_FragColor=vec4(tint,a);}'});
 const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.075,48,32),material);atmosphere.position.x=x;atmosphere.name='Seven-stop falloff study (continuous analytical reference)';scene.add(atmosphere);
}
const sun=new THREE.DirectionalLight(0xffffff,3);sun.name='Fixed upper-left light';sun.position.set(-3,4,5);scene.add(sun,new THREE.AmbientLight(0xffffff,.45));
if(window.__THREE_DEVTOOLS__)for(const obj of [scene,camera,renderer])window.__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent('observe',{detail:obj}));
renderer.setAnimationLoop(()=>renderer.render(scene,camera));window.m13Reference=()=>({meshes:scene.children.filter(o=>o.isMesh).length,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});
</script>''')
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def serve(path):
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(path)));threading.Thread(target=s.serve_forever,daemon=True).start();return s
ref=serve(reference);app=serve(preview)
# Keep exact tested M12k opt-ins; no unselected M12l.
import ast
Q=next(ast.literal_eval(n.value) for n in ast.parse((pathlib.Path(__file__).parent/'visual_probe.py').read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id=='Q')
env=dict(os.environ);node=shutil.which('node')
three=StdioServerParameters(command=node,args=['--require',str(base/'loopback.cjs'),str(base/'npm/node_modules/threejs-devtools-mcp/dist/index.js')],env={**env,'BROWSER':'none','DEV_PORT':str(ref.server_port),'BRIDGE_PORT':'19323','THREEJS_DEVTOOLS_NO_OVERLAY':'1'},cwd=str(base))
chrome=StdioServerParameters(command=node,args=[str(base/'npm/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--executablePath=/tmp/chromium','--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader'],env={**env,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'},cwd=str(base))
blender=StdioServerParameters(command=str(base/'blender-venv/bin/mcp-for-blender'),env={**env,'DISABLE_TELEMETRY':'true','BLENDERMCP_NO_UPDATE_CHECK':'1'},cwd=str(base))
R={}
def save(): (out/'mcp-results.json').write_text(json.dumps(R,indent=2))
async def call(session,key,name,args):
 r=await session.call_tool(name,args);R[key]={'tool':name,'error':bool(r.isError),'text':[getattr(x,'text','') for x in r.content]};save();print(key,str(R[key])[:350],flush=True);return r
def page_id(result):
 text=' '.join(getattr(x,'text','') for x in result.content);return int(re.search(r'(?m)^\s*(\d+):[^\n]*\[selected\]',text).group(1))
async def btest():
 try:
  async with asyncio.timeout(20):
   async with stdio_client(blender) as (r,w):
    async with ClientSession(r,w) as c:
     i=await c.initialize();R['blender-handshake']={'server':i.serverInfo.name,'tools':len((await c.list_tools()).tools)};save()
     await call(c,'blender-scene','get_scene_info',{})
 except Exception as e:R['blender-error']=str(e);save()
async def main():
 await btest()
 try:
  async with asyncio.timeout(100):
   async with stdio_client(three) as (tr,tw),stdio_client(chrome) as (cr,cw):
    async with ClientSession(tr,tw) as t,ClientSession(cr,cw) as c:
     await t.initialize();await c.initialize()
     page=await call(c,'chrome-reference-page','new_page',{'url':'http://127.0.0.1:19323/'})
     for _ in range(6):
      r=await call(t,'three-bridge','bridge_status',{})
      if 'Bridge: connected' in str(r.content):break
      await asyncio.sleep(.8)
     await call(t,'three-scene','scene_tree',{})
     await call(c,'chrome-reference-stats','evaluate_script',{'pageId':page_id(page),'function':'()=>window.m13Reference?.()'})
     page=await call(c,'chrome-app-page','new_page',{'url':f'http://127.0.0.1:{app.server_port}/'+Q+'&m13visual=1'})
     await call(c,'chrome-app','evaluate_script',{'pageId':page_id(page),'function':"""async()=>{for(let i=0;i<80;i++){const f=window._fields;if(f?.ready&&f.tHL&&!document.querySelector('#splash'))return {ready:f.ready,relief:!!f.tHL,full:f.m12kReceipt?.full,gl:f.gl.getError(),sky:window.__m4SkyProbe?.state(),m13:location.search.includes('m13visual=1')};await new Promise(r=>setTimeout(r,250))}return {ready:false,href:location.href}}"""})
 except Exception as e:R['mcp-error']=repr(e);save()
try:asyncio.run(main())
finally:ref.shutdown();app.shutdown()
