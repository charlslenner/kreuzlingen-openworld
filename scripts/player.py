"""Spielschnitt der freigegebenen Spielfigur. Das Standmodell bleibt unverändert."""
import bpy
import json
from pathlib import Path

# Kleine Details, die auf dem Telefon kleiner als ein Pixel sind, vereinfachen.
# Die Form der Gesichtszüge, Säume, Finger und der Gelenke bleibt erhalten.
parts = {
    "Gesicht": ("Kopf", 1), "Ohren": ("Kopf", 1), "Augen": ("Kopf", .42),
    "Brauen": ("Kopf", .15), "Übergang": ("Kopf", .55), "Deckhaar": ("Kopf", .24),
    "Hals": ("Hals", 1), "T-Shirt": ("Shirt", 1), "Arm und Hand": ("Arm", 1),
    "Jeans": ("Jeans", 1), "Laufsohle": ("Schuh", .29), "Schaft": ("Schuh", .49),
    "Lederbesatz": ("Schuh", .14), "Flachsenkel": ("Schuh", .16)
}
result = []
for obj in bpy.context.scene.objects:
    prefix = obj.name.split("·")[0].split("|")[0].strip().split(" und Zunge")[0].split(" und Ösen")[0]
    if prefix not in parts:
        continue
    kind, ratio = parts[prefix]
    if "Doppelnähte" in obj.name:
        ratio = .12
    if "Lichtpunkte" in obj.name:
        ratio = 1
    if ratio < 1:
        modifier = obj.modifiers.new("Spieldetails", 'DECIMATE')
        modifier.ratio = ratio
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    mesh.calc_loop_triangles()
    pigment = mesh.color_attributes.get("Pigment")
    matrix = obj.matrix_world
    normal_matrix = matrix.to_3x3().inverted().transposed()
    xyz = [round(c, 6) for v in mesh.vertices for c in matrix @ v.co]
    corners = []
    # Farben liegen am Kopf auf den Punkten, an Kleidern auf den Flächen.
    # Die Normale kann an der Kante eines Stoffknicks wechseln.
    normals = mesh.corner_normals
    for tri in mesh.loop_triangles:
        for i in tri.loops:
            index = mesh.loops[i].vertex_index
            normal = (normal_matrix @ normals[i].vector).normalized()
            color = (pigment.data[index].color if pigment.domain == 'POINT'
                     else mesh.materials[tri.material_index].diffuse_color)
            corners.extend([index, *[round(c * 127) for c in normal],
                            *[round(min(1, max(0, c)) * 255) for c in color[:3]]])
    print(obj.name, len(mesh.loop_triangles))
    result.append([kind, xyz, corners])
if {part[0] for part in result} != {kind for kind, _ in parts.values()}:
    raise ValueError("Unvollständiges Standmodell")
Path(".tools/Figur/spiel.json").write_text(json.dumps(result, separators=(',', ':')))

