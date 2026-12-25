// Writes the file list and hashes into sw.js. Run after changing the app: npm run stamp
// `node tools/stamp.js --check` exits non-zero if sw.js is out of date.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const root = process.argv.find(a => a.startsWith("--root="))?.slice(7) || path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
// Everything index.html loads from this folder, plus the manifest's icons.
const listed = [...html.matchAll(/(?:src|href)="((?!https?:|#|data:)[^"]+\.(?:js|css|png|webmanifest))"/g)].map(m => m[1]);
const icons = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8")).icons.map(i => i.src);
const files = [...new Set(["index.html", ...listed, ...icons])];
const hashes = {};
for (const f of files) {
  let data = fs.readFileSync(path.join(root, f));
  if (!f.endsWith(".png")) data = Buffer.from(data.toString("utf8").replace(/\r\n/g, "\n")); // as the server sends it
  hashes[f] = crypto.createHash("sha256").update(data).digest("hex");
}
const version = crypto.createHash("sha256").update(JSON.stringify(hashes)).digest("hex").slice(0, 12);
const block = `// -- stamp:start --\nconst VERSION = "${version}";\nconst FILES = ${JSON.stringify(hashes, null, 2)};\n// -- stamp:end --`;
const swPath = path.join(root, "sw.js"), sw = fs.readFileSync(swPath, "utf8");
const next = sw.replace(/\/\/ -- stamp:start --[\s\S]*?\/\/ -- stamp:end --/, () => block);
if (process.argv.includes("--check")) {
  if (next.replace(/\r\n/g, "\n") !== sw.replace(/\r\n/g, "\n")) { console.error("sw.js is out of date: run `npm run stamp`"); process.exit(1); }
} else { fs.writeFileSync(swPath, next); console.log("stamped", version, files.length, "files"); }
