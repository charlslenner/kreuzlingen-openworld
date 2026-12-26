"""Nur das lokale Rollermodell auswerten. In der .blend wird nichts gespeichert."""
from pathlib import Path
from mathutils import Vector
import bpy

source = bpy.data.collections['Xiaomi   /   E-Scooter']
origin = Vector((0,0,0))
# Drehpunkte im Blender-System. Der glTF-Export dreht die Front von -Y nach +Z.
pivots = {'Rahmen':origin, 'Fern':origin, 'Licht':origin,
          'Gabel':Vector((0,-.433,.125)), 'Staender':Vector((.082,.208,.113)),
          'Vorne':bpy.data.objects['Radachse vorn'].matrix_world.translation,
          'Hinten':bpy.data.objects['Radachse hinten'].matrix_world.translation}
def group(o):
    if o.parent.name == 'Radachse vorn': return 'Vorne'
    if o.parent.name == 'Radachse hinten': return 'Hinten'
    if o.parent.name == 'Lenkgruppe': return 'Gabel'
    if o.name.startswith('Seitenständer') and o.name.split()[-1] in ('Schaft','Muffe','Fuss'):
        return 'Staender'
    if o.name.endswith(('Leuchtband','Streuscheibe')): return 'Licht'
    return 'Rahmen'

# Die vielen kleinen Schrauben und Gummiprofile liegen im Spiel unter einem Pixel.
# Räder, Leitungen und dünne Profile pro Bauteil vereinfachen, damit sie erhalten bleiben.
skip = ('Prismen','Schliff','Innensechskant','Vulkanisierring','Griffprofil',
        'Fischgrätprofil','Rückholfeder','Prägerippe','Dichtlippe','Griffrille')
outline = ('Chassis   /   Strang','Rahmenhals   /   Alu','Schutzblech   /   Vorder',
           'Schutzblech   /   Hinter','Lenksäule','Steuerkopf','Gabelschaft','Gabelholm',
           'Lenkerrohr','Griffgummi','Schwinge','Reifen','Nabengehäuse','Bedienkopf   /   Träger',
           'Gelenk   /   Klappmanschette','Schlusslicht   /   Streuscheibe','Rückstrahler   /   Gelb')
parts = {}
for o in source.all_objects:
    if o.type not in ('MESH','CURVE') or any(s in o.name for s in skip): continue
    if max(o.dimensions)<.015 and not o.name.startswith(('Ziffern','Ladestand','Scheinwerfer','Seitenständer')):
        continue
    for m in o.modifiers:
        if m.type=='BEVEL': m.show_viewport=False
    if o.type=='CURVE': o.data.bevel_resolution=0
    parts[o]=o.modifiers.new('Vereinfachung','DECIMATE')

output={name:([],[],[]) for name in pivots}
for far in [False,True]:
    selected=[]
    for o,mod in parts.items():
        if far and not o.name.startswith(outline): continue
        selected.append(o)
        triangles = sum(len(p.vertices)-2 for p in o.data.polygons) if o.type=='MESH' else 500
        target = 40 if far else 52+min(192,max(o.dimensions)*660)
        if o.name.startswith('Reifen'): target=196 if far else 1580
        mod.ratio=min(1,target/triangles)
    deps=bpy.context.evaluated_depsgraph_get()
    for o in selected:
        obj=o.evaluated_get(deps)
        mesh=obj.to_mesh()
        name='Fern' if far else group(o)
        points,faces,colours=output[name]
        offset=len(points)
        points.extend(tuple(obj.matrix_world@v.co-pivots[name]) for v in mesh.vertices)
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            faces.append(tuple(i+offset for i in tri.vertices))
            colours.append(tuple(mesh.materials[tri.material_index].diffuse_color))
        obj.to_mesh_clear()

bpy.ops.wm.read_factory_settings(use_empty=True)
for name,(points,faces,colours) in output.items():
    assert faces, name
    print(name,len(faces),'Dreiecke')
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    attr=mesh.color_attributes.new(name='Farbe',type='BYTE_COLOR',domain='CORNER')
    for face,colour in zip(mesh.polygons,colours):
        face.use_smooth=name in ('Vorne','Hinten')
        for i in face.loop_indices: attr.data[i].color=colour
    obj=bpy.data.objects.new(name,mesh)
    obj.location=pivots[name]
    bpy.context.collection.objects.link(obj)

bpy.ops.export_scene.gltf(filepath=str(Path('.tools/kick/roller.glb').resolve()),export_format='GLB',
                          export_animations=False,export_vertex_color='ACTIVE',export_materials='NONE',
                          export_texcoords=False,export_normals=True)
