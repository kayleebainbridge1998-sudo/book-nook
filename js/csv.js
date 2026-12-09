// Import reading history from a Goodreads or StoryGraph export (or any spreadsheet saved as CSV).
import { uuid, colorFor, norm, isoDay } from "./util.js";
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
const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/;
const valid = (y, m, d) => { const t = new Date(y, m - 1, d); return t.getFullYear() === +y && t.getMonth() === m - 1 && t.getDate() === +d; };
const ymd = (y, m, d) => valid(y, +m, +d) ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
/** Turn a spreadsheet date into YYYY-MM-DD. dayFirst decides 03/04/2024 (3 April vs March 4). */
const toIso = (s, dayFirst) => {
  s = String(s || "").trim(); if (!s) return null;
  let m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(s); if (m) return ymd(m[1], m[2], m[3]);
  m = NUMERIC.exec(s); if (m) return dayFirst ? ymd(m[3], m[2], m[1]) : ymd(m[3], m[1], m[2]);
  // Written-out dates ("June 15, 2024"): read in local time so the day doesn't shift by time zone.
  const d = new Date(s); return isNaN(d) ? null : isoDay(d);
};
/** Decide once per file whether dates like 03/04/2024 are day-first: any date with a first number
 *  over 12 means day-first, any with a second number over 12 means month-first; otherwise follow the phone's language. */
function dateOrder(rows) {
  let day = 0, mon = 0;
  for (const r of rows) for (const [k, v] of Object.entries(r)) {
    if (!/date|read|start|finish|added/i.test(k)) continue;
    const m = NUMERIC.exec(String(v).trim()); if (!m) continue;
    if (+m[1] > 12) day++; else if (+m[2] > 12) mon++;
  }
  if (day || mon) return day >= mon;
  const lang = (globalThis.navigator?.language || "en-GB").toLowerCase();
  return !/^en-us|^en-ph|^en-ca/.test(lang);
}

/** Convert CSV rows to Book Nook books. Returns { books, kind } */
export function rowsToBooks(rows) {
  if (!rows.length) return { books: [], kind: "empty" };
  const keys = Object.keys(rows[0]).map(norm);
  const kind = keys.includes("exclusive shelf") ? "Goodreads" : keys.includes("read status") ? "StoryGraph" : "spreadsheet";
  const dayFirst = dateOrder(rows);
  const toDay = s => toIso(s, dayFirst);
  const books = rows.map(r => {
    const s = splitSeries(pick(r, "Title", "Book", "Name"));
    if (!s.title) return null;
    const shelfRaw = norm(pick(r, "Exclusive Shelf", "Read Status", "Status", "Shelf"));
    const status = /currently|reading/.test(shelfRaw) ? "reading" : /to-read|to read|tbr|want/.test(shelfRaw) ? "tbr" : /did-not-finish|dnf|did not finish/.test(shelfRaw) ? "dnf" : /read|finished|done/.test(shelfRaw) ? "done" : "library";
    const isbn = cleanIsbn(pick(r, "ISBN13", "ISBN/UID", "ISBN"));
    const rating = parseFloat(pick(r, "My Rating", "Star Rating", "Rating")) || null;
    const end = toDay(pick(r, "Date Read", "Last Date Read", "End Date", "Finished", "Date Finished"));
    const start = toDay(pick(r, "Date Started", "Start Date", "Started"));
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
      addedAt: toDay(pick(r, "Date Added")) ? new Date(toDay(pick(r, "Date Added")) + "T12:00:00").toISOString() : undefined,
      cover: isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : "", color: colorFor(s.title), imported: kind,
    };
    if (b.format === "Ebook" || b.format === "Audiobook") b.own = "digital";
    return b;
  }).filter(Boolean);
  return { books, kind, dayFirst };
}

export const TEMPLATE = "Title,Author,Series,Pages,Status,Rating,Date Started,Date Read,Format,Genre,Review\n" +
  "Fourth Wing (The Empyrean #1),Rebecca Yarros,,498,read,4.75,2026-10-30,2026-11-04,Hardcover,Romantasy,Loved it!\n";
