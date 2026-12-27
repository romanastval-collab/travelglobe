"""Launch with blender -b --factory-startup --python blender_reference.py -- OUT.
Offline reference only, not app, Three.js or a runtime asset. No hardware norms."""
import bpy,sys,math,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Same camera-facing axes: x right, y up, z front; app CSS y points down.
bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=1)
surface=bpy.context.object;surface.name='Reference terrain sphere (not a Travel Lights asset)'
for p in surface.data.polygons:p.use_smooth=True
deps=bpy.context.evaluated_depsgraph_get();bvh=BVHTree.FromObject(surface,deps)
sun=Vector((-.69,.72,.48)).normalized();screenLight=Vector((sun.x,sun.y)).normalized()
rays=[]
for theta in [0,45,90,135,180,225,270,315]:
    t=math.radians(theta);direction=Vector((math.cos(t),math.sin(t)))
    for rad in [.1,.5,.9,.98,1.02,1.08]:
        xy=direction*rad;p0=Vector((xy.x,xy.y,3));hit= bvh.ray_cast(p0,Vector((0,0,-1)))
        analytic=rad<1;assert (hit[0] is not None)==analytic,(theta,rad)
        if analytic:
            z=math.sqrt(1-rad*rad);err=abs(hit[0].z-z);assert err<.008
            side=xy.y*.72-xy.x*.69
            s=max(0,min(1,.32*z+.947*side))
            rays.append(dict(theta=theta,radius=rad,hit=True,meshError=err,side=side,illuminance=max(0,Vector((xy.x,xy.y,z)).dot(sun))))
        else:rays.append(dict(theta=theta,radius=rad,hit=False))
# Optical shell line-integral reference: along orthographic rays strictly
# outside terrain sphere. Normalized exponential falloffs, not actual Earth
# scattering simulation or performance benchmark.
def shell(b,scale):
    far=math.sqrt(max(0,1.13**2-b*b));n=256
    return sum(math.exp(-(math.sqrt(b*b+((i+.5)*far/n)**2)-1)/scale) for i in range(n))*far*2/n
samples=[0,.08,.2,.4,.65,.82,1]
p0=shell(1,.021);p1=shell(1,.052)
profiles=[]
for t in samples:
    b=1+.13*t
    ref=(.80*shell(b,.021)/p0+.20*shell(b,.052)/p1) if t<1 else 0
    base=(.76*math.exp(-8.1*t)+.24*math.exp(-2.4*t))*(1-t*t)
    candidate=(.83*math.exp(-8.1*t)+.17*math.exp(-2.4*t))*(1-t*t)
    fitted=(.70*math.exp(-7.3*t)+.30*math.exp(-2.2*t))*(1-t*t)
    profiles.append(dict(t=t,reference=ref,base=base,candidate=candidate,fitted=fitted))
assert all(a['candidate']>=b['candidate'] for a,b in zip(profiles,profiles[1:]))
assert profiles[-1]['candidate']==0
rmse=lambda k:math.sqrt(sum((p[k]-p['reference'])**2 for p in profiles)/len(profiles))
assert rmse('fitted')<rmse('base')<rmse('candidate')
# Physical reference preview: neutral matte sphere, same direction of light.
# Intentionally not copied into runtime; no textures or other proprietary art.
mat=bpy.data.materials.new('Neutral globe material');mat.diffuse_color=(.21,.25,.31,1);mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.16,.19,.24,1);bs.inputs['Roughness'].default_value=.88
surface.data.materials.append(mat)
bpy.ops.object.camera_add(location=(0,0,4));cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type='ORTHO';cam.data.ortho_scale=2.65
scene=bpy.context.scene;scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=sun*3);light=bpy.context.object;light.rotation_euler=(-sun).to_track_quat('-Z','Y').to_euler();light.data.energy=2.2;light.data.angle=.13
scene.world.color=(.08,.08,.08);scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False
scene.render.resolution_x=384;scene.render.resolution_y=384;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/'blender-light-reference.png')
scene.render.threads_mode='FIXED';scene.render.threads=2
scene.view_settings.view_transform='AgX'
bpy.ops.render.render(write_still=True)
result=dict(status='Blender offline orthographic reference only',version=bpy.app.version_string,rayCount=len(rays),maxMeshError=max(x.get('meshError',0) for x in rays),screenLight=[float(x) for x in screenLight],profiles=profiles,rmse={k:rmse(k) for k in ['base','candidate','fitted']},rays=rays)
(out/'blender.json').write_text(json.dumps(result,indent=2))
print('BLENDER_REFERENCE',len(rays),result['maxMeshError'])
