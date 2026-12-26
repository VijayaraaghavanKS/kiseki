// Bakes the stroke skeletons into an installable font: fonts/Kiseki-Regular.otf.
// tools/add-features.py then adds kerning and contextual alternates and writes the .woff2.
// The font is solid ink. The dry-brush texture, write-on and per-letter variation only exist in the renderer.
import { writeFileSync } from "node:fs";
import opentype from "opentype.js";
import polygonClipping, { type Polygon, type Ring } from "polygon-clipping";
import { sample, type Glyph, type Pt } from "../src/render";
import { fit, hang, profile, MARKS, type Prof } from "../src/layout";
import { ACCENTS, alts, glyphs, style, CAPS, SPACE } from "../src/glyphs";

const FAMILY = "Kiseki", FILE = "Kiseki-Regular";
const isCap = (ch: string) => ch !== ch.toLowerCase() || (ch >= "0" && ch <= "9");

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
  return polygonClipping.union(parts[0], ...parts.slice(1)).flat().map((r) => simplify(r, 3)).filter((r) => r.length > 3);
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
const bake = (name: string, g: Glyph, ch: string, unicode = true): Baked => {
  // an accented letter is spaced and kerned as its base letter, so they can share one kerning class
  const k = isCap(ch) ? CAPS : 1, st = set(g, k), base = ACCENTS[ch]?.[0], prof = profile(base ? set(glyphs[base], k) : st, style);
  if (MARKS.includes(ch)) hang(prof, style.slant); // measured like the renderer, so it no longer gets plain side bearings
  return { name, ch: unicode ? ch : undefined, rings: shape(st), prof };
};
const NAMES: Record<string, string> = {
  ".": "period", ",": "comma", "'": "quotesingle", "&": "ampersand", "-": "hyphen", ":": "colon", "!": "exclam", "?": "question",
  ";": "semicolon", '"': "quotedbl", "`": "grave", "/": "slash", "\\": "backslash", "|": "bar", "(": "parenleft", ")": "parenright",
  "[": "bracketleft", "]": "bracketright", "{": "braceleft", "}": "braceright", _: "underscore", "+": "plus", "=": "equal",
  "*": "asterisk", "<": "less", ">": "greater", "^": "asciicircum", "~": "asciitilde", "#": "numbersign", "%": "percent",
  "@": "at", $: "dollar", "‘": "quoteleft", "’": "quoteright", "“": "quotedblleft", "”": "quotedblright", "–": "endash",
  "—": "emdash", "…": "ellipsis", "•": "bullet",
  "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
};
// glyph names must be plain ASCII: letters keep their own, accented letters and the rest use uniXXXX
const nameOf = (ch: string) => NAMES[ch] ?? (/^[A-Za-z]$/.test(ch) ? ch : `uni${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`);
const main = Object.entries(glyphs).map(([ch, g]) => bake(nameOf(ch), g, ch));
const alt = Object.entries(alts).map(([ch, g]) => bake(`${nameOf(ch)}.alt`, g, ch, false));

// Spacing: the renderer measures every pair. A font needs one advance per glyph, so each glyph gets a left and
// a right side measured against "n", and the pairs that differ from that by 12 units or more become kerning.
const n = main.find((b) => b.ch === "n")!.prof, half = fit(n, n, style.track) / 2;
// A glyph that shares no height with "n" (the apostrophe) cannot be measured against it, so it gets plain side bearings.
const high = (b: Baked) => b.prof.l.every((x, i) => x === Infinity || n.l[i] === Infinity);
const left = (b: Baked) => (high(b) ? style.track / 2 - b.prof.min : fit(n, b.prof, style.track) - half);
const right = (b: Baked) => (high(b) ? b.prof.max + style.track / 2 : fit(b.prof, n, style.track) - half);

