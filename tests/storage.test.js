// R1, R2, R8, R9 and the photo half of R11.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const ICON = h.ROOT + "/icons/icon-192.png";
const photoKeys = page => page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open("wayfinder-photos", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("p");
  r.onsuccess = () => { const q = r.result.transaction("p").objectStore("p").getAllKeys(); q.onsuccess = () => res(q.result.map(String).sort()); q.onerror = rej; };
  r.onerror = rej;
}));
const putPhoto = (page, key) => page.evaluate(key => new Promise(res => {
  const r = indexedDB.open("wayfinder-photos", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("p");
  r.onsuccess = () => { const tx = r.result.transaction("p", "readwrite"); tx.objectStore("p").put(new Blob(["x"]), key); tx.oncomplete = res; };
}), key);
async function logWithPhoto(page) {
  await h.startCard(page);
  await page.setInputFiles("#donephoto", ICON);
  await page.click("#card >> text=Done, log it");
  await h.settle(page); await page.waitForTimeout(300); await h.settle(page);
}
async function exportFile(page) {
  await h.tab(page, "basecamp");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#exportBtn")]);
  return dl.path();
}
async function restore(page, file) {
  await h.tab(page, "basecamp");
  await page.setInputFiles("#importFile", file);
  await page.locator("#importConfirm button", { hasText: "Replace" }).click();
  await page.waitForTimeout(400); await h.settle(page);
}

test("R1: photos travel in the backup and come back on a clean profile", async () => {
  const a = await h.open();
  await logWithPhoto(a.page);
  const id = (await h.stored(a.page)).journal[0].photo;
  const file = await exportFile(a.page);
  assert.match(JSON.parse(fs.readFileSync(file, "utf8")).photos[id], /^data:image\//);
  const b = await h.open();
  await restore(b.page, file);
  assert.deepStrictEqual(await photoKeys(b.page), [id]);
  await h.tab(b.page, "log");
  await b.page.waitForSelector("#logbody img[src^='blob:']");
  await a.ctx.close(); await b.ctx.close();
});

test("R2: a reminder appears after the chosen number of days and can be changed", async () => {
  const seed = { v: 5, journal: [{ uid: "j1", id: "x", t: "Walk", cat: "wander", date: "2026-09-01", note: "" }] };
  const meta = JSON.stringify({ every: 14, since: Date.parse("2026-09-01") });
  const { page, ctx } = await h.open({ seed, storage: { "wayfinder.backup": meta } });
  assert.equal(await page.locator("#backupnudge").isVisible(), true);
  await h.tab(page, "basecamp");
  await page.selectOption("#backupEvery", "0");
  await h.tab(page, "today");
  assert.equal(await page.locator("#backupnudge").isVisible(), false);
  await h.tab(page, "basecamp");
  await page.selectOption("#backupEvery", "7");
  await h.tab(page, "today");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#backupnudge button", { hasText: "Save a backup" }).click()]);
  await dl.path(); await h.settle(page);
  assert.equal(await page.locator("#backupnudge").isVisible(), false);
  await ctx.close();
});

for (const answer of [true, false]) {
  test(`R2: persistent storage is requested after a log (browser says ${answer ? "yes" : "no"})`, async () => {
    const ctx0 = await h.browser().newContext({ serviceWorkers: "block", timezoneId: "America/Los_Angeles" });
    await ctx0.addInitScript(answer => {
      window.__asked = 0;
      Object.defineProperty(navigator, "storage", { value: { persisted: async () => window.__asked > 0 && answer, persist: async () => { window.__asked++; return answer; } } });
    }, answer);
    const { page, errors, ctx } = await h.open({ context: ctx0 });
    assert.equal(await page.evaluate(() => window.__asked), 0, "not before the person has done anything");
    await page.click("#ft-chips >> text=Reading"); await h.settle(page);
    assert.equal(await page.evaluate(() => window.__asked), 1);
    await h.tab(page, "basecamp");
    assert.match(await page.locator("#storageStatus").innerText(), answer ? /agreed to keep/ : /may clear/);
    assert.deepStrictEqual(errors.filter(e => !/Service Worker|ERR_/.test(e)), []);
    await ctx.close();
  });
}

test("R8: each restore keeps its own safety copy", async () => {
  const a = await h.open({ seed: { v: 5, journal: [{ uid: "j1", id: "x", t: "Original", cat: "nest", date: "2026-10-01", note: "" }] } });
  const file = await exportFile(a.page);
  await restore(a.page, file);
  await h.tab(a.page, "today"); await a.page.click("#ft-chips >> text=Cooking"); await h.settle(a.page);
  await restore(a.page, file);
  const copies = await a.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("trailhead.v1.before-restore.")).map(k => JSON.parse(localStorage.getItem(k)).state.journal.length).sort());
  assert.equal(copies.length, 2);
  assert.ok(copies.some(n => n > 1), "the second copy holds what was added in between");
  await a.ctx.close();
});

