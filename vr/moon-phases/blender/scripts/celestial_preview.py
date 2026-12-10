"""Earth, Moon, Sun and the star sky inside Blender - for preview renders only.

The VR app draws these itself with custom shaders (day/night, city lights,
eclipse shadows), so this collection is left out of the glTF export.
"""
import bpy, math
from mathutils import Vector

TEX = "/Users/hassanbajwa/simulations/public/vr/moon-phases/assets/std/"
EARTH = Vector((0, 0, 1.25))
R_EARTH, R_MOON, ORBIT = 0.25, 0.068, 1.10


def img(name, data=False):
    i = bpy.data.images.load(TEX + name, check_existing=True)
    if data:
        i.colorspace_settings.name = "Non-Color"
    return i


def sphere(name, r, loc, coll, segs=96):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=segs // 2, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)
    bpy.ops.object.shade_smooth()
    return o


def tex_material(name, color, normal=None, normal_strength=1.0, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img(color)
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if normal:
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img(normal, data=True)
        nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = normal_strength
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m, nt, b


def run(theta_deg=120.0):
    coll = bpy.data.collections.get("Celestial_Preview")
    if coll:
        for o in list(coll.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        coll = bpy.data.collections.new("Celestial_Preview")
        bpy.context.scene.collection.children.link(coll)

    # Earth: Blue Marble + relief, shiny oceans, cloud shell, thin blue atmosphere
    earth = sphere("Earth", R_EARTH, EARTH, coll)
    m, nt, b = tex_material("Earth_Surface", "earth_day.jpg", "earth_normal.jpg", 0.6, 0.75)
    aux = nt.nodes.new("ShaderNodeTexImage"); aux.image = img("earth_aux.jpg", data=True)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(aux.outputs["Color"], sep.inputs["Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.85; mr.inputs["To Max"].default_value = 0.28
    nt.links.new(sep.outputs["Red"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    earth.data.materials.append(m)
    earth.rotation_euler = (0, 0, math.radians(200))

    clouds = sphere("Earth_Clouds", R_EARTH * 1.012, EARTH, coll)
    mc = bpy.data.materials.new("Clouds"); mc.use_nodes = True
    nt = mc.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img("earth_clouds.jpg", data=True)
    b.inputs["Base Color"].default_value = (1, 1, 1, 1)
    b.inputs["Roughness"].default_value = 1.0
    nt.links.new(t.outputs["Color"], b.inputs["Alpha"])
    mc.surface_render_method = "BLENDED"
    mc.use_backface_culling = True
    clouds.data.materials.append(mc)
    clouds.rotation_euler = (0, 0, math.radians(260))

    atm = sphere("Earth_Atmosphere", R_EARTH * 1.035, EARTH, coll)
    ma = bpy.data.materials.new("Atmosphere"); ma.use_nodes = True
    nt = ma.node_tree; nt.nodes.clear()
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.12
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.25, 0.55, 1.0, 1)
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lw.outputs["Fresnel"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mix.outputs[0], out.inputs["Surface"])
    em.inputs["Strength"].default_value = 0.35
    ma.surface_render_method = "BLENDED"
    ma.use_backface_culling = True
    atm.data.materials.append(ma)

    # Moon: LRO colour + LOLA relief. theta 0 = new moon (between Sun and Earth, on the -X side)
    th = math.radians(theta_deg)
    mp = EARTH + Vector((-math.cos(th) * ORBIT, -math.sin(th) * ORBIT, 0))
    moon = sphere("Moon", R_MOON, mp, coll, segs=128)
    mm, _, _ = tex_material("Moon_Surface", "moon_color.jpg", "moon_normal.jpg", 1.0, 0.95)
    moon.data.materials.append(mm)
    # tidal locking: the near side (texture longitude 0) faces Earth
    d = EARTH - mp
    moon.rotation_euler = (0, 0, math.atan2(d.y, d.x) + math.pi / 2 + math.pi)

    # Sun: far off on -X, plus a sun lamp for the parallel sunlight
    sun = sphere("Sun", 3.0, (-60, 0, 1.25), coll, segs=48)
    ms = bpy.data.materials.new("Sun_Surface"); ms.use_nodes = True
    nt = ms.node_tree; nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs["Color"].default_value = (1.0, 0.92, 0.75, 1)
    e.inputs["Strength"].default_value = 40.0
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o.inputs["Surface"])
    sun.data.materials.append(ms)
    sun.visible_shadow = False   # the glowing ball must not shade the Earth from its own lamp

    ld = bpy.data.lights.new("Sunlight", "SUN"); ld.energy = 6.0; ld.angle = math.radians(0.6)
    ld.color = (1.0, 0.97, 0.92)
    lo = bpy.data.objects.new("Sunlight", ld); coll.objects.link(lo)
    lo.rotation_euler = (0, math.radians(-90), 0)   # shining towards +X

    # stars: NASA Deep Star Maps as the world background
    w = bpy.data.worlds.get("Stars") or bpy.data.worlds.new("Stars")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    et = nt.nodes.new("ShaderNodeTexEnvironment"); et.image = img("stars.jpg")
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 0.6
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(et.outputs["Color"], bg.inputs["Color"]); nt.links.new(bg.outputs[0], out.inputs["Surface"])

    # remove Blender's default objects if they are still around
    for n in ("Cube", "Light", "Camera"):
        ob = bpy.data.objects.get(n)
        if ob:
            bpy.data.objects.remove(ob, do_unlink=True)

    # a camera at the start station, eye height 1.6 m, looking at the Earth
    cd = bpy.data.cameras.get("EyeCam") or bpy.data.cameras.new("EyeCam")
    cd.lens = 18
    cam = bpy.data.objects.get("EyeCam") or bpy.data.objects.new("EyeCam", cd)
    if cam.name not in coll.objects:
        coll.objects.link(cam)
    cam.location = (0.0, -2.9, 1.65)
    direction = EARTH - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    sc.view_settings.view_transform = "AgX"
    return "celestial preview ready"
