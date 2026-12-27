# Blender: blender -b -P model.py -- <in dir> <out dir> <id>:<largest side in m> ...
# A museum's scan becomes a light GLB for the web: standing on y = 0, in metres, with a small picture of its front.
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

src, out, *jobs = sys.argv[sys.argv.index("--") + 1:]
for job in jobs:
    name, big = job.split(":")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{src}/{name}.glb")
    parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    o = bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # The file splits the surface along texture seams: close them first, or simplifying tears it there.
    m = bmesh.new(); m.from_mesh(o.data)
    bmesh.ops.remove_doubles(m, verts=m.verts, dist=max(o.dimensions) * 2e-6)
    faces = sum(len(f.verts) - 2 for f in m.faces); m.to_mesh(o.data); m.free()
    bpy.ops.mesh.customdata_custom_splitnormals_clear(); o.data.shade_smooth()
    if faces > 36000:
        d = o.modifiers.new("less", "DECIMATE"); d.ratio = 36000 / faces
        bpy.ops.object.modifier_apply(modifier="less")
    box = [Vector(v) for v in o.bound_box]
    lo, hi = Vector(map(min, zip(*box))), Vector(map(max, zip(*box)))
    # Most scans are in metres. One that is more than 15 % off the catalogue's own measurement is scaled to it.
    k = float(big) / max(hi - lo)
    k = k if abs(math.log(k)) > 0.14 else 1
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    size = (hi - lo) * k
    for im in bpy.data.images:
        most, (w, h) = (1536 if im.colorspace_settings.name == "sRGB" else 768), im.size
        if max(w, h) > most:
            im.scale(round(w * most / max(w, h)), round(h * most / max(w, h)))
    for x in list(bpy.context.scene.objects):
        if x is not o:
            bpy.data.objects.remove(x)
    o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True, export_animations=False, export_image_format="JPEG", export_image_quality=76,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14)
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"; s.view_settings.view_transform = "AgX"; s.eevee.taa_render_samples = 24
    world = s.world = bpy.data.worlds.new("w"); world.color = (0.32, 0.3, 0.28); world.use_nodes = False
    r = max(size)
    def lamp(x, y, z, power, wide):
        l = bpy.data.lights.new("l", "AREA"); l.energy = power * r * r; l.size = wide * r
        p = bpy.data.objects.new("l", l); s.collection.objects.link(p); p.location = (x * r, y * r, z * r)
        p.rotation_euler = (Vector((0, 0, size.z / 2)) - p.location).to_track_quat("-Z", "Y").to_euler()
    lamp(-1.5, -1.8, 1.9, 90, 1.2); lamp(1.9, -1.0, 0.8, 26, 1.6); lamp(0.6, 1.8, 1.6, 60, 1)
    c = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", c); s.collection.objects.link(cam); s.camera = cam
    c.lens = 85; f = 2 * math.atan(18 / 85); cam.location = (0, -(r * 1.16 / 2) / math.tan(f / 2) - size.y / 2, size.z / 2); cam.rotation_euler = (math.pi / 2, 0, 0); c.clip_start = 0.001
    s.render.film_transparent = False
    pad = 1.16; w, h = max(size.x, r * 0.5) * pad, max(size.z, r * 0.5) * pad; s.render.resolution_x, s.render.resolution_y = round(600 * w / max(w, h)), round(600 * h / max(w, h))
    s.render.image_settings.file_format = "JPEG"; s.render.image_settings.quality = 80; s.render.filepath = f"{out}/{name}.jpg"
    bpy.ops.render.render(write_still=True)
    print("DONE", name, faces, "x%.2f" % k, "%.3f x %.3f x %.3f m" % (size.z, size.x, size.y), "%.2f MB" % (os.path.getsize(f"{out}/{name}.glb") / 1e6), flush=True)
