# Cuts the bat illustration into body parts, finishes each part where another one covers it,
# recolours them, and writes img/bat/<colour>/<part>.webp, img/bat/parts.json and js/bat/parts.js
#
#   git show f0a3643^:img/bat/bat-plum.webp > /tmp/bat.webp      (the full 760 × 513 illustration)
#   python3 tools/bat_build_parts.py /tmp/bat.webp && python3 tools/check_rig.py
#
# Rules that keep Pip free of holes when the parts move:
#  - a part owns its fill plus one clean ink outline; nothing from a neighbour is left on its edge
#  - every wing and ear is a complete, closed shape: its root is painted in underneath the head/body
#  - a wing's lower root edge is an arc around its shoulder (PIVOT in js/bat/art.js), so it meets
#    the body in the same place at every wing angle
import colorsys, json, os, sys
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "img", "bat")
K = 4                                   # work at 4× so new edges come out smooth
INK, D, G = (0, 2, 3), None, None       # outline, shadow fur, light fur (D and G are sampled below)
PEN = 4.5                               # outline width in the illustration
COLS = {"plum": None, "cocoa": "#8a6a58", "midnight": "#3a3448", "silver": "#a7aabd", "ginger": "#e08a4c", "lavender": "#b9acea",
        "mint": "#7cc7a5", "rose": "#f08aa8", "golden": "#e8bb45", "galaxy": "#3b3a8a"}
PIVOT = {"wingL": (302, 324), "wingR": (484, 326)}
ORDER = ["wingL", "wingR", "body", "earL", "earR", "head"]   # back to front

src = np.asarray(Image.open(sys.argv[1]).convert("RGBA")).astype(np.float32)
H, W = src.shape[:2]
D, G = [tuple(int(v) for v in src[y, x, :3]) for x, y in ((280, 330), (300, 285))]
big = src.copy(); big[..., :3] *= big[..., 3:] / 255
big = np.clip(cv2.resize(big, (W * K, H * K), interpolation=cv2.INTER_CUBIC), 0, 255)
rgb = np.clip(big[..., :3] / np.maximum(big[..., 3:] / 255, 1e-3), 0, 255).astype(np.uint8).copy()
alpha = big[..., 3].astype(np.uint8)

# ---------- drawing helpers (coordinates in artwork pixels) ----------
def curve(pts, n=24):
    """Smooth line through the points (Catmull-Rom)."""
    p = np.array([pts[0], *pts, pts[-1]], float); out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = p[i-1:i+3]
        out.append(.5 * (2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t**2 + (3*b - a - 3*c + d)*t**3))
    return np.vstack([*out, p[-1:]])
def arc(c, r, a0, a1, n=30):
    """Points around c; angles in degrees from straight down, positive to the right."""
    a = np.radians(np.linspace(a0, a1, n)); return np.stack([c[0] + r*np.sin(a), c[1] + r*np.cos(a)], 1)
fx = lambda pts: np.round((np.asarray(pts, float) + .5) * K * 16).astype(np.int32).reshape(-1, 1, 2)
def fill(img, pts, col): cv2.fillPoly(img, [fx(pts)], col, cv2.LINE_AA, 4)
def pen(img, pts, col=INK, w=PEN): cv2.polylines(img, [fx(pts)], False, col, round(w * K), cv2.LINE_AA, 4)
def region(pts): m = np.zeros((H*K, W*K), np.uint8); cv2.fillPoly(m, [fx(pts)], 255, cv2.LINE_8, 4); return m > 0
def grow(m, r):                          # distance to the mask, thresholded: a round, even border
    return cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) <= r * K
def solid(m):
    cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    o = np.zeros(m.shape, np.uint8); cv2.drawContours(o, cs, -1, 1, -1); return o > 0
