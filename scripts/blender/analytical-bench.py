"""IRAQ LAB volumetric station. Local scene coordinates use Y up."""
from pathlib import Path
from runpy import run_path
import math
import bpy

root = Path(__file__).resolve().parents[2]
helpers = run_path(str(root/'scripts/blender/manufacture.py'), run_name='analytical_helpers')
box, cyl, mat, pos, text = (helpers[k] for k in ('box','cyl','mat','pos','text'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
metal = mat('Satin stainless', (.53,.61,.60), .78,.32)
teal = mat('Instrument enamel', (.045,.22,.23), .15,.39)
ink = mat('Graphite', (.025,.04,.043), .1,.49)
ivory = mat('Ceramic', (.82,.84,.76), .05,.37)
amber = mat('Valve amber', (.80,.36,.07), .1,.31)
glass = mat('Laboratory glass', (.92,.98,.97), 0,.12,True)
def shell(name,x,y,z,profile,material):
    n=48
    verts=[pos((x+r*math.cos(i*math.tau/n),y+h,z+r*math.sin(i*math.tau/n))) for h,r in profile for i in range(n)]
    faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    item=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(item)
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.use_smooth=True
box('Weighted stand',(-.40,.10,-.20),(2.0,.20,1.64),teal,.09)
cyl('Vertical rod',(-.95,1.86,-.44),.057,3.48,metal)
for height in (2.08,3.26):
    box('Clamp arm',(-.49,height,-.37),(.99,.095,.16),metal,.03)
    cyl('Clamp collar',(0,height,-.25),.18,.10,teal)
shell('Burette glass barrel',0,0,-.25,[(1.65,.047),(1.87,.13),(3.61,.13),(3.62,.112),(1.87,.112),(1.65,.036)],glass)
for i in range(26):
    y=3.47-i*.060
    box('Graduation',(0,y,-.115),(.115 if i%5==0 else .055,.009,.011),ink,.002)
    if i%5==0:
        text(str(i*2),(.175,y,-.10),.065,ink,True)
cyl('Valve block',(0,1.62,-.25),.09,.15,ivory)
box('Stopcock lever',(0,1.62,-.065),(.39,.066,.085),amber,.025)['control']='valve'
shell('Delivery tip',0,0,-.25,[(1.32,.016),(1.55,.045),(1.55,.032),(1.32,.010)],glass)
box('Stirrer body',(0,.30,-.21),(1.04,.25,.95),ivory,.07)
cyl('Ceramic stir plate',(0,.44,-.23),.43,.035,teal)
cyl('Stirrer switch',(.27,.30,.30),.095,.065,ink,True)['control']='stir'
text('VOLUMETRIC  /  50 mL',(-.49,.207,.51),.07,ivory)
box('Funnel stand base',(1.85,.075,-.32),(1.36,.15,1.35),teal,.07)
cyl('Funnel rod',(2.37,.94,-.56),.043,1.75,metal)
box('Funnel bracket',(2.13,1.52,-.41),(.54,.06,.13),metal,.018)
shell('Filter funnel',1.81,0,-.26,[(.96,.045),(1.23,.045),(1.71,.45),(1.72,.428),(1.24,.032),(.96,.032)],glass)
dest='analytical-stand'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender'/f'{dest}.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/models'/f'{dest}.glb'),export_format='GLB',export_apply=True,export_extras=True)
