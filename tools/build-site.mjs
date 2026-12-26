// Builds the specimen site into site/dist: the page, its script bundled, and the font files.
import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("site/dist/fonts", { recursive: true });
await build({ entryPoints: ["site/main.ts"], bundle: true, format: "esm", minify: true, target: "es2020", outfile: "site/dist/main.js", logLevel: "warning" });
for (const f of ["index.html", "style.css", "favicon.svg"]) cpSync(`site/${f}`, `site/dist/${f}`);
cpSync("fonts", "site/dist/fonts", { recursive: true });
console.log("site/dist ready");