def biggest(m):
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    return l == 1 + np.argmax(st[1:, 4])
def flood(free, seeds):
    _, l = cv2.connectedComponents(free.astype(np.uint8), connectivity=4)
    ids = [l[round((y + .5)*K), round((x + .5)*K)] for x, y in seeds]
    assert all(ids), "a seed point sits on an outline"
    return np.isin(l, ids)

# ---------- 1. clean picture: no face, and white claws (they were see-through) ----------
chin_shadow = [(300, 317), (320, 322.5), (345, 325.8), (365, 325.5), (385, 323.5), (412, 317), (440, 305.2)]
chin = curve([(330, 343.6), (350, 345.8), (372, 344), (392, 340), (420, 330.5), (445, 321), (460, 316.5)])
fill(rgb, [(274, 190), (276, 172), (300, 164), (330, 170), (395, 160), (420, 148), (446, 160), (450, 182), (470, 190), (474, 215),
           (470, 240), (452, 254), (442, 270), (442, 304), (412, 317), (385, 323.5), (365, 325.5), (347, 312), (330, 280), (300, 276), (280, 262), (272, 235)], G)
fill(rgb, [*curve(chin_shadow)[24*3:], (450, 322), *chin[::-1][30:-20]], D)            # chin shadow where the tongue was
fill(rgb, [*chin[24:-10], (444, 345), (433, 346), (428, 354), (414, 361), (392, 356), (372, 348)], D)   # fur under the tongue
pen(rgb, chin); pen(rgb, curve([(442, 324), (446, 333), (445.5, 342), (443, 349)]), w=4.2)
clear = alpha < 128
edge = clear.copy(); cv2.floodFill(e8 := edge.astype(np.uint8), None, (0, 0), 2)
holes = clear & (e8 != 2)                                                          # empty spots inside the drawing
_, lab, st, cen = cv2.connectedComponentsWithStats(holes.astype(np.uint8))
claws = np.isin(lab, [i for i in range(1, len(st)) if cen[i][1] > 415 * K and st[i][4] < 260 * K * K])
near = grow(claws, 1.6); mix = (255 - alpha[near, None].astype(float)) / 255
rgb[near] = (rgb[near] * (1 - mix) + 255 * mix).astype(np.uint8); alpha[near] = 255

# ---------- 2. where each part begins and ends ----------
free = (rgb.mean(-1) > 30) & (alpha > 128)
stop = np.zeros((H*K, W*K), np.uint8); cv2.polylines(stop, [fx([(271, 174), (276, 165), (299, 148)])], False, 1, K, cv2.LINE_8, 4)
free &= stop == 0                                                                   # the open bit of outline between head and left ear
head_fill = solid(flood(free, [(372, 210), (372, 335), (240, 290), (500, 250), (500, 232)]))
body_fill = solid(flood(free & ~head_fill, [(400, 440), (330, 400), (400, 345), (345, 450), (380, 485), (500, 410), (490, 390), (450, 455), (400, 387), (446, 360)]) | claws)
neck = [*curve([(318, 342), (324, 326), (345, 312), (395, 300), (440, 302), (460, 320), (470, 334)]), (440, 350), (340, 352)]
body_fill |= region(neck)
RING = 4.4
head_m, body_m = grow(head_fill, RING), grow(body_fill, RING)

def part(fill_m, mask, soft=None):
    """Original pixels inside the fill, one fresh outline around it, no neighbour's pixels."""
    c = rgb.copy(); ring = mask & ~grow(fill_m, .9)
    if soft is not None: ring &= ~soft
    c[ring] = INK
    return c
layers = {}
ear_gap = region([(262, 178), (268, 150), (296, 136), (306, 152), (280, 176)])   # no outline here in the illustration
layers["head"] = (part(head_fill, head_m, ear_gap), np.where(head_m, alpha, 0))
c = part(body_fill, body_m); fill(c, neck, D)
seen = body_m & ~grow(head_m, 1); c[seen & grow(body_fill, 0)] = rgb[seen & grow(body_fill, 0)]
pen(c, neck[:-2])
layers["body"] = (c, np.where(body_m, np.where(region(neck) | grow(region(neck), RING) & head_m, 255, alpha), 0))

