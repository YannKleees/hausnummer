"""Models trees, lamps, benches, chimneys and parasols for the city model and writes them with baked soft shade to one GLB file."""
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
rgb = lambda h: [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92 for v in (int(h[i:i + 2], 16) for i in (1, 3, 5))]


def paint(o, col):
    a = o.data.color_attributes.get("Color") or o.data.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for d in a.data: d.color = (*rgb(col), 1)
    return o


def solid(o, col, bevel=0, smooth=True):
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for f in o.data.polygons: f.use_smooth = smooth
    return paint(o, col)


def box(x, y, z, sx, sy, sz, col, bevel=.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False); return solid(o, col, bevel, False)


def cone(x, y, z, r1, r2, d, col, n=12, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=d, location=(x, y, z), rotation=rot); return solid(bpy.context.object, col, 0, smooth)


def join(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = o.data.name = name; return o


def shade(o, reach=1.5, dark=.45, floor=True, rays=90):
    """Darkens corners that see little of the sky; the colour is kept in the points of the model."""
    m = o.data; tree = BVHTree.FromPolygons([v.co for v in m.vertices], [p.vertices for p in m.polygons]); a = m.color_attributes["Color"]; random.seed(3)
    ball = [Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() for _ in range(rays)]
    for l in m.loops:
        n = l.normal; p = m.vertices[l.vertex_index].co + n * .01; free = total = 0
        for d in ball:
            d = d if d.dot(n) > 0 else -d; w = d.dot(n) * (.55 + .45 * d.z if d.z > 0 else .55 + .3 * d.z); total += d.dot(n)
            if tree.ray_cast(p, d, reach)[0] is None and not (floor and d.z < 0 and p.z + d.z * reach < 0): free += w
        k = dark + (1.3 - dark) * min(1, free / total); c = a.data[l.index].color; a.data[l.index].color = (*[min(1, v * k) for v in c[:3]], 1)
    return o


def crown(name, seed, balls, faces):
    """A crown from many round tufts, joined, roughened and reduced; it fits a box of size 1."""
    random.seed(seed); parts = []
    for x, y, z, r in balls:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, y, z)); parts.append(bpy.context.object)
    o = join(name, parts); r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = .035; bpy.ops.object.modifier_apply(modifier="r")
    for v in o.data.vertices: v.co += v.normal * (noise.noise(v.co * 5.5 + Vector((seed, 0, 0))) * .055 + noise.noise(v.co * 13) * .022)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = faces / len(o.data.polygons) / 2; bpy.ops.object.modifier_apply(modifier="d")
    c = [v.co for v in o.data.vertices]; lo = [min(p[i] for p in c) for i in range(3)]; hi = [max(p[i] for p in c) for i in range(3)]
    for v in o.data.vertices: v.co = [(v.co[i] - (lo[i] + hi[i]) / 2) / (hi[i] - lo[i]) for i in range(3)]
    for f in o.data.polygons: f.use_smooth = True
    paint(o, "#ffffff"); return shade(o, .45, .30, False)


