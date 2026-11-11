# Brush font in code: build plan

Handoff doc for a separate chat. Read this first, then `CLAUDE.md`, `progress.md` and `world-v2-log.md` §21.

## 1. Why

The portfolio's world v3 is "Paper and Ink": a pink dusk salt-flat mirror that drains to shan shui ink wash whenever a project is revealed. Each takeover shows:
- the project title, painted large in brush
- a stacked upright caption column in General Sans
- a seal (chop) in the project's ink colour

Paid brush fonts (Harukaze, Kashima) need a licence. Edo (Vic Fieger, freeware) is the interim face. Instead of buying a font, we build our own brush lettering in code:

- **Unique:** nobody else can have it, and it is literally Vijay's hand.
- **On theme:** "code all the way". A developer-made brush is a better story than a bought font.
- **Alive:** strokes paint on in the order they were written, and every render varies slightly, as real brushwork does.
- **A case study of its own:** it can become a lab or portfolio piece later.

## 2. What

A small library plus one lab page:

1. **Stroke recorder:** Vijay writes each letter once or more (stylus or mouse). We save the centre-line, timing and pressure as JSON.
2. **Brush renderer:** it paints a recorded stroke as ink: variable width, split dry-brush bristles, ink running out along the stroke, ink pooling at the start and end, paper grain.
3. **Layout:** text becomes glyphs with spacing, kerning and rotating alternates, laid out horizontally or vertically.
4. **API:** a `<BrushTitle>` component with a `progress` prop (0..1 write-on), plus a static PNG/SVG fallback.
5. **Optional, later:** bake the glyphs into a real font file (OTF/woff2) for CSS use.

**Non-goals:**
- a full professional font (accents, every language)
- per-letter simulation physics heavier than the takeover can afford
- replacing General Sans or Pally anywhere

**Scope of characters:** A–Z, a–z, 0–9 and `. , ' & - : ! ?`, with 2 to 3 takes per letter. The titles in use today: FinPilot, MCME, CIS, Kaggle agents, VoidFill, Flashbook, Trading command centre, Luscid.

## 3. How (approach)

**Skeleton plus brush, not outlines.** A normal font stores letter outlines. We store the **path the brush travelled** (a single centre line with time and pressure) and render the ink at runtime. That is what makes write-on animation, variation and dry-brush texture possible.

Where skeletons come from (in order of preference):

| Source | Pros | Cons |
|---|---|---|
| **A. Vijay's own hand, recorded** (recommended) | Unique; real speed and pressure | Needs an hour or two of writing |
| B. Hershey single-stroke fonts | Instant, free, a classic plotter font | Generic look; keep the original notice |
| C. EMS / Relief SingleLine (single-line SVG fonts) | Cleaner than Hershey | Still not his hand |

Use B or C only to bootstrap the renderer before recordings exist.

## 4. Step by step

### Phase 0: Setup (in this repo)
- **Branch:** `redesign`. Repo `Portfolio/site` (Astro + React Three Fiber). Commands from `CLAUDE.md`.
- **Files:**
  - `src/lib/brush/` (record.ts, glyphs.ts, render.ts, layout.ts)
  - `src/components/BrushTitle.tsx`
  - `src/pages/lab/brush.astro`
  - data in `src/data/brush/glyphs.json`
- **Conventions:** KISS, minimal comments; update `progress.md`, `bugs.md` and `world-v2-log.md` (or a new `brush-log.md`). Commits use Vijay's author line plus the session attribution lines.
- **Palette:** the ink tones are jiao `#121212`, nong `#3a3a3a`, zhong `#6b6b6b`, dan `#a5a3a0`, qing `#d6d3cc`. Paper is `#f3efe6`.

### Phase 1: Stroke recorder (`/lab/brush?mode=record`)
1. A full-screen canvas with an em-box guide: baseline, x-height, cap height and a left/right bearing hint.
2. Pointer Events capture `{x, y, t, pressure, tiltX, tiltY}` per sample. `pointerType` tells pen from mouse. With a mouse or a 0.5-constant pressure, derive pressure from speed (slow = heavy).
3. One glyph = an ordered list of strokes (pen-down to pen-up). Stroke order matters, because the write-on replays it.
4. Controls: the letter to record, take number, undo stroke, clear, save. Show the last take rendered with the brush renderer so bad takes get redone immediately.
5. Normalise to the em box (0..1000 units, origin at the baseline), resample to even arc length (about 4 units) and keep a time per sample. Save the advance width from the guide.
6. Export and import JSON: `{ glyphs: { "A": [ { strokes: [[ [x,y,t,p], ... ], ...], advance } , ...takes ] } }`.
7. **Best input:** an iPad with Apple Pencil in Safari (real pressure) or a drawing tablet. A mouse works, with speed standing in for pressure.

