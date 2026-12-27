# Blender: blender -b -P people.py -- <Rocketbox dir> <out dir> <key> ...
# Microsoft Rocketbox avatars (MIT) become the people of the site: other clothes, readable bone names, light files.
# Two files each: <key>.glb for the galleries, <key>-s.glb for the small figures on the first screen.
import bpy, os, sys
import numpy as np

src, out, *keys = sys.argv[sys.argv.index("--") + 1:]
WHO = {"aic": "Business_Female_01", "cma": "Business_Female_02", "met": "Business_Male_05", "docent": "Female_Adult_09", "teacher": "Male_Adult_07",
       "kid0": "Male_Child_01", "kid1": "Female_Child_01", "kid2": "Male_Child_02", "kid3": "Female_Child_02", "kid4": "Male_Child_01", "kid5": "Female_Child_01"}
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


class Cloth:
    """A colour texture, read from the top left; x and y go from 0 to 1."""
    def __init__(self, image):
        w, h = image.size
        a = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(a)
        self.image, self.a = image, a.reshape(h, w, 4)[::-1].copy()
        self.y, self.x = np.mgrid[0:h, 0:w].astype(np.float32); self.x /= w; self.y /= h
        self.r, self.g, self.b = (self.a[..., i].copy() for i in range(3)); self.lum = self.r * .3 + self.g * .59 + self.b * .11
    def dye(self, mask, color, keep=0.55):
        """New colour, old folds."""
        if not mask.any(): return
        shade = (self.lum / max(1e-4, float(np.median(self.lum[mask])))) ** keep
        self.a[mask, :3] = np.clip(rgb(color)[None] * np.clip(shade[mask], .25, 1.7)[:, None], 0, 1)
    def area(self, color, pts):
        inside = np.zeros(self.x.shape, bool)
        for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
            if y1 != y2: inside ^= ((y1 > self.y) != (y2 > self.y)) & (self.x < (x2 - x1) * (self.y - y1) / (y2 - y1) + x1)
        self.a[inside, :3] = rgb(color)
    def band(self, color, w, x1, y1, x2, y2):
        self.area(color, [(x1 - w, y1), (x1 + w, y1), (x2 + w, y2), (x2 - w, y2)])
    def dot(self, color, x, y, r): self.a[(self.x - x) ** 2 + (self.y - y) ** 2 < r * r, :3] = rgb(color)
    def card(self, x, y, stripe):
        self.area("#fdfbf5", [(x - .023, y), (x + .023, y), (x + .023, y + .062), (x - .023, y + .062)]); self.area(stripe, [(x - .023, y), (x + .023, y), (x + .023, y + .013), (x - .023, y + .013)])
        self.area("#8a909a", [(x - .015, y + .022), (x + .001, y + .022), (x + .001, y + .044), (x - .015, y + .044)])
        for k in (0, .009, .018): self.area("#8a909a", [(x + .005, y + .023 + k), (x + .018, y + .023 + k), (x + .018, y + .026 + k), (x + .005, y + .026 + k)])
    def done(self): self.image.pixels.foreach_set(self.a[::-1].ravel()); self.image.update()


def dress(key, t):
    mid, sleeves = (t.x > .29) & (t.x < .71), (t.y > .25) & (t.y < .53)
    if key == "aic":  # blue-grey jacket, red lanyard with a card
        t.dye((t.lum < .3) & (mid | sleeves) & (abs(t.b - t.r) < .12), "#40608a", .7)
        for s in (-1, 1): t.band("#b3202c", .0055, .5 + s * .05, .53, .5 + s * .004, .69)
        t.card(.405, .6, "#b3202c")
    if key == "cma":  # blue jacket, purple scarf, a brass pin
        t.dye((t.r > t.g * 1.35) & (t.lum < .42) & ~((t.y < .27) & ~mid), "#3a5088", .8)
        t.dye((t.x > .41) & (t.x < .59) & (t.y > .46) & (t.y < .9) & (abs(t.r - t.b) < .16) & (t.lum > .06) & (t.r <= t.g * 1.35), "#6d4590", .35)
        t.dye(~mid & (t.y > .52), "#26345a", .5)
        t.dot("#7a5716", .605, .6, .0095); t.dot("#f0c768", .604, .599, .0075)
    if key == "met":  # dark blue suit, white shirt, burgundy tie, a silver badge and a card
        shirt = (t.b > t.g * 1.25) & (t.r > t.g * 1.15) & (t.lum > .12)
        t.dye(~shirt & (t.lum < .32) & (t.r < t.b * 1.5 + .03) & (t.y < .845), "#272e47", .55)
        t.dye(shirt, "#f3f1ec", .3)
        t.dye((t.y > .855) & (t.x > .36) & (t.x < .6), "#8c1f38", .6)  # the tie has its own corner
        t.dot("#5c6472", .592, .604, .0135); t.dot("#dfe4ea", .591, .603, .0115); t.dot("#8993a3", .591, .603, .005); t.card(.405, .6, "#8c1f38")
    if key == "docent":  # a coral cardigan
        t.dye((t.r > t.b * 1.12) & (t.lum > .12) & (t.lum < .6) & (mid | sleeves) & ~((t.y > .42) & (t.y < .56) & (abs(t.x - .5) < .035)), "#dd8068", .8)
    if key == "kid1": t.dye((t.r > t.g * 1.6) & (t.b > t.g * 1.6), "#2f8a8c", .8)
    if key == "kid4": t.dye((t.b > t.r * 1.25) & (t.x > .31) & (t.x < .69), "#d9982f", .8); t.dye((t.b > t.r * 1.5) & (t.y > .42) & (t.y < .85) & ~((t.x > .31) & (t.x < .69)), "#d9982f", .8)
    if key == "kid5": t.dye((t.r > t.g * 1.6) & (t.b > t.g * 1.6), "#c2503f", .8)


