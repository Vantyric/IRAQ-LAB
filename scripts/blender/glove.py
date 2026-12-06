"""Build a left nitrile glove with separate finger joints for the bench view."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

root=Path(__file__).resolve().parents[2]
helpers=run_path(str(root/'scripts/blender/manufacture.py'),run_name='asset_helpers')
pos,mat=helpers['pos'],helpers['mat']
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
nitrile=mat('Matte mint nitrile',(.039,.27,.22),0,.57)
joint_color=mat('Nitrile seams',(.034,.215,.176),0,.64)

def shape(name, location, dimensions, material=nitrile):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=pos(location))
    obj=bpy.context.object
    obj.name=name
    obj.scale=(dimensions[0],dimensions[2],dimensions[1])
    obj.data.materials.append(material)
    for polygon in obj.data.polygons:
        polygon.use_smooth=True
    return obj

def digit(name,start,end,radius):
    a,b=Vector(pos(start)),Vector(pos(end))
    pivot=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(pivot)
    pivot.location=a
    pivot['handJoint']=True
    child=shape(name+' nitrile',start,(radius,radius,radius))
    child.location=(a+b)*.5
    child.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    child.scale=(radius,radius,(a-b).length/2+radius*.65)
    bpy.context.view_layer.update()
    transform=child.matrix_world.copy()
    child.parent=pivot
    child.matrix_world=transform

shape('Molded palm',(0,.12,.18),(.30,.112,.37))
shape('Wrist',(0,.12,.49),(.224,.081,.24))
shape('Rolled cuff',(0,.12,.62),(.232,.088,.042),joint_color)
for i,(x,start,length) in enumerate([(-.208,-.04,.35),(-.069,-.11,.44),(.074,-.12,.47),(.208,-.055,.37)]):
    digit('Finger '+str(i+1),(x,.114,start),(x*1.05,.11,start-length),.060)
digit('Thumb',(-.235,.12,.24),(-.452,.124,-.022),.085)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender/interaction-glove.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/models/interaction-glove.glb'),
                          export_format='GLB',export_apply=True,export_extras=True)
