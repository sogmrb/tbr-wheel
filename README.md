# TBR wheel

A cozy spin-the-wheel for picking your next book: https://sogmrb.github.io/tbr-wheel/

Plain HTML, CSS and JavaScript modules with no build step. Supabase handles sign-in and syncing.

## Run it locally

```sh
npx serve .
```

Google sign-in returns to the live site unless your local address is added to the redirect URLs in Supabase.

## Structure

| Path | What's there |
| --- | --- |
| `index.html` | The page shell. `data-include` marks where each HTML file goes. |
| `views/` | Wheel, shelf, accepted books, sign-in and the bottom tabs |
| `dialogs/` | Book card, add/edit form, Goodreads import, settings |
| `css/` | One file per part of the page. Colors live in `themes.css`, room for the iPhone status bar in `safe-area.css`. |
| `js/main.js` | Starts everything and connects the parts |
| `js/ui/` | One module per view or dialog, plus the loading screen and the "New version ready" message |
| `js/data/` | Sign-in, syncing, the reading list and book lookups in Open Library and Wikidata |
| `js/i18n/` | English and Turkish texts. To add a language, copy `en.js` and list it in `index.js`. |
| `js/lib/` | Small helpers with no knowledge of the app |
| `service-worker.js` | Keeps complete versions on the device and updates them safely |
| `tools/write-version.mjs` | Lists the files and their fingerprints. GitHub runs it on every push. |
| `supabase/schema.sql` | The database table and its access rules |
| `vendor/` | Supabase's JavaScript library |
