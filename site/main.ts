import { mountTitle, titleSvg, writeOn } from "../src/title";
import { glyphs } from "../src/glyphs";
import { startStats, trackOnce } from "./stats";

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const INK = { paper: "#121212", night: "#f3efe6", seal: "#b0372b" } as const;
const fit = () => Math.min(260, Math.max(96, innerWidth * 0.17));

// hero: the name writes itself
let stopHero = writeOn(mountTitle($<HTMLCanvasElement>("[data-hero]"), "Kiseki", { size: fit(), seed: 7, big: true }), 3000, 200);

// tester
const form = $<HTMLFormElement>("[data-controls]"), stage = $<HTMLElement>("[data-stage]"), out = $<HTMLElement>("[data-out]");
const fontOut = $<HTMLElement>("[data-font]"), said = $<HTMLElement>("[data-said]");
let seed = 3, stops: (() => void)[] = [];
const val = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | RadioNodeList).value;
// the renderer draws one line at a time: break the text where a line would outgrow the stage, so the size is real
function lines(text: string, o: { size: number; seed: number; big: boolean }) {
  const max = out.clientWidth, rows: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const row = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
    if (rows.length && titleSvg(row, o).width <= max) rows[rows.length - 1] = row; else rows.push(word);
  }
  return rows;
}
function render(animate: boolean) {
  stops.forEach((s) => s()); stops = [];
  const text = val("text") || "Kiseki", size = +val("size"), ink = val("ink") as keyof typeof INK, brush = val("mode") === "brush";
  const big = (form.elements.namedItem("big") as HTMLInputElement).checked;
  stage.dataset.ink = ink;
  out.hidden = !brush; fontOut.hidden = brush;
  said.textContent = text;
  if (!brush) { fontOut.textContent = text; fontOut.style.fontSize = size + "px"; return; }
  out.replaceChildren();
  let delay = 0;
  lines(text, { size, seed, big }).forEach((row, i) => {
    const c = out.appendChild(document.createElement("canvas")), show = mountTitle(c, row, { size, ink: INK[ink], seed: seed + i, big: big && !i });
    const ms = 300 + (row.length / +val("speed")) * 1000; // speed is letters a second
    if (animate) { stops.push(writeOn(show, ms, delay)); delay += ms; } else show(1);
  });
}
let t = 0;
form.addEventListener("input", (e) => {
  const name = (e.target as HTMLInputElement).name;
  trackOnce("tester_used", { control: name }); // which control, never the words
  const shown = { size: `${val("size")} px`, speed: `${val("speed")} letters a second` }[name as "size" | "speed"];
  if (shown) { $(`[data-show=${name}]`).textContent = shown; (e.target as HTMLInputElement).setAttribute("aria-valuetext", shown); }
  clearTimeout(t); t = window.setTimeout(() => render(name === "mode" || name === "ink" || name === "speed"), name === "text" ? 250 : 60);
});
form.addEventListener("submit", (e) => e.preventDefault());
$("[data-write]").addEventListener("click", () => render(true));
$("[data-take]").addEventListener("click", () => { trackOnce("tester_used", { control: "new take" }); seed = 1 + Math.floor(Math.random() * 999); render(true); });

// characters, from the drawings themselves, so the grid is always the whole set
const all = Object.keys(glyphs), sets: [string, (c: string) => boolean][] = [
  ["Capitals", (c) => /^[A-Z]$/.test(c)],
  ["Small letters", (c) => /^[a-z]$/.test(c)],
  ["Figures", (c) => /^[0-9]$/.test(c)],
  ["Punctuation and symbols", (c) => !/\p{L}|\p{N}/u.test(c)],
  ["Accented letters", (c) => /\p{L}/u.test(c) && !/^[A-Za-z]$/.test(c)],
];
const box = $<HTMLElement>("[data-sets]");
for (const [name, test] of sets) {
  const chars = all.filter(test).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }) || a.codePointAt(0)! - b.codePointAt(0)!);
  const set = document.createElement("div"); set.className = "set";
  set.innerHTML = `<h3>${name} <span>${chars.length}</span></h3><div class="grid"></div>`;
  for (const c of chars) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = c; b.setAttribute("aria-label", `Try ${c}`);
    b.addEventListener("click", () => { trackOnce("tester_used", { control: "character grid" }); (form.elements.namedItem("text") as HTMLInputElement).value = c.repeat(3) + " Kiseki"; render(true); $("#tester").scrollIntoView(); });
    set.lastElementChild!.append(b);
  }
  box.append(set);
}

document.fonts.ready.then(() => render(true));
startStats();
let w = innerWidth;
addEventListener("resize", () => { if (Math.abs(innerWidth - w) < 60) return; w = innerWidth; stopHero(); mountTitle($<HTMLCanvasElement>("[data-hero]"), "Kiseki", { size: fit(), seed: 7, big: true })(1); render(false); });
