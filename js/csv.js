// Import reading history from a Goodreads or StoryGraph export (or any spreadsheet saved as CSV).
import { uuid, colorFor, norm } from "./util.js";
import { splitSeries, guessGenre } from "./lookup.js";

export function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
}

const pick = (r, ...keys) => { for (const k of keys) { const hit = Object.keys(r).find(h => norm(h) === norm(k)); if (hit && r[hit]) return r[hit]; } return ""; };
const cleanIsbn = s => String(s || "").replace(/[="]/g, "").replace(/[^\dXx]/g, "");
const toIso = s => {
  s = String(s || "").trim(); if (!s) return null;
  let m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(s); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s); if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; // US style
  const d = new Date(s); return isNaN(d) ? null : d.toISOString().slice(0, 10);
};

/** Convert CSV rows to Book Nook books. Returns { books, kind } */
export function rowsToBooks(rows) {
  if (!rows.length) return { books: [], kind: "empty" };
  const keys = Object.keys(rows[0]).map(norm);
  const kind = keys.includes("exclusive shelf") ? "Goodreads" : keys.includes("read status") ? "StoryGraph" : "spreadsheet";
  const books = rows.map(r => {
    const s = splitSeries(pick(r, "Title", "Book", "Name"));
    if (!s.title) return null;
    const shelfRaw = norm(pick(r, "Exclusive Shelf", "Read Status", "Status", "Shelf"));
    const status = /currently|reading/.test(shelfRaw) ? "reading" : /to-read|to read|tbr|want/.test(shelfRaw) ? "tbr" : /did-not-finish|dnf|did not finish/.test(shelfRaw) ? "dnf" : /read|finished|done/.test(shelfRaw) ? "done" : "library";
    const isbn = cleanIsbn(pick(r, "ISBN13", "ISBN/UID", "ISBN"));
    const rating = parseFloat(pick(r, "My Rating", "Star Rating", "Rating")) || null;
    const end = toIso(pick(r, "Date Read", "Last Date Read", "End Date", "Finished", "Date Finished"));
    const start = toIso(pick(r, "Date Started", "Start Date", "Started"));
    const shelves = pick(r, "Bookshelves").split(",").map(x => x.trim()).filter(Boolean);
    const fmtRaw = norm(pick(r, "Format", "Binding"));
    const format = /audio/.test(fmtRaw) ? "Audiobook" : /kindle|ebook|digital/.test(fmtRaw) ? "Ebook" : /hard/.test(fmtRaw) ? "Hardcover" : /paper/.test(fmtRaw) ? "Paperback" : "";
    const moods = pick(r, "Moods").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
    const b = {
      id: uuid(), title: s.title, author: pick(r, "Author", "Authors", "Author l-f"), series: s.series || pick(r, "Series"), seriesNum: s.seriesNum || "",
      isbn, pages: +pick(r, "Number of Pages", "Pages", "Page Count") || "", rating: rating && rating > 0 ? Math.min(5, rating) : null,
      review: pick(r, "My Review", "Review").replace(/<br\s*\/?>/gi, "\n"), status, end: status === "done" ? end : null, start,
      datesUnknown: status === "done" && !end, format: format || "Paperback", own: "physical",
      genre: guessGenre([pick(r, "Genre", "Genres"), ...shelves]), moods, pace: (pick(r, "Pace") || "").replace(/^\w/, c => c.toUpperCase()),
      tropes: [], shelves: [], cats: {}, quotes: [], favourite: /favou?rite/.test(norm(shelves.join(" "))),
      addedAt: toIso(pick(r, "Date Added")) ? new Date(toIso(pick(r, "Date Added"))).toISOString() : undefined,
      cover: isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : "", color: colorFor(s.title), imported: kind,
    };
    if (b.format === "Ebook" || b.format === "Audiobook") b.own = "digital";
    return b;
  }).filter(Boolean);
  return { books, kind };
}

export const TEMPLATE = "Title,Author,Series,Pages,Status,Rating,Date Started,Date Read,Format,Genre,Review\n" +
  "Fourth Wing (The Empyrean #1),Rebecca Yarros,,498,read,4.75,2026-10-30,2026-11-04,Hardcover,Romantasy,Loved it!\n";
