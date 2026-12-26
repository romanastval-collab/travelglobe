"""Blender background audit of the same sampled Alps terrain (no live MCP).
Run with Blender -b --python ... -- terrain.json output.json.
Mesh is in approximate local metres, no artificial vertical exaggeration.
"""
import bpy,sys,json,math,statistics
from pathlib import Path
src,out=sys.argv[sys.argv.index('--')+1:]
d=json.loads(Path(src).read_text());n=d['n'];h=d['height'];hmax=d['hmax'];width=1.28*111195*math.cos(math.radians(45.98));depth=1.28*111195
verts=[((i/(n-1)-.5)*width,(.5-j/(n-1))*depth,h[j*n+i]/255*hmax) for j in range(n) for i in range(n)]
faces=[(j*n+i,(j+1)*n+i,(j+1)*n+i+1,j*n+i+1) for j in range(n-1) for i in range(n-1)]
bpy.ops.wm.read_factory_settings(use_empty=True);mesh=bpy.data.meshes.new('AlpsOriginalHeight');mesh.from_pydata(verts,[],faces);mesh.update();obj=bpy.data.objects.new('AlpsOriginalHeight',mesh);bpy.context.collection.objects.link(obj)
slopes=sorted(math.degrees(math.acos(max(-1,min(1,p.normal.z)))) for p in mesh.polygons)
assert len(mesh.vertices)==n*n and len(mesh.polygons)==(n-1)**2 and all(math.isfinite(x) for x in slopes) and max(slopes)<90
result={'asset':d['asset'],'grid':n,'vertices':len(mesh.vertices),'quads':len(mesh.polygons),'extent_m':[round(width),round(depth)],'height_range_m':[round(min(v[2] for v in verts)),round(max(v[2] for v in verts))],'slope_degrees':{'median':round(statistics.median(slopes),2),'p95':round(slopes[int(len(slopes)*.95)],2),'max':round(max(slopes),2)},'mode':'Blender CLI background; not live MCP. Sampling reduces slopes; no device-performance claim.'};Path(out).write_text(json.dumps(result,indent=2));print(json.dumps(result))
