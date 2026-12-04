# freebeamremote.github.io

The website of Freebeam, offline sync for Logitech Harmony® remotes.

Live: https://freebeamremote.github.io/

The app, its releases and the issue tracker: https://github.com/freebeamremote/freebeam

## Editing

- One page: `index.html`, styles in `style.css`, the privacy note in `privacy.html` (English and German).
- After changing CSS or JS, bump the `?v=` number on the asset links, so browsers skip their cached copy.
- Preview locally: `python3 -m http.server` in this folder. The visit counter (`assets/stats.js`) stays silent on any host other than freebeamremote.github.io.
- A push to `main` publishes the site (`.github/workflows/pages.yml`).

Freebeam is not affiliated with Logitech. Logitech, Logi and Harmony are trademarks or registered trademarks of Logitech Europe S.A. and/or its affiliates.
