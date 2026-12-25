// Records the content that shipped before Assignment 01, so a test can prove none of it went missing.
const { execSync } = require("child_process"), fs = require("fs"), path = require("path");
const html = execSync("git show 94fa7ef:index.html", { maxBuffer: 1 << 24 }).toString();
const block = name => { const a = html.indexOf("const " + name + "="), b = html.indexOf("\n];", a); return eval(html.slice(html.indexOf("=", a) + 1, b + 3)); };
const out = {
  cards: block("DECK").map(c => c.id), trails: block("TRAILS").map(t => [t.id, t.stages.length]),
  places: block("PLACES").map(p => p.id), books: block("LOCAL_BOOKS").map(b => b[0])
};
fs.writeFileSync(path.join(__dirname, "../tests/fixtures/content-94fa7ef.json"), JSON.stringify(out) + "\n");
console.log(Object.entries(out).map(([k, v]) => k + " " + v.length).join(", "));