test("R8: if the safety copy cannot be written, nothing is restored", async () => {
  const src = await h.open({ seed: { v: 5, journal: [{ uid: "j9", id: "x", t: "From the file", cat: "nest", date: "2026-10-01", note: "" }] } });
  const file = await exportFile(src.page);
  const { page, ctx } = await h.open({ seed: { v: 5, journal: [{ uid: "j1", id: "x", t: "Keep me", cat: "nest", date: "2026-10-01", note: "" }] } });
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k.includes("before-restore")) throw new DOMException("full", "QuotaExceededError"); return real.call(this, k, v); };
  });
  await restore(page, file);
  assert.equal((await h.stored(page)).journal[0].t, "Keep me");
  assert.match(await page.locator("#importConfirm").innerText(), /nothing was changed/i);
  await src.ctx.close(); await ctx.close();
});

test("R9: unreadable data is announced on Today, downloadable, and never overwritten", async () => {
  const { page, ctx } = await h.open({ raw: "{broken one" });
  assert.match(await page.locator("#recovered").innerText(), /couldn't be read/);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#recovered button", { hasText: "Download" }).click()]);
  assert.equal(fs.readFileSync(await dl.path(), "utf8"), "{broken one");
  await page.evaluate(() => localStorage.setItem("trailhead.v1", "{broken two"));
  await page.reload(); await h.settle(page);
  const kept = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("trailhead.v1.unreadable")).map(k => localStorage.getItem(k)).sort());
  assert.deepStrictEqual(kept, ["{broken one", "{broken two"]);
  await page.locator("#recovered button", { hasText: "OK" }).click();
  await page.reload(); await h.settle(page);
  assert.equal(await page.locator("#recovered").isVisible(), false);
  await ctx.close();
});

test("R9: a damaged record that was set aside is announced too", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5, journal: ["not an entry"] } });
  assert.match(await page.locator("#recovered").innerText(), /couldn't be read/);
  assert.match(JSON.stringify((await h.stored(page))._legacy), /not an entry/);
  await ctx.close();
});

test("R11: cleanup deletes only photos that nothing refers to, after confirming", async () => {
  const seed = { v: 5, journal: [{ uid: "j1", id: "x", t: "Walk", cat: "wander", date: "2026-10-01", note: "", photo: "phUsed" }] };
  const copy = JSON.stringify({ app: "wayfinder", state: { journal: [{ photo: "phInSafetyCopy" }] } });
  const { page, ctx } = await h.open({ seed, storage: { "trailhead.v1.before-restore": copy } });
  for (const k of ["phUsed", "phInSafetyCopy", "phOrphan", "vb:drivefile"]) await putPhoto(page, k);
  await h.tab(page, "basecamp");
  await page.click("#photoScan");
  await page.waitForSelector("#photoScanResult button");
  assert.match(await page.locator("#photoScanResult").innerText(), /1 photo/);
  assert.equal((await photoKeys(page)).length, 4, "nothing deleted before confirming");
  await page.locator("#photoScanResult button", { hasText: "Delete" }).click();
  await page.waitForTimeout(300);
  assert.deepStrictEqual(await photoKeys(page), ["phInSafetyCopy", "phUsed", "vb:drivefile"]);
  await ctx.close();
});
