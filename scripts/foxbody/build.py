"""Blender im Hintergrund mit --python scripts/foxbody/build.py starten."""
import bpy
from pathlib import Path
from mathutils import Vector
import sys

BASE = Path(__file__).resolve().parent
OUT = BASE.parents[1]/'.tools'/'Foxbody'
OUT.mkdir(exist_ok=True, parents=True)
sys.path.insert(0,str(BASE))
bpy.ops.wm.read_factory_settings(use_empty=True)
import body
import fascia
import deck
import wheels
import interior
from geometry import material

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
draft = '--draft' in args
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6 if draft else 18
scene.cycles.adaptive_threshold = .055
scene.cycles.adaptive_min_samples = 4
scene.cycles.max_bounces = 6
scene.cycles.use_denoising = True
scene.cycles.sample_clamp_indirect = 4
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.63

root = bpy.data.objects.new('Foxbody_1989_50',None)
root.empty_display_size=.16
bpy.context.collection.objects.link(root)
body.assemble(root)
fascia.front(root)
fascia.rear(root)
deck.deck(root)
deck.windshield(root)
deck.boot(root)
wheels.build(root)
interior.build(root)
bpy.context.view_layer.update()
total = 0
for ob in scene.objects:
    if ob.type=='MESH':
        total += len(ob.data.loop_triangles)
        if ob.data.validate(verbose=True):
            print('Korrektur:',ob.name)
print('Dreiecke:',total, flush=True)

if not draft:
    bpy.ops.export_scene.gltf(filepath=str(OUT/'Foxbody.glb'),export_format='GLB',export_animations=False,
                              export_materials='EXPORT',export_texcoords=False,export_normals=True,
                              export_yup=True,export_cameras=False,export_lights=False,
                              export_shared_accessors=True)

# Getrennte Studio-Kollektion. Keine Studioobjekte im GLB.
studio=bpy.data.collections.new('Studio · nur für Aufnahmen')
scene.collection.children.link(studio)
def put(obj):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    studio.objects.link(obj)
    return obj

scene.world=bpy.data.worlds.new('Studiohimmel')
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes.get('Background')
sky.inputs['Color'].default_value=(.32,.37,.46,1)
sky.inputs['Strength'].default_value=.62
bpy.ops.mesh.primitive_plane_add(size=160)
floor=put(bpy.context.object)
floor.name='Studio · Boden'
floor.data.materials.append(material('Studio · Kalkstein','85817f',.04,.38))
from math import cos, sin, pi, tau
from geometry import Part, steps
back=Part()
back.grid(floor.data.materials[0], [[(r*cos(a),r*sin(a),z) for a in steps(96,0,tau)]
          for r,z in [(9+3*sin(t),3-3*cos(t)) for t in steps(18,0,pi/2)]+[(12,14)]],flip=True)
wall=put(back.build(None,'Studio · Hohlkehle'))

def aim(ob,target):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()

def light(pos,power,w,h,color=(1,1,1),target=(0,0,.52)):
    bpy.ops.object.light_add(type='AREA',location=pos)
    source=put(bpy.context.object)
    source.name='Studio · Lichtband'
    lamp=source.data
    lamp.shape='RECTANGLE'
    lamp.energy=power
    lamp.color=color
    lamp.size=w
    lamp.size_y=h
    aim(source,target)

light((-3.7,3.9,5.2),510,5.8,1.6,(1,.957,.912))
light((2.45,.4,4.5),550,5.6,1.12,(.77,.873,1))
light((-1,-4.4,2.85),660,5.1,1.9,(.818,.907,1))
light((3.4,4,2.58),215,3.95,1.28)
light((-5,-1,2.37),120,4.5,.43)
light((1,-4.8,4),2050,8,6,(.87,.925,1),(3,-8.7,.5))
light((0,4.8,4),1780,7,5,(.94,.97,1),(-3,8.7,.5))

# Helle Stellwände und schwarze Abschatter erzeugen den Verlauf im Lack.
for x,y,z,w,h,level in [(-6,.1,1.54,13,2.03,.035),(-6,0,4.04,11,2.5,1.9),
                        (6,0,1.51,13,2.4,.028),(6,0,4.6,11,3.1,2.8),
                        (0,6,1.51,12,2,.11),(0,-6,1.5,12,2.2,.08)]:
    bpy.ops.mesh.primitive_plane_add(size=1,location=(x,y,z))
    panel=put(bpy.context.object)
    panel.name='Studio · Reflexfläche'
    panel.visible_camera=panel.visible_shadow=panel.visible_diffuse=False
    panel.scale=(w,h,1)
    aim(panel,(0,0,z))
    mat=bpy.data.materials.new('Studio · Reflex')
    mat.use_nodes=True
    nt=mat.node_tree
    emission=nt.nodes.new('ShaderNodeEmission')
    emission.inputs['Strength'].default_value=level
    nt.links.new(emission.outputs[0],nt.nodes.get('Material Output').inputs[0])
    mat.cycles.emission_sampling='NONE'
    panel.data.materials.append(mat)

views={
    'Front':((-4.53,9.72,.951),(.135,.178,.66),100,1920,1216),
    'Seite':((-10,0,1.58),(0,-.05,.63),67,1920,900),
    'Heck':((5.36,-7.49,2.76),(0,-.17,.64),69,1720,1040),
    'Cockpit':((1.58,-1.97,2.45),(-.145,.041,.645),51,1600,1160),
    'Uebersicht':((-5.7,7.52,3.24),(.024,.13,.6),70,1800,1100),
    'Einstieg':((-5.72,-4.09,3.71),(-.475,-.193,.52),48,1640,1000)
}
bpy.ops.object.camera_add()
cam=put(bpy.context.object)
cam.name='Studio · Kamera'
scene.camera=cam

def setup(view):
    pos,target,lens,w,h = views[view]
    cam.location=pos
    aim(cam,target)
    cam.data.lens=lens
    scene.render.resolution_x=w//2 if draft else w
    scene.render.resolution_y=h//2 if draft else h
    scene.render.filepath=str(OUT/(('Test-' if draft else '')+view+'.png'))

setup('Front')
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=root
studio.hide_viewport=True
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.clip_start=.01
            space.shading.color_type='MATERIAL'
            if screen.name=='Layout':
                space.shading.type='MATERIAL'
                space.shading.studio_light='studio.exr'
                space.shading.studiolight_background_alpha=.4
                space.shading.studiolight_background_blur=.95
            space.shading.show_cavity=True
            space.shading.cavity_type='WORLD'
            space.region_3d.view_rotation=(Vector((-5.3,7.8,2.55))).to_track_quat('Z','Y')
            space.region_3d.view_location=(0,0,.625)
            space.region_3d.view_distance=6.20
if not draft:
    bpy.context.preferences.filepaths.save_version=0
    scene.render.filepath='//Front.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Foxbody.blend'),compress=True)
for view in views:
    if view in args or '--all' in args:
        bpy.data.objects['doorLeft'].rotation_euler.z=-1.06 if view=='Einstieg' else 0
        setup(view)
        bpy.ops.render.render(write_still=True)
