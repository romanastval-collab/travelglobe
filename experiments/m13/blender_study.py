"""Offline Blender reference geometry: identical 17 sections, no extra topology.
Run with Blender 4.x -b --factory-startup --python blender_study.py -- /tmp/output.json
Not the Blender MCP live addon and not app rendering.
"""
import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def ribbon(name,exponent):
    # Same analytical curve, comparable to a projected comet trace; not app trajectory.
    pts=[Vector((4*j/16, .6*math.sin(math.pi*j/16),0)) for j in range(17)]
    verts=[];widths=[]
    for j,p in enumerate(pts):
        tangent=pts[min(16,j+1)]-pts[max(0,j-1)]
        normal=Vector((-tangent.y,tangent.x,0)).normalized()
        w=.61*(1-j/16)**exponent;widths.append(w)
        verts.extend([tuple(p+w*normal),tuple(p-w*normal)])
    faces=[(2*j,2*j+1,2*j+3,2*j+2) for j in range(16)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    return dict(vertices=len(mesh.vertices),edges=len(mesh.edges),quads=len(mesh.polygons),head=widths[0],tail=widths[-1],middle=widths[8],monotone=all(a>=b for a,b in zip(widths,widths[1:])))
a=ribbon('M12k ribbon',1.48);b=ribbon('M13 ribbon',1.31)
# Model graph validates geometry budget, not physical GPU timing.
assert all(a[k]==b[k] for k in ('vertices','edges','quads','head','tail')) and b['monotone']
result={'blender':bpy.app.version_string,'method':'offline bpy mesh study (not live MCP)','A':a,'B':b,'sameTopology':True}
Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(result,indent=2));print(result,flush=True)
