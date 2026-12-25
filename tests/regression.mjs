// Book Nook regression checks. Run from the repository root:  node tests/regression.mjs
// Needs Node 18+ and Playwright (npm i -D playwright && npx playwright install chromium).
// Uses a stand-in backend in memory and made-up data; it never contacts the real Supabase project.
import { serve, launch, device, sleep, seed, idbBook, blocked } from "./harness.mjs";
import { makeDb } from "./db.mjs";
import { makeFixture } from "./fixture.mjs";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`); };
const { srv, base } = await serve();
const browser = await launch();
const ROOT = new URL("../", import.meta.url).href;

/* ---------- 1. spreadsheet dates and import (pure functions) ---------- */
{
  const { parseCSV, rowsToBooks } = await import(ROOT + "js/csv.js");
  const end = (csv) => rowsToBooks(parseCSV(csv)).books.map(b => b.end);
  check("CSV: Goodreads yyyy/mm/dd date", end("Title,Exclusive Shelf,Date Read\nA,read,2024/05/03\n")[0] === "2024-05-03");
  check("CSV: UK date 25/12/2024", end("Title,Status,Date Read\nA,read,25/12/2024\nB,read,03/04/2024\n").join() === "2024-12-25,2024-04-03", "a day over 12 makes the whole file day-first");
  check("CSV: US date 12/25/2024", end("Title,Status,Date Read\nA,read,12/25/2024\nB,read,03/04/2024\n").join() === "2024-12-25,2024-03-04");
  check("CSV: invalid date is dropped, not stored", end("Title,Status,Date Read\nA,read,2024/13/45\n")[0] === null);
  check("CSV: written-out date keeps its day", end('Title,Status,Date Read\nA,read,"June 15, 2024"\nB,read,"Jan 1, 2025"\n').join() === "2024-06-15,2025-01-01", `TZ=${Intl.DateTimeFormat().resolvedOptions().timeZone}`);
  check("CSV: rating 0 means unrated", rowsToBooks(parseCSV("Title,My Rating\nZ,0\n")).books[0].rating === null);
}

/* ---------- shared fixture ---------- */
const db = makeDb();
const uid = "11111111-1111-4111-8111-111111111111", email = "tester@example.test";
const session = { access_token: "x", user: { id: uid, email, user_metadata: {} } };
const rated = "22222222-2222-4222-8222-222222222222";
const fx = makeFixture({ n: 60, events: 3000 });
fx.books.push({ id: rated, title: "Rated Book", author: "A. Writer", status: "reading", own: "physical", format: "Paperback", genre: "Fantasy", pages: 320, moods: ["dark"], pace: "Fast", tropes: ["fae"], shelves: [], cats: { Plot: 4.5 }, quotes: ["Q one", "Q two"], rating: 4.5, spice: 5, review: "Existing review", summary: "Existing summary", favChar: "Mara", start: "2026-01-01", addedAt: "2026-01-01T10:00:00.000Z" });
const audio = "33333333-3333-4333-8333-333333333333", paper = "44444444-4444-4444-8444-444444444444";
for (const [id, title, format] of [[audio, "Audio Book", "Audiobook"], [paper, "Paper Book", "Paperback"]]) fx.books.push({ id, title, author: "A. Writer", status: "reading", own: "digital", format, genre: "Fantasy", moods: [], tropes: [], shelves: [], cats: {}, quotes: [], start: "2026-12-01", addedAt: "2026-12-01T10:00:00.000Z" });
seed(db, uid, email, fx);

/* ---------- 2. sign-in ---------- */
{
  const { ctx, page } = await device(browser, db, base);
  await page.goto(base); await page.waitForSelector("#authForm");
  await page.fill("#a-email", email); await page.fill("#a-pass", "wrong"); await page.click("#authForm button"); await page.waitForSelector(".err");
  check("Sign-in: friendly error for a wrong password", (await page.textContent(".err")).includes("don't match"));
  check("Sign-in: email kept after an error", (await page.inputValue("#a-email")) === email);
  await page.fill("#a-email", email); await page.fill("#a-pass", "test-password-123"); await page.click("#authForm button");
  await page.waitForFunction(() => document.body.innerText.includes("Rated Book"), null, { timeout: 15000 });
  check("Sign-in: library downloads", true);

  /* ---------- 3. rating form ---------- */
  await page.evaluate(id => location.hash = "book/" + id, rated); await page.click('[data-act="edit"]'); await page.waitForSelector("#e-rating");
  check("Rating form: saved details show as closed groups", await page.evaluate(() => !document.getElementById("rvGroups").hidden && [...document.querySelectorAll("details.rvg")].every(d => !d.open)));
  await page.focus("#e-rating"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft");
  await page.click('details[data-g="mood"] > summary'); await page.click('#paceSeg [data-v="Slow"]'); await page.click('details[data-g="mood"] > summary');
  await page.click('details[data-g="tropes"] > summary'); await page.fill("#e-tropeQ", "brand new trope"); await page.press("#e-tropeQ", "Enter");
  await page.click('details[data-g="notes"] > summary'); await page.fill("#e-review", "Edited review"); await page.click('details[data-g="notes"] > summary');
  await page.click('[data-act="saveEdit"]'); await sleep(500);
  const b = await idbBook(page, uid, rated);
  const want = { rating: 4, spice: 5, pace: "Slow", moods: ["dark"], tropes: ["fae", "brand new trope"], review: "Edited review", summary: "Existing summary", favChar: "Mara", quotes: ["Q one", "Q two"], cats: { Plot: 4.5 } };
  const bad = Object.entries(want).filter(([k, v]) => JSON.stringify(b[k]) !== JSON.stringify(v)).map(([k]) => k);
  check("Rating form: every field kept after collapse and save", bad.length === 0, bad.join(", "));

  /* ---------- 4. finish & review ---------- */
  await page.click('[data-act="finish"]'); await page.waitForSelector("#fin-st");
  check("Finish: starts from the book's rating and spice", (await page.inputValue("#fin-st")) === "4" && (await page.getAttribute("#fin-sp", "data-set")) === "1" && (await page.inputValue("#fin-sp")) === "5");
  await page.click('[data-act="saveFinish"]'); await sleep(500);
  const f = await idbBook(page, uid, rated);
  check("Finish: saving without changes keeps rating and spice", f.rating === 4 && f.spice === 5 && f.status === "done", `rating ${f.rating}, spice ${f.spice}`);
  await page.evaluate(id => location.hash = "book/" + id, fx.books.find(x => x.status === "reading").id); await page.click('[data-act="finish"]'); await page.waitForSelector("#fin-st");
  await page.click('[data-act="saveFinish"]'); await sleep(400);
  const u = await idbBook(page, uid, fx.books.find(x => x.status === "reading").id);
  check("Finish: rating stays optional", u.rating == null && u.spice == null, `rating ${u.rating}, spice ${u.spice}`);

  /* ---------- 4b. audiobook progress ---------- */
  const screen = () => page.textContent("#screen"), typeTime = async (id, h, m) => { await page.fill(`#${id}-h`, h); await page.fill(`#${id}-m`, m); };
  await page.evaluate(() => location.hash = "shelf"); await page.waitForSelector(".nowlist");
  check("Audiobook: only audiobooks get a progress strip on Home", await page.evaluate(([a, p]) => !!document.querySelector(`.lp[data-id="${a}"]`) && !document.querySelector(`.lp[data-id="${p}"]`), [audio, paper]));
  await page.click(`.lp[data-id="${audio}"]`); await page.click('[data-act="saveListen"]');
  check("Audiobook: empty form isn't saved", (await idbBook(page, uid, audio)).listen == null && await page.isVisible("#lp-a-h"));
  await typeTime("lp-a", "3", "20"); await page.click('[data-act="saveListen"]'); await sleep(400);
  check("Audiobook: full length is optional", (await page.textContent(`.lp[data-id="${audio}"]`)).includes("3 hr 20 min listened"));
  await page.click(`.lp[data-id="${audio}"]`); await typeTime("lp-t", "2", "0"); await page.click('[data-act="saveListen"]');
  check("Audiobook: a place past the end is refused", await page.isVisible("#lp-a-h") && (await idbBook(page, uid, audio)).listen.total == null);
  await typeTime("lp-t", "10", "0"); await page.click('[data-act="listenBy"][data-v="left"]');
  check("Audiobook: switching to time left keeps the place", (await page.inputValue("#lp-a-h")) === "6" && (await page.inputValue("#lp-a-m")) === "40");
  await typeTime("lp-a", "5", "0"); await page.click('[data-act="saveListen"]'); await sleep(400);
  const l1 = (await idbBook(page, uid, audio)).listen;
  check("Audiobook: time left is turned into time listened", l1.at === 300 && l1.total === 600 && (await page.textContent(`.lp[data-id="${audio}"]`)).includes("50%"), JSON.stringify(l1));
  await page.evaluate(id => location.hash = "book/" + id, audio); await page.waitForSelector(".lp-box");
  check("Audiobook: progress shows on the book's page", /5 hr of 10 hr/.test(await screen()) && /5 hr left/.test(await screen()));
  await page.click('[data-act="edit"]'); await page.waitForSelector("#e-title"); await page.click('[data-act="saveEdit"]'); await sleep(400);
  check("Audiobook: editing the book keeps the progress", JSON.stringify((await idbBook(page, uid, audio)).listen) === JSON.stringify(l1));
  await page.click('.screen [data-act="listen"]'); await typeTime("lp-a", "0", "0"); await page.click('[data-act="saveListen"]'); await page.waitForSelector('#layer [data-act="finish"]');
  await page.click('#layer [data-act="finish"]'); await page.waitForSelector("#fin-st"); await page.click('[data-act="saveFinish"]'); await sleep(400);
  check("Audiobook: reaching the end leads to Finish & review", (await idbBook(page, uid, audio)).status === "done");
  await sleep(2000);
  check("Audiobook: progress syncs with the book", db.books.get(audio).data.listen?.at === 600);

  /* ---------- 5. check-in history ---------- */
  const before = db.profiles.get(uid).data.readDays.length;
  await page.evaluate(() => location.hash = "shelf"); await sleep(400);
  await page.evaluate(() => document.querySelector('[data-act="readToday"]').click()); await sleep(200);
  await page.evaluate(() => document.querySelector('[data-act="readToday"]').click()); await sleep(2500);
  check("Check-ins: history over 800 days is kept", db.profiles.get(uid).data.readDays.length === before, `${before} → ${db.profiles.get(uid).data.readDays.length}`);

  /* ---------- 6. import duplicates ---------- */
  await page.evaluate(() => location.hash = "library"); await sleep(300);
  await page.evaluate(() => document.querySelector('[data-act="importCsv"]').click());
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => document.querySelector('[data-act="chooseCsv"]').click())]);
  await chooser.setFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("Title,Author\nDup One,X\nDup One,X\nNew Two,Y\n") });
  await page.waitForSelector('[data-act="importYes"]');
  check("Import: repeats inside one file are skipped", (await page.textContent('[data-act="importYes"]')).includes("2 books"));
  await page.evaluate(() => document.querySelector('[data-act="closeSheet"], .scrim')?.click());

  /* ---------- 7. sign-out ---------- */
  await sleep(2000);
  await page.evaluate(() => document.querySelector('[data-act="settings"]').click()); await page.click('[data-act="signOut"]'); await page.click('[data-act="signOutYes"]');
  await page.waitForSelector("#authForm"); await sleep(500);
  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
  check("Sign-out: library removed from the device", !dbs.includes("booknook_" + uid), JSON.stringify(dbs));
  await ctx.close();
}

