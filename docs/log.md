# Brush lettering log

Why things are the way they are. Plan: `research/brush-font-plan.md`. Lab: `/lab/brush`.

## 1. Skeleton source: option D, authored in code (11 Nov)
- Vijay can't record his own hand (option A). He asked for B (Hershey) or C (Relief SingleLine).
- Pushback, accepted: the skeleton is the typeface; the brush only adds texture. B and C give generic letters, and C's licence (OFL) would bind any font made from it. Neither can be launched as his own face.
- Decision: **D, original skeletons authored in code.** Each glyph is 1 to 4 strokes of `[x, y, pressure]` control points written to brush logic (press in, pull, flick out). No third-party glyph data is used anywhere, not even as scaffolding, so the face is his to name and license.
- Goal beyond the portfolio: a signature font for future projects, possibly released (GitHub repo, licence to be decided). Fontshare is ITF's own catalogue, not a submission platform (to verify). Check licence and name before any release.

## 2. Renderer v0 and three style studies (11 Nov)
- `src/lib/brush/render.ts`: Catmull-Rom centre line; width = pressure x nib-angle factor; rounded caps; the ribbon is split into bristle strips, each with its own ink that drains faster on light, fast parts; gaps come in clumps (noise across neighbouring bristles) plus paper grain; seeded; `progress` writes strokes on in order at stroke pace.
- `src/lib/brush/layout.ts`: text to positioned strokes, slant, about 2% size and baseline jitter.
- `src/data/brush/studies.ts`: "FinPilot" (F i n P l o t) in three directions: A Upright, B Blade, C Running.
- Em box: baseline 0, x-height 480, cap height 700, 1000 units.
- Honest gaps:
  - letterforms are first drafts; they need refining once a direction is picked
  - dry brush reads as fine white hairlines more than a split, streaky tail
  - no pooling, wet edge or tone variation yet (ink is one flat colour)
  - a full repaint costs about 15 to 25 ms per 8-letter title at 2x, too slow for per-frame write-on of long titles: paint incrementally (only the new part of each stroke) or port to WebGL
  - checked in a headless harness only, not yet in the Astro page on the Mac
- Gate: Vijay picks A, B or C (or a mix). Then: the full character set with 2 takes each, `BrushTitle`, incremental write-on.

## 3. Round 2: study D "Running blade" (11 Nov)
- Vijay: B and C both decent, leaning slightly to C. Agreed merge: C's skeleton (slant, flow, flourished F) with B's brush (heavier, strong press-in, cut to a point). Only "FinPilot" until the look is approved.
- `studies.ts`: study D added; A to C kept for comparison.
- Renderer: dry gaps now form in clumps across neighbouring bristles and run along the stroke; a dry bristle needs a little more ink to catch again (no dashed edges); bristles lift off at different points for a ragged tail; thinner ink paints greyer (three tones).
- Honest gaps in D: the P bowl can go ghostly on some seeds (thin and fast); the o reads as concentric rings; i-dots are small; no pooling at the press-in yet.
- Open question from Vijay: keep General Sans as the companion face? Advice given: keep it until the brush face is final, then test in the takeover.
- Gate: Vijay approves D's direction or redirects.

## 4. Round 3: D approved as the direction, first refine pass (11 Nov)
- Vijay: D "looks good, refine and push further". Asks: fix the gaps, very slightly more slant, fuller lines on F and a longer middle bar (it read as a t), bigger i-dot.
- Done: slant 0.2 to 0.23; F rebuilt (top bar starts at the stem and runs longer, heavier strokes, longer middle bar, smaller foot hook); i-dot larger and solid; P bowl and o pressed harder so they stay inked across seeds; drain 0.7 to 0.58; P advance tightened.
- Renderer fix: the ragged lift-off trimmed up to 0.6 of the brush width, which shredded short strokes like the dot. It is now capped at 20% of the stroke length.
- Still open: no pooling at the press-in; a small tick at the entry of i and n; the o has a knot where the loop closes; kerning is by advance only.
- Gate: Vijay approves the seven letters. Then the full set (A-Z, a-z, 0-9, punctuation), 2 takes each.

