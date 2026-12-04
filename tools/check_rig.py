# Checks that js/bat/parts.js matches the exported part images (run after re-exporting).
import json, re, sys
from PIL import Image
code = json.loads(re.search(r"export const PARTS = (\{.*\});", open("js/bat/parts.js").read()).group(1))
ok = True
for colour in ["plum", "cocoa", "midnight", "silver", "ginger", "lavender", "mint", "rose", "golden", "galaxy"]:
    for part, (x, y, w, h) in code.items():
        size = Image.open(f"img/bat/{colour}/{part}.webp").size
        if size != (w, h): ok = False; print(f"MISMATCH {colour}/{part}: file {size}, code {(w, h)}")
print("rig OK" if ok else "rig BROKEN"); sys.exit(0 if ok else 1)
