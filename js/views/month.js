// Month calendar (dots for books started/finished) and the year at a glance.
import { esc, MONTH, MON, isoDay, plural } from "../util.js";
import { allBooks } from "../store.js";
import { S, rerender } from "../state.js";
import { on, bookColor, coverHTML, stars } from "../ui.js";

/** Map "YYYY-MM-DD" -> [{b, kind:"start"|"end"}] */
export function eventsByDay() {
  const m = new Map(), add = (d, b, kind) => { if (!d) return; const k = d.slice(0, 10); if (!m.has(k)) m.set(k, []); m.get(k).push({ b, kind }); };
  allBooks().forEach(b => {
    if (b.start && (!b.end || b.start !== b.end)) add(b.start, b, "start");
    if (b.end && b.status === "done") add(b.end, b, "end");
    if (b.start && b.end && b.start === b.end && b.status === "done") { /* finished same day: one filled dot */ }
  });
  return m;
}

export function monthView() {
  const C = S.cal;
  const seg = `<div class="seg">${["Month", "Year"].map(s => `<button class="${C.mode === s ? "on" : ""}" data-act="calMode" data-v="${s}">${s}</button>`).join("")}</div>`;
  return C.mode === "Year" ? yearView(seg) : monthGrid(seg);
}

function monthGrid(seg) {
  const C = S.cal, ev = eventsByDay(), todayIso = isoDay();
  const first = new Date(C.y, C.m, 1), days = new Date(C.y, C.m + 1, 0).getDate(), lead = first.getDay();
  let cells = ["S", "M", "T", "W", "T", "F", "S"].map(d => `<div class="dow" aria-hidden="true">${d}</div>`).join("");
  for (let i = 0; i < lead; i++) cells += `<div class="day blank"></div>`;
  let finished = 0, pages = 0;
  for (let d = 1; d <= days; d++) {
    const iso = isoDay(new Date(C.y, C.m, d)), e = ev.get(iso) || [];
    e.forEach(x => { if (x.kind === "end") { finished++; pages += +x.b.pages || 0; } });
    const dots = e.slice(0, 8).map(x => `<i class="${x.kind}" style="background:${bookColor(x.b)};color:${bookColor(x.b)}"></i>`).join("") + (e.length > 8 ? `<i style="background:var(--muted)"></i>` : "");
    cells += `<button class="day ${iso === todayIso ? "today" : ""} ${C.day === d ? "sel" : ""}" data-act="calDay" data-d="${d}" aria-label="${MONTH[C.m]} ${d}: ${plural(e.length, "book")}">${d}<span class="dots">${dots}</span></button>`;
  }
  const selIso = isoDay(new Date(C.y, C.m, Math.min(C.day, days))), sel = ev.get(selIso) || [];
  return `<div class="monthnav" style="margin-top:6px"><button data-act="calPrev" aria-label="Previous month">‹</button><h2 style="margin:0">${MONTH[C.m]} ${C.y}</h2><button data-act="calNext" aria-label="Next month">›</button></div>
  ${seg}<div class="cal">${cells}</div>
  <div class="legend"><span><i></i>Finished</span><span><i class="o"></i>Started</span><span>Several dots = several books that day</span></div>
  <h3>${MONTH[C.m]} ${Math.min(C.day, days)}</h3>
  ${sel.length ? `<div class="list">${sel.map(({ b, kind }) => `<button class="item" data-act="book" data-id="${b.id}">${coverHTML(b)}<div class="meta"><div class="t">${esc(b.title)}</div><div class="a">${kind === "end" ? "Finished" : "Started"} this day</div></div>${b.rating && kind === "end" ? stars(b.rating) : ""}</button>`).join("")}</div>` : `<p class="sub">No books started or finished this day.</p>`}
  <div class="tiles"><div><b>${finished}</b><small>${finished === 1 ? "book" : "books"} finished in ${MONTH[C.m]}</small></div><div><b>${pages.toLocaleString()}</b><small>pages in finished books</small></div></div>`;
}

function yearView(seg) {
  const C = S.cal, now = new Date();
  const counts = Array(12).fill(0);
  allBooks().forEach(b => { if (b.status === "done" && b.end && +b.end.slice(0, 4) === C.y) counts[+b.end.slice(5, 7) - 1]++; });
  const total = counts.reduce((a, b) => a + b, 0);
  return `<div class="monthnav" style="margin-top:6px"><button data-act="yearPrev" aria-label="Previous year">‹</button><h2 style="margin:0">${C.y}</h2><button data-act="yearNext" aria-label="Next year">›</button></div>
  ${seg}<p class="sub" style="margin-top:8px">${plural(total, "book")} finished. Each dot is a finished book, so you can compare month to month.</p>
  <div class="years">${counts.map((v, i) => {
    const future = C.y > now.getFullYear() || (C.y === now.getFullYear() && i > now.getMonth());
    return `<button class="mo ${C.y === now.getFullYear() && i === now.getMonth() ? "now" : ""}" data-act="calMonth" data-m="${i}"><b>${MON[i]}</b><small>${future ? "Coming up" : plural(v, "book")}</small><span class="md">${"<i></i>".repeat(Math.min(v, 30))}${v > 30 ? "+" : ""}</span></button>`;
  }).join("")}</div>
  <button class="btn soft wide" style="margin-top:14px" data-act="goto" data-to="stats">See all stats →</button>`;
}

on("calMode", el => { S.cal.mode = el.dataset.v; rerender(); });
on("calDay", el => { S.cal.day = +el.dataset.d; rerender(); });
on("calPrev", () => { const C = S.cal; C.m--; if (C.m < 0) { C.m = 11; C.y--; } C.day = 1; rerender(); });
on("calNext", () => { const C = S.cal; C.m++; if (C.m > 11) { C.m = 0; C.y++; } C.day = 1; rerender(); });
on("yearPrev", () => { S.cal.y--; rerender(); });
on("yearNext", () => { S.cal.y++; rerender(); });
on("calMonth", el => { S.cal.m = +el.dataset.m; S.cal.mode = "Month"; S.cal.day = 1; rerender(); });
