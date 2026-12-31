#!/usr/bin/env node
/* Build index-standalone.html: index.html with CSS/JS inlined, so the whole
   CRM is one file that opens offline. Run after any css/js change:
   node scripts/build-standalone.mjs */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let html = readFileSync(join(root, "index.html"), "utf8");

const css = readFileSync(join(root, "css/styles.css"), "utf8");
html = html.replace('<link rel="stylesheet" href="css/styles.css">',
  "<style>\n" + css + "\n</style>");

for (const file of ["js/data.js", "js/metrics.js", "js/decision.js", "js/app.js"]) {
  const code = readFileSync(join(root, file), "utf8");
  const tag = `<script src="${file}"></script>`;
  if (!html.includes(tag)) throw new Error("script tag not found: " + tag);
  html = html.replace(tag, "<script>\n/* " + file + " (inlined) */\n" + code + "\n</script>");
}

if (html.includes('src="js/') || html.includes('href="css/')) {
  throw new Error("standalone still references local css/js files");
}
const out = join(root, "index-standalone.html");
writeFileSync(out, html);
console.log(`index-standalone.html written: ${Buffer.byteLength(html)} bytes`);
