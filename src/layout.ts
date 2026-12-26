import { rng, sample, type Glyph, type Laid, type Pt, type Style } from "./render";

export type LayoutOpts = {
  seed?: number;
  space?: number;   // word space
  caps?: number;    // scale for capitals and digits
  initial?: number; // scale for the first capital of each word ("big caps"); 1 = off
  alts?: Record<string, Glyph>; // second takes, used on every other occurrence of a letter
  vertical?: boolean; // stacked column: upright, no jitter, centred by ink, equal gaps between letters
};

// Spacing is optical: each letter's ink is measured in horizontal bands between the baseline and
// the ascender. The next letter is placed so the average gap across shared bands is `style.track`,
// and never closer than MIN at the tightest band. Tails below the baseline do not push letters apart.
const BAND = 40, BANDS = 20, MIN = 44, TUCK = 240, VGAP = 130;
export type Prof = { l: number[]; r: number[]; min: number; max: number; top: number; bottom: number; cx: number };

export function profile(strokes: Pt[][], style: Style, low = false): Prof {
  const l: number[] = Array(BANDS).fill(Infinity), r: number[] = Array(BANDS).fill(-Infinity);
  let top = -Infinity, bottom = Infinity, sx = 0, sw = 0;
  for (const st of strokes) for (const s of sample(st, style)) {
    if (s.h < style.width * 0.12) continue; // thin flicks may reach into the next letter
    top = Math.max(top, s.y + s.h); bottom = Math.min(bottom, s.y - s.h); sx += s.x * s.h; sw += s.h;
    const b = low ? 0 : Math.floor(s.y / BAND);
    for (let i = Math.max(0, b - 1); i <= Math.min(BANDS - 1, b + 1); i++) { l[i] = Math.min(l[i], s.x - s.h); r[i] = Math.max(r[i], s.x + s.h); }
  }
  // a mark that lies wholly below the baseline (_) is measured as if it sat on it
  if (!low && l.every((x) => x === Infinity)) return profile(strokes, style, true);
  return { l, r, min: Math.min(...l), max: Math.max(...r), top, bottom, cx: sx / sw };
}

/** How far b's origin sits from a's origin. Letters may tuck under an overhang (T r) by at most TUCK. */
export function fit(a: Prof, b: Prof, gap: number) {
  const d: number[] = [];
  for (let i = 0; i < BANDS; i++) if (a.r[i] > -Infinity && b.l[i] < Infinity) d.push(a.r[i] - b.l[i]);
  if (!d.length) return a.max - b.min - TUCK + gap;
  d.sort((p, q) => q - p);
  const tight = d[Math.min(2, d.length - 1)]; // the two tightest bands may come closer: V I, A V
  return Math.max(d.reduce((p, q) => p + q) / d.length + gap, tight + MIN, a.max - b.min - TUCK + MIN);
}

/** Apostrophes and quotes: they hang above the line and sit close to their word. */
export const MARKS = `'"‘’“”`;

/** An apostrophe hangs above its neighbours: it holds its place all the way down, or the next letter slides under it. */
export function hang(prof: Prof, slant: number) {
  const low = prof.l.findIndex((q) => q < Infinity);
  for (let i = low - 1; i >= 0; i--) { const d = (low - i) * BAND * slant; prof.l[i] = prof.l[low] - d; prof.r[i] = prof.r[low] - d; }
}

/** Text to positioned strokes (em units, origin at the first baseline). */
export function layout(text: string, glyphs: Record<string, Glyph>, style: Style, o: LayoutOpts = {}): Laid {
  const r = rng(o.seed ?? 1), strokes: Pt[][] = [], v = !!o.vertical, slant = v ? 0 : style.slant;
  const seen: Record<string, number> = {};
  let prev: Prof | null = null, x = 0, y = 0, right = 0, low = 0, gapBefore = 0, wordStart = true, prevMark = false;
  for (const ch of text) {
    const n = (seen[ch] = (seen[ch] ?? 0) + 1), g = (n % 2 ? undefined : o.alts?.[ch]) ?? glyphs[ch];
    if (!g) { gapBefore += o.space ?? 260; prev = null; wordStart = true; continue; }
    const upper = ch !== ch.toLowerCase(), big = upper && wordStart && (o.initial ?? 1) !== 1;
    const jk = r(), jy = r(), turn = v ? 0 : (r() - 0.5) * 0.05, press = 1 + (r() - 0.5) * 0.08; // drawn even when unused, so a seed lays out the same way in both modes
    const k = (v ? 1 : 1 + (jk - 0.5) * 0.04) * (big ? o.initial! : upper || (ch >= "0" && ch <= "9") ? o.caps ?? 1 : 1);
    // a big cap is larger, heavier and hangs below the baseline
    const dy = v ? 0 : (jy - 0.5) * 16 - (big ? 130 : 0), heavy = big ? 1.3 : 1;
    // no two letters are drawn quite alike: a small turn about the middle of the letter and a change of pressure
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const local = g.strokes.map((st) => st.map(([px, py, p]): Pt => {
      const ax = px - g.adv / 2, ay = py - 300, qx = g.adv / 2 + ax * cos - ay * sin, qy = 300 + ax * sin + ay * cos;
      return [(qx + qy * slant) * k, qy * k + dy, p * heavy * press];
    }));
    const prof = profile(local, style), mark = MARKS.includes(ch);
    if (mark && !v) hang(prof, slant);
    if (v) { x = -prof.cx; y = strokes.length ? low - VGAP - gapBefore * 0.6 - prof.top : 0; low = y + prof.bottom; }
    else x = prev ? x + fit(prev, prof, mark || prevMark ? style.track * 0.3 : style.track) : right + gapBefore - prof.min;
    strokes.push(...local.map((s) => s.map(([px, py, p]): Pt => [x + px, y + py, p])));
    right = Math.max(right, x + prof.max);
    prev = prof; prevMark = mark; gapBefore = 0; wordStart = false;
  }
  const pts = strokes.flat(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { strokes, width: right, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
