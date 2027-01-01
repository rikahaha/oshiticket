import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";

const read = (path) => readFileSync(path, "utf8");
const files = new Map([["index.html", read("index.html")]]);
const assets = new Set(["./", "./index.html"]);
const staticAssets = [
  "manifest.webmanifest",
  "assets/app-icon-192.png",
  "assets/app-icon-512.png",
];
for (const asset of staticAssets) assets.add("./" + asset);
function collect(url) {
  if (assets.has(url)) return;
  if (!/^\.\/src\/[a-z0-9-]+\.(js|css)(\?v=[\w-]+)?$/i.test(url))
    throw Error("Unexpected app asset " + url);
  assets.add(url);
  const path = url.slice(2).split("?")[0];
  if (files.has(path)) return;
  const source = read(path);
  files.set(path, source);
  for (const [, child] of source.matchAll(
    /(?:from\s*|import\s*\(?\s*)['"]\.\/([^'"]+)['"]/g,
  ))
    collect("./src/" + child);
}
for (const [, url] of files
  .get("index.html")
  .matchAll(/(?:src|href)="(\.\/src\/[^"]+)"/g))
  collect(url);
const original = read("sw.js");
const template = original.replace(
  /const PREFIX=[\s\S]*?const urls=/,
  "const urls=",
);
const hash = createHash("sha256")
  .update(template)
  .update(JSON.stringify([...files]))
  .update(
    JSON.stringify(
      staticAssets.map((path) =>
        createHash("sha256").update(readFileSync(path)).digest("hex"),
      ),
    ),
  )
  .digest("hex")
  .slice(0, 16);
const worker = template.replace(
  "const urls=",
  "const PREFIX='oshi-ticket-organizer-';\nconst CACHE=PREFIX+'" +
    hash +
    "';\nconst ASSETS=" +
    JSON.stringify([...assets], null, 2) +
    ";\nconst urls=",
);
if (process.argv.includes("--check")) {
  if (worker !== original) throw Error("Run npm run cache to refresh sw.js");
} else writeFileSync("sw.js", worker);
if (process.argv.includes("--build")) {
  mkdirSync("_site/src", { recursive: true });
  mkdirSync("_site/assets", { recursive: true });
  for (const path of [...files.keys(), ...staticAssets, "sw.js"])
    copyFileSync(path, "_site/" + path);
  // Preserve the public App Store support and privacy routes.
  for (const page of ["ios-privacy.html", "ios-support.html"])
    copyFileSync(page, "_site/" + page);
  writeFileSync("_site/.nojekyll", "");
}
if (process.argv.includes("--inline-css")) {
  // Preserve the cascade and keep the standalone files for offline installation.
  const html = read("_site/index.html").replace(
    /<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g,
    (_, path) => {
      const css = files.get(path);
      if (!css?.trim() || /<\/style|url\(/i.test(css))
        throw Error("Cannot inline stylesheet " + path);
      return "<style>\n" + css + "\n</style>";
    },
  );
  if (html.includes('rel="stylesheet"')) throw Error("Unbundled stylesheet");
  writeFileSync("_site/index.html", html);
}
