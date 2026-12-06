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
  profile=[(0,.035),(.52,.035),(.56,.07),(.58,1.23),(.60,1.25),(.57,1.27),(.545,1.24),(.525,.10),(0,.10)]
  verts=[];faces=[];n=96
  for r,y in profile:
   for i in range(n):verts.append(pos((r*math.cos(i*2*math.pi/n),y,r*math.sin(i*2*math.pi/n))))
  for j in range(len(profile)-1):
   for i in range(n):a=j*n+i;b=j*n+(i+1)%n;faces.append((a,b,b+n,a+n))
  mesh=bpy.data.meshes.new('Thick glass wall');mesh.from_pydata(verts,[],faces);o=bpy.data.objects.new('Graduated vessel',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(glass)
  for p in mesh.polygons:p.use_smooth=True
  for i in range(1,9):
   box('Etched graduation',(0,.13+i*.12,.57),(.14 if i%2 else .24,.009,.006),white,.002)
   if i%2==0:text(str(i*5),( .23,.12+i*.12,.575),.055,white,True)
 else:
  w=2.05 if kind=='scope' else 2.28 if kind=='supply' else 1.6 if kind=='ph' else 1.72 if kind=='balance' else 1.9
  height=1.4 if kind=='scope' else .95 if kind=='supply' else .40
  depth=1.35 if kind!='meter' else 1.85
  box('Rounded enclosure',(0,height/2+.05,0),(w,height,depth),blue if kind=='meter' else white,.08)
  for x in [-w/2+.16,w/2-.16]:
   for z in [-depth/2+.16,depth/2-.16]:box('Anti slip foot',(x,.05,z),(.22,.10,.26),rubber,.035)
  if kind in ['scope','supply']:
   z=depth/2+.018
   box('Recessed fascia',(0,height*.53,z),(w-.11,height-.14,.045),dark,.035)
   box('Display bezel',(-w*.16,height*.62,z+.03),(w*.56,height*.56,.04),silver,.028)
   box('Display',(-w*.16,height*.62,z+.056),(w*.52,height*.51,.02),screen,.02)
   for yy in [.32,.68]:
    cyl('Control dial',(w*.33,yy,z+.085),.12,.13,dark,True)
    for i in range(12):
     a=i*math.pi/6;cyl('Knurl',(w*.33+.113*math.cos(a),yy+.113*math.sin(a),z+.085),.009,.12,silver,True)
   for i in range(3):box('Function key',(-w*.32+i*.24,.18,z+.04),(.13,.055,.04),blue,.008)
   text('IRAQ LAB  /  '+kind.upper(),(0,height-.015,z+.04),.065,ink,True)
  else:
   box('Display bezel',(0,.463,.39),(w*.73,.07,.39),dark,.04)
   box('Display',(0,.505,.39),(w*.65,.015,.27),screen,.025)
   text('IRAQ LAB / '+kind.upper(),(0,.42,-depth/2+.15),.065,ink)
   if kind=='balance':cyl('Weighing pan',(0,.47,-.20),.51,.07,silver)
   else:
    cyl('Mode dial',(.30,.47,-.24),.16,.13,dark);box('Dial marker',(.30,.54,-.31),(.02,.014,.07),white,.003)
  for i in range(9):box('Vent slot',(-w/2+.10,.20+i*.055,-.18),(.012,.021,.39),dark,.006)
  for x in [-w/2+.10,w/2-.10]:
   for z in [-depth/2+.12,depth/2-.12]:
    cyl('Recessed screw',(x,height+.053,z),.025,.01,silver);box('Screw slot',(x,height+.06,z),(.028,.004,.005),dark,.001)
  for i in range(2):
   x=.24+i*.38;z=.32 if kind=='supply' else .44
   cyl('Terminal collar',(x,height+.06,z),.075,.04,red if i else dark)
   cyl('Terminal metal',(x,height+.083,z),.043,.012,silver)
   cyl('Terminal bore',(x,height+.09,z),.026,.014,dark)
  # Explicit metadata follows the project coordinate convention.
 for o in bpy.context.scene.objects:o['asset_status']='In Review'
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'assets/blender',kind+'.blend'))
 bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models',kind+'.glb'),export_format='GLB',export_apply=True)
if __name__=='__main__':
 for kind in ['scope','supply','meter','ph','balance','beaker']:run(kind)
