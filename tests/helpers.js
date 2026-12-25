// Shared test setup: a small static server and a browser page with a mocked clock.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };

function serve(root = ROOT) {
  const opts = { root, fail: null };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    if (opts.fail && opts.fail(p)) { res.writeHead(503); return res.end(); }
    fs.readFile(path.join(opts.root, path.normalize(p)), (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
      res.end(data);
    });
  });
  return new Promise(ok => server.listen(0, "127.0.0.1", () => {
    opts.url = `http://localhost:${server.address().port}/`;
    opts.close = () => new Promise(done => { server.closeAllConnections(); server.close(done); });
    ok(opts);
  }));
}

let browser, site;
async function start() { browser = await chromium.launch(); site = await serve(); }
async function stop() { await browser.close(); await site.close(); }

// time is local Pacific wall-clock time. seed is written to localStorage once, before the app runs.
async function open({ time = "2026-10-14T14:10:00-07:00", seed, raw, storage, hash = "", query = "?debug=1", url, context, sw = false, viewport = { width: 1280, height: 800 }, fresh = false, folded = false } = {}) {
  const ctx = context || await browser.newContext({ viewport, timezoneId: "America/Los_Angeles", locale: "en-US", serviceWorkers: sw ? "allow" : "block", acceptDownloads: true });
  // Tests never leave this machine: fonts, weather and the vision script are all refused unless a test mocks them.
  if (!context) await ctx.route(u => u.hostname !== "localhost" && u.protocol.startsWith("http"), r => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  if (time) await page.clock.install({ time: new Date(time) });
  const items = Object.assign({}, storage);
  // Most tests are about someone who has used the app before; `fresh` is a first visit, with the setup questions.
  if (!fresh && seed === undefined && raw === undefined && !items["trailhead.v1"]) items["trailhead.v1"] = '{"v":5}';
  if (seed) items["trailhead.v1"] = JSON.stringify(seed);
  if (raw !== undefined) items["trailhead.v1"] = raw;
  if (Object.keys(items).length) await page.addInitScript(entries => {
    if (sessionStorage.getItem("seeded")) return;
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    sessionStorage.setItem("seeded", "1");
  }, items);
  await page.goto((url || site.url) + query + hash, { waitUntil: "load" });
  await settle(page);
  if (!folded) await unfold(page);
  return { ctx, page, errors };
}
// Let the app's timers (card animations, delayed saves) run, on the mocked clock.
async function settle(page, ms = 1500) {
  await page.clock.runFor(ms);
  await page.waitForTimeout(100);
  await page.clock.runFor(100);
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem("trailhead.v1")));
async function tab(page, name) { await page.evaluate(n => { location.hash = n; }, name); await settle(page, 300); if (name === "basecamp") await unfold(page); }
async function unfold(page) { await page.evaluate(() => { for (const b of document.querySelectorAll("#v-basecamp .fold:not(.open) .foldbtn")) b.click(); }); }
// Redraw through the real UI (tapping the selected time chip draws again) and report which cards came up.
const redraws = (page, n) => page.evaluate(n => {
  const seen = {};
  for (let i = 0; i < n; i++) {
    document.querySelector('#f-time [aria-pressed="true"]').click();
    const cur = JSON.parse(localStorage.getItem("trailhead.v1")).current;
    if (cur) seen[cur.id] = (seen[cur.id] || 0) + 1;
  }
  return seen;
}, n);
const surprises = (page, n) => page.evaluate(n => {
  const seen = {};
  for (let i = 0; i < n; i++) {
    document.getElementById("surprise").click();
    const cur = JSON.parse(localStorage.getItem("trailhead.v1")).current;
    if (cur) seen[cur.id] = (seen[cur.id] || 0) + 1;
  }
  return seen;
}, n);
// Starts the card and unfolds the optional note and photo, as someone adding them would.
const startCard = async page => { await page.click("#card >> text=I'm doing this"); await openNote(page); };
const openNote = page => page.click("#card details.lognote summary");

module.exports = { ROOT, serve, start, stop, open, settle, stored, tab, redraws, surprises, startCard, openNote, site: () => site, browser: () => browser };
