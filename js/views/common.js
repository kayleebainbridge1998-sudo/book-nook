// Pieces several screens share.
import { esc, fmtDay, daysBetween, today, plural } from "../util.js";
import { allBooks } from "../store.js";
import { coverHTML, stars, spine } from "../ui.js";
import { STATUS } from "../consts.js";
import { listenRow } from "./listen.js";

export const owned = b => b.own && b.own !== "none" && b.status !== "wishlist";
export const isArcPending = b => b.own === "arc" && !(b.arc && b.arc.posted) && b.status !== "dnf";

export function statusPill(b) {
  if (b.status === "reading") return `<span class="status">Reading</span>`;
  if (isArcPending(b) && b.arc?.due) {
    const d = daysBetween(today(), b.arc.due);
    return `<span class="status due">${d < 0 ? "Review overdue" : d === 0 ? "Review due today" : "Review due " + fmtDay(b.arc.due)}</span>`;
  }
  if (b.status === "dnf") return `<span class="status dnf">DNF${b.dnfPage ? " p." + b.dnfPage : ""}</span>`;
  if (b.status === "wishlist") return `<span class="status wish">Wishlist${b.release ? " · " + fmtDay(b.release) : ""}</span>`;
  if (b.status === "tbr") return `<span class="status">TBR</span>`;
  if (b.status === "done") return `<span class="status done">✓ ${b.end ? fmtDay(b.end) : "Read"}</span>`;
  return `<span class="status dnf">${STATUS[b.status] || "Not started"}</span>`;
}

export function bookRow(b, right) {
  return `<button class="item" data-act="book" data-id="${b.id}">${coverHTML(b)}<div class="meta"><div class="t">${esc(b.title || "Untitled")}</div><div class="a">${esc(b.author || "")}${b.series ? ` · ${esc(b.series)}${b.seriesNum ? " #" + esc(b.seriesNum) : ""}` : ""}</div>${b.rating ? `<div>${stars(b.rating)}<span class="num">${(+b.rating).toFixed(2).replace(/\.?0+$/, "")}</span></div>` : ""}</div>${right ?? statusPill(b)}</button>`;
}

export function shelfBlock(name, books, { total, moreAct = "", moreArgs = "" } = {}) {
  const n = total ?? books.length, shown = books.slice(0, 40);
  return `<div class="shelf"><div class="shelf-head"><h2>${esc(name)}</h2>${moreAct ? `<button data-act="${moreAct}" ${moreArgs}>${plural(n, "book")} →</button>` : `<span>${plural(n, "book")}</span>`}</div>
  <div class="case"><div class="row">${shown.map(spine).join("")}${n > shown.length ? `<button class="more" data-act="${moreAct || "noop"}" ${moreArgs}>+ ${(n - shown.length).toLocaleString()} more →</button>` : ""}</div></div>
  <div class="plank"></div></div>`;
}

export function currentReads() {
  const r = allBooks().filter(b => b.status === "reading").sort((a, b) => (b.start || "").localeCompare(a.start || ""));
  return `<div class="shelf-head" style="margin-top:18px"><h2>Current reads</h2><span>${plural(r.length, "book")}</span></div>
  ${r.length ? `<div class="nowlist">${r.map(b => `<div class="nr card"><button class="nrb" data-act="book" data-id="${b.id}">${coverHTML(b)}<span class="nrm"><span class="t">${esc(b.title)}</span><span class="a">${esc(b.author || "")}</span><span class="when">${b.start ? "Started " + fmtDay(b.start) + " · day " + (daysBetween(b.start, today()) + 1) : "Reading now"}</span></span></button><button class="btn sm" data-act="finish" data-id="${b.id}">Finish & review</button>${listenRow(b)}</div>`).join("")}</div>`
    : `<p class="sub" style="margin-top:6px">Nothing on the go right now.</p>`}
  <button class="chip" data-act="goto" data-to="tbr" style="margin-top:8px">+ Start a book from your TBR</button>
`;
}

/** Sorting used by the Library and shelves */
export function sortBooks(list, how) {
  const by = {
    recent: (a, b) => (b.addedAt || "").localeCompare(a.addedAt || ""),
    title: (a, b) => (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" }),
    author: (a, b) => lastName(a.author).localeCompare(lastName(b.author)) || (a.series || "").localeCompare(b.series || "") || (+a.seriesNum || 0) - (+b.seriesNum || 0),
    rating: (a, b) => (+b.rating || 0) - (+a.rating || 0),
    read: (a, b) => (b.end || "").localeCompare(a.end || ""),
    series: (a, b) => (a.series || "~").localeCompare(b.series || "~") || (+a.seriesNum || 0) - (+b.seriesNum || 0),
    pages: (a, b) => (+b.pages || 0) - (+a.pages || 0),
  }[how] || (() => 0);
  return [...list].sort(by);
}
const lastName = a => { const p = String(a || "").split(",")[0].trim().split(/\s+/); return (p[p.length - 1] || "").toLowerCase(); };
