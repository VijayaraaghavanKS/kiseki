import { draw, outline, prepare, uncover, type Ready } from "./render";
import { layout, type LayoutOpts } from "./layout";
import { alts, glyphs, style, SPACE, CAPS, INITIAL } from "./glyphs";

export type TitleOpts = { size?: number; ink?: string; seed?: number; big?: boolean; vertical?: boolean };

function set(text: string, o: TitleOpts) {
  const seed = o.seed ?? 1;
  const opts: LayoutOpts = { seed, space: SPACE, caps: CAPS, initial: o.big ? INITIAL : 1, vertical: o.vertical, alts };
  const laid = layout(text, glyphs, style, opts), ready: Ready = prepare(laid, style, seed);
  return { laid, ready };
}

/** The title as plain SVG shapes (solid ink, no dry brush). Runs without a browser, so it can be rendered at build time. */
export function titleSvg(text: string, o: TitleOpts = {}) {
  const { laid, ready } = set(text, o), pad = style.width * 0.9, [x0, y0, x1, y1] = laid.box;
  const w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, k = (o.size ?? 120) / 1000;
  return { viewBox: `${x0 - pad} ${-y1 - pad} ${w} ${h}`, width: w * k, height: h * k, paths: outline(ready) };
}

/** Paint `text` into `canvas` (sized to fit) and return `show(progress)` for the write-on. */
export function mountTitle(canvas: HTMLCanvasElement, text: string, o: TitleOpts = {}) {
  const { size = 120, ink = "#121212", seed = 1 } = o;
  const { laid, ready } = set(text, o);
  const dpr = Math.min(2, devicePixelRatio || 1), k = size / 1000, pad = style.width * 0.9, [x0, y0, x1, y1] = laid.box;
  const w = (x1 - x0 + pad * 2) * k, h = (y1 - y0 + pad * 2) * k, at = { x: (pad - x0) * k, y: (y1 + pad) * k, size };
  canvas.width = Math.ceil(w * dpr); canvas.height = Math.ceil(h * dpr);
  canvas.style.width = w + "px"; canvas.style.height = h + "px";
  const full = document.createElement("canvas"), mask = document.createElement("canvas");
  full.width = mask.width = canvas.width; full.height = mask.height = canvas.height;
  const fctx = full.getContext("2d")!, mctx = mask.getContext("2d")!, ctx = canvas.getContext("2d")!;
  fctx.scale(dpr, dpr);
  draw(fctx, ready, style, { ...at, ink });
  let last = 0;
  const show = (progress: number) => {
    if (progress < last) { mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mask.width, mask.height); last = 0; }
    uncover(mctx, ready, last, progress, at, dpr);
    last = progress;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(progress >= 1 ? full : mask, 0, 0);
    if (progress < 1) { ctx.globalCompositeOperation = "source-in"; ctx.drawImage(full, 0, 0); }
  };
  // how far the canvas reaches past the word's ink on each side, and above and below the baseline
  return Object.assign(show, { left: (pad - x0) * k, right: w - (pad - x0 + laid.width) * k, above: (y1 + pad) * k, below: (pad - y0) * k });
}

/** Run the write-on. Returns a cancel function. Reduced motion shows the finished title at once. */
export function writeOn(show: (p: number) => void, duration = 1600, delay = 0) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { show(1); return () => {}; }
  let raf = 0, t0 = 0;
  show(0);
  const tick = (t: number) => {
    t0 ||= t + delay;
    const p = Math.min(1, Math.max(0, (t - t0) / duration));
    show(p);
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