## 5. Round 4: a little more flair (11 Nov)
- Vijay: "a little more flair... those curves and ticks I like, cursive stuff is fine... not much. Rest is fine."
- Done, D only: F top bar gets an entry curl and lifts off upward, a longer foot sweep and a waved middle bar; P gets a swash entry from the left, a tail on the stem and a small curl closing the bowl; t crossbar is longer with a wave and an upward flick; exit flicks on i, n, l and t run longer and higher.
- Tried and dropped: entry ticks on the tops of l and t. A tight reversal at the start of a heavy stroke kinks the outline. Rule for the full set: flair goes on entries of light strokes and on exits, never as a reversal into a heavy press-in.
- Gate unchanged: Vijay approves the seven letters, then the full set.

## 6. Full character set, first draft (11 Nov)
- Vijay: width 200 ("looks ideal"), one take per glyph first. Edo-level weight is parked: our letters are narrow and cursive, so past about 200 counters close (tested 160 / 200 / 240). A true heavy cut needs wider skeletons, i.e. a separate Bold later.
- `src/data/brush/glyphs.ts`: 70 glyphs (A-Z, a-z, 0-9, `. , ' & - : ! ?`), style and space width. This is now the face; `studies.ts` is kept only for the comparison drawer in the lab.
- Renderer: ink drain is scaled down on strokes longer than 800 units. Long single strokes (O, S, &) were going ghostly before the end.
- Glyph rule learned: sharp corners must be separate strokes. Z, z, 2, B and R were one stroke each and turned hollow at the corners; they are split now.
- `/lab/brush` now shows the face: a text box, the eight project titles, the character set, and the old studies plus Edo in a drawer.
- All eight project titles read. Honest gaps:
  - a first draft: letters were reviewed on a specimen sheet and only the broken ones fixed; no per-letter polish yet
  - reads closer to a heavy italic marker than a dry brush, since the long-stroke fix removed much of the streaking
  - spacing is by advance only, no kerning (t-s in "agents" is loose)
  - punctuation dots are small; caps have less flair than F, P, T
  - no alternates, no pooling, no `BrushTitle`, write-on still repaints everything per frame
  - still not run in the Astro page on the Mac
- Next: Vijay reviews the sheet and names the letters he dislikes; polish pass; then kerning, `BrushTitle`, incremental write-on, takeover hook.

## 7. Optical spacing, capital emphasis, big caps (11 Nov)
- Vijay: "needs refinement, consistency between character spacing... a little more emphasis on capital characters", and the idea of three tiers: a big capital (the V in his name), normal capitals, small letters.
- Spacing is now optical, in `layout.ts`. Each letter's ink is measured in 40-unit bands from the baseline to the ascender; the next letter is placed so the average gap across shared bands is `style.track` (124), never closer than 44 at the tightest band, and may tuck under an overhang by at most 110. Thin flicks and tails below the baseline are ignored, so they reach into the neighbour as in real script. Hand-set advances are no longer used (`adv` stays in the data only for a future font export).
  - Why average and not minimum: a minimum-only rule makes straight pairs (i l) look tighter than round pairs (o o).
- Capitals: `CAPS = 1.08` scales capitals and digits; V W Y U M N K H A get a light lead-in curl on the first stroke.
- Big caps: layout option `initial` (`INITIAL = 1.32`). The first capital of each word is scaled up, drawn with a 12% wider brush and dropped 50 units below the baseline. Off by default; a checkbox in the lab. In an all-caps word it gives big cap then normal caps (VIJAY).
- Dry brush rebalanced: drain 0.62, long-stroke relief from 900 units.
- Open: T-r is still loose (the bar overhang is capped by the tuck limit); the lead-in on A reads as a tick at the apex; Y is weak; per-letter polish still pending.

