"""Original small-signal device packages. Board wiring resides in the simulator."""
from pathlib import Path
from runpy import run_path
import bpy

root=Path(__file__).resolve().parents[2]
helpers=run_path(str(root/'scripts/blender/manufacture.py'),run_name='semiconductor_helpers')
box,mat,text=(helpers[k] for k in ('box','mat','text'))
for asset,label,shade in (
    ('schottky','S',(.21,.13,.073)),('photodiode','PD',(.036,.16,.23)),
    ('nmos','NM',(.039,.066,.072)),('npn','NPN',(.19,.135,.069))):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    coat=mat(label+' moulding',shade,.1,.38)
    ink=mat(label+' ink',(.90,.89,.78),.18,.55)
    tin=mat(label+' tinned shoulders',(.55,.62,.64),.75,.28)
    blue=mat('Sensor window',(.056,.38,.48),.25,.19)
    if asset in ('schottky','photodiode'):
        box('Package',(0,0,0),(.44,.19,.19),coat,.047)
        box('Cathode band',(.14,0,0),(.031,.192,.192),ink,.010)
        for x in (-.24,.24):
            box('Tinned terminal',(x,0,0),(.09,.031,.039),tin,.006)
        if asset=='photodiode':
            box('Optical window',(-.047,.099,0),(.175,.048,.15),blue,.018)
        text(label,(-.05,-.02,.101),.087,ink,True)
    else:
        box('Shouldered moulded package',(0,.17,0),(.5,.34,.38),coat,.062)
        box('Identification face',(0,.19,.18),(.40,.235,.052),coat,.028)
        for x in (-.17,0,.17):
            box('Tinned lead',(x,.019,.08),(.037,.21,.09),tin,.008)
        text(label,(0,.132,.209),.105,ink,True)
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender'/f'{asset}.blend'))
    bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/models'/f'{asset}.glb'),
                              export_format='GLB',export_apply=True,export_extras=True)
