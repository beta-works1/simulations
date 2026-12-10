"""Export the deck (not the preview Earth/Moon/Sun) as a GLB for the WebXR app."""
import bpy

OUT = "/Users/hassanbajwa/simulations/public/vr/moon-phases/assets/deck.glb"


def run(path=OUT):
    bpy.ops.object.select_all(action="DESELECT")
    deck = bpy.data.collections["Deck"]
    for o in deck.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(deck.all_objects))
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_cameras=False, export_lights=False,
        export_materials="EXPORT", export_image_format="AUTO",
    )
    import os
    return "%s %d KB" % (path, os.path.getsize(path) // 1024)
