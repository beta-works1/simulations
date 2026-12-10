"""Small numpy <-> Blender image helpers used by the texture scripts.

Run inside Blender (bpy + numpy). Pixel rows come out bottom-to-top, the same
way they go back in, so no flipping is needed between load and save.
"""
import bpy
import numpy as np

SRC = "/Users/hassanbajwa/simulations/vr/moon-phases/source-textures/"
WORK = "/private/tmp/claude-501/s/688799693312/scratchpad/work/"
OUT = "/Users/hassanbajwa/simulations/public/vr/moon-phases/assets/"


def load(path, size=None, data=True):
    """Load an image as an H x W x 4 float32 array. data=True reads raw values (no colour transform)."""
    img = bpy.data.images.load(path, check_existing=False)
    if data:
        img.colorspace_settings.name = "Non-Color"
    if size:
        img.scale(size[0], size[1])
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)


def save(arr, path, quality=90):
    """Save an H x W x (1|3|4) float array in 0..1 as JPEG (or PNG by extension)."""
    h, w = arr.shape[:2]
    if arr.ndim == 2:
        arr = arr[..., None]
    if arr.shape[2] == 1:
        arr = np.repeat(arr, 3, axis=2)
    if arr.shape[2] == 3:
        arr = np.concatenate([arr, np.ones((h, w, 1), np.float32)], axis=2)
    img = bpy.data.images.new("tmp_save", w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.clip(arr, 0, 1).astype(np.float32).ravel())
    scene = bpy.context.scene
    fmt = "PNG" if path.lower().endswith(".png") else "JPEG"
    s = scene.render.image_settings
    old = (s.file_format, s.quality, s.color_mode)
    s.file_format = fmt
    s.color_mode = "RGB"
    s.quality = quality
    img.save_render(path, scene=scene)
    s.file_format, s.quality, s.color_mode = old
    bpy.data.images.remove(img)


def lat_cos(h, w):
    """cos(latitude) for every row of an equirectangular map (row 0 = south pole in Blender order)."""
    lat = (np.arange(h, dtype=np.float32) + 0.5) / h * np.pi - np.pi / 2
    return np.maximum(np.cos(lat), 0.02)[:, None]


def normal_from_height(hgt, metres_per_px_equator, exaggerate=1.0):
    """Tangent-space normal map (OpenGL / +Y north) from an equirectangular height map in metres."""
    h, w = hgt.shape
    c = lat_cos(h, w)
    dx = (np.roll(hgt, -1, axis=1) - np.roll(hgt, 1, axis=1)) / (2 * metres_per_px_equator * c)
    up = np.vstack([hgt[1:], hgt[-1:]])
    dn = np.vstack([hgt[:1], hgt[:-1]])
    dy = (up - dn) / (2 * metres_per_px_equator)
    n = np.stack([-dx * exaggerate, -dy * exaggerate, np.ones_like(hgt)], axis=2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5
