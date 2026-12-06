import bpy, math, os
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
def mat(name,color,metal=0,rough=.4,glass=False):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glass:p.inputs['Transmission Weight'].default_value=.96;p.inputs['IOR'].default_value=1.47
 return m
def pos(p):return (p[0],-p[2],p[1])
def box(name,p,size,material,bevel=.03):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos(p));o=bpy.context.object;o.name=name;o.dimensions=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Manufactured edge radius','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o
def cyl(name,p,r,depth,material,front=False):
 bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=depth,location=pos(p));o=bpy.context.object;o.name=name
 if front:o.rotation_euler[0]=math.pi/2
 o.data.materials.append(material);m=o.modifiers.new('Edge roll','BEVEL');m.width=.009;m.segments=2;o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def text(label,p,size,material,front=False):
 c=bpy.data.curves.new('Engraving','FONT');c.body=label;c.size=size;c.align_x='CENTER';c.extrude=.0004
 o=bpy.data.objects.new(label,c);bpy.context.collection.objects.link(o);o.location=pos(p)
 if front:o.rotation_euler[0]=math.pi/2
 o.data.materials.append(material)
def run(kind):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 white=mat('Warm powder coat',(.72,.76,.73),.15,.32);dark=mat('Graphite ABS',(.035,.055,.06),0,.44);silver=mat('Brushed aluminium',(.55,.62,.65),.85,.26)
 rubber=mat('Rubber',(.018,.025,.03),0,.8);blue=mat('Petrol polymer',(.035,.20,.24));screen=mat('Display glass',(.008,.027,.03),.1,.19)
 red=mat('Red socket',(.55,.04,.025));ink=mat('Printed legends',(.12,.19,.19));glass=mat('Borosilicate',(.94,.99,1),0,.06,True)
 if kind=='beaker':
  glass.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.10
  profile=[(0,.035),(.52,.035),(.56,.07),(.58,1.23),(.60,1.25),(.57,1.27),(.545,1.24),(.525,.10),(0,.10)]
  verts=[];faces=[];n=96
  for r,y in profile:
   for i in range(n):
    angle=i*2*math.pi/n
    lip=max(0,math.cos(angle))**32*.095 if y>=1.23 else 0
    verts.append(pos(((r+lip)*math.cos(angle),y,(r+lip)*math.sin(angle))))
  for j in range(len(profile)-1):
   for i in range(n):a=j*n+i;b=j*n+(i+1)%n;faces.append((a,b,b+n,a+n))
  mesh=bpy.data.meshes.new('Thick glass wall');mesh.from_pydata(verts,[],faces);o=bpy.data.objects.new('Graduated vessel',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(glass)
  for p in mesh.polygons:p.use_smooth=True
  for i in range(1,9):
   box('Etched graduation',(0,.13+i*.12,.57),(.14 if i%2 else .24,.009,.006),white,.002)
   if i%2==0:text(str(i*5),( .23,.12+i*.12,.575),.055,white,True)
 else:
  w=1.69 if kind=='hotplate' else 2.38 if kind=='generator' else 2.05 if kind=='scope' else 2.28 if kind=='supply' else 1.6 if kind=='ph' else 1.72 if kind=='balance' else 1.9
  height=1.4 if kind=='scope' else .95 if kind in ['supply','generator'] else .40
  depth=1.35 if kind!='meter' else 1.85
  enclosure=blue if kind=='meter' else dark if kind=='scope' else white
  box('Rounded enclosure',(0,height/2+.05,0),(w,height,depth),enclosure,.08)
  if kind=='scope':
   for x in (-w*.46,w*.46):
    box('Impact corner',(x,height*.52,0),(.24,height+.05,depth+.09),rubber,.075)
   for i in range(6):box('Top extraction slot',(.47,height+.052,-.53+i*.15),(.72,.006,.03),silver,.004)
  if kind=='supply':
   box('Anodized bezel',(0,.52,.65),(w-.06,.94,.15),silver,.06)
   for x in (-w*.41,w*.41):box('Frame rail',(x,.525,-.56),(.23,.97,.22),dark,.045)
  if kind=='meter':
   frame=mat('Protective amber TPE',(.68,.24,.016),0,.64)
   for x in (-w*.44,w*.44):
    box('Grip overmold',(x,.24,0),(.23,.46,depth+.04),frame,.085)
    for z in (-.60,-.40,-.20,0,.20,.40,.60):box('Grip rib',(x,.44,z),(.15,.026,.033),rubber,.008)
  if kind=='ph':
   box('Sealed faceplate',(0,.422,0),(w-.14,.032,depth-.14),blue,.036)
  if kind=='hotplate':
   box('Insulated thermal housing',(0,.24,0),(w+.07,.30,1.41),dark,.061)
   plate=mat('Anodized heating disc',(.079,.098,.105),.34,.51)
   cyl('Thermal plate',(0,.50,-.25),.49,.07,plate)
   for i in range(3):
    bpy.ops.mesh.primitive_torus_add(location=pos((0,.536,-.25)),major_radius=.44-i*.085,
                                    minor_radius=.004,major_segments=64,minor_segments=8)
    ring=bpy.context.object
    ring.name='Etched heat zone'
    ring.data.materials.append(dark)
  if kind=='balance':box('Metal load cell chassis',(0,.17,0),(w+.06,.15,depth+.035),silver,.048)
  for x in [-w/2+.16,w/2-.16]:
   for z in [-depth/2+.16,depth/2-.16]:box('Anti slip foot',(x,.05,z),(.22,.10,.26),rubber,.035)
  if kind in ['scope','supply','generator']:
   z=depth/2+.018
   box('Recessed fascia',(0,height*.53,z),(w-.11,height-.14,.045),dark,.035)
   box('Display bezel',(-w*.16,height*.62,z+.03),(w*.56,height*.56,.04),silver,.028)
   box('Display',(-w*.16,height*.62,z+.056),(w*.52,height*.51,.02),screen,.02)
   controls={
    'supply':[('voltage-dial',.68,'V ADJ'),('current-dial',.32,'I LIMIT')],
    'scope':[('scope-time',.68,'TIME'),('scope-gain',.32,'VOLTS')],
    'generator':[('signal-frequency',.68,'FREQ'),('amplitude-dial',.32,'AMPL')]
   }[kind]
   for control,yy,legend in controls:
    x=w*.33
    knob=cyl('Control dial',(x,yy,z+.085),.12,.13,dark,True)
    knob['control']=control
    marker=box('Pointer',(x,yy+.065,z+.157),(.027,.09,.012),white,.005)
    marker.parent=knob;marker.matrix_parent_inverse=knob.matrix_world.inverted()
    for i in range(12):
     a=i*math.pi/6
     grip=cyl('Knurl',(x+.113*math.cos(a),yy+.113*math.sin(a),z+.085),.009,.12,silver,True)
     grip.parent=knob;grip.matrix_parent_inverse=knob.matrix_world.inverted()
    text(legend,(x,yy-.20,z+.035),.043,white,True)
   control={'supply':'power','scope':'scope','generator':'signal-power'}[kind]
   key=box('Power key' if kind=='supply' else 'Run key',(-w*.32,.18,z+.066),(.17,.077,.065),blue,.017)
   key['control']=control
   text('POWER' if kind=='supply' else 'RUN',(-w*.32,.25,z+.04),.045,white,True)
   if kind=='scope':
    for i,x in enumerate((-.28,-.07,.21,.42)):
     cyl('Scope input shell',(x,.245,z+.073),.069,.09,silver,True)
     cyl('Scope input centre',(x,.245,z+.128),.039,.029,red if i%2==0 else dark,True)
   if kind=='generator':
    box('Waveform selection',(-.16,.18,z+.057),(.22,.079,.048),blue,.012)['control']='signal-wave'
    text('WAVE',(-.16,.26,z+.04),.050,white,True)
    cyl('BNC output',(.45,.24,z+.08),.087,.13,silver,True)
    cyl('Insulated BNC centre',(.45,.24,z+.155),.039,.03,dark,True)
   text('IRAQ LAB  /  '+kind.upper(),(0,height-.015,z+.04),.065,ink,True)
  else:
   box('Display bezel',(0,.463,.39),(w*.73,.07,.39),dark,.04)
   box('Display',(0,.505,.39),(w*.65,.015,.27),screen,.025)
   text('IRAQ LAB / '+kind.upper(),(0,.42,-depth/2+.15),.065,ink)
   if kind=='balance':
    cyl('Weighing pan',(0,.47,-.20),.51,.07,silver)
    box('Tare key',(.63,.46,.42),(.19,.06,.14),blue,.014)['control']='tare'
   elif kind=='meter':
    dial=cyl('Mode dial',(.30,.47,-.24),.16,.13,dark)
    dial['control']='meter-dial'
    marker=box('Dial marker',(.30,.546,-.31),(.024,.014,.07),white,.003)
    marker.parent=dial;marker.matrix_parent_inverse=dial.matrix_world.inverted()
    for i,mark in enumerate(['V','A','Ω']):
     t=math.pi*(.25+i*.5)
     text(mark,(.3+.25*math.cos(t),.455,-.24+.25*math.sin(t)),.066,white)
   elif kind=='hotplate':
    box('Temperature step key',(.63,.46,.43),(.18,.069,.17),red,.018)['control']='heat'
   else:
    box('Read key',(.56,.46,.39),(.22,.056,.15),dark,.016)['control']='ph-read'
  for i in range(9):box('Vent slot',(-w/2+.10,.20+i*.055,-.18),(.012,.021,.39),dark,.006)
  for x in [-w/2+.10,w/2-.10]:
   for z in [-depth/2+.12,depth/2-.12]:
    cyl('Recessed screw',(x,height+.053,z),.025,.01,silver);box('Screw slot',(x,height+.06,z),(.028,.004,.005),dark,.001)
  for i in (range(2) if kind in ['meter','supply'] else []):
   x=.24+i*.38;z=.32 if kind=='supply' else .44
   cyl('Terminal collar',(x,height+.06,z),.075,.04,red if i else dark)
   cyl('Terminal metal',(x,height+.083,z),.043,.012,silver)
   port=cyl('Terminal bore',(x,height+.09,z),.026,.014,dark)
   if kind=='meter':port['control']='red' if i else 'black'
  # Explicit metadata follows the project coordinate convention.
 for o in bpy.context.scene.objects:o['asset_status']='In Review'
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'assets/blender',kind+'.blend'))
 bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models',kind+'.glb'),export_format='GLB',export_apply=True,export_extras=True)
if __name__=='__main__':
 for kind in ['scope','supply','meter','ph','balance','beaker','generator','hotplate']:run(kind)
