"""Export the edited Blender collection from the project root. Keep object names and origins."""
import bpy, gzip, json, os
from pathlib import Path

target = Path("riverkit.bin")
old = json.loads(gzip.decompress(target.read_bytes()))
kit = {}
graph = bpy.context.evaluated_depsgraph_get()
for name in old:
    obj = bpy.context.scene.objects[name].evaluated_get(graph)
    mesh = obj.to_mesh()
    mesh.calc_loop_triangles()
    palette = []
    for m in mesh.materials:
        # The viewport material colour is the runtime albedo.
        rgb = m.diffuse_color[:3]
        palette.append("".join(f"{round(max(0,min(1,c))**(1/2.2)*255):02x}" for c in rgb))
    points = []
    for v in mesh.vertices:
        p = obj.matrix_world.to_3x3() @ v.co
        points.append([round(a,6) for a in (p.x,p.z,-p.y)])
    triangles = [[*t.vertices,t.material_index] for t in mesh.loop_triangles]
    assert triangles and palette and max(t[3] for t in triangles)<len(palette),name
    kit[name] = [palette,points,triangles]
    obj.to_mesh_clear()
temp = target.with_suffix(".tmp")
temp.write_bytes(gzip.compress(json.dumps(kit,separators=(',',':')).encode(),mtime=0))
os.replace(temp,target)
print("Exported", len(kit), "assemblies")
