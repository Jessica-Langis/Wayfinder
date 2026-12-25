// R3 and R12: only our caches are touched, and the app is updated as one version or not at all.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const stamp = (...args) => execFileSync("node", [path.join(h.ROOT, "tools/stamp.js"), ...args], { stdio: "pipe" });
function copyApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-sw-"));
  for (const f of ["index.html", "sw.js", "manifest.webmanifest", "icons", "scene", "js", "css"])
    if (fs.existsSync(path.join(h.ROOT, f))) fs.cpSync(path.join(h.ROOT, f), path.join(dir, f), { recursive: true });
  return dir;
}
const keys = page => page.evaluate(() => caches.keys().then(k => k.sort()));
const greetingMark = page => page.evaluate(() => document.documentElement.dataset.release || "one");
function release(dir, name) { // a visible change to the page, then stamp
  const f = path.join(dir, "index.html");
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/<html([^>]*?)(?: data-release="\w+")?>/, `<html$1 data-release="${name}">`));
  stamp("--root=" + dir);
}
async function visit(url, context) {
  const r = await h.open({ sw: true, time: null, url, context, query: "" });
  await r.page.evaluate(() => navigator.serviceWorker.ready);
  await r.page.waitForTimeout(800);
  return r;
}
const update = async page => {
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {}));
  await page.waitForTimeout(2000);
};

test("sw.js is stamped for the files as they are", () => stamp("--check"));

test("R3: other apps' caches survive install and update", async () => {
  const dir = copyApp(), site = await h.serve(dir);
  const ctx = await h.browser().newContext({ serviceWorkers: "allow" });
  const blank = await ctx.newPage();
  await blank.goto(site.url + "manifest.webmanifest");
  await blank.evaluate(async () => { for (const n of ["another-app-v1", "wayfinder-v8"]) await (await caches.open(n)).put("/x", new Response("y")); });
  await blank.close();
  const { page } = await visit(site.url, ctx);
  let k = await keys(page);
  assert.ok(k.includes("another-app-v1"));
  assert.ok(!k.includes("wayfinder-v8"), "our old cache is cleared");
  release(dir, "two"); await update(page);
  k = await keys(page);
  assert.ok(k.includes("another-app-v1"));
  assert.equal(k.filter(n => n.startsWith("wayfinder-app-")).length, 1);
  await ctx.close(); await site.close();
});

for (const [name, breakIt] of [
  ["a file fails to download", (dir, site) => { site.fail = p => p === "/scene/cabin-art.js"; return () => { site.fail = null; }; }],
  ["a file does not match the version", dir => {
    const f = path.join(dir, "scene/cabin-art.js"), good = fs.readFileSync(f); fs.appendFileSync(f, "\n// stale copy");
    return () => fs.writeFileSync(f, good);
  }]
]) {
  test("R12: if " + name + ", the old version keeps working", async () => {
    const dir = copyApp(), site = await h.serve(dir);
    const { page, ctx } = await visit(site.url);
    const before = await keys(page);
    release(dir, "two");
    const mend = breakIt(dir, site);
    await update(page);
    assert.deepStrictEqual(await keys(page), before);
    await page.reload(); await page.waitForSelector("#card h2");
    assert.equal(await greetingMark(page), "one");
    await ctx.setOffline(true);
    await page.reload(); await page.waitForSelector("#card h2");
    await ctx.setOffline(false);
    mend();
    await update(page);
    await page.reload(); await page.waitForSelector("#card h2");
    assert.equal(await greetingMark(page), "two");
    await ctx.close(); await site.close();
  });
}

test("R12: a new version offers a reload", async () => {
  const dir = copyApp(), site = await h.serve(dir);
  const { page, ctx } = await visit(site.url);
  await page.reload(); await page.waitForSelector("#card h2");
  release(dir, "two"); await update(page);
  await page.locator("#newversion button", { hasText: "Reload" }).click();
  await page.waitForSelector("#card h2");
  assert.equal(await greetingMark(page), "two");
  await ctx.close(); await site.close();
});

test("R12: a phone running the old service worker moves to the new one with its data", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-old-"));
  execFileSync("sh", ["-c", `git -C "${h.ROOT}" archive 94fa7ef | tar -x -C "${dir}"`]);
  const site = await h.serve(dir);
  const { page, ctx } = await visit(site.url);
  await page.click("#ft-chips >> text=Reading");
  site.root = h.ROOT; // the release goes live
  await page.reload(); await page.waitForSelector("#card h2"); await page.waitForTimeout(2000);
  await page.reload(); await page.waitForSelector("#card h2"); await page.waitForTimeout(800); // the next open
  const k = await keys(page);
  assert.ok(!k.includes("wayfinder-v8"), k.join());
  assert.equal(k.filter(n => n.startsWith("wayfinder-app-")).length, 1);
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector("#card h2");
  assert.ok(await page.locator("#savewarn").count(), "the new page is the one served offline");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("trailhead.v1")).journal.length), 1);
  await ctx.close(); await site.close(); fs.rmSync(dir, { recursive: true, force: true });
});

test("committing an app change re-stamps the service worker, and the check catches a stale one", () => {
  const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-hook-"));
  for (const f of ["index.html", "sw.js", "manifest.webmanifest", "css", "js", "icons", "scene", "tools"]) fs.cpSync(path.join(h.ROOT, f), path.join(dir, f), { recursive: true });
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...a], { encoding: "utf8" });
  const check = () => execFileSync("node", [path.join(dir, "tools/stamp.js"), "--check"], { stdio: "pipe" });
  git("init", "-q"); git("config", "core.hooksPath", "tools/hooks"); git("add", "-A"); git("commit", "-qm", "one");
  fs.appendFileSync(path.join(dir, "js/content.js"), "// changed\n");
  assert.throws(check);
  git("commit", "-qam", "two");
  check();
  assert.match(git("show", "--stat", "HEAD"), /sw\.js/);
  fs.rmSync(dir, { recursive: true, force: true });
});
