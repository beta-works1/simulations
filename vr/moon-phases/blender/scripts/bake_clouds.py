"""Procedural Earth cloud map, rendered as a seamless equirectangular image.

A panoramic (equirectangular) Cycles camera looks at a world shader whose noise
is driven by the view direction, so the map has no seam and no pole pinching.
Coverage follows real climate bands: the equatorial convergence zone, dry
subtropics (~25 deg), stormy mid-latitudes (45-65 deg) and moderate polar cloud.
"""
import bpy, math

OUT = "/Users/hassanbajwa/simulations/public/vr/moon-phases/assets/"


def build(size=4096, path=OUT + "std/earth_clouds.jpg", seed=3.7):
    sc = bpy.data.scenes.get("CloudBake") or bpy.data.scenes.new("CloudBake")
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 8
    sc.cycles.use_denoising = False
    sc.render.resolution_x = size
    sc.render.resolution_y = size // 2
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.color_mode = "BW"
    sc.render.image_settings.quality = 90

    cam_data = bpy.data.cameras.get("CloudCam") or bpy.data.cameras.new("CloudCam")
    cam_data.type = "PANO"
    cam_data.panorama_type = "EQUIRECTANGULAR"
    cam = bpy.data.objects.get("CloudCam") or bpy.data.objects.new("CloudCam", cam_data)
    if cam.name not in sc.collection.objects:
        sc.collection.objects.link(cam)
    cam.location = (0, 0, 0)
    cam.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    sc.camera = cam

    w = bpy.data.worlds.get("CloudWorld") or bpy.data.worlds.new("CloudWorld")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new

    tc = N("ShaderNodeTexCoord")
    nrm = N("ShaderNodeVectorMath"); nrm.operation = "NORMALIZE"
    L(tc.outputs["Generated"], nrm.inputs[0])

    # domain warp: big slow swirls
    warp = N("ShaderNodeTexNoise"); warp.noise_dimensions = "4D"
    warp.inputs["W"].default_value = seed
    warp.inputs["Scale"].default_value = 1.1
    warp.inputs["Detail"].default_value = 3.0
    L(nrm.outputs[0], warp.inputs["Vector"])
    wc = N("ShaderNodeVectorMath"); wc.operation = "SUBTRACT"
    wc.inputs[1].default_value = (0.5, 0.5, 0.5)
    L(warp.outputs["Color"], wc.inputs[0])
    ws = N("ShaderNodeVectorMath"); ws.operation = "SCALE"
    ws.inputs["Scale"].default_value = 0.8
    L(wc.outputs[0], ws.inputs[0])
    p = N("ShaderNodeVectorMath"); p.operation = "ADD"
    L(nrm.outputs[0], p.inputs[0]); L(ws.outputs[0], p.inputs[1])

    # stretch east-west: weather systems are long in longitude
    st = N("ShaderNodeVectorMath"); st.operation = "MULTIPLY"
    st.inputs[1].default_value = (1.0, 1.0, 1.5)
    L(p.outputs[0], st.inputs[0])

    big = N("ShaderNodeTexNoise"); big.noise_dimensions = "4D"
    big.inputs["W"].default_value = seed * 2.1
    big.inputs["Scale"].default_value = 3.0
    big.inputs["Detail"].default_value = 14.0
    big.inputs["Roughness"].default_value = 0.63
    big.inputs["Lacunarity"].default_value = 2.05
    L(st.outputs[0], big.inputs["Vector"])

    fine = N("ShaderNodeTexNoise"); fine.noise_dimensions = "4D"
    fine.inputs["W"].default_value = seed * 3.3
    fine.inputs["Scale"].default_value = 22.0
    fine.inputs["Detail"].default_value = 8.0
    fine.inputs["Roughness"].default_value = 0.7
    L(p.outputs[0], fine.inputs["Vector"])

    mix = N("ShaderNodeMix"); mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.22
    L(big.outputs["Fac"], mix.inputs["A"]); L(fine.outputs["Fac"], mix.inputs["B"])

    # coverage by latitude (|sin lat| = |z|)
    sep = N("ShaderNodeSeparateXYZ"); L(nrm.outputs[0], sep.inputs[0])
    az = N("ShaderNodeMath"); az.operation = "ABSOLUTE"; L(sep.outputs["Z"], az.inputs[0])
    curve = N("ShaderNodeFloatCurve")
    c = curve.mapping.curves[0]
    pts = [(0.0, 0.62), (0.13, 0.50), (0.42, 0.22), (0.62, 0.55), (0.80, 0.80), (0.92, 0.62), (1.0, 0.5)]
    while len(c.points) < len(pts):
        c.points.new(0.5, 0.5)
    for pt, (x, y) in zip(c.points, pts):
        pt.location = (x, y)
    curve.mapping.update()
    L(az.outputs[0], curve.inputs["Value"])

    cov = N("ShaderNodeMath"); cov.operation = "MULTIPLY_ADD"
    cov.inputs[1].default_value = 0.26
    cov.inputs[2].default_value = -0.13
    L(curve.outputs["Value"], cov.inputs[0])
    dens = N("ShaderNodeMath"); dens.operation = "ADD"
    L(mix.outputs["Result"], dens.inputs[0]); L(cov.outputs[0], dens.inputs[1])

    mr = N("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHSTEP"
    mr.inputs["From Min"].default_value = 0.47
    mr.inputs["From Max"].default_value = 0.72
    L(dens.outputs[0], mr.inputs["Value"])

    em = N("ShaderNodeBackground")
    em.inputs["Color"].default_value = (1, 1, 1, 1)
    L(mr.outputs["Result"], em.inputs["Strength"])
    out = N("ShaderNodeOutputWorld")
    L(em.outputs[0], out.inputs["Surface"])

    sc.render.filepath = path
    with bpy.context.temp_override(scene=sc):
        bpy.ops.render.render(write_still=True, scene=sc.name)
    return path
