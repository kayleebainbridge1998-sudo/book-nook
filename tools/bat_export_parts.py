# Cuts the (face-removed) bat illustration into body parts, recolours them, and writes
#   img/bat/<colour>/<part>.webp, img/bat/parts.json and js/bat/parts.js
# Usage: python3 tools/bat_export_parts.py <faceless.png> <masks.npz> img/bat
import sys, json, colorsys, numpy as np, cv2
from PIL import Image
src, maskf, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
base = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32) / 255.0
masks = dict(np.load(maskf))
H, W = base.shape[:2]
ORDER = ["wingL", "wingR", "body", "earL", "earR", "head"]   # back to front
# rotation pivots in artwork space (same as PIVOT in js/bat/art.js) and the overlap each part gets
PIVOTS = {"wingL": (302, 324), "wingR": (484, 326), "earL": (248, 200), "earR": (462, 168), "body": (388, 338)}
SWING = {"wingL": 15, "wingR": 15, "earL": 18, "earR": 18, "body": 16}   # degrees each part rotates relative to the parts in front
TUCK = {"wingL": (40, 0, 100), "wingR": (40, 0, 100), "earL": (16, 0, 95), "earR": (16, 0, 95), "body": (30, 4, 120)}  # reach, inset, radius
def erode(m, r): return cv2.erode(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1))) > 0
def dilate(m, r): return cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1))) > 0
# --- recolouring (same rule as before: only low-saturation fur/wing pixels change) ---
def hls_arrays(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1); L = (mx + mn) / 2
    with np.errstate(divide="ignore", invalid="ignore"):
        S = np.where(mx == mn, 0, (mx - mn) / np.where(L < .5, mx + mn, 2 - mx - mn + 1e-6))
    return L, np.nan_to_num(S)
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hls2rgb(h, l, s):
    q = np.where(l < .5, l * (1 + s), l + s - l * s); p = 2 * l - q
    def f(t):
        t = t % 1
        return np.where(t < 1/6, p + (q - p) * 6 * t, np.where(t < .5, q, np.where(t < 2/3, p + (q - p) * (2/3 - t) * 6, p)))
    return np.stack([f(h + 1/3), f(h), f(h - 1/3)], -1)
def recolor(rgb, hexc):
    if not hexc: return rgb
    L, S = hls_arrays(rgb)
    w = (1 - smooth(S, .28, .40)) * smooth(L, .07, .13) * (1 - smooth(L, .80, .88))
    r, g, b = [int(hexc[i:i+2], 16) / 255 for i in (1, 3, 5)]
    th, tl, ts = colorsys.rgb_to_hls(r, g, b)
    new = hls2rgb(np.full_like(L, th), np.clip(L * (tl / 0.33), 0, .93), np.full_like(L, ts * .85))
    return rgb * (1 - w[..., None]) + new * w[..., None]
COLS = {"plum": None, "cocoa": "#8a6a58", "midnight": "#3a3448", "silver": "#a7aabd", "ginger": "#e08a4c", "lavender": "#b9acea",
        "mint": "#7cc7a5", "rose": "#f08aa8", "golden": "#e8bb45", "galaxy": "#3b3a8a"}