def limb(name, limits, keep_out, base):
    """A wing or ear: painted root (base) underneath, the original artwork on top of it."""
    c, a = base
    own = biggest(region(limits) & (alpha > 8) & ~grow(keep_out, .8))
    soft = cv2.GaussianBlur((own * 255).astype(np.uint8), (0, 0), 1.2).astype(np.float32) / 255 * (alpha / 255.) * own
    aa = a.astype(np.float32) / 255; o = soft + aa * (1 - soft)
    c = (rgb * soft[..., None] + c * (aa * (1 - soft))[..., None]) / np.maximum(o, 1e-3)[..., None]
    layers[name] = (c.astype(np.uint8), (o * 255).round().astype(np.uint8))
def paint(outline, shades, lines, open_part):
    """Closed root shape: base colour D, lighter areas, inner lines, and ink along `open_part`."""
    c = np.zeros((H*K, W*K, 3), np.uint8); c[:] = INK; a = np.zeros((H*K, W*K), np.uint8)
    fill(c, outline, D); inside = region(outline)
    for s in shades:
        t = c.copy(); fill(t, s, G); c[inside] = t[inside]
    for l in lines: pen(c, l)
    pen(c, open_part); fill(a, outline, 255); pen(a, open_part, 255)
    return c, a

# ---------- 3. wings, with the shoulder and the inner membrane painted in ----------
P = PIVOT["wingL"]; r = np.hypot(321 - P[0], 413 - P[1])
low = arc(P, r, 12, 78)
root = [*curve([(212, 290), (226, 296), (240, 301), (262, 308), (284, 309), (306, 303), (328, 306), (346, 320), (368, 335)]), *low[::-1]]
limb("wingL", [(0, 296), (96, 245), (138, 236), (176, 240), (218, 262), (245, 290), (320, 335), (345, 440), (218, 470), (0, 476)], head_m | body_m,
     paint([*root, (300, 418), (262, 372), (232, 330), (215, 300)], [[*curve([(262, 370), (270, 366), (285, 372.5), (300, 382), (314, 393), (335, 404)]), (330, 425), (300, 430)]],
           [curve([(250, 341), (270, 349.5), (290, 355.5), (310, 358.5), (330, 358), (346, 350)])], root[14:]))
P = PIVOT["wingR"]; r = np.hypot(488 - P[0], 367 - P[1])
low = arc(P, r, 6, -84)
root = [*curve([(533, 200), (524, 215), (512, 229), (499, 243), (486, 262), (470, 280), (452, 294), (444, 308), (443, 322)]), *low[::-1]]
limb("wingR", [(500, 232), (528, 150), (560, 132), (620, 105), (760, 100), (760, 392), (560, 392), (488, 372), (470, 330), (482, 300)], head_m | body_m | region([(380, 0), (522, 0), (526, 120), (517, 200), (484, 214)]),
     paint([*root, (505, 363), (528, 346), (530, 260), (545, 205)], [[(528, 346), (515, 343.5), (500, 343), (480, 345.5), (460, 350), (440, 356), (440, 390), (528, 390)]],
           [curve([(520, 262), (505, 282), (490, 295.5), (474, 307), (458, 314)])], root[14:]))

# ---------- 4. ears, continued underneath the head ----------
root = [*curve([(296, 142), (304, 158), (302, 190), (292, 225), (274, 252), (250, 262)])]
limb("earL", [(120, 40), (178, 36), (262, 86), (312, 140), (300, 160), (262, 200), (254, 272), (205, 272), (160, 236), (130, 180)], head_m,
     paint([*root, (230, 264), (236, 235), (250, 175), (270, 140)], [[(240, 120), (320, 130), (310, 175), (290, 196), (240, 190)]], [], root))
