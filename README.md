# Book Nook 📚🦇

A cosy, private reading journal that installs to the Home Screen on iPhone and Android.

- **Home**: a greeting, this week's reading days with an "I read today" button and streak, your reading bat in its little library, current reads, the yearly goal, quick links, and books on shelves (the spine grows to fit the title)
- **Library**: every book with filters, sorting and search; add by barcode, title search or typing it in
- **TBR**: books to read next, with one tap to start reading
- **Month**: calendar with dots for books started and finished, plus a year view
- **Challenges**: weekly bonus challenges plus yearly, monthly, ARC and custom goals that earn moonbeams for the bat
- **Reading bat**: a living, animated companion in its little library (see below); gets wiser with every book (10 levels); spend moonbeams on its wardrobe and on library decorations, or unlock gifts through reading milestones
- **Stats**: charts, wheels and an animated year-end Wrapped
- Audiobook progress: type in how far you've listened (or the time left) and see it on Home and on the book's page
- Reviews with quarter stars, chilli spice ratings, category ratings, moods, tropes, quotes and reading time
- Cover photos from Open Library / Google Books or your own camera
- Works offline; syncs to Supabase so nothing is lost if browser data is cleared
- Import from Goodreads or StoryGraph exports, or any CSV

## Look and feel

The app follows a soft sage-and-cream design: muted greens on warm cream (deep green surfaces in dark mode), rounded cards, Alata for headings, DM Sans for everything else and Lora for book titles. All colours live as tokens at the top of `css/app.css` (light and dark sets), and the line icons for the tab bar and header are in `js/icons.js`.

## Pages

| Page | What it's for |
| --- | --- |
| `index.html` | The app |
| `welcome.html` | Install steps for iPhone and Android (the QR code points here) |
| `gift-card.html` | Printable Christmas card with the QR code |

## Setup

1. **Supabase**: open the project's SQL Editor, paste `supabase/setup.sql` and run it.
2. **Supabase → Authentication → URL Configuration**: set the Site URL and add a Redirect URL of
   `https://kayleebainbridge1998-sudo.github.io/book-nook/`.
3. **GitHub → Settings → Pages**: deploy from the `main` branch, `/ (root)` folder.

The Supabase URL and publishable key in `js/config.js` are meant to be public. Row Level Security in
`setup.sql` makes sure each account can only read and change its own books.

No build step: it's plain HTML, CSS and JavaScript modules. To try it locally run
`python3 -m http.server` in this folder and open http://localhost:8000.

## Updating

The app caches its files for offline use. After changing any file, bump `VERSION` in `sw.js`
so phones pick up the new version (it applies the next time the app is opened).

## Tests

`node tests/regression.mjs` runs the app in a headless browser against a stand-in backend with made-up data
(it never contacts the live Supabase project). Needs Playwright once: `npm i -D playwright && npx playwright install chromium`.
See `tests/README.md`.

## The bat (js/bat/)

The bat is a rigged cut-out puppet built from the licensed illustration:

- `img/bat/<colour>/*.webp` – the artwork cut into wings, ears, head and body (face removed), one set per fur colour. Each part has one clean outline of its own, and wings and ears are complete shapes whose roots are painted in underneath the head and body, so no background shows at the joints when they move. `wing?Fold.webp` is the same wing shrunk ahead of time, shown while the wings are folded so its lines stay smooth
- `tools/bat_build_parts.py` makes all of these from the full illustration (its first lines say how to run it)
- `art.js` – part positions and pivots, the vector face and its **expressions**
- `parts.js` – where each part image is drawn. **Generated** by `tools/bat_build_parts.py`; never edit by hand. Run `python3 tools/check_rig.py` after re-exporting to confirm images and positions match.
- `wardrobe.js` – **clothing** tailored to Pip's anatomy, all in the artwork's own coordinate space. Garments are clipped to the shirt shape in `ANATOMY.torso`, traced from the supplied Procreate sweater template so it covers the chest and tummy and stops at the wing roots and legs (no sleeves: the wings come out of the armholes). The sweater is drawn above the head's chin fur and below the face, so Pip's tongue (`img/tongue.webp`, cut from the illustration by `tools/bat_tongue.py`) hangs over the neckline exactly as in the template; a hood or scarf back sits behind the head; scarf wraps, knots and bow ties sit in front under the chin; hats ride on the head, glasses on the face, bows on the ear, so everything moves with its body part. Add an item there and list it in `ITEMS` in `js/pet.js`.
- `character.js` – the animation engine: springs, breathing, flapping, blinking, looking around, ear twitches, poses (fly / sit / read / nap), props and effects
- `clips.js` – keyframed **actions** (wave, dance, celebrate, stretch, twirl…); add a clip here to give the bat a new move
- `brain.js` – personality: what it does in the room, what it says, and how it **reacts to app events** (`batEvent("bookFinished", { book })`)
- `companion.js` – keeps one living bat across screen redraws, the mini bat in the header and the pop-up bat on other screens

Room spots (where the bat can perch, read or nap, and decorations it visits) come from `spotsFor()` in `js/pet.js`.
