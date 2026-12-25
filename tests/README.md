# Book Nook tests

Regression checks that run the real app in a headless browser against a stand-in backend
(`mock-supabase.js` + `db.mjs`) with made-up data (`fixture.mjs`). They never contact the live
Supabase project: every request that isn't to the local test server is blocked.

```
npm i -D playwright && npx playwright install chromium   # once
node tests/regression.mjs
```

It covers spreadsheet dates and duplicates, sign-in, the rating form, Finish & review, check-in
history, audiobook progress, sign-out, and two-device sync (offline edits, settings merge, retry after a failed upload, slow clocks),
headings, and the bottom bar never covering the end of a page.