tufts = lambda seed, n, wide, high: (random.seed(seed), [(0, 0, 0, .30)] + [(math.cos(i * 2.4) * wide * (1 - abs(z := (i + .5) / n * 2 - 1) ** 2 * .6), math.sin(i * 2.4) * wide * (1 - abs(z) ** 2 * .6), z * high, random.uniform(.15, .23)) for i in range(n)])[1]
out = [crown("laub1", 1, tufts(1, 13, .30, .27), 420), crown("laub2", 5, tufts(5, 11, .26, .36), 400), crown("laub3", 9, tufts(9, 16, .34, .20), 440), crown("busch", 4, tufts(4, 7, .28, .10), 160)]
stem = [cone(0, 0, .5, .5, .32, 1, "#7d6a57", 9)] + [cone(math.cos(a) * .55, math.sin(a) * .55, .98, .2, .08, .55, "#7d6a57", 6, (math.sin(a) * -.0 + .55 * -math.sin(a), .55 * math.cos(a), 0)) for a in (0.4, 2.5, 4.6)]
out.append(join("stamm2", stem))
# street lamp, 6 m high; the light is its own part, because it shines at night
out.append(shade(join("laterne", [cone(0, 0, .35, .13, .09, .7, "#4b5358"), cone(0, 0, 3.0, .065, .045, 5.4, "#4b5358", 8), box(.45, 0, 5.72, 1.0, .07, .07, "#4b5358"), box(1.0, 0, 5.70, .62, .24, .10, "#4b5358", .03)])))
out.append(join("licht", [box(1.0, 0, 5.63, .5, .18, .05, "#fff2cf", 0)]))
wood, iron = "#b98a5c", "#4b5358"
out.append(shade(join("bank", [box(0, y, .46, 1.8, .11, .05, wood) for y in (-.16, 0, .16)] + [box(0, .27, z, 1.8, .05, .12, wood) for z in (.66, .84)] + [box(x, .03, .22, .07, .48, .44, iron) for x in (-.72, .72)])))
out.append(shade(join("schornstein", [box(0, 0, .3, .85, .6, 1.6, "#c08d76", .02), box(0, 0, 1.13, 1.0, .75, .12, "#dcd6cc", .02), cone(-.2, 0, 1.32, .12, .1, .3, "#8c5a45"), cone(.2, 0, 1.32, .12, .1, .3, "#8c5a45")])))
out.append(shade(join("kasten", [box(0, 0, .8, 3.2, 2.4, 1.8, "#ece8df", .04), box(0, 0, 1.74, 3.5, 2.7, .12, "#cfcbc2", .02), box(0, -1.21, .75, .9, .05, 1.5, "#8f979b", .01)])))
# parasol with round table and two chairs
roof = []
for i in range(8):
    a, b = i * math.pi / 4, (i + 1) * math.pi / 4; m = bpy.data.meshes.new("s"); m.from_pydata([(0, 0, 2.75), (math.cos(a) * 1.55, math.sin(a) * 1.55, 2.15), (math.cos(b) * 1.55, math.sin(b) * 1.55, 2.15), (math.cos(a) * 1.55, math.sin(a) * 1.55, 1.98), (math.cos(b) * 1.55, math.sin(b) * 1.55, 1.98)], [], [(0, 1, 2), (1, 3, 4, 2)])
    o = bpy.data.objects.new("s", m); bpy.context.collection.objects.link(o); roof.append(paint(o, "#f0553d" if i % 2 else "#fffaf0"))
chair = lambda s: [box(s * 1.0, 0, .42, .46, .46, .06, "#f3efe6"), box(s * 1.24, 0, .72, .05, .46, .6, "#f3efe6")] + [box(s * 1.0 + x, y, .2, .04, .04, .4, iron, 0) for x in (-.2, .2) for y in (-.2, .2)]
out.append(shade(join("schirm", roof + [cone(0, 0, 1.4, .035, .035, 2.8, "#d9d4c8", 8), cone(0, 0, .72, .5, .5, .05, "#f3efe6", 20), cone(0, 0, .05, .3, .26, .1, iron, 14)] + chair(1) + chair(-1)), 1.2, .55))
m = bpy.data.materials.new("m"); m.use_nodes = True
for o in out: o.data.materials.clear(); o.data.materials.append(m); print(o.name, len(o.data.polygons))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=True, export_texcoords=False, export_materials="EXPORT", export_apply=True)
# a picture to check the models
if len(sys.argv) > 2:
    s = bpy.context.scene; n = m.node_tree; v = n.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Color"; n.links.new(v.outputs[0], n.nodes["Principled BSDF"].inputs["Base Color"]); spot = 0
    for o in out:
        k = 4 if o.name.startswith("laub") else 2 if o.name in ("busch", "stamm2") else 1; o.scale = (k,) * 3; o.location = (spot, 0, k / 2 if "laub" in o.name else 0); spot += 4.3
    bpy.ops.mesh.primitive_plane_add(size=200); l = bpy.data.lights.new("l", "SUN"); l.energy = 3; l.angle = .1; q = bpy.data.objects.new("l", l); q.rotation_euler = (.7, .3, 0); bpy.context.collection.objects.link(q)
    w = s.world = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.8, .86, .95, 1); c = bpy.data.cameras.new("c"); c.lens = 60; e = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(e); mid = Vector((spot / 2 - 2, 0, 2)); e.location = mid + Vector((0, -88, 26)); e.rotation_euler = (mid - e.location).to_track_quat("-Z", "Y").to_euler(); s.camera = e
    s.render.engine = "CYCLES"; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 1500, 330; s.render.filepath = sys.argv[1]; bpy.ops.render.render(write_still=True)