## 8. Review fixes, big caps made distinct, BrushTitle, takeover switch (11 Nov)
- Vijay: the first letter sits further from the next than the rest; the T in "Trading" has an issue; the big V barely differs from the capitals after it; dry strokes must not go dull on other backgrounds; then the rough fixes and the next steps.
- First-letter spacing: capitals overhang (T's bar, V's arm), and the spacing rule kept the whole overhang clear. Now the two tightest bands may come closer and a letter may tuck up to 240 units under an overhang, so T r, V o, K a match the gaps inside the word.
- T: heavier top bar, and the stem keeps its weight to the foot (it was tapering to a hair).
- Big caps: found a real bug. The big cap was only bigger in the spacing maths, not heavier in the drawing. It is now 1.6x, painted 30% heavier, and hangs 130 units below the baseline, so the three tiers read clearly (VIJAY, MCME).
- Other backgrounds: checked paper ink on near-black, black on dusk pink, paper on deep blue, seal red on paper. Gaps are real transparency, so the background shows through the dry streaks as it should. The fade of thin ink is a style value now (`wash`, 0.2; was up to 0.3), so it can be set to 0 for a fully solid stroke where a busy background needs it. The lab has a background switch.
- Small fixes: no lead-in tick on A; larger dots and comma; i and j write the stem before the dot.
- Write-on is now cheap: the finished title is painted once, and each frame only uncovers it along the strokes written so far (`reveal` in render.ts). About 2 ms a frame for a 20-letter title against 60+ ms before; the one-off paint is about 150 ms. Known limit: where two strokes cross, the later one shows a moment early.
- New: `src/lib/brush/title.ts` (`mountTitle`, `writeOn`), `src/components/BrushTitle.tsx` (props: text, size, ink, seed, big, vertical, play, delay, duration; real text kept for screen readers; reduced motion shows it at once), vertical stacking in `layout.ts`.
- Takeover: `Takeover.tsx` paints the title column with `BrushTitle` when the URL has `?brush` (e.g. `/lab/uyuni?brush`). Edo stays the default until Vijay compares them in place. Kept as a switch because the Ray work shares this file.
- Not checked: nothing here has run in the real Astro page or the takeover; the harness covers the renderer, layout, title mount and write-on only.
- Open: per-letter polish (Y, K a pair, r arm); alternates; pooling; static PNG fallback for no-JS; the seal still uses Edo for "VK"; `studies.ts` is only used by the lab drawer and can go once the direction is locked.

## 9. First run on the Mac: write-on gaps, the V, the stacked column (11 Nov)
- Vijay ran `/lab/brush` and `/lab/uyuni?brush`. It works. Reported: white gaps inside letters while they are being written (they fill in at the end); the V is bland and it matters most, it is his initial; the stacked column is "mid": not on one clean line, uneven spacing.
- Write-on gaps: the uncover step clipped to each stroke's outline. At a tight bend the inner edge of that outline folds back over itself, the winding cancels and the clip gets a hole (the arch of n, the entry of i). Replaced with a mask: the centre line is stroked with a round pen as wide as the brush, which cannot have holes, and the mask is kept between frames so each frame only adds the new part (`uncover` in render.ts, compositing in title.ts). About 8 ms a frame at 2x for a 20-letter title, mostly the two full-canvas copies.
- V redrawn: a swash entry from the left into a heavy down stroke, then an up stroke that swells and lifts past the cap line with a curl. Also: Y gets a hooked tail, r a firmer arm.
- Stacked column rebuilt in `layout.ts`. In vertical mode letters are upright (no slant) with no size or baseline jitter, centred on the column by the centre of their ink (not their box), and spaced so the gap between one letter's ink and the next is always 130 units. Before it was a fixed line step, so I and M looked unevenly spaced, and the slant made the column zigzag.
- Still open: alternates; ink pooling; the seal's "VK" is still Edo; a static image for no-JS (the takeover is client-only, so it only matters for case pages); `studies.ts` only feeds the lab drawer.

## 10. Capital I, alternates, pooling, seal mark, no-JS fallback (11 Nov)
- Vijay: "everything looks good", the capital I could be slightly better. Asked for: alternates, ink pooling at the press-in, the seal's "VK" out of Edo, a static fallback for no-JS.
- Capital I: proper top and foot strokes that curl in and lift off, and a stem that keeps its weight.
- Alternates, two layers:
  - Second takes drawn by hand for a e g i l m n o t (`alts` in glyphs.ts), mostly a shorter exit or a different tail. A letter that repeats in a text alternates between its two drawings ("ll", "oo", "gg", "mm").
  - Every letter is also turned by up to 1.4 degrees about its middle and pressed up to 4% harder or lighter, seeded, so even three of a kind never match. Off in the stacked column, which stays strict.
