# freebeamremote.github.io

The website of Freebeam, offline sync for Logitech Harmony® remotes.

Live: https://freebeamremote.github.io/

The app, its releases and the issue tracker: https://github.com/freebeamremote/freebeam

## Editing

- English lives at the root (`index.html`, `privacy.html`), German, Spanish, French, Italian and Dutch in their own folders (`de/`, `es/`, `fr/`, `it/`, `nl/`). The pages are generated from one template and one string file per language; edit those and rebuild rather than editing the HTML by hand.
- Styles in `style.css`, scripts in `assets/site.js` (tabs, language menu, download links) and `assets/stats.js` (visit counter).
- Preview locally: `python3 -m http.server` in this folder. The visit counter stays silent on any host other than freebeamremote.github.io.
- A push to `main` publishes the site (`.github/workflows/pages.yml`).

Freebeam is not affiliated with Logitech. Logitech, Logi and Harmony are trademarks or registered trademarks of Logitech Europe S.A. and/or its affiliates.
