"""Cut Pip's tongue (with its ink outline) out of the full illustration and print where it sits.

Usage: python3 tools/bat_tongue.py <bat-2000px.png|webp> img/tongue.webp

The input is the 2000 x 2000 square export of the licensed bat (the same one the sweater
template was drawn on). The printed box is in the 760 x 513 artwork space used by js/bat/.
"""
import sys
import numpy as np, cv2
from PIL import Image

S = 745 / 1845                      # 2000px square → artwork space (bat bbox 77..1922 → 7..752)
to_art = lambda x, y: (7 + (x - 77) * S, 7 + (y - 383) * S)

A = np.asarray(Image.open(sys.argv[1]).convert("RGBA"))
r, g, b = (A[..., i].astype(int) for i in range(3))
pink = ((r > 150) & (r - g > 60) & (r - b > 40)).astype(np.uint8)
pink[:1000] = 0; pink[1300:] = 0; pink[:, :850] = 0; pink[:, 1250:] = 0       # around the mouth only
n, lab, st, _ = cv2.connectedComponentsWithStats(pink)
m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
dark = (.3 * r + .59 * g + .11 * b) < 70
ring = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))) > 0
keep = (m > 0) | (ring & dark)                                                # tongue + its outline
keep = cv2.morphologyEx(keep.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
alpha = cv2.GaussianBlur(keep.astype(np.float32), (3, 3), 0)
ys, xs = np.where(keep); x0, x1, y0, y1 = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3
Image.fromarray(np.dstack([A[y0:y1, x0:x1, :3], (alpha[y0:y1, x0:x1] * 255).astype(np.uint8)])).save(sys.argv[2], quality=92, method=6)
X, Y = to_art(x0, y0)
print(f"x={X:.1f} y={Y:.1f} width={(x1 - x0) * S:.1f} height={(y1 - y0) * S:.1f}")