/* ---------- 8. two devices ---------- */
{
  const A = await device(browser, db, base, { session }), B = await device(browser, db, base, { session });
  for (const d of [A, B]) { await d.page.goto(base + "#library"); await d.page.waitForFunction(() => document.body.innerText.includes("Rated Book")); }
  await sleep(1500);
  const ids = fx.books.slice(0, 3).map(b => b.id);
  const edit = async (p, id, title) => { await p.evaluate(id => location.hash = "book/" + id, id); await p.waitForSelector('[data-act="edit"]'); await p.click('[data-act="edit"]'); await p.fill("#e-title", title); await p.click('[data-act="saveEdit"]'); await p.waitForSelector('.screen [data-act="edit"]'); };
  const syncNow = async p => { await p.evaluate(() => dispatchEvent(new Event("online"))); await sleep(1500); };
  // A goes offline and edits "10 minutes ago"; B edits and syncs; A reconnects.
  await A.ctx.setOffline(true);
  await A.page.evaluate(() => { window.__clockOffset = -10 * 60e3; });
  await edit(A.page, ids[0], "Edited offline on A");
  await A.page.evaluate(() => document.querySelector('[data-act="settings"]').click()); await A.page.fill("#s-name", "Name from A"); await A.page.click('[data-act="saveSettings"]');
  await A.page.evaluate(() => { window.__clockOffset = 0; }); await sleep(2000);
  await edit(B.page, ids[1], "Edited on B");
  await B.page.evaluate(() => location.hash = "shelf"); await sleep(300); await B.page.evaluate(() => document.querySelector('[data-act="newShelf"]').click()); await B.page.fill("#ns", "Shelf from B"); await B.page.click('[data-act="saveShelf"]');
  await sleep(2500); await syncNow(B.page);
  await A.ctx.setOffline(false); await syncNow(A.page); await sleep(1000); await syncNow(B.page);
  check("Sync: an edit made offline earlier reaches the other device", (await idbBook(B.page, uid, ids[0]))?.title === "Edited offline on A");
  check("Sync: the other device's later edit arrives", (await idbBook(A.page, uid, ids[1]))?.title === "Edited on B");
  const p = db.profiles.get(uid).data;
  check("Sync: settings from both devices are kept", p.name === "Name from A" && (p.customShelves || []).includes("Shelf from B"), `name ${p.name}, shelves ${JSON.stringify(p.customShelves)}`);
  // failed upload, then retry: one row per book
  db.failNext = 1000; await edit(A.page, ids[2], "Retry me"); await sleep(2500);
  check("Sync: a failed upload shows the warning", await A.page.isVisible("#syncBadge"));
  db.failNext = 0; await syncNow(A.page);
  check("Sync: retry uploads once, no duplicates", db.books.get(ids[2]).data.title === "Retry me" && [...db.books.values()].filter(r => r.id === ids[2]).length === 1);
  // A's clock runs 20 minutes slow. B has already downloaded newer changes, then A edits the same book, another book and a setting.
  await edit(B.page, ids[0], "B was here"); await sleep(1800); await syncNow(B.page); await syncNow(A.page);
  await A.page.evaluate(() => { window.__clockOffset = -20 * 60e3; });
  await edit(A.page, ids[0], "Slow clock, same book"); await edit(A.page, ids[1], "Slow clock, other book");
  await A.page.evaluate(() => document.querySelector('[data-act="settings"]').click()); await A.page.fill("#s-name", "Slow name"); await A.page.click('[data-act="saveSettings"]');
  await sleep(1800); await syncNow(A.page); await syncNow(B.page);
  const got = [(await idbBook(B.page, uid, ids[0]))?.title, (await idbBook(B.page, uid, ids[1]))?.title];
  check("Sync: edits from a device with a slow clock arrive", got.join() === "Slow clock, same book,Slow clock, other book", got.join(" | "));
  check("Sync: settings from a device with a slow clock arrive", (await B.page.textContent("#owner")).startsWith("Slow name"), await B.page.textContent("#owner"));
  await A.page.evaluate(() => { window.__clockOffset = 0; });
  // An older offline edit must not leave the devices disagreeing: the most recent edit ends up everywhere.
  await A.ctx.setOffline(true); await edit(A.page, ids[2], "Older offline edit"); await sleep(50);
  await edit(B.page, ids[2], "Newest edit"); await sleep(1800); await syncNow(B.page);
  await A.ctx.setOffline(false); await syncNow(A.page); await syncNow(B.page); await sleep(1800); await syncNow(A.page);
  const last = [(await idbBook(A.page, uid, ids[2]))?.title, (await idbBook(B.page, uid, ids[2]))?.title, db.books.get(ids[2]).data.title];
  check("Sync: the most recent edit wins on every device", last.every(t => t === "Newest edit"), last.join(" | "));
  for (const d of [A, B]) if (d.page.errors.length) check("No page errors", false, d.page.errors[0]);
  await A.ctx.close(); await B.ctx.close();
}

