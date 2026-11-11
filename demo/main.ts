import { mountTitle, writeOn } from "../src/title";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const text = $<HTMLInputElement>("text"), seed = $<HTMLInputElement>("seed"), big = $<HTMLInputElement>("big");
let stop = () => {};
function render(animate = false) {
  stop();
  const show = mountTitle($<HTMLCanvasElement>("title"), text.value, { size: 160, seed: +seed.value, big: big.checked });
  if (animate) stop = writeOn(show); else show(1);
}
for (const el of [text, seed, big]) el.addEventListener("input", () => render());
$("play").addEventListener("click", () => render(true));
render();
