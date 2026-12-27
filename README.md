# Kiseki

**Kiseki (軌跡): the trace left behind.**

A brush typeface inspired by sansui ink landscapes and the world of samurai games. I drew it while building my
portfolio, and every stroke records where the hand has been.

![The renderer: big caps, a mid-write frame, stacked columns](specimen/renderer.png)

## What this is

Most fonts store the outline of each letter. This one stores the path the brush travelled: a centre line with
a pressure value at each point. The ink is painted at run time, which is what makes these possible:

- **Dry brush:** the stroke is split into bristles that each carry ink and break up as they run dry.
- **Write-on:** letters appear stroke by stroke, in the order and at the pace they were written.
- **Variation:** no two letters are drawn quite alike, and a seed makes any render repeatable.
- **Big caps:** an optional larger, heavier first capital that hangs below the baseline.

Every letter shape is original. No third-party font data is used anywhere.

## Two ways to use it

| | Renderer (`src/`) | Font file (`fonts/`) |
|---|---|---|
| Looks like | Textured dry brush, animated | Solid ink, static |
| Use it for | Titles on the web | Anywhere a normal font goes: CSS, design tools, documents |
| Needs | A canvas and JavaScript | Nothing |
| Alternates | Every repeat, plus per-letter variation | The second of a doubled letter (`calt`) |
| Spacing | Measured for every pair, live | One advance per letter plus kerning pairs |

The font file is the convenient version. The renderer is the real thing.

![The font file set in a browser](specimen/font-file.png)

![Every character](specimen/character-set.png)

## Layout

- `src/glyphs.ts`: the face. 156 characters (all of printable ASCII, the accented letters of Western European languages, curly quotes, dashes, ellipsis, bullet), 29 alternates, and the style values.
- `src/render.ts`: sampling, the bristle painter, write-on mask, plain outlines.
- `src/layout.ts`: text to positioned strokes, optical spacing, big caps, stacked columns.
- `src/title.ts`: `mountTitle` (canvas), `writeOn`, `titleSvg` (build-time SVG, no browser needed).
- `examples/`: `BrushTitle.tsx` (React) and `BrushTitle.astro` (Astro, with a no-JS SVG fallback).
- `tools/`: bakes the font file.
- `demo/`: a small page to type into.
- `site/`: the specimen site.
- `src/index.ts`: what the package exports.
- `docs/log.md`: every decision and why, in order. `docs/original-plan.md` is the starting brief.

## Use it

**As a font:** take `fonts/Kiseki-Regular.otf` for desktop apps, or `fonts/Kiseki-Regular.woff2` for the web:

```css
@font-face { font-family: "Kiseki"; src: url("Kiseki-Regular.woff2") format("woff2"); font-display: swap; }
h1 { font-family: "Kiseki", cursive; }
```

**With the brush renderer:**

```
npm install @vijayaraaghavanks/kiseki
```

```ts
import { mountTitle, writeOn } from "@vijayaraaghavanks/kiseki";
const show = mountTitle(canvas, "Kiseki", { size: 160 }); // options: size, ink, seed, big, vertical
writeOn(show, 1600);                                       // or show(1) to draw it at once
```

`titleSvg(text, opts)` returns the same title as plain SVG paths (solid ink) and runs without a browser, for
build-time fallbacks. `examples/` has ready components for React and Astro. The font files ship in the package too:
`@vijayaraaghavanks/kiseki/fonts/Kiseki-Regular.woff2`.

The specimen site in `site/` has a type tester, the full character set and these snippets.

## Commands

```
npm install
npm run demo     # serves demo/ with live rebuild
npm run check    # type check
npm run font     # rebuilds fonts/ (also needs: pip install -r tools/requirements.txt)
npm run build    # bundles the renderer into dist/ with type declarations
npm run site     # builds the specimen site into site/dist/
```

## Drawing a letter

Units are a 1000-unit em: baseline at y = 0, x-height 480, cap height 710. A stroke is a list of
`[x, y, pressure]` points, and a letter is one to four strokes in writing order:

```ts
l: g(310,
  [[152, 770, 1], [138, 380, 0.8], [150, 52, 0.62], [226, 10, 0.32], [332, 142, 0.04]],
),
```

Two rules learned the hard way (see the log): a sharp corner must be two strokes, and flair belongs on light
entries and on exits, never as a hook into a heavy start.

## Known gaps

- The font file has no dry-brush texture. That lives in the renderer.
- No Æ Œ Ø ß, no letters beyond Latin-1, no other scripts yet.
- The portfolio repo carries its own copy of `src/`; this repo should become the single source.

## Using Kiseki in your work

Not required by the licence, but I'd love a credit or a link back to this repo if you use Kiseki, and I'd love even
more to see what you made with it. Tag me or open an issue with a link.

## Licence

The typeface (letter drawings and font files) is under the [SIL Open Font License 1.1](OFL.txt), with Reserved
Font Name "Kiseki". The code is MIT. See [LICENSE.md](LICENSE.md).
