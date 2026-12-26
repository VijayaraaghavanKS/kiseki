// Brush renderer: paints centre-line strokes as ink. Units are em (0..1000, y up).
export type Pt = [x: number, y: number, pressure: number];
export type Glyph = { adv: number; strokes: Pt[][] };
export type Style = {
  width: number;    // full brush width at pressure 1
  contrast: number; // 0 = round brush, 1 = flat nib
  nib: number;      // nib angle in radians
  slant: number;    // shear, x += y * slant
  bristles: number;
  drain: number;    // ink lost per 1000 units at normal speed
  track: number;  // target average gap between letters
  wash?: number;  // how much thin ink fades (0 = always solid). Default 0.2
};
export type Sample = { x: number; y: number; nx: number; ny: number; h: number; p: number; len: number; t: number };

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (f: number) => f * f * (3 - 2 * f);
const noise = (x: number, k: number) => { const i = Math.floor(x), u = smooth(x - i); return hash(i, k) * (1 - u) + hash(i + 1, k) * u; };
const noise2 = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};

const STEP = 4;
const PAUSE = 90; // time between strokes, in the same units as stroke time

/** Catmull-Rom through the control points, with widths, normals and a time per sample. */
export function sample(pts: Pt[], style: Style, t0 = 0, seed = 1): Sample[] {
  const out: Sample[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const u = k / n, u2 = u * u, u3 = u2 * u;
      const cr = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3);
      out.push({ x: cr(0), y: cr(1), p: Math.max(0.03, cr(2)), nx: 0, ny: 0, h: 0, len: 0, t: 0 });
    }
  }
  let t = t0;
  out.forEach((s, i) => {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    s.nx = -dy / l; s.ny = dx / l;
    const ds = i ? Math.hypot(s.x - a.x, s.y - a.y) : 0;
    s.len = i ? a.len + ds : 0;
    t += ds / (1.6 - s.p); // light pressure = fast
    s.t = t;
    const nibF = 1 - style.contrast + style.contrast * Math.abs(Math.sin(Math.atan2(dy, dx) - style.nib));
    s.h = (style.width / 2) * s.p * nibF * (0.94 + 0.12 * noise(s.len / 30, seed));
  });
  const total = out[out.length - 1].len;
  const cap = (d: number, r: number) => (d >= r ? 1 : Math.sqrt(1 - (1 - d / r) ** 2));
  const r0 = out[0].h * 0.8, r1 = out[out.length - 1].h * 0.8;
  out.forEach((s) => { s.h *= cap(s.len, r0) * cap(total - s.len, r1); });
  return out;
}

