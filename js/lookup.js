// Find books online (Google Books + Open Library), gather cover options, scan barcodes.
import { norm } from "./util.js";

const GB = "https://www.googleapis.com/books/v1/volumes";
const OL = "https://openlibrary.org";
const https = u => u ? u.replace(/^http:/, "https:").replace("&edge=curl", "") : "";
const getJSON = async (url, ms = 9000) => {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
};

export function guessGenre(cats = []) {
  const s = norm(cats.join(" "));
  const rom = /romance|love/.test(s), fan = /fantasy|fae|dragon|magic/.test(s);
  if (/romantasy/.test(s) || (rom && fan)) return "Romantasy";
  if (fan) return "Fantasy";
  if (rom) return "Romance";
  if (/thriller|mystery|crime|suspense|detective/.test(s)) return "Thriller / Mystery";
  if (/horror/.test(s)) return "Horror";
  if (/science fiction|sci-fi|dystopi/.test(s)) return "Sci-fi";
  if (/historical/.test(s)) return "Historical";
  if (/young adult|juvenile/.test(s)) return "Young adult";
  if (/biography|history|self-help|nonfiction|non-fiction|memoir|cooking|business/.test(s)) return "Non-fiction";
  if (/fiction/.test(s)) return "Contemporary";
  return "";
}
/** "Iron Flame (The Empyrean, #2)" -> { title, series, seriesNum } */
export function splitSeries(title) {
  const m = /^(.*?)\s*\(([^()#]+?),?\s*#\s*([\d.]+)\)\s*$/.exec(title || "");
  return m ? { title: m[1].trim(), series: m[2].trim(), seriesNum: m[3] } : { title: (title || "").trim() };
}

function fromGoogle(v) {
  const i = v.volumeInfo || {};
  const ids = i.industryIdentifiers || [];
  const isbn = (ids.find(x => x.type === "ISBN_13") || ids.find(x => x.type === "ISBN_10") || {}).identifier || "";
  const s = splitSeries(i.title + (i.subtitle && /#\d/.test(i.subtitle) ? ` (${i.subtitle})` : ""));
  return { source: "google", gid: v.id, title: s.title, series: s.series || "", seriesNum: s.seriesNum || "", author: (i.authors || []).join(", "),
    pages: i.pageCount || "", isbn, cover: https(i.imageLinks?.thumbnail || i.imageLinks?.smallThumbnail || ""),
    genre: guessGenre(i.categories || []), year: (i.publishedDate || "").slice(0, 4), publisher: i.publisher || "" };
}
function fromOL(d) {
  const s = splitSeries(d.title);
  return { source: "ol", workKey: d.key, title: s.title, series: s.series || "", seriesNum: s.seriesNum || "", author: (d.author_name || []).slice(0, 2).join(", "),
    pages: d.number_of_pages_median || "", isbn: (d.isbn || []).find(x => x.length === 13) || (d.isbn || [])[0] || "",
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg?default=false` : "",
    genre: guessGenre(d.subject || []), year: d.first_publish_year || "" };
}

/** Search by title/author text or ISBN. Returns merged, de-duplicated results. */
export async function searchBooks(q) {
  q = q.trim(); if (!q) return [];
  const isbn = q.replace(/[-\s]/g, "");
  const isIsbn = /^(97[89])?\d{9}[\dXx]$/.test(isbn);
  const gUrl = `${GB}?q=${encodeURIComponent(isIsbn ? "isbn:" + isbn : q)}&maxResults=20&printType=books`;
  const oUrl = `${OL}/search.json?${isIsbn ? "isbn=" + isbn : "q=" + encodeURIComponent(q)}&limit=20&fields=key,title,author_name,cover_i,number_of_pages_median,isbn,first_publish_year,subject`;
  const [g, o] = await Promise.allSettled([getJSON(gUrl), getJSON(oUrl)]);
  const out = [], seen = new Map();
  const add = r => {
    if (!r.title) return;
    const k = norm(r.title).replace(/[^a-z0-9]/g, "") + "|" + norm(r.author.split(",")[0]).replace(/[^a-z]/g, "");
    const prev = seen.get(k);
    if (prev) { // merge missing details
      for (const f of ["cover", "pages", "isbn", "genre", "series", "seriesNum", "workKey", "publisher"]) if (!prev[f] && r[f]) prev[f] = r[f];
      return;
    }
    seen.set(k, r); out.push(r);
  };
  if (g.status === "fulfilled") (g.value.items || []).map(fromGoogle).forEach(add);
  if (o.status === "fulfilled") (o.value.docs || []).map(fromOL).forEach(add);
  if (g.status === "rejected" && o.status === "rejected") throw new Error("Couldn't reach the book search. Check your internet connection.");
  if (isIsbn) out.forEach(r => { if (!r.isbn) r.isbn = isbn; });
  return out.slice(0, 25);
}

/** Up to 8 different covers for the same book (different editions). */
export async function findCovers({ title, author, isbn, workKey, cover }) {
  const urls = [];
  const push = u => { u = https(u); if (u && !urls.includes(u)) urls.push(u); };
  if (cover) push(cover);
  const tasks = [];
  const q = `intitle:${JSON.stringify(title || "")}${author ? "+inauthor:" + JSON.stringify(author.split(",")[0]) : ""}`;
  tasks.push(getJSON(`${GB}?q=${encodeURIComponent(q)}&maxResults=20&printType=books`).then(j =>
    (j.items || []).forEach(v => { const t = norm(v.volumeInfo?.title); if (t && norm(title).startsWith(t.slice(0, 12))) push(v.volumeInfo?.imageLinks?.thumbnail); })));
  tasks.push((async () => {
    let key = workKey;
    if (!key) {
      const s = await getJSON(`${OL}/search.json?title=${encodeURIComponent(title || "")}${author ? "&author=" + encodeURIComponent(author.split(",")[0]) : ""}&limit=1&fields=key,cover_i`);
      key = s.docs?.[0]?.key; if (s.docs?.[0]?.cover_i) push(`https://covers.openlibrary.org/b/id/${s.docs[0].cover_i}-L.jpg?default=false`);
    }
    if (!key) return;
    const e = await getJSON(`${OL}${key}/editions.json?limit=60`);
    (e.entries || []).forEach(ed => (ed.covers || []).filter(c => c > 0).slice(0, 1).forEach(c => push(`https://covers.openlibrary.org/b/id/${c}-L.jpg?default=false`)));
  })());
  if (isbn) push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`);
  await Promise.allSettled(tasks);
  return urls.slice(0, 12);
}

/** Average colour of a cover (for the spine). Falls back to null if the image blocks it. */
export function coverColor(url) {
  return new Promise(res => {
    const img = new Image(); img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer";
    const done = v => { clearTimeout(t); res(v); };
    const t = setTimeout(() => done(null), 6000);
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = 12; c.height = 18; const x = c.getContext("2d");
        x.drawImage(img, 0, 0, 12, 18); const d = x.getImageData(0, 0, 12, 18).data;
        let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        r /= n; g /= n; b /= n; const k = 0.8; // a touch darker so white titles read on the spine
        done("#" + [r * k, g * k, b * k].map(v => Math.round(v).toString(16).padStart(2, "0")).join(""));
      } catch { done(null); }
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}

/** Turn a photo + crop (zoom, position %) into a 600x900 JPEG blob. */
export function bakeCover(dataUrl, { z = 1, px = 50, py = 50 } = {}) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const W = 600, H = 900, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
      const s = Math.max(W / img.width, H / img.height) * z;  // object-fit: cover, then zoom
      const dw = img.width * s, dh = img.height * s;
      // object-position picks which part shows; zoom scales around the centre (matches the preview)
      const baseS = Math.max(W / img.width, H / img.height), bw = img.width * baseS, bh = img.height * baseS;
      const bx = (W - bw) * px / 100, by = (H - bh) * py / 100;
      const cx = W / 2, cy = H / 2;
      x.drawImage(img, cx + (bx - cx) * z, cy + (by - cy) * z, bw * z, bh * z);
      void dw; void dh;
      c.toBlob(b => b ? res(b) : rej(new Error("Couldn't read that photo")), "image/jpeg", 0.85);
    };
    img.onerror = () => rej(new Error("Couldn't read that photo"));
    img.src = dataUrl;
  });
}

/* ---------- barcode scanning ---------- */
let stream = null, stopFlag = false;
export async function startScan(video, onCode) {
  stopFlag = false;
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
  video.srcObject = stream; video.setAttribute("playsinline", ""); await video.play();
  const formats = ["ean_13", "ean_8", "upc_a", "upc_e"];
  if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats?.() || []).includes("ean_13")) {
    const det = new BarcodeDetector({ formats });
    const loop = async () => {
      if (stopFlag) return;
      try { const codes = await det.detect(video); const c = codes.find(c => /^\d{10,13}$/.test(c.rawValue)); if (c) { onCode(c.rawValue); return; } } catch { }
      setTimeout(loop, 200);
    };
    loop();
  } else {
    await loadScript("vendor/zxing.min.js");
    const Z = window.ZXing; const hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A]);
    const reader = new Z.MultiFormatReader(); reader.setHints(hints);
    const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
    const loop = () => {
      if (stopFlag) return;
      try {
        c.width = video.videoWidth; c.height = video.videoHeight; x.drawImage(video, 0, 0);
        const src = new Z.HTMLCanvasElementLuminanceSource(c), bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(src));
        const r = reader.decode(bmp); if (r && /^\d{10,13}$/.test(r.getText())) { onCode(r.getText()); return; }
      } catch { }
      setTimeout(loop, 250);
    };
    loop();
  }
}
export function stopScan() { stopFlag = true; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
function loadScript(src) {
  return new Promise((res, rej) => { if (window.ZXing) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Couldn't load the scanner")); document.head.appendChild(s); });
}
