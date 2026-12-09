# Jimmy board: source and build

The live site is `index.html` at the repo root (GitHub Pages serves `main`, root folder). That one
file is the whole site: CSS inside `<style>`, JS inside `<script>`, fonts and photos inlined as
data URLs. There are no other runtime assets and no network requests.

Everything below is the source it is built from. Nothing here is served as a page of its own.

## What builds what

| File | Role |
| --- | --- |
| `standalone-entry.tsx` | entry point of the single-file build (mounts the app) |
| `standalone.css` | the stylesheet used by the build |
| `src/App.tsx` | the board: notes, links, filters, search, multi-select, export |
| `src/export.ts` | PNG export |
| `assemble.js` | wraps the esbuild output into `index.html` |
| `package.json` | pinned build deps and the `build` script |
| `tools/embed-assets.json` | the two fonts and two photos the build inlines, as base64 |
| `tools/decode-assets.js` | writes those assets back to the paths `standalone.css` expects |

The assets are stored as base64 because this repo is edited through the GitHub web editor, which
cannot upload binary files. `decode-assets.js` writes them to `src/fonts/plex400.ttf`,
`src/fonts/plex600.ttf`, `src/bg/stand-calculator.jpg` and `src/bg/stand-desk.jpg`, which are the
exact paths `standalone.css` points at.

## Build

Needs Node 18 or newer. `npm install` needs network access the first time (esbuild, react,
react-dom; versions are pinned in `package.json`).

    npm install
    node tools/decode-assets.js
    npm run build

`npm run build` runs:

    npx esbuild standalone-entry.tsx --bundle --minify --format=iife --target=es2019 \
      --loader:.ttf=dataurl --loader:.jpg=dataurl --loader:.png=dataurl --outfile=build/app.js
    node assemble.js

esbuild writes `build/app.js` and `build/app.css`; `assemble.js` joins them into `index.html` and
prints the byte size and sha256. Commit the new `index.html` and Pages serves it.

## Verified

Built from exactly the files in this repo (Node 22.23.5, esbuild 0.28.2, react and react-dom
19.3.1), on 2026-12-09:

    wrote index.html 1711223 bytes
    sha256 7fde850c31dfc44af1d949014b1aafb53410bd42ba037537414105c6cc1f6fa3

That is byte for byte the `index.html` at the repo root, which is what
https://jimmy-board.github.io/board/ serves. If your rebuild prints the same sha256, nothing
changed.

## Three things that bite

- The asset paths in `standalone.css` (`./src/fonts/...`, `./src/bg/...`) are part of the build.
  esbuild inlines those files, and the minified JS identifier names depend on the whole input text,
  so moving an asset or renaming a path changes the built bytes even when the page looks the same.
  Keep the paths as they are.
- `assemble.js` adds one trailing newline to `index.html`. That newline is part of the published
  file; drop it and the byte comparison above is one byte off.
- `src/style.css` and `src/main.tsx` (the multi-file dev entry) are not in this repo: the published
  file is built from `standalone-entry.tsx` and `standalone.css` only.