// Outlines as curves: a cubic through each kept point, with tangents from its neighbours scaled by the segment
// lengths (so uneven spacing cannot overshoot). Where the outline turns sharply (stroke tips, where strokes meet)
// the point stays a corner.
const CORNER = Math.cos((55 * Math.PI) / 180);
const toPath = (b: Baked) => {
  const path = new opentype.Path(), dx = left(b), r = (v: number) => Math.round(v);
  for (const ring of b.rings) {
    const p = ring.slice(0, -1).map(([x, y]) => [x + dx, y]), n = p.length, at = (i: number) => p[(i + n) % n];
    const corner = p.map((q, i) => {
      const a = at(i - 1), c = at(i + 1), ux = q[0] - a[0], uy = q[1] - a[1], vx = c[0] - q[0], vy = c[1] - q[1];
      return (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) < CORNER;
    });
    const tan = (i: number, out: boolean) => { // the handle length a third of the segment it leaves along
      const a = at(i - 1), q = at(i), c = at(i + 1), la = Math.hypot(q[0] - a[0], q[1] - a[1]), lc = Math.hypot(c[0] - q[0], c[1] - q[1]);
      if (corner[(i + n) % n]) return out ? [(c[0] - q[0]) / 3, (c[1] - q[1]) / 3] : [(q[0] - a[0]) / 3, (q[1] - a[1]) / 3];
      const k = (out ? lc : la) / (la + lc) / 3 * 2;
      return [((c[0] - a[0]) / 2) * k, ((c[1] - a[1]) / 2) * k];
    };
    path.moveTo(r(p[0][0]), r(p[0][1]));
    for (let i = 0; i < n; i++) {
      const q = p[i], c = at(i + 1), t0 = tan(i, true), t1 = tan(i + 1, false);
      path.curveTo(r(q[0] + t0[0]), r(q[1] + t0[1]), r(c[0] - t1[0]), r(c[1] - t1[1]), r(c[0]), r(c[1]));
    }
    path.close();
  }
  return path;
};
const toGlyph = (b: Baked) => new opentype.Glyph({ name: b.name, unicode: b.ch?.codePointAt(0), advanceWidth: Math.round(left(b) + right(b)), path: toPath(b) });

/** The box shown for a character the font lacks. */
function notdef() {
  const p = new opentype.Path(), box = (x0: number, y0: number, x1: number, y1: number, cw: boolean) => {
    const pts = cw ? [[x0, y0], [x0, y1], [x1, y1], [x1, y0]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    pts.forEach(([x, y], i) => p[i ? "lineTo" : "moveTo"](x, y)); p.close();
  };
  box(60, 0, 440, 710, false); box(110, 50, 390, 660, true);
  return p;
}

const all = [...main, ...alt], list = [
  new opentype.Glyph({ name: ".notdef", advanceWidth: 500, path: notdef() }),
  new opentype.Glyph({ name: "space", unicode: 32, advanceWidth: SPACE, path: new opentype.Path() }),
  new opentype.Glyph({ name: "uni00A0", unicode: 0xa0, advanceWidth: SPACE, path: new opentype.Path() }),
  ...all.map(toGlyph),
];
const font = new opentype.Font({
  familyName: FAMILY, styleName: "Regular", unitsPerEm: 1000, ascender: 900, descender: -300, glyphs: list,
  designer: "Vijayaraaghavan K S", version: "0.3", copyright: "Copyright 2026 Vijayaraaghavan K S",
});

// opentype.js cannot write kerning or substitutions, so they go into a feature file for fontTools.
const fea: string[] = ["languagesystem DFLT dflt;", "languagesystem latn dflt;", "", "feature calt {"];
for (const a of alt) fea.push(`  sub ${a.name.slice(0, -4)} ${a.name.slice(0, -4)}' by ${a.name};`); // the second of a doubled letter
fea.push("} calt;", "", "feature kern {");
// Kerning by class: a letter and its accented forms kern alike, which keeps the table small.
const groups = new Map<string, Baked[]>();
for (const b of main) { const key = ACCENTS[b.ch!]?.[0] ?? b.ch!; groups.set(key, [...(groups.get(key) ?? []), b]); }
const cls = [...groups.values()];
cls.forEach((m, i) => fea.splice(2, 0, `@k${i} = [${m.map((b) => b.name).join(" ")}];`));
let pairs = 0;
cls.forEach((ma, i) => cls.forEach((mb, j) => {
  const a = ma[0], b = mb[0], tight = MARKS.includes(a.ch!) || MARKS.includes(b.ch!);
  const k = Math.round(fit(a.prof, b.prof, tight ? style.track * 0.3 : style.track) - right(a) - left(b));
  if (Math.abs(k) >= 20) { fea.push(`  pos @k${i} @k${j} ${k};`); pairs++; }
}));
fea.push("} kern;", "");

writeFileSync(`fonts/${FILE}.otf`, Buffer.from(font.toArrayBuffer()));
writeFileSync("tools/.features.fea", fea.join("\n"));
const points = all.reduce((t, b) => t + b.rings.reduce((u, r) => u + r.length, 0), 0);
console.log(`${list.length} glyphs, ${points} outline points, ${pairs} kerning pairs, ${alt.length} alternates`);
