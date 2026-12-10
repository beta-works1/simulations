"""Moon Phases VR - observation deck scene.

Blender is Z-up; the glTF export turns it Y-up for three.js (Blender -Y = three +Z).
Units are metres at real human scale, so the deck is walkable in a headset.

Layout
  Earth centre       (0, 0, 1.25)   radius 0.25  (teaching scale, not to scale)
  Moon orbit         radius 1.10 around Earth, in the Earth's horizontal plane
  Sunlight           from -X (the Sun sits far off on the -X side)
  Deck ring          r 1.55 .. 3.20, floor at z = 0; glass floor over the centre
  Start station      (0, -2.35, 0) facing +Y, so the Sun is on the student's left
                     (the same view as the 2D lab: sunlight from the left)

Objects three.js looks up by name: Station_*, Console_Rig, Dial_Knob,
Lever_Pivot, Screen, Panel_Anchor, Earth_Anchor, Sun_Anchor.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix

EARTH_Z = 1.25
DECK_R0, DECK_R1 = 1.55, 3.20
PANELS = 24
CYAN = (0.18, 0.75, 1.0)


# ---------------------------------------------------------------- helpers
def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.curves):
        for b in list(coll):
            if b.users == 0:
                coll.remove(b)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def mat(name, color, metallic=0.0, rough=0.5, emit=None, strength=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    return m


def obj_from_bm(name, bm, coll, material=None, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if material:
        me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return o


def empty(name, loc, coll, rot=(0, 0, 0), parent=None, size=0.1):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = size
    e.location = loc
    e.rotation_euler = rot
    coll.objects.link(e)
    if parent:
        e.parent = parent
    return e


def sector(bm, r0, r1, a0, a1, z0, z1, segs, caps=True):
    """Closed solid annular sector (a wedge of a ring)."""
    top, bot = [], []
    for i in range(segs + 1):
        a = a0 + (a1 - a0) * i / segs
        c, s = math.cos(a), math.sin(a)
        top.append((bm.verts.new((r0 * c, r0 * s, z1)), bm.verts.new((r1 * c, r1 * s, z1))))
        bot.append((bm.verts.new((r0 * c, r0 * s, z0)), bm.verts.new((r1 * c, r1 * s, z0))))
    for i in range(segs):
        ti0, to0 = top[i]; ti1, to1 = top[i + 1]
        bi0, bo0 = bot[i]; bi1, bo1 = bot[i + 1]
        bm.faces.new((ti0, to0, to1, ti1))      # top
        bm.faces.new((bi0, bi1, bo1, bo0))      # bottom
        bm.faces.new((to0, bo0, bo1, to1))      # outer wall
        bm.faces.new((ti0, ti1, bi1, bi0))      # inner wall
    if caps:
        bm.faces.new((top[0][0], bot[0][0], bot[0][1], top[0][1]))
        bm.faces.new((top[-1][0], top[-1][1], bot[-1][1], bot[-1][0]))


def ring(bm, r0, r1, z0, z1, segs=96):
    sector(bm, r0, r1, 0, 2 * math.pi, z0, z1, segs, caps=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)


def box(bm, size, loc=(0, 0, 0), rot=None):
    r = bmesh.ops.create_cube(bm, size=1.0)
    m = Matrix.Translation(loc)
    if rot:
        m = m @ rot
    m = m @ Matrix.Diagonal((*size, 1))
    bmesh.ops.transform(bm, matrix=m, verts=r["verts"])
    return r["verts"]


def cyl(bm, r, depth, loc=(0, 0, 0), segs=24, rot=None, r2=None):
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    m = Matrix.Translation(loc)
    if rot:
        m = m @ rot
    bmesh.ops.transform(bm, matrix=m, verts=res["verts"])
    return res["verts"]


def torus(name, major, minor, z, coll, material, maj_seg=128, min_seg=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=maj_seg,
                                     minor_segments=min_seg, location=(0, 0, z))
    o = bpy.context.active_object
    o.name = name
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)
    o.data.materials.append(material)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def bevel(o, width=0.006, segments=2):
    m = o.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.harden_normals = True
    return m


# ---------------------------------------------------------------- materials
def materials():
    return dict(
        hull=mat("Deck_Hull", (0.055, 0.06, 0.07), metallic=0.85, rough=0.42),
        grip=mat("Deck_Grip", (0.025, 0.027, 0.032), metallic=0.2, rough=0.88),
        trim=mat("Brushed_Aluminium", (0.62, 0.64, 0.67), metallic=1.0, rough=0.32),
        dark=mat("Gunmetal", (0.12, 0.13, 0.15), metallic=0.9, rough=0.38),
        rubber=mat("Knob_Rubber", (0.03, 0.03, 0.035), metallic=0.0, rough=0.7),
        led=mat("LED_Cyan", (0.02, 0.05, 0.08), emit=CYAN, strength=2.5),
        led_soft=mat("LED_Soft", (0.02, 0.04, 0.06), emit=CYAN, strength=1.2),
        amber=mat("LED_Amber", (0.08, 0.04, 0.0), emit=(1.0, 0.62, 0.12), strength=5.0),
        glass=mat("Floor_Glass", (0.02, 0.05, 0.09), metallic=0.0, rough=0.06, alpha=0.38),
        screen=mat("Screen", (0.0, 0.0, 0.0), rough=0.2, emit=(0.05, 0.08, 0.12), strength=1.0),
        panel=mat("Panel_Glass", (0.01, 0.02, 0.03), rough=0.15, emit=(0.02, 0.05, 0.08), strength=1.0),
        pad=mat("Pad_Base", (0.06, 0.07, 0.08), metallic=0.8, rough=0.35),
    )


# ---------------------------------------------------------------- deck
def build_deck(coll, M):
    # floor panels with seams and a grip inset
    gap = 0.006
    bm = bmesh.new()
    gm = bmesh.new()
    for i in range(PANELS):
        a0 = 2 * math.pi * i / PANELS
        a1 = 2 * math.pi * (i + 1) / PANELS
        sector(bm, DECK_R0 + 0.012, DECK_R1, a0 + gap / DECK_R0, a1 - gap / DECK_R0, -0.12, 0.0, 6)
        inset = 0.09
        sector(gm, DECK_R0 + 0.012 + inset, DECK_R1 - inset, a0 + inset / 2.2, a1 - inset / 2.2, 0.0, 0.004, 6)
    floor = obj_from_bm("Deck_Floor", bm, coll, M["hull"])
    bevel(floor, 0.004, 1)
    obj_from_bm("Deck_Grip", gm, coll, M["grip"])

    # glowing edge strips
    bm = bmesh.new(); ring(bm, DECK_R0, DECK_R0 + 0.012, -0.01, 0.006)
    obj_from_bm("Deck_InnerLight", bm, coll, M["led"])
    bm = bmesh.new(); ring(bm, DECK_R0, DECK_R0 + 0.012, -0.12, -0.01)
    obj_from_bm("Deck_InnerWall", bm, coll, M["hull"])
    bm = bmesh.new(); ring(bm, DECK_R1, DECK_R1 + 0.035, -0.14, 0.02)
    obj_from_bm("Deck_OuterTrim", bm, coll, M["trim"])

    # glass floor over the centre: walk into the middle to "be the Earth"
    bm = bmesh.new(); cyl(bm, DECK_R0, 0.02, (0, 0, -0.01), segs=96)
    obj_from_bm("Glass_Floor", bm, coll, M["glass"])

    # underside: tapered hull, ribs and a central projector hub (seen through the glass)
    hull = bmesh.new()
    res = bmesh.ops.create_cone(hull, cap_ends=False, segments=72, radius1=1.9, radius2=DECK_R1, depth=0.75)
    bmesh.ops.translate(hull, vec=(0, 0, -0.12 - 0.375), verts=res["verts"])
    obj_from_bm("Deck_Underhull", hull, coll, M["hull"], smooth=True)
    bm = bmesh.new()
    for i in range(12):
        a = 2 * math.pi * (i + 0.5) / 12
        rot = Matrix.Rotation(a, 4, "Z")
        box(bm, (1.4, 0.06, 0.18), (1.25 * math.cos(a) + 0.8 * math.cos(a), 1.25 * math.sin(a) + 0.8 * math.sin(a), -0.6), rot)
    obj_from_bm("Deck_Ribs", bm, coll, M["dark"])
    bm = bmesh.new()
    cyl(bm, 0.55, 0.3, (0, 0, -0.75), segs=48)
    cyl(bm, 0.35, 0.25, (0, 0, -0.5), segs=48)
    obj_from_bm("Projector_Hub", bm, coll, M["dark"], smooth=False)
    bm = bmesh.new(); ring(bm, 0.36, 0.42, -0.4, -0.37, 64)
    obj_from_bm("Projector_Glow", bm, coll, M["led"])

    # railing on the outer edge
    bm = bmesh.new()
    rr = DECK_R1 - 0.08
    for i in range(PANELS):
        a = 2 * math.pi * i / PANELS
        cyl(bm, 0.022, 1.02, (rr * math.cos(a), rr * math.sin(a), 0.51), segs=12)
        cyl(bm, 0.045, 0.02, (rr * math.cos(a), rr * math.sin(a), 0.01), segs=16)
    posts = obj_from_bm("Rail_Posts", bm, coll, M["trim"], smooth=True)
    torus("Rail_Top", rr, 0.028, 1.03, coll, M["trim"])
    torus("Rail_Mid", rr, 0.014, 0.55, coll, M["trim"])
    torus("Rail_LED", rr - 0.02, 0.006, 1.0, coll, M["led_soft"], min_seg=6)


# ---------------------------------------------------------------- stations
def build_stations(coll, M):
    """Teleport pads around the ring, plus the centre pad (be the Earth)."""
    stations = {
        "Station_Start": (0, -2.35, 0, 0.0),
        "Station_East": (2.35, 0, 0, math.pi / 2),
        "Station_North": (0, 2.35, 0, math.pi),
        "Station_West": (-2.35, 0, 0, -math.pi / 2),
        "Station_Earth": (0, 0, 0, 0.0),
    }
    pads = bmesh.new(); glow = bmesh.new()
    for name, (x, y, z, yaw) in stations.items():
        # yaw: rotation about Z so the station's local +Y faces the Earth
        empty(name, (x, y, z), coll, rot=(0, 0, yaw), size=0.3)
        if name == "Station_Earth":
            continue
        cyl(pads, 0.32, 0.012, (x, y, 0.006), segs=48)
        g = bmesh.new()
        res = bmesh.ops.create_circle(glow, segments=48, radius=0.3)
        ring_verts = res["verts"]
        bmesh.ops.translate(glow, vec=(x, y, 0.0125), verts=ring_verts)
        g.free()
    obj_from_bm("Pad_Bases", pads, coll, M["pad"])
    # glowing pad rings as thin tubes
    for name, (x, y, z, yaw) in stations.items():
        if name == "Station_Earth":
            continue
        o = torus("PadRing_" + name.split("_")[1], 0.29, 0.008, 0.016, coll, M["led"], maj_seg=48, min_seg=6)
        o.location = (x, y, 0.016)
    glow.free()


# ---------------------------------------------------------------- console
def build_console(coll, M):
    """A hovering lectern: the student's control desk. It glides to whichever station they stand at."""
    rig = empty("Console_Rig", (0, -2.35, 0), coll, size=0.25)

    # lectern body to the student's front-right, facing them
    # front of the desk (local -Y) turned back towards the student at the rig origin
    body = empty("Console_Body", (0.66, 0.36, 0), coll, rot=(0, 0, math.atan2(-0.66, 0.36)), parent=rig, size=0.15)
    bm = bmesh.new()
    box(bm, (0.5, 0.34, 0.62), (0, 0, 0.62))              # column
    box(bm, (0.36, 0.26, 0.04), (0, 0, 0.29))             # lower skirt
    tilt = Matrix.Rotation(math.radians(28), 4, "X")
    box(bm, (0.64, 0.46, 0.05), (0, -0.05, 0.98), tilt)   # sloped desk top
    o = obj_from_bm("Console_Shell", bm, coll, M["dark"])
    o.parent = body
    bevel(o, 0.012, 3)
    bm = bmesh.new(); box(bm, (0.66, 0.48, 0.012), (0, -0.05, 1.008), tilt)
    t = obj_from_bm("Console_Trim", bm, coll, M["trim"]); t.parent = body; bevel(t, 0.004, 1)
    # hover glow underneath
    bm = bmesh.new(); cyl(bm, 0.16, 0.02, (0, 0, 0.26), segs=32)
    g = obj_from_bm("Console_Thruster", bm, coll, M["led"]); g.parent = body

    # desk surface frame: x across the desk, y up the slope
    desk = empty("Desk_Frame", (0, -0.05, 1.035), coll, rot=(math.radians(28), 0, 0), parent=body, size=0.08)

    # glass screen on the desk: three.js draws the UI here
    bm = bmesh.new(); box(bm, (0.40, 0.30, 0.006), (-0.06, 0.02, 0.0))
    p = obj_from_bm("Panel_Glass", bm, coll, M["panel"]); p.parent = desk
    empty("Panel_Anchor", (-0.06, 0.02, 0.004), coll, parent=desk, size=0.05)

    # time dial (grab and twist): pivot at its centre, local Z = twist axis
    dial = empty("Dial_Knob", (0.215, 0.07, 0.0), coll, parent=desk, size=0.06)
    bm = bmesh.new()
    cyl(bm, 0.062, 0.045, (0, 0, 0.0225), segs=48)
    for i in range(30):
        a = 2 * math.pi * i / 30
        box(bm, (0.008, 0.006, 0.04), (0.063 * math.cos(a), 0.063 * math.sin(a), 0.022), Matrix.Rotation(a, 4, "Z"))
    k = obj_from_bm("Dial_Body", bm, coll, M["rubber"], smooth=False); k.parent = dial
    bm = bmesh.new(); cyl(bm, 0.05, 0.006, (0, 0, 0.047), segs=48)
    c = obj_from_bm("Dial_Cap", bm, coll, M["trim"]); c.parent = dial
    bm = bmesh.new(); box(bm, (0.008, 0.035, 0.004), (0, 0.025, 0.051))
    n = obj_from_bm("Dial_Pointer", bm, coll, M["amber"]); n.parent = dial
    bm = bmesh.new(); ring(bm, 0.075, 0.082, 0.0, 0.003, 48)
    r = obj_from_bm("Dial_Ring", bm, coll, M["led_soft"]); r.parent = desk; r.location = (0.215, 0.07, 0.0)

    # orbit-tilt lever (grab and pull): pivot at the hinge, rotates about local X
    bm = bmesh.new(); box(bm, (0.05, 0.16, 0.02), (0.215, -0.1, 0.01))
    s = obj_from_bm("Lever_Slot", bm, coll, M["trim"]); s.parent = desk; bevel(s, 0.004, 1)
    lever = empty("Lever_Pivot", (0.215, -0.1, 0.02), coll, parent=desk, size=0.05)
    bm = bmesh.new()
    cyl(bm, 0.009, 0.11, (0, 0, 0.055), segs=16)
    h = obj_from_bm("Lever_Rod", bm, coll, M["trim"], smooth=True); h.parent = lever
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=0.024)
    bmesh.ops.translate(bm, vec=(0, 0, 0.12), verts=bm.verts)
    b = obj_from_bm("Lever_Knob", bm, coll, M["amber"], smooth=True); b.parent = lever

    # "Seen from Earth" monitor, floating to the student's front-left
    mon = empty("Monitor", (-0.85, 0.62, 1.42), coll, rot=(0, 0, math.atan2(0.85, 0.62)), parent=rig, size=0.15)
    bm = bmesh.new(); box(bm, (0.46, 0.035, 0.46), (0, 0.0, 0))
    f = obj_from_bm("Monitor_Frame", bm, coll, M["dark"]); f.parent = mon; bevel(f, 0.01, 3)
    bm = bmesh.new(); box(bm, (0.41, 0.004, 0.41), (0, -0.019, 0))
    sc = obj_from_bm("Screen", bm, coll, M["screen"]); sc.parent = mon
    bm = bmesh.new(); box(bm, (0.41, 0.006, 0.01), (0, -0.02, -0.222))
    l = obj_from_bm("Monitor_LED", bm, coll, M["led"]); l.parent = mon
    bm = bmesh.new(); cyl(bm, 0.06, 0.015, (0, 0.0, -0.31), segs=32)
    th = obj_from_bm("Monitor_Thruster", bm, coll, M["led"]); th.parent = mon


# ---------------------------------------------------------------- anchors for the sky objects
def build_anchors(coll):
    empty("Earth_Anchor", (0, 0, EARTH_Z), coll, size=0.3)
    empty("Sun_Anchor", (-60, 0, EARTH_Z), coll, size=2.0)


def run():
    clear()
    M = materials()
    deck = collection("Deck")
    build_deck(deck, M)
    build_stations(deck, M)
    build_console(deck, M)
    build_anchors(deck)
    bpy.context.view_layer.update()
    return "deck built: %d objects" % len(deck.all_objects)