- Pooling: where a stroke starts under heavy pressure, three overlapping blots are multiplied over the start. On black ink it reads as a slightly swollen, solid head; on coloured ink (seal red) as a darker spot.
- `outline()` in render.ts: the strokes as plain filled SVG paths, no bristles. Two uses:
  - `BrushTitle.astro`: draws the title as inline SVG at build time (no JavaScript needed, no new dependency), then repaints it on a canvas with the dry-brush texture and writes it on when it scrolls into view. This is the one to use on Astro pages; `BrushTitle.tsx` is for React scenes.
  - The seal: `Takeover.tsx` draws "VK" in the brush face under the same `?brush` switch.
- Trade-off of the fallback: solid ink only. A PNG would keep the texture but needs a canvas library at build time; not worth a dependency for a no-JS path.
- Deferred by Vijay: making the brush face the default and removing Edo. That happens in a later, larger task.
- Next: a name for the face, then a GitHub repo with licences. Needs Vijay's decisions (name, licence, public or private).

## 11. Kiseki: name, licence, curves, renderer synced (26 Dec)
- Vijay named the face **Kiseki (軌跡): the trace left behind.** "A brush typeface inspired by sansui ink landscapes and the world of samurai games. I drew it while building this portfolio, and every stroke records where the hand has been." Quick search found no font of that name (Keshiki, a different word, exists).
- Licence: SIL OFL 1.1 for the drawings and font files, with Reserved Font Name "Kiseki"; MIT for the code (`LICENSE.md`, `OFL.txt`). Vijay's call: sell only if it would be a major loss not to; a single display face rarely earns that, and OFL helps it spread as his signature. The repo stays private until he flips it, so this can still change.
- Synced from the portfolio's copy of the renderer (changes made there in December): the dry-brush threshold reads its noise corners once per bristle cell (same look, faster), the apostrophe holds its place all the way down so the next letter cannot slide under it (`hang()` in `layout.ts`, now exported), and `mountTitle` reports how far the canvas reaches past the ink on each side.
- Font file:
  - Outlines are now cubic curves, not straight segments. The union outline is simplified at 3 units, then a curve goes through each kept point with tangents from its neighbours scaled by segment length; turns sharper than 55 degrees stay corners (stroke tips, where strokes meet). 4,649 points instead of 6,359; against the old outlines the shapes differ by about 2% of their area, mostly the polygon facets that are gone.
  - The apostrophe is measured like the renderer (`hang`) and its pairs use 30% of the normal gap, so "don't" and "Vijay's" no longer collide.
  - Renamed to `fonts/Kiseki-Regular.otf` / `.woff2`, family "Kiseki", version 0.200; name table has the copyright, Reserved Font Name, designer, URLs and the OFL licence text and URL.