### Phase 2: Brush renderer (Canvas 2D first, WebGL later)
Build it in this order, each as a toggle in the lab:
1. **Ribbon:** draw the stroke as a polygon whose width = `base * f(pressure)`, smoothed (Catmull-Rom). Rounded caps.
2. **Taper:** width eases in at the start (brush touch-down) and out at the end (lift-off).
3. **Bristles:** split the ribbon into N (12 to 24) sub-strokes offset across the width. Each bristle has its own ink load.
4. **Ink depletion (dry brush):** each bristle's ink drains with distance. When it runs dry it breaks into gaps, which gives the split, streaky end of a fast stroke. Fast strokes deplete faster; pressing harder reloads a little.
5. **Pooling and wet edge:** start and end points get a darker blot. Ribbon edges are slightly darker than the centre (edge darkening).
6. **Paper grain:** multiply by a paper texture so dry bristles skip on the paper's high points.
7. **Variation:** a seeded random number generator for jitter (angle, width, bristle count) per render, so the same word never paints identically. Fix the seed for stable screenshots.
8. **Write-on:** `progress` 0..1 maps to the recorded time across the strokes. Draw each stroke only up to the current time, so real writing rhythm is preserved (pauses between strokes included).
9. **WebGL port** (only if Canvas 2D is too slow for the takeover): instanced stamp quads along the path, or a ribbon mesh whose fragment shader samples a bristle noise texture by (u along the stroke, v across it).

### Phase 3: Layout
1. Text becomes glyphs. Pen position advances by `advance * scale + tracking`.
2. A simple kerning table for common pairs (AV, To, Fa, LT) if needed. Start without one and add it by eye.
3. **Alternates:** never use the same take twice in a row for a repeated letter (e.g. the two O's in "Book"). Cycle through the takes with a seeded pick.
4. Baseline and size jitter: about ±2% so it feels hand-set.
5. **Vertical mode:** stacked upright letters, centred on a column axis, with line advance = cap height × 1.15. Sideways vertical (rotated 90°) as a second mode.
6. Return the layout's bounding box so the takeover can place it.

### Phase 4: API and integration
```tsx
<BrushTitle text="FinPilot" size={120} ink="#121212" seed={3} progress={p} vertical={false} />
```
- Render to a canvas sized at devicePixelRatio, capped at 2.
- **Accessibility:** the real text stays in the DOM (an `aria-label` on the canvas, or `.sr-only` text). The canvas itself is `aria-hidden`.
- **Reduced motion:** render at `progress = 1` instantly.
- **Static fallback:** pre-render each project title to PNG at build time (or keep Edo) for no-JS and low-tier devices.
- **Takeover hook:** the takeover drives `progress` after the seal stamps (W5 in the world plan). Duration about 1.2 to 1.8 s, following the recorded rhythm.

### Phase 5 (optional): Bake to a real font
1. Render each glyph's take 1 at high resolution with a fixed seed, then trace it to outlines (potrace).
2. Build an OTF with opentype.js: outlines, advances, kerning, and the takes as alternates (`calt` / `salt`).
3. Export woff2, subset it, and use it as `--font-brush` in CSS wherever a canvas is overkill (case page headers, /work index).

## 5. Acceptance criteria
- "FinPilot", "Trading command centre" and "MCME" (vertical) read clearly at 48 px and at 160 px.
- Side by side with the Harukaze, Kashima and Edo references, the dry-brush texture, tapering and pooling look painted, not vector.
- The write-on replays the real stroke order and timing.
- Two renders with different seeds visibly differ; the same seed is identical.
- Canvas 2D paints a 20-letter title in under 16 ms per frame on Vijay's Mac (check a phone too). Otherwise do the WebGL port.
- Screen readers read the title. Reduced motion shows it instantly.

## 6. Risks
- **Recording quality:** mouse strokes look stiff. Mitigation: speed-derived pressure plus smoothing, or record on an iPad.
- **Bristle look reading as noise:** tune against the references early (Phase 2, step 4 is the make-or-break).
- **Performance on phones:** pre-render to PNG for the low tier.
- **Scope creep:** the full font bake (Phase 5) is optional. The takeover only needs `BrushTitle`.

## 7. References
- Pointer Events pressure (MDN): https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/pressure
- Hershey fonts (single-stroke skeleton fonts): https://en.wikipedia.org/wiki/Hershey_fonts
- potrace (bitmap to vector tracing): https://potrace.sourceforge.net
- opentype.js (build font files in JS): https://github.com/opentypejs/opentype.js
- Brush simulation background: Strassmann, "Hairy Brushes" (SIGGRAPH 1986); Chu and Tai, "MoXi: Real-time ink dispersion in absorbent paper" (SIGGRAPH 2005).
- Visual targets: Harukaze and Kashima (Nug's Project / Benarbi Studio; personal-use demos, reference only), Edo by Vic Fieger (interim face), and Vijay's ink-wash reference image (canvas board 7a).

## 8. Starting prompt for the new chat
> Build the brush lettering described in `research/brush-font-plan.md` in the portfolio repo (`Portfolio/site`, branch `redesign`). Start with Phase 0 to 2 on `/lab/brush`, bootstrapping with a Hershey skeleton until I record my own strokes. Plan first, ask before assuming, keep `progress.md` and a `brush-log.md` updated.
