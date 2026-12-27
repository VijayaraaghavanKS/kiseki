// Builds the specimen site into site/dist: the page, its script bundled, and the font files.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
mkdirSync("site/dist/fonts", { recursive: true });
await build({ entryPoints: ["site/main.ts"], bundle: true, format: "esm", minify: true, target: "es2020", splitting: true, outdir: "site/dist", logLevel: "warning" });
for (const f of ["style.css", "favicon.svg"]) cpSync(`site/${f}`, `site/dist/${f}`);
// Pages caches files for 10 minutes: tag the script and stylesheet with a hash of their content, so a new
// page never runs with an old script
const v = (f) => createHash("sha1").update(readFileSync(`site/dist/${f}`)).digest("hex").slice(0, 8);
writeFileSync("site/dist/index.html", readFileSync("site/index.html", "utf8").replace('href="style.css"', `href="style.css?v=${v("style.css")}"`).replace('src="main.js"', `src="main.js?v=${v("main.js")}"`));
cpSync("fonts", "site/dist/fonts", { recursive: true });
console.log("site/dist ready");