- Not done: the GitHub repo is still called `running-blade` (renaming is Vijay's call); the portfolio still ships the old file as `public/fonts/RunningBlade.woff2` and says "Running Blade" on its credits and footer.
- Next (session 2): the missing ASCII characters (`" ; / ( ) @ # % + _ $`, curly quotes, dashes), then rebake.

## 12. The rest of ASCII, accents (26 Dec)
- New glyphs: `; " ‘ ’ “ ” ` / \ | ( ) [ ] { } _ + = * < > ^ ~ # % @ $ – — … •`. That is all of printable ASCII plus the typographic quotes and dashes. `$` is the S with a stroke through it.
- Lessons from the first pass: symbols drawn at full pressure with this 200-unit brush turn into blobs (`*`, `^`, `~`, accents). Small marks need pressure 0.5 to 0.75 and more length; two bars (`=`) need about 300 units between them.
- Accented letters are built, not drawn: `accent()` in `glyphs.ts` takes the base letter and adds a mark (grave, acute, circumflex, tilde, dieresis, ring, cedilla), centred on the upper part of the base's ink, at y 590 (lowercase) or 780 (capitals). `i` loses its dot under a mark. Letters with a second take get an accented second take too. Covers the Latin-1 letters: ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ àáâãäåçèéêëìíîïñòóôõöùúûüýÿ. Not covered: Æ Œ Ø ß Ð Þ (need drawing).
- Layout: capitals are any letter with a lowercase form (so accented capitals scale like capitals); `MARKS` lists the hanging marks (apostrophe and quotes) that sit close to their word; a mark wholly below the baseline (`_`) is measured as if it sat on it (it broke layout before: no bands, so its position was NaN).
- Font file 0.3: 186 glyphs. Kerning is by class (a letter and its accented forms kern alike, spaced as the base letter), which cut the pairs from 10,532 to 4,635. woff2 36 KB. winAscent/winDescent cover the tallest accent, so Windows does not clip.

## 13. Package and specimen site (26 Dec)
- npm package `@vijayaraaghavanks/kiseki` 0.3.0 (the plain name `kiseki` is taken on npm). `npm run build` bundles `src/index.ts` with esbuild into one ES module (`dist/index.js`, 36 KB) and writes type declarations with tsc. The package carries `dist`, `fonts`, `examples` and both licences; `./fonts/*` is exported so the font files can be imported. Not published: that needs Vijay's npm account, and the scope must match his npm user name.
- `examples/` now import from the package name, as a user would.
- Specimen site in `site/` (`npm run site` builds `site/dist/`): the name writing itself, a type tester (brush or font file; ink on paper, paper on ink, cinnabar; size; big first capital; new take), the two ways to use it, every character in a grid built from the drawings (click one to try it), install snippets, licence. Paper, ink and cinnabar like the portfolio; Instrument Sans for reading. Checked at 1440 and 390 wide: no console errors, no sideways scroll.

## 14. Release checks (26 Dec)
- Font Bakery (`check-universal`) on the OTF: 0 fails. Fixed on the way: Apple-platform and empty name records removed, an unwanted AAT table dropped, a real `.notdef` box, a no-break space.
- Two warnings left on purpose: math signs are not all one width (fine for a display face), and the accented capitals reach above the typographic ascender. Raising the ascender would add line spacing everywhere the font is used, including the portfolio; Windows will not clip, because winAscent already covers the accents.
- HarfBuzz shaping check: "hello" picks `l.alt` for the second l, accented letters map, curly quotes and dashes map, a missing character shows the `.notdef` box.
- Checked in Chrome (font file and renderer) and FreeType. Not checked here: Firefox, Safari, Figma, Word; do that once on the Mac.
- `.github/workflows/site.yml` builds `site/` and deploys it to GitHub Pages on every push to main, once Pages is switched on (Settings > Pages > Source: GitHub Actions). Pages on a private repo needs a paid plan, so it starts working when the repo goes public.
- Release checklist for going public: rename the repo to `kiseki`; turn on Pages; `npm login` as the scope's owner and `npm publish --access public`; tag `v0.3.0` with the font files attached; flip the repo to public.

## 15. Specimen fixes (27 Dec)
- Header mark in Safari: on hover the last "i" stayed black. Kiseki slants, so a glyph's ink reaches past its own box, and Safari repaints only the box on hover. The mark now has padding (cancelled by a negative margin) so all its ink is inside the box. Worth knowing for anyone using the font: give hover-coloured Kiseki a little room on the right.
- Type tester size slider: a long line was capped at the stage width, so most sizes looked the same. The brush now breaks the text into lines that fit (measured with `titleSvg`) and writes them one after another, so every size is real.
- Writing speed: the renderer always had it (`writeOn(show, duration, delay)`: the duration is spread over the strokes in writing order, so the hand keeps its rhythm at any speed). The tester now has a "Writing speed" slider in letters a second (2 to 16, default 6, which is slower than before), and the hero name takes 3 s instead of 2.2.
- The tester shows the size (px) and writing speed (letters a second) next to their sliders. Default speed set to 7 letters a second (Vijay: 6 felt a little slow).

## 15. Visitor numbers on the specimen site (27 Dec)
- `site/stats.ts`: PostHog in cookieless mode, loaded after the page, only on vijayaraaghavanks.github.io. Events: `$pageview`, `$pageleave`, `font_downloaded` (`file`, `from`), `code_copied` (`what`), `tester_used` (`control`, once each per visit; never the words), `link_clicked` (`to`).
- Shares one PostHog project with the portfolio: filter by Host. `?stats=off` stops a device being counted, `?stats=test` sends from anywhere, marked `test`.
- The npm package has none of this: `posthog-js` is a dev dependency and nothing in `src/` imports it.
