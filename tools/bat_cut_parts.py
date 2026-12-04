import sys, json, numpy as np, cv2
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGBA"))
H, W = im.shape[:2]
lum = im[..., :3].mean(-1); alpha = im[..., 3]
def poly(points):
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(points, fill=255); return np.asarray(m) > 0
def ell(cx, cy, rx, ry):
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).ellipse((cx-rx, cy-ry, cx+rx, cy+ry), fill=255); return np.asarray(m) > 0
def fill_holes(m):
    m8 = m.astype(np.uint8) * 255
    cs, _ = cv2.findContours(m8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    o = np.zeros_like(m8); cv2.drawContours(o, cs, -1, 255, -1); return o > 0
def dilate(m, r): return cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1))) > 0
# head: flood-fill the fur inside the head outline, limited to a generous head area
area = ell(374, 232, 150, 128) | poly([(320, 100), (430, 100), (440, 140), (310, 140)])
free = ((lum > 42) & (alpha > 200) & area).astype(np.uint8)
ff = free.copy(); mask = np.zeros((H+2, W+2), np.uint8)
cv2.floodFill(ff, mask, (372, 236), 2)
head = fill_holes(ff == 2)
head = dilate(head, 5) & (alpha > 0)
body_area = poly([(296, 330), (330, 346), (470, 330), (497, 346), (503, 398), (536, 402), (540, 452), (500, 458), (470, 472), (430, 506), (372, 508), (326, 484), (300, 442), (292, 384)]) & ~head
# body: like the head, flood-fill the fur inside the body's own outline (the area above is only a
# limit) so the wing membrane that passes behind the body stays with the wing
free = ((lum > 42) & (alpha > 200) & body_area).astype(np.uint8)
ff = free.copy(); mask = np.zeros((H+2, W+2), np.uint8)
for seed in [(330, 400), (400, 450), (330, 455), (500, 433)]:   # belly side, tummy, left thigh, right foot
    if ff[seed[1], seed[0]] == 1: cv2.floodFill(ff, mask, seed, 2)
body = dilate(fill_holes(ff == 2), 4) & body_area
earL = poly([(126, 50), (178, 40), (240, 92), (275, 150), (268, 205), (252, 250), (214, 258), (168, 232), (138, 182), (124, 112)]) & ~head
earR = poly([(382, 4), (470, 0), (522, 36), (526, 120), (516, 205), (482, 210), (440, 160), (400, 110), (382, 60)]) & ~head
wingL = poly([(0, 296), (96, 250), (138, 240), (176, 246), (218, 266), (256, 286), (304, 302), (330, 340), (326, 392), (304, 430), (272, 450), (218, 468), (0, 476)]) & ~head & ~body & ~earL
wingR = poly([(486, 196), (528, 150), (560, 132), (620, 118), (760, 110), (760, 392), (560, 392), (504, 404), (484, 368), (470, 330), (482, 260)]) & ~head & ~body & ~earR
parts = {"wingL": wingL, "wingR": wingR, "body": body, "earL": earL, "earR": earR, "head": head}
covered = np.zeros((H, W), bool)
for m in parts.values(): covered |= m
leftover = (alpha > 0) & ~covered
# give every leftover pixel to the nearest part
names = list(parts); dists = []
# an outline belongs to the shape it surrounds: measure distance to each part's coloured fill
for k in names:
    fill = parts[k] & (lum > 45)
    dists.append(cv2.distanceTransform((~fill).astype(np.uint8), cv2.DIST_L2, 5))
nearest = np.argmin(np.stack(dists), 0)
for i, k in enumerate(names): parts[k] = parts[k] | (leftover & (nearest == i))
covered = np.zeros((H, W), bool)
for m in parts.values(): covered |= m
leftover = (alpha > 0) & ~covered
print("leftover px", int(leftover.sum()))
np.savez_compressed(f"{out}/masks.npz", **parts)
# preview: each part tinted
tint = {"wingL": (255, 90, 90), "wingR": (90, 200, 90), "body": (90, 120, 255), "earL": (255, 200, 60), "earR": (200, 90, 255), "head": (60, 220, 220)}
pv = im[..., :3].astype(float).copy()
for k, m in parts.items(): pv[m] = pv[m] * .45 + np.array(tint[k]) * .55
pv[leftover] = [255, 0, 255]
bg = np.full_like(pv, 245); a = (alpha[..., None] / 255.0)
Image.fromarray((pv * a + bg * (1 - a)).astype(np.uint8)).save(f"{out}/parts_preview.png")