# The dark outline where two parts meet belongs to the part in FRONT (it's that part's edge):
# if it stays with the back part, the front part's edge leaves with it when the back part moves
# and a sliver of background shows (the "split" when the wings flap).
_Lb, _ = hls_arrays(base[..., :3])
for i, k in enumerate(ORDER):
    for j in ORDER[:i]:
        steal = masks[j] & dilate(masks[k], 6) & (_Lb < .16)
        # thin scraps of the back part squeezed against the front part's edge (fur tufts,
        # outline wisps) belong to the front part too
        thick = cv2.morphologyEx(masks[j].astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0
        steal |= masks[j] & ~thick & dilate(masks[k], 10)
        masks[k] = masks[k] | steal; masks[j] = masks[j] & ~steal
# hidden areas each back part should fill (behind the parts in front of it)
front_of = {k: np.zeros((H, W), bool) for k in ORDER}
for i, k in enumerate(ORDER):
    for k2 in ORDER[i+1:]: front_of[k] |= masks[k2]
# Overlap shapes (same for every colour). Each back part gets a hidden piece tucked under the
# parts in front of it around its joint, so no gap shows to the background when it rotates.
yy, xx = np.mgrid[0:H, 0:W]
def largest(m):
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    return l == (1 + np.argmax(st[1:, 4])) if n > 1 else m
SHAPES = {}
for k in ORDER[:-1]:
    m = masks[k]; reach, _, radius = TUCK[k]; px, py = PIVOTS[k]
    near = (xx - px) ** 2 + (yy - py) ** 2 < radius ** 2
    # tuck under whatever is in front of the part (body, head, ears), near the joint only
    under = masks["body"] if k.startswith("wing") else front_of[k]   # wings: under the body only (behind the head they show when raised high)
    vis = m
    # keep only the pixels that stay hidden behind the front parts however far this part swings
    # (sampled over its animation range): they fill the gap at the joint but never poke out
    stay = erode(under, 2)
    for th in np.linspace(-SWING[k], SWING[k], 17):
        R = cv2.getRotationMatrix2D((float(px), float(py)), float(th), 1.0)
        stay &= cv2.warpAffine(erode(under, 2).astype(np.uint8), R, (W, H), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP) > 0
    hidden = dilate(vis, reach) & near & stay & ~vis
    # solid pieces only (no wires or crumbs), attached to the part itself
    if k.startswith("wing"):   # wings swing far, so a thin strip would show as a wire
        se = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        hidden = (cv2.morphologyEx(hidden.astype(np.uint8), cv2.MORPH_OPEN, se) > 0)
        # join the solid piece to the wing's edge (the margin above leaves a 2px gap)
        hidden |= dilate(vis, 4) & under & dilate(hidden, 6) & ~vis
        # plus a narrow strip of membrane under the body's edge all along the joint, so the wing
        # never pulls away from the body as a thin line of background (on big swings it just
        # reads as a bit more wing)
        hidden |= dilate(vis, 8) & under & ((xx - px) ** 2 + (yy - py) ** 2 < 95 ** 2) & ~vis
    else:                      # body and ears barely move: also a thin band under every shared edge
        hidden |= dilate(vis, 3) & under & ~vis
    n, lab = cv2.connectedComponents(hidden.astype(np.uint8), connectivity=8)
    touch = np.unique(lab[dilate(vis, 4) & hidden]); hidden = np.isin(lab, touch[touch > 0])
    SHAPES[k] = (vis, hidden)
boxes = {}
for cname, hexc in COLS.items():
    rgb = recolor(base[..., :3], hexc); a = base[..., 3]
    L, S = hls_arrays(rgb)
    import os; os.makedirs(f"{outdir}/{cname}", exist_ok=True)
    for k in ORDER:
        m = masks[k]
        layer = np.zeros((H, W, 4), np.float32)
        layer[m, :3] = rgb[m]; layer[m, 3] = a[m]
        if k != "head":
            # Hidden overlap: extend this part's own artwork underneath the parts in front of it,
            # so no gap or hairline shows when it rotates (wings flap, ears twitch, head tilts).
            vis, hidden = SHAPES[k]
            layer[:] = 0; layer[vis, :3] = rgb[vis]; layer[vis, 3] = a[vis]
            src = (np.clip(rgb, 0, 1) * 255).astype(np.uint8).copy()
            known = m & (a > .98) & (L > .2)   # fill colour only, never the dark outline
            filled = cv2.inpaint(cv2.cvtColor(src, cv2.COLOR_RGB2BGR), (~known).astype(np.uint8) * 255, 6, cv2.INPAINT_TELEA)
            filled = cv2.cvtColor(filled, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
            layer[hidden, :3] = filled[hidden]; layer[hidden, 3] = 1.0
        outs = {k: layer}
        if k.startswith("wing"):
            # the wing's tucked-in piece is its own image, so the app can fade it out when the
            # wing swings wide (then it would poke out; at small angles it closes the joint)
            tuck = np.zeros_like(layer); tuck[hidden] = layer[hidden]; layer[hidden] = 0
            outs[k + "Tuck"] = tuck
        for name, lay in outs.items():
            ys, xs = np.where(lay[..., 3] > 0)
            x0, y0, x1, y1 = max(xs.min() - 2, 0), max(ys.min() - 2, 0), min(xs.max() + 3, W), min(ys.max() + 3, H)
            boxes[name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
            Image.fromarray((lay[y0:y1, x0:x1] * 255).round().astype(np.uint8), "RGBA").save(f"{outdir}/{cname}/{name}.webp", "WEBP", quality=90, method=6)
json.dump({"size": [W, H], "parts": boxes, "order": ORDER}, open(f"{outdir}/parts.json", "w"), indent=1)
# Single source of truth for where each part image is drawn (imported by js/bat/art.js).
import os
js = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "bat", "parts.js")
with open(js, "w") as f:
    f.write("// Generated by tools/bat_export_parts.py – do not edit by hand.\n")
    f.write("// [x, y, width, height] of each part image in the artwork's 760×513 space.\n")
    f.write("export const PARTS = " + json.dumps(boxes) + ";\n")
print(json.dumps(boxes))
