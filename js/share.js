// "Share as image": draws a review card for Instagram/TikTok stories.
import { esc } from "./util.js";
import { getBook } from "./store.js";
import { ownerLabel } from "./state.js";
import { on, sheet, toast, bookColor } from "./ui.js";

const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.crossOrigin = "anonymous"; i.referrerPolicy = "no-referrer"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; setTimeout(() => res(null), 7000); });
function wrap(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = []; let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break; } else line = t; }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  return lines;
}
async function draw(b) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, "#1b2417"); g.addColorStop(1, "#5d7752"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#ffffff"; for (let i = 0; i < 40; i++) { x.globalAlpha = .15 + (i % 5) * .1; x.beginPath(); x.arc((i * 263) % W, (i * 419) % H, 2 + (i % 3), 0, 7); x.fill(); } x.globalAlpha = 1;
  // cover
  const cw = 420, ch = 630, cx = (W - cw) / 2, cy = 110;
  x.save(); x.shadowColor = "#0009"; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = bookColor(b); x.fillRect(cx, cy, cw, ch); x.restore();
  const img = await loadImg(b.cover); let tainted = false;
  if (img) { const s = Math.max(cw / img.width, ch / img.height); x.save(); x.beginPath(); x.rect(cx, cy, cw, ch); x.clip(); x.drawImage(img, cx + (cw - img.width * s) / 2, cy + (ch - img.height * s) / 2, img.width * s, img.height * s); x.restore();
    try { x.getImageData(0, 0, 1, 1); } catch { tainted = true; } }
  if (!img || tainted) {
    if (tainted) { x.fillStyle = bookColor(b); x.fillRect(cx, cy, cw, ch); }
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = "600 44px Lora, Georgia, serif";
    wrap(x, b.title, cw - 60, 5).forEach((l, i) => x.fillText(l, W / 2, cy + 200 + i * 56));
  }
  x.textAlign = "center"; x.fillStyle = "#fff";
  x.font = "600 54px Lora, Georgia, serif"; let y = cy + ch + 100;
  wrap(x, b.title, W - 160, 2).forEach(l => { x.fillText(l, W / 2, y); y += 62; });
  x.globalAlpha = .8; x.font = "700 34px DM Sans, system-ui, sans-serif"; x.fillText(b.author || "", W / 2, y); x.globalAlpha = 1; y += 70;
  if (b.rating) { x.font = "52px system-ui, sans-serif"; const r = +b.rating, full = Math.floor(r), part = r - full;
    const stars = "★".repeat(5), sw = x.measureText(stars).width, sx = W / 2 - sw / 2; x.textAlign = "left"; x.fillStyle = "#ffffff40"; x.fillText(stars, sx, y);
    x.save(); x.beginPath(); x.rect(sx, y - 60, sw * (full + part) / 5, 80); x.clip(); x.fillStyle = "#f2c6a0"; x.fillText(stars, sx, y); x.restore(); x.textAlign = "center"; y += 70; }
  if (b.spice != null) { x.font = "48px system-ui, sans-serif"; x.fillStyle = "#fff"; x.fillText("🌶️".repeat(Math.round(b.spice)) || "No spice", W / 2, y); y += 66; }
  if (b.review) { x.font = "italic 500 36px Lora, Georgia, serif"; x.fillStyle = "#ffffffdd"; const first = b.review.split(/(?<=[.!?])\s/)[0];
    wrap(x, `“${first.replace(/[“”"]/g, "")}”`, W - 200, 2).forEach(l => { if (y < H - 110) { x.fillText(l, W / 2, y); y += 48; } }); }
  x.font = "400 48px Alata, DM Sans, sans-serif"; x.fillStyle = "#ffffffcc"; x.fillText(`${ownerLabel()} Book Nook 🦇`, W / 2, H - 56);
  return c;
}

let cardBlob = null, cardBook = null;
on("share", async el => {
  const b = getBook(el.dataset.id); if (!b) return; cardBook = b;
  sheet(`<div class="big-q">Share card</div><div class="sharecard" id="cardBox"><div class="spinner" aria-label="Making your card"></div></div>
  <div class="btnrow"><button class="btn" style="flex:1" data-act="shareImg" id="shareBtn" disabled>Share image</button><button class="btn soft" style="flex:1" data-act="copyReview">Copy review text</button></div>
  <p class="sub" style="margin-top:8px;text-align:center">Your reviews stay private unless you share them here.</p>`);
  try {
    const c = await draw(b);
    cardBlob = await new Promise(r => c.toBlob(r, "image/png"));
    const box = document.getElementById("cardBox"); if (!box) return;
    box.innerHTML = `<img src="${URL.createObjectURL(cardBlob)}" alt="Review card for ${esc(b.title)}">`;
    const sb = document.getElementById("shareBtn"); sb.disabled = false;
    if (!(navigator.canShare && navigator.canShare({ files: [new File([cardBlob], "x.png", { type: "image/png" })] }))) sb.textContent = "Save image";
  } catch (e) { console.warn(e); const box = document.getElementById("cardBox"); if (box) box.innerHTML = `<p class="empty">Couldn't make the card this time.</p>`; }
});
on("shareImg", async () => {
  if (!cardBlob) return;
  const name = (cardBook?.title || "review").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() + "-review.png";
  const file = new File([cardBlob], name, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: cardBook?.title }); } catch { } return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(cardBlob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast("Image saved");
});
on("copyReview", async () => {
  const b = cardBook; if (!b) return;
  const txt = `${b.title}${b.author ? " by " + b.author : ""}\n${b.rating ? "★".repeat(Math.floor(b.rating)) + (b.rating % 1 ? "½" : "") + ` (${b.rating}/5)\n` : ""}${b.spice != null ? "Spice: " + ("🌶️".repeat(Math.round(b.spice)) || "none") + "\n" : ""}${b.review ? "\n" + b.review : ""}`;
  try { await navigator.clipboard.writeText(txt); toast("Review copied ✓"); } catch { toast("Couldn't copy. Long-press the review to copy it instead."); }
});
