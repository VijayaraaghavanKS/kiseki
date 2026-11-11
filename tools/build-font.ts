// Bakes the stroke skeletons into an installable font: fonts/RunningBlade-Regular.otf.
// tools/add-features.py then adds kerning and contextual alternates and writes the .woff2.
// The font is solid ink. The dry-brush texture, write-on and per-letter variation only exist in the renderer.
import { writeFileSync } from "node:fs";
import opentype from "opentype.js";
import polygonClipping, { type Polygon, type Ring } from "polygon-clipping";
import { sample, type Glyph, type Pt } from "../src/render";
import { fit, profile, type Prof } from "../src/layout";
import { alts, glyphs, style, CAPS, SPACE } from "../src/glyphs";

const FAMILY = "Running Blade", FILE = "RunningBlade-Regular";
const isCap = (ch: string) => (ch >= "A" && ch <= "Z") || (ch >= "0" && ch <= "9");

/** A glyph's strokes as they are set in text: slanted, capitals scaled. */
const set = (g: Glyph, k: number): Pt[][] => g.strokes.map((st) => st.map(([x, y, p]): Pt => [(x + y * style.slant) * k, y * k, p]));

/** Union of every stroke, built from a disc at each sample and a quad between neighbours, so bends cannot leave holes. */
function shape(strokes: Pt[][]): Ring[] {
  const parts: Polygon[] = [];
  for (const st of strokes) {
    const ss = sample(st, style).filter((_, i, a) => i % 2 === 0 || i === a.length - 1);
    ss.forEach((s, i) => {
      const h = Math.max(s.h, 1.5);
      parts.push([Array.from({ length: 13 }, (_, j): [number, number] => [s.x + h * Math.cos((j % 12) * Math.PI / 6), s.y + h * Math.sin((j % 12) * Math.PI / 6)])]);
      const b = ss[i + 1];
      if (!b) return;
      const hb = Math.max(b.h, 1.5), q: [number, number][] = [[s.x + s.nx * h, s.y + s.ny * h], [b.x + b.nx * hb, b.y + b.ny * hb], [b.x - b.nx * hb, b.y - b.ny * hb], [s.x - s.nx * h, s.y - s.ny * h]];
      parts.push([[...q, q[0]]]);
    });
  }
  return polygonClipping.union(parts[0], ...parts.slice(1)).flat().map((r) => simplify(r)).filter((r) => r.length > 3);
}

/** Drop points that sit within `tol` units of the line between their neighbours (Douglas-Peucker). */
function simplify(ring: Ring, tol = 1.8): Ring {
  const keep = new Uint8Array(ring.length), stack: [number, number][] = [[0, ring.length - 1]];
  keep[0] = keep[ring.length - 1] = 1;
  const far = ring.reduce((m, p, i) => (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[m][0] - ring[0][0], ring[m][1] - ring[0][1]) ? i : m), 0);
  keep[far] = 1; stack.pop(); stack.push([0, far], [far, ring.length - 1]);
  while (stack.length) {
    const [a, b] = stack.pop()!, [ax, ay] = ring[a], [bx, by] = ring[b], len = Math.hypot(bx - ax, by - ay) || 1;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((ring[i][0] - ax) * (by - ay) - (ring[i][1] - ay) * (bx - ax)) / len; if (d > worst) { worst = d; at = i; } }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return ring.filter((_, i) => keep[i]);
}

type Baked = { name: string; ch?: string; rings: Ring[]; prof: Prof };
const bake = (name: string, g: Glyph, ch?: string): Baked => { const st = set(g, isCap(name[0]) ? CAPS : 1); return { name, ch, rings: shape(st), prof: profile(st, style) }; };
const NAMES: Record<string, string> = { ".": "period", ",": "comma", "'": "quotesingle", "&": "ampersand", "-": "hyphen", ":": "colon", "!": "exclam", "?": "question", "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine" };
const main = Object.entries(glyphs).map(([ch, g]) => bake(NAMES[ch] ?? ch, g, ch));
const alt = Object.entries(alts).map(([ch, g]) => bake(`${ch}.alt`, g));

// Spacing: the renderer measures every pair. A font needs one advance per glyph, so each glyph gets a left and
// a right side measured against "n", and the pairs that differ from that by 12 units or more become kerning.
const n = main.find((b) => b.ch === "n")!.prof, half = fit(n, n, style.track) / 2;
// A glyph that shares no height with "n" (the apostrophe) cannot be measured against it, so it gets plain side bearings.
const high = (b: Baked) => b.prof.l.every((x, i) => x === Infinity || n.l[i] === Infinity);
const left = (b: Baked) => (high(b) ? style.track / 2 - b.prof.min : fit(n, b.prof, style.track) - half);
const right = (b: Baked) => (high(b) ? b.prof.max + style.track / 2 : fit(b.prof, n, style.track) - half);

const toPath = (b: Baked) => {
  const path = new opentype.Path(), dx = left(b);
  for (const ring of b.rings) {
    ring.slice(0, -1).forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](Math.round(x + dx), Math.round(y)));
    path.close();
  }
  return path;
};
const toGlyph = (b: Baked) => new opentype.Glyph({ name: b.name, unicode: b.ch?.codePointAt(0), advanceWidth: Math.round(left(b) + right(b)), path: toPath(b) });

const all = [...main, ...alt], list = [
  new opentype.Glyph({ name: ".notdef", advanceWidth: 500, path: new opentype.Path() }),
  new opentype.Glyph({ name: "space", unicode: 32, advanceWidth: SPACE, path: new opentype.Path() }),
  ...all.map(toGlyph),
];
const font = new opentype.Font({
  familyName: FAMILY, styleName: "Regular", unitsPerEm: 1000, ascender: 900, descender: -300, glyphs: list,
  designer: "Vijayaraaghavan K S", version: "0.1", copyright: "Copyright 2026 Vijayaraaghavan K S. All rights reserved.",
});

// opentype.js cannot write kerning or substitutions, so they go into a feature file for fontTools.
const fea: string[] = ["languagesystem DFLT dflt;", "languagesystem latn dflt;", "", "feature calt {"];
for (const a of alt) fea.push(`  sub ${a.name.slice(0, -4)} ${a.name.slice(0, -4)}' by ${a.name};`); // the second of a doubled letter
fea.push("} calt;", "", "feature kern {");
let pairs = 0;
for (const a of main) for (const b of main) {
  const k = Math.round(fit(a.prof, b.prof, style.track) - right(a) - left(b));
  if (Math.abs(k) >= 20) { fea.push(`  pos ${a.name} ${b.name} ${k};`); pairs++; }
}
fea.push("} kern;", "");

writeFileSync(`fonts/${FILE}.otf`, Buffer.from(font.toArrayBuffer()));
writeFileSync("tools/.features.fea", fea.join("\n"));
const points = all.reduce((t, b) => t + b.rings.reduce((u, r) => u + r.length, 0), 0);
console.log(`${list.length} glyphs, ${points} outline points, ${pairs} kerning pairs, ${alt.length} alternates`);
