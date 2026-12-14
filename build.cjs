const fs = require("node:fs");
fs.mkdirSync("Edge-Bili", { recursive: true });
for (const name of [
  "manifest.json",
  "action.js",
  "index.html",
  "style.css",
  "icon.png",
])
  fs.copyFileSync("src/" + name, "Edge-Bili/" + name);
require("esbuild").buildSync({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  outfile: "Edge-Bili/app.js",
  format: "esm",
});
const mp = "node_modules/@mediabunny/mp3-encoder/";
fs.copyFileSync(
  mp + "dist/bundles/mediabunny-mp3-encoder.worker.js",
  "Edge-Bili/mp3.worker.js",
);
fs.copyFileSync(mp + "LICENSE", "Edge-Bili/MP3-LICENSE.txt");
fs.copyFileSync(
  "node_modules/mediabunny/LICENSE",
  "Edge-Bili/Mediabunny-LICENSE.txt",
);
fs.cpSync(mp + "licenses", "Edge-Bili/licenses", { recursive: true });
fs.copyFileSync("THIRD_PARTY.md", "Edge-Bili/THIRD_PARTY.md");
