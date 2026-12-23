# Diora

A 3D device-mockup editor that runs in the browser, and Lab-05 in 1655 Studio's AI Labs. Put a screenshot or a video on a phone, tablet, laptop or watch, set the camera, light and background, and export a still image or an animated video (MP4 or WebM). Video is encoded one exact frame at a time in the browser.

Live at https://www.1655.studio/labs/diora (served from https://diora-zeta.vercel.app).

## What's in here

| Path | What it is |
| --- | --- |
| `index.html` | The whole app as one page. This is what gets deployed. |
| `src/` | The source that `index.html` is built from: `app.js` (the editor and the 3D devices), `app.css`, and the page's `head.html`, `body.html` and `tail.html`. |
| `build.py` | Rebuilds `index.html` from `src/`. |
| `bg/` | The nine photo backgrounds, loaded from the page at full size. |
| `vercel.json`, `_headers` | Settings for Vercel and Cloudflare Pages. |

## Run it on your computer

The backgrounds only load when the page is served, not when `index.html` is double-clicked. In this folder, run:

```
python -m http.server 5173
```

and open http://localhost:5173.

## Change it

Edit the files in `src/`, then run `python build.py` to rebuild `index.html`. Commit both.

On 1655.studio the page opens at `/labs/diora`, with no trailing slash, so `src/app.js` loads the backgrounds from `/labs/diora/bg/` there and from `bg/` everywhere else.

## Put it online

- **Vercel:** the site is served by the `diora` project. Pushing to `main` does not deploy by itself at the moment, so after a push start a production deployment of the latest commit in Vercel. For a fresh project, import the repo at vercel.com/new with framework preset Other, no build command and the output directory left empty.
- **Cloudflare Pages:** Workers & Pages, then Create, then Pages, then connect this repo. No build command, output directory `/`.

## Outside code

The 3D engine (three.js 0.147.0, MIT licence) loads from the jsDelivr CDN, and the Geist and Geist Mono fonts (SIL Open Font Licence) load from Google Fonts, so the page needs an internet connection.

The light a screen throws on its keyboard and table uses the linearly transformed cosines method by Heitz, Dupuy, Hill and Neubelt. Its lookup table inside `src/app.js` is resampled from the one in three.js (MIT licence).

The iPhone Duo's folding picture (it stays in place while the glass swings, blurs and darkens towards the moving edge, then settles) follows Apple's demo, hands-on photos and [Empirical Health's](https://www.empirical.health/) published reconstruction. The code is Diora's own and the amounts are matched by eye.