root = [*curve([(384, 122), (390, 142), (412, 168), (440, 196), (462, 212), (485, 214)])]
limb("earR", [(376, 0), (470, 0), (522, 30), (526, 120), (519, 205), (488, 216), (470, 200), (440, 160), (400, 134), (378, 128)], head_m,
     paint([*root, (498, 204), (486, 180), (450, 138), (410, 114), (386, 112)], [[(376, 105), (440, 105), (440, 170), (400, 160)]], [], root))

# ---------- 5. shrink, recolour, save ----------
def shrink(c, a):
    a = a.astype(np.float32) / 255; p = cv2.resize(c.astype(np.float32) * a[..., None], (W, H), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
    return p / np.maximum(a, 1e-3)[..., None] / 255, a
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hls2rgb(h, l, s):
    q = np.where(l < .5, l * (1 + s), l + s - l * s); p = 2 * l - q
    def f(t):
        t = t % 1
        return np.where(t < 1/6, p + (q - p) * 6 * t, np.where(t < .5, q, np.where(t < 2/3, p + (q - p) * (2/3 - t) * 6, p)))
    return np.stack([f(h + 1/3), f(h), f(h - 1/3)], -1)
def recolor(c, hexc):                    # only the low-saturation fur and wing colours change
    if not hexc: return c
    mx, mn = c.max(-1), c.min(-1); L = (mx + mn) / 2
    S = np.where(mx == mn, 0, (mx - mn) / np.where(L < .5, np.maximum(mx + mn, 1e-6), 2 - mx - mn + 1e-6))
    w = ((1 - smooth(S, .28, .40)) * smooth(L, .07, .13) * (1 - smooth(L, .80, .88)))[..., None]
    th, tl, ts = colorsys.rgb_to_hls(*[int(hexc[i:i+2], 16) / 255 for i in (1, 3, 5)])
    return c * (1 - w) + hls2rgb(np.full_like(L, th), np.clip(L * (tl / .33), 0, .93), np.full_like(L, ts * .85)) * w
def save(im, path): Image.fromarray((im * 255).round().astype(np.uint8), "RGBA").save(path, "WEBP", quality=90, method=4)
boxes = {}
for name in ORDER:
    c, a = shrink(*layers[name]); a[a < .02] = 0
    ys, xs = np.where(a > 0)
    x0, y0, x1, y1 = max(xs.min() - 2, 0), max(ys.min() - 2, 0), min(xs.max() + 3, W), min(ys.max() + 3, H)
    boxes[name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    for col, hexc in COLS.items():
        im = np.dstack([np.clip(recolor(c, hexc), 0, 1) * (a > 0)[..., None], a])[y0:y1, x0:x1]
        os.makedirs(f"{OUT}/{col}", exist_ok=True)
        save(im, f"{OUT}/{col}/{name}.webp")
        if name.startswith("wing"):      # folded wings are drawn very small: a ready-shrunk copy keeps their lines smooth
            pm = im.copy(); pm[..., :3] *= pm[..., 3:]
            pm = cv2.resize(pm.astype(np.float32), None, fx=.38, fy=.72, interpolation=cv2.INTER_AREA)
            pm[..., :3] /= np.maximum(pm[..., 3:], 1e-3); save(np.clip(pm, 0, 1), f"{OUT}/{col}/{name}Fold.webp")
json.dump({"size": [W, H], "parts": boxes, "order": ORDER}, open(f"{OUT}/parts.json", "w"), indent=1)
with open(os.path.join(HERE, "..", "js", "bat", "parts.js"), "w") as f:
    f.write("// Generated by tools/bat_build_parts.py – do not edit by hand.\n")
    f.write("// [x, y, width, height] of each part image in the artwork's 760×513 space.\n")
    f.write("export const PARTS = " + json.dumps(boxes) + ";\n")
print(json.dumps(boxes))
