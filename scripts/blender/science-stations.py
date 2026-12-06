"""Editable microscope and educational centrifuge assemblies."""
from pathlib import Path
from runpy import run_path
import math
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
helpers = run_path(str(root/'scripts/blender/manufacture.py'),run_name='asset_helpers')
box,cyl,mat,pos,text = (helpers[k] for k in ('box','cyl','mat','pos','text'))

def bar(name,a,b,radius,material):
    start,end = Vector(pos(a)),Vector(pos(b))
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=radius,depth=(start-end).length,location=(start+end)/2)
    ob=bpy.context.object
    ob.name=name
    ob.rotation_euler=(end-start).to_track_quat('Z','Y').to_euler()
    ob.data.materials.append(material)
    for polygon in ob.data.polygons:
        polygon.use_smooth=len(polygon.vertices)==4
    return ob

def pivot(label,point,delegated,tag):
    bpy.context.view_layer.update()
    group=bpy.data.objects.new(label,None)
    bpy.context.collection.objects.link(group)
    group.location=pos(point)
    group[tag]=True
    bpy.context.view_layer.update()
    for item in delegated:
        world=item.matrix_world.copy()
        item.parent=group
        item.matrix_world=world
    return group

def reset():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def finish(asset):
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender'/f'{asset}.blend'))
    bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/models'/f'{asset}.glb'),
                              export_format='GLB',export_apply=True,export_extras=True)

reset()
warm=mat('Optics enamel',(.72,.77,.72),.12,.34)
dark=mat('Optical black',(.026,.044,.052),0,.44)
metal=mat('Anodised alloy',(.44,.54,.56),.76,.29)
glass=mat('Blue lens coating',(.06,.30,.36),.31,.16)
rubber=mat('Rubber pad',(.020,.033,.034),.02,.77)
box('Cast shoe',(0,.16,0),(2.20,.32,2.35),warm,.14)
box('Non-slip sole',(0,.044,0),(2.12,.08,2.19),rubber,.06)
for x in (-.41,.41):
    box('Arched pillar lower',(x,.83,-.73),(.42,1.20,.50),warm,.11)
    segment=box('Shoulder',(x,1.72,-.57),(.42,.90,.51),warm,.11)
    segment.rotation_euler[0]=-.27
box('Optics head',(0,2.36,-.15),(1.44,.59,1.37),warm,.11)
box('Slide stage',(0,1.12,.37),(1.42,.16,1.39),dark,.047)
cyl('Condenser',(0,.87,.33),.23,.24,metal)
cyl('Condenser field lens',(0,.993,.33),.15,.022,glass)
for x in (-.54,.54):
    box('Mechanical clip',(x,1.22,.44),(.14,.039,1.02),metal,.014)
tor=cyl('Nosepiece',(0,1.96,.26),.49,.17,dark)
parts=[tor]
for i in range(3):
    a=i*2*math.pi/3
    x,z=.34*math.cos(a),.26+.34*math.sin(a)
    parts.append(cyl('Dry objective',(x,1.68,z),.114,.39,metal))
    parts.append(cyl('Objective lens',(x,1.478,z),.084,.027,glass))
pivot('Rotating objective assembly',(0,1.96,.26),parts,'objectiveAssembly')
for x in (-.28,.28):
    bar('Inclined optical tube',(x,2.43,.14),(x,2.96,.65),.144,dark)
    bar('Eyecup',(x,2.91,.60),(x,3.03,.73),.173,rubber)
    bar('Eye lens',(x,3.016,.716),(x,3.04,.740),.11,glass)
focus=bar('Coarse focus dial',(.66,1.12,-.62),(1.12,1.12,-.62),.25,dark)
focus['control']='opt-focus'
box('Lamp button',(.52,.35,.75),(.21,.10,.20),glass,.044)['control']='opt-light'
text('IRAQ LAB  /  OPTICS',(0,.18,1.19),.085,dark,True)
finish('microscope')

reset()
enamel=mat('Rotomoulded petrol',(0.085,.25,.28),.12,.4)
graphite=mat('Damped graphite',(.04,.061,.07),.04,.48)
steel=mat('Rotor alloy',(.48,.50,.52),.68,.3)
window=mat('Polycarbonate sight',(.12,.44,.49),.2,.2)
screen=mat('Display glass',(.012,.032,.038),.1,.18)
key=mat('Safety orange',(.76,.26,.065),0,.41)
box('Vibration isolated housing',(0,.42,0),(2.5,.84,2.18),enamel,.16)
box('Rubber skirt',(0,.084,0),(2.45,.145,2.10),graphite,.055)
box('Front fascia',(0,.55,1.07),(2.10,.47,.13),graphite,.065)
box('Display',(0,.59,1.146),(1.18,.32,.018),screen,.028)
box('Run stop',(-.81,.60,1.158),(.22,.15,.055),key,.040)['control']='spin-run'
cyl('RPM dial',(.81,.58,1.17),.16,.135,steel,True)['control']='spin-rpm'
box('Time key',(.52,.34,1.158),(.18,.086,.053),window,.020)['control']='spin-time'
lid=cyl('Rotor safety lid',(0,1.04,-.18),.98,.16,enamel)
sight=cyl('Viewing port',(0,1.131,-.18),.74,.051,window)
handle=box('Latch grip',(0,1.09,.68),(.58,.13,.12),graphite,.044)
handle['control']='spin-lid'
pivot('Lid hinge',(0,1.00,-1.0),[lid,sight,handle],'spinLid')
bowl=cyl('Rotor basin',(0,.85,-.18),.92,.16,graphite)
parts=[cyl('Rotor disc',(0,.961,-.18),.76,.13,steel),cyl('Rotor nut',(0,1.092,-.18),.18,.13,graphite)]
for x,z in [(0,.55),(.55,0),(0,-.55),(-.55,0)]:
    parts.append(cyl('Tube seat',(x,1.041,z-.18),.159,.08,graphite))
pivot('Balanced rotor assembly',(0,1,-.18),parts,'spinRotor')
text('IRAQ LAB  /  SEPARATION',(0,.24,1.14),.073,steel,True)
finish('centrifuge')
