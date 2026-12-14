const fs = require("node:fs");
const { zipSync } = require("fflate");
const { name, version } = require("./package.json");
const manifest = require("./Edge-Bili/manifest.json");
if (version !== manifest.version) throw Error("Version mismatch");
const files = {};
for (const file of [
  "manifest.json",
  "index.html",
  "style.css",
  "action.js",
  "app.js",
  "mp3.worker.js",
  "icon.png",
  "Mediabunny-LICENSE.txt",
  "MP3-LICENSE.txt",
  "licenses/lame/LICENSE",
  "licenses/lame/COPYING",
  "THIRD_PARTY.md",
])
  files[file] = fs.readFileSync("Edge-Bili/" + file);
const output = `${name}-v${version}-edge.zip`;
fs.writeFileSync(output, zipSync(files, { level: 9 }));
console.log(output);
