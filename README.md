# Book Nook 📚🦇

A cosy, private reading journal that installs to the Home Screen on iPhone and Android.

- **Shelf**: books on shelves (the spine grows to fit the title), current reads, search, custom shelves
- **Library**: every book with filters, sorting and search; add by barcode, title search or typing it in
- **TBR**: books to read next, with one tap to start reading
- **Month**: calendar with dots for books started and finished, plus a year view
- **Challenges**: yearly, monthly, ARC and custom goals, reading streak, bat confetti
- **Stats**: charts, wheels and an animated year-end Wrapped
- Reviews with quarter stars, chilli spice ratings, category ratings, moods, tropes, quotes and reading time
- Cover photos from Open Library / Google Books or your own camera
- Works offline; syncs to Supabase so nothing is lost if browser data is cleared
- Import from Goodreads or StoryGraph exports, or any CSV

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