/* ---------- 9. layout and headings, on a small phone ---------- */
{
  const { ctx, page } = await device(browser, db, base, { session, w: 375, h: 667 });
  await page.goto(base); await page.waitForFunction(() => document.body.innerText.includes("Rated Book"));
  const badHeads = [], covered = [];
  for (const r of ["shelf", "library", "tbr", "month", "stats", "challenges", "book/" + rated, "edit"]) {
    if (r === "edit") await page.click('[data-act="edit"]'); else await page.evaluate(h => { location.hash = h; }, r);
    await sleep(400);
    const lv = await page.evaluate(() => [...document.querySelectorAll("#screen h1,#screen h2,#screen h3,#screen h4")].map(h => +h.tagName[1]));
    if (lv[0] !== 1 || lv.filter(x => x === 1).length !== 1 || lv.some((x, i) => i && x > lv[i - 1] + 1)) badHeads.push(r + ":" + lv.join(""));
    // Scrolled to the very end, the last thing on the page must be clear of the bottom bar.
    const gap = await page.evaluate(() => { const s = document.getElementById("screen"); s.scrollTop = s.scrollHeight; return document.querySelector(".dock").getBoundingClientRect().top - s.lastElementChild.getBoundingClientRect().bottom; });
    if (gap < 0) covered.push(`${r} by ${Math.round(-gap)}px`);
  }
  check("Headings: every page has one main heading and no skipped levels", !badHeads.length, badHeads.join(", "));
  check("Layout: the bottom bar never covers the end of a page", !covered.length, covered.join(", "));
  await ctx.close();
}

check("Nothing reached the real Supabase project", !blocked.some(u => u.includes("supabase.co")));
await browser.close(); srv.close();
const failed = results.filter(r => !r).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
