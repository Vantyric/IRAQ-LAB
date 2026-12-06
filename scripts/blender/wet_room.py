"""Create the rear wet-service counter, glazed cabinets, lighting and sink."""
from pathlib import Path
import math
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
# Reuse the instrument manufacturing operations without creating its six assets.
from runpy import run_path
helpers=run_path(str(root/'scripts/blender/manufacture.py'),run_name='asset_helpers')
box,mat,cyl=(helpers[k] for k in ('box','mat','cyl'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
paint=mat('Sage enamel',(.16,.31,.28),.14,.34)
steel=mat('Brushed stainless',(.53,.56,.57),.80,.27)
stone=mat('Counter composite',(.18,.22,.21),.08,.40)
ceramic=mat('Glazed sink',(.76,.81,.79),.11,.20)
trim=mat('Anodized trim',(.07,.105,.10),.55,.35)
lamp=mat('Diffuser',(.84,.88,.81),0,.24)
def pipe(name,a,b,r):
 v=Vector(helpers['pos'](a));w=Vector(helpers['pos'](b))
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=(w-v).length,location=(v+w)/2)
 o=bpy.context.object;o.name=name;o.rotation_euler=(w-v).to_track_quat('Z','Y').to_euler();o.data.materials.append(steel)
for x in (-2.6,0,2.6):
 box('Cabinet carcass',(x,-.95,0),(2.56,1.87,1.48),paint,.035)
 for dx in (-.61,.61):
  box('Door',(x+dx,-.89,.745),(1.15,1.68,.07),paint,.029)
  box('Pull',(x+dx,-.32,.81),(.37,.055,.08),steel,.021)
 if x:box('Composite counter',(x,.055,0),(2.64,.15,1.66),stone,.037)
 else:
  for dx in (-1,1):box('Basin ledge',(dx,.055,0),(.63,.15,1.66),stone,.028)
  for dz in (-.66,.66):box('Basin ledge',(0,.055,dz),(1.40,.15,.34),stone,.028)
  box('Sink floor',(0,-.22,0),(1.43,.09,1.02),ceramic,.05)
  for dx in (-.69,.69):box('Basin wall',(dx,-.04,0),(.07,.38,1.03),ceramic,.026)
  for dz in (-.49,.49):box('Basin wall',(0,-.04,dz),(1.42,.38,.07),ceramic,.026)
  cyl('Drain',(0,-.168,0),.09,.012,steel)
  path=[(.53,.13,-.62),(.53,.66,-.62),(.53,.80,-.52),(.53,.81,-.31),(.53,.72,-.22)]
  for a,b in zip(path,path[1:]):pipe('Mixer spout',a,b,.044)
 box('Wall cabinet',(x,2.10,-.46),(2.52,1.08,.72),paint,.04)
 box('Cabinet inset',(x,2.1,-.075),(2.35,.92,.06),trim,.026)
 box('Door panel',(x,2.1,-.028),(2.21,.79,.045),paint,.017)
 box('Task light',(x,1.53,-.16),(2.11,.05,.18),lamp,.018)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender/wet-room.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/environments/wet-room.glb'),export_format='GLB',export_apply=True)