for key in keys:
    who = WHO[key]; d = f"{src}/{who}"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f"{d}/{who}.fbx", ignore_leaf_bones=True)
    rig = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    body = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in list(bpy.context.scene.objects):
        if o is not rig and o not in body: bpy.data.objects.remove(o)
        else: o.animation_data_clear()
    bpy.ops.object.select_all(action="SELECT"); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for b in rig.data.bones: b.name = b.name.split(" ", 1)[1].replace(" ", "")
    pics = {}
    for m in {m for o in body for m in o.data.materials}:
        part = m.name.split(".")[0]; m.use_nodes = True; n = m.node_tree.nodes; n.clear()
        end, p = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeBsdfPrincipled"); link = m.node_tree.links.new; link(p.outputs[0], end.inputs[0])
        p.inputs["Roughness"].default_value = .62 if part.endswith("head") else .86; p.inputs["Metallic"].default_value = 0
        c = n.new("ShaderNodeTexImage")
        f = f"{d}/{part}_color.tga"; clear = not os.path.exists(f)
        if clear: f = f"{d}/{part}_opacity_color.tga"
        c.image = pics.setdefault(part, bpy.data.images.load(f)); link(c.outputs[0], p.inputs["Base Color"])
        if clear or "opacity" in part: link(c.outputs[1], p.inputs["Alpha"]); m.surface_render_method = "DITHERED"
        if part.endswith("_body"): t = Cloth(c.image); dress(key, t); t.done()
        f = f"{d}/{part}_normal.tga"
        if os.path.exists(f):
            i, k = n.new("ShaderNodeTexImage"), n.new("ShaderNodeNormalMap"); i.name = "N"; i.image = bpy.data.images.load(f); i.image.colorspace_settings.name = "Non-Color"; link(i.outputs[0], k.inputs[1]); link(k.outputs[0], p.inputs["Normal"])
    def save(name, side, tris):
        for im in bpy.data.images:
            if im.size[0]: s = side if im.colorspace_settings.name == "sRGB" else side // 2; im.scale(min(s, im.size[0]), min(s, im.size[1]))
        for o in body:
            if tris: x = o.modifiers.new("less", "DECIMATE"); x.ratio = min(1, tris / sum(len(q.vertices) - 2 for q in o.data.polygons)); o.modifiers.move(len(o.modifiers) - 1, 0)
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True, export_apply=False, export_animations=False, export_morph=False, export_image_format="WEBP", export_image_quality=82, export_def_bones=False,
                                  export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14)
        return os.path.getsize(f"{out}/{name}.glb") // 1000
    a = save(key, 1024, 0)
    for m in bpy.data.materials:  # far away the folds are in the colour
        if m.use_nodes and "N" in m.node_tree.nodes: m.node_tree.nodes.remove(m.node_tree.nodes["N"])
    for o in body:
        bpy.context.view_layer.objects.active = o; n = sum(len(q.vertices) - 2 for q in o.data.polygons)
        x = o.modifiers.new("less", "DECIMATE"); x.ratio = min(1, 3200 / n); bpy.ops.object.modifier_move_to_index(modifier="less", index=0); bpy.ops.object.modifier_apply(modifier="less")
    b = save(f"{key}-s", 256, 0)
    print("DONE", key, who, a, "KB", b, "KB", [round(v, 2) for v in body[0].dimensions], flush=True)