/** Paint one sampled stroke as bristle strips. Each bristle carries its own ink and breaks up as it runs dry. */
export function paint(ctx: CanvasRenderingContext2D, ss: Sample[], style: Style, seed: number, tMax = Infinity) {
  const N = style.bristles, r = rng(seed);
  const grain = ss.map((s) => 0.12 * noise2(s.x / 6, s.y / 6)); // the same for every bristle
  const load = 0.8 + r() * 0.2, k0 = r() * 1000, total = ss[ss.length - 1].len, wash = style.wash ?? 0.2;
  for (let b = 0; b < N; b++) {
    const v0 = -1 + (2 * b) / N, v1 = Math.min(1, v0 + (2 / N) * 1.35), vc = (v0 + v1) / 2;
    let ink = load - r() * 0.2 - Math.abs(vc) ** 3 * 0.15;
    const rate = style.drain * (0.5 + r()) * Math.min(1, 900 / total); // long strokes are painted with a fuller brush
    const trim = total - r() ** 2 * Math.min(style.width * 0.6, total * 0.2); // bristles lift off at different points
    let run: Sample[] = [], tone = 1, on = true;
    // noise2(s.len / 140, b / 3.5 + k0), its corners kept while the brush stays between them
    const row = b / 3.5 + k0, j = Math.floor(row), v = smooth(row - j); let col = NaN, c00 = 0, c10 = 0, c01 = 0, c11 = 0;
    const flush = () => {
      if (run.length > 3) {
        ctx.globalAlpha = tone;
        ctx.beginPath();
        run.forEach((s, i) => ctx[i ? "lineTo" : "moveTo"](s.x + s.nx * s.h * v0, s.y + s.ny * s.h * v0));
        for (let i = run.length - 1; i >= 0; i--) { const s = run[i]; ctx.lineTo(s.x + s.nx * s.h * v1, s.y + s.ny * s.h * v1); }
        ctx.fill();
      }
      run = [];
    };
    for (let i = 0; i < ss.length && ss[i].t <= tMax && ss[i].len <= trim; i++) {
      const s = ss[i], ds = i ? s.len - ss[i - 1].len : 0;
      ink = Math.min(1, ink - (ds * rate * (1.6 - s.p) ** 2) / 1000 + s.p * ds * 0.0003);
      const x = s.len / 140, c = Math.floor(x), u = smooth(x - c);
      if (c !== col) { col = c; c00 = hash(c, j); c10 = hash(c + 1, j); c01 = hash(c, j + 1); c11 = hash(c + 1, j + 1); }
      const thr = 0.2 + 0.62 * (0.88 * ((c00 * (1 - u) + c10 * u) * (1 - v) + (c01 * (1 - u) + c11 * u) * v) + grain[i]);
      on = ink > thr + (on ? 0 : 0.07); // a dry bristle needs a little more ink to catch again
      const tn = 1 - wash * (ink > 0.7 ? 0 : ink > 0.5 ? 0.5 : 1); // thinner ink is lighter
      if (tn !== tone) { const last = run[run.length - 1]; flush(); tone = tn; if (last) run.push(last); }
      if (on) run.push(s); else flush();
    }
    flush();
  }
  // ink pools where the brush presses in: a darker, slightly swollen blot at a heavy start
  const first = ss.find((q) => q.len >= q.h * 0.9) ?? ss[0];
  if (first.p > 0.6 && first.t <= tMax) {
    ctx.globalAlpha = 0.4;
    ctx.globalCompositeOperation = "multiply";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(first.x + (r() - 0.5) * first.h * 0.5, first.y + (r() - 0.5) * first.h * 0.5, first.h * (0.85 + r() * 0.3), first.h * (0.7 + r() * 0.3), r() * 3, 0, 7);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
}

export type Laid = { strokes: Pt[][]; width: number; box: [x0: number, y0: number, x1: number, y1: number] };
export type Ready = { all: Sample[][]; time: number; seed: number };
type At = { x: number; y: number; size: number };

/** Sample every stroke once and give each sample its time, so drawing and write-on share the same data. */
export function prepare(laid: Laid, style: Style, seed: number): Ready {
  let t = 0;
  const all = laid.strokes.map((st, i) => { const ss = sample(st, style, t, seed * 31 + i); t = ss[ss.length - 1].t + PAUSE; return ss; });
  return { all, time: t, seed };
}

/** Paint the strokes. progress 0..1 paints them in order, at the pace of the strokes. */
export function draw(ctx: CanvasRenderingContext2D, ready: Ready, style: Style, o: At & { ink: string; progress?: number }) {
  const k = o.size / 1000;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(k, -k);
  ctx.fillStyle = o.ink;
  ready.all.forEach((ss, i) => paint(ctx, ss, style, ready.seed * 977 + i, (o.progress ?? 1) * ready.time));
  ctx.restore();
}

/**
 * Cheap write-on: the finished title is painted once, and a mask grows along the strokes as they are written.
 * This adds the part of the mask between two progress values (0..1); the caller keeps the mask between frames.
 */
export function uncover(mask: CanvasRenderingContext2D, ready: Ready, from: number, to: number, o: At, dpr = 1) {
  const k = (o.size / 1000) * dpr, t0 = from * ready.time, t1 = to * ready.time;
  mask.setTransform(k, 0, 0, -k, o.x * dpr, o.y * dpr);
  mask.lineCap = "round";
  for (const ss of ready.all) {
    if (ss[ss.length - 1].t <= t0 || ss[0].t > t1) continue;
    for (let i = 1; i < ss.length; i++) {
      const a = ss[i - 1], b = ss[i];
      if (b.t <= t0 || b.t > t1) continue;
      mask.lineWidth = (a.h + b.h) * 1.2 + 6;
      mask.beginPath(); mask.moveTo(a.x, a.y); mask.lineTo(b.x, b.y); mask.stroke();
    }
  }
}

/**
 * The strokes as plain filled outlines, one SVG path per stroke (no bristles), with y pointing down.
 * For places a canvas cannot go: the no-JS fallback and marks inside an SVG.
 */
export function outline(ready: Ready, every = 4): string[] {
  return ready.all.map((ss) => {
    const pick = ss.filter((_, i) => i % every === 0 || i === ss.length - 1);
    const at = (q: Sample, side: number) => `${Math.round(q.x + side * q.nx * q.h)} ${Math.round(-(q.y + side * q.ny * q.h))}`;
    return `M${pick.map((q) => at(q, 1)).join("L")}L${pick.reverse().map((q) => at(q, -1)).join("L")}Z`;
  });
}
