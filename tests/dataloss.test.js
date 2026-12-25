// C2 to C5 and the journal half of R11: nothing the person made disappears on its own.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const current = async page => (await h.stored(page)).current;

test("C2: changing a preference keeps a started card", async () => {
  const { page, ctx } = await h.open();
  await h.startCard(page);
  const before = await current(page);
  await h.tab(page, "basecamp");
  await page.selectOption("#pf-fam", "on");
  await h.settle(page);
  await h.tab(page, "today"); // the replacement is only saved once Today is shown again
  assert.match(await page.locator("#card").innerText(), /Started at/);
  assert.deepStrictEqual(await current(page), before);
  await ctx.close();
});

for (const accept of [false, true]) {
  test(`C2: opening another card asks first (${accept ? "accepted" : "declined"})`, async () => {
    // A card of the test's own, so it can never be the one opened below.
    const mine = { id: "c1", custom: true, t: "Mine", cat: "make", mins: 30, where: "home", needs: [], steps: [] };
    const { page, ctx } = await h.open({ seed: { v: 5, custom: [mine], current: { id: "c1", date: "2026-10-14", started: "2:00 PM" } } });
    const before = await current(page);
    let asked = 0;
    page.on("dialog", d => { asked++; accept ? d.accept() : d.dismiss(); });
    await h.tab(page, "explore");
    await page.locator("#v-explore button:visible", { hasText: "Try it today" }).locator("visible=true").and(page.locator(":enabled")).first().click();
    await h.settle(page);
    assert.equal(asked, 1);
    const after = await current(page);
    if (accept) assert.notEqual(after.id, before.id); else assert.deepStrictEqual(after, before);
    await ctx.close();
  });
}

test("C2: removing the card you started asks first", async () => {
  const card = { id: "c1", custom: true, t: "Mine", cat: "make", mins: 30, where: "home", needs: [], steps: [] };
  const { page, ctx } = await h.open({ seed: { v: 5, custom: [card], current: { id: "c1", date: "2026-10-14", started: "2:00 PM" } } });
  page.on("dialog", d => d.dismiss());
  await h.tab(page, "explore");
  await page.locator("#ideas button", { hasText: "Remove" }).click();
  await h.settle(page);
  assert.equal((await current(page)).id, "c1");
  assert.equal((await h.stored(page)).custom.length, 1);
  await ctx.close();
});

test("C3: the finish form survives other taps and a reload keeps the note", async () => {
  const { page, ctx } = await h.open();
  await h.startCard(page);
  await page.fill("#donenote", "typed but not saved");
  await page.check("#donekeep");
  await page.setInputFiles("#progressphoto", h.ROOT + "/icons/icon-192.png");
  await page.click("#ft-chips >> text=Reading");
  await h.settle(page);
  assert.equal(await page.inputValue("#donenote"), "typed but not saved");
  assert.equal(await page.isChecked("#donekeep"), true);
  assert.equal(await page.locator(".progress-photo img").count(), 1);
  await page.reload(); await h.settle(page);
  assert.equal(await page.locator(".progress-photo img").count(), 1);
  assert.equal(await page.inputValue("#donenote"), "typed but not saved");
  await ctx.close();
});

test("C3: a line being typed on the nightstand survives another book's update", async () => {
  const books = [1, 2].map(n => ({ id: "b" + n, title: "Book " + n, status: "reading", pages: 100, page: 1, lines: [] }));
  const { page, ctx } = await h.open({ seed: { v: 5, books }, hash: "#reading" });
  await page.fill("#qt-b1", "half a sentence");
  await page.fill("#pg-b2", "20");
  await page.locator("#nightstand .book").nth(1).locator("button", { hasText: "Update page" }).click();
  await h.settle(page);
  assert.equal(await page.inputValue("#qt-b1"), "half a sentence");
  await ctx.close();
});

test("C3: a failed vision save keeps what was typed", async () => {
  const url = "https://script.google.com/macros/s/fake/exec";
  const { page, ctx } = await h.open({ storage: { "wayfinder.visionlink": JSON.stringify({ url, session: "s" }), "wayfinder.vision": JSON.stringify({ boards: [{ id: "bd", name: "Room", order: 0 }], pins: [], board: "bd" }) } });
  await h.tab(page, "vision");
  await page.evaluate(() => { document.getElementById("vb-addbox").open = true; });
  await page.fill("#vb-caption", "green walls");
  await page.fill("#vb-note", "sage, not olive");
  await page.evaluate(() => document.getElementById("vb-form").requestSubmit());
  await h.settle(page); await page.waitForTimeout(500); await h.settle(page);
  assert.equal(await page.inputValue("#vb-caption"), "green walls");
  assert.equal(await page.inputValue("#vb-note"), "sage, not olive");
  await ctx.close();
});

test("C4: two open tabs both keep their entries", async () => {
  const a = await h.open();
  const b = await h.open({ context: a.ctx });
  await a.page.click("#ft-chips >> text=Reading");
  await h.settle(a.page);
  await b.page.click("#ft-chips >> text=Cooking");
  await h.settle(b.page);
  await a.page.click("#ft-chips >> text=Chores");
  await h.settle(a.page); await h.settle(b.page);
  for (const p of [a.page, b.page]) assert.deepStrictEqual((await h.stored(p)).journal.map(j => j.t).sort(), ["Chores", "Cooking", "Reading"]);
  await a.page.click("#ft-chips >> text=Cooking"); // taken off in one tab stays off
  await h.settle(a.page); await h.settle(b.page);
  await b.page.click("#ft-chips >> text=Crafting");
  await h.settle(b.page);
  assert.deepStrictEqual((await h.stored(b.page)).journal.map(j => j.t).sort(), ["Chores", "Crafting", "Reading"]);
  await a.ctx.close();
});

const breakStorage = page => page.evaluate(() => {
  const real = Storage.prototype.setItem;
  window.__fix = () => { Storage.prototype.setItem = real; };
  Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); };
});

test("C5: a failed save warns, offers a backup and never claims success", async () => {
  const { page, ctx } = await h.open();
  await breakStorage(page);
  await page.click("#ft-chips >> text=Reading");
  await h.settle(page);
  assert.equal(await page.locator("#savewarn").isVisible(), true);
  assert.doesNotMatch(await page.locator("#toast").innerText(), /^Logged/);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#savewarn button").first().click()]);
  assert.match(require("fs").readFileSync(await dl.path(), "utf8"), /"Reading"/);
  await page.evaluate(() => window.__fix());
  await page.click("#ft-chips >> text=Cooking");
  await h.settle(page);
  assert.equal(await page.locator("#savewarn").isVisible(), false);
  assert.equal((await h.stored(page)).journal.length, 2);
  await ctx.close();
});

test("R11: 2,000 journal entries survive load, a new entry, export and restore", async () => {
  const journal = Array.from({ length: 2000 }, (_, i) => ({ uid: "j" + i, id: "x" + i, t: "Entry " + i, cat: "nest", date: "2025-01-01", note: "" }));
  const a = await h.open({ seed: { v: 5, journal } });
  await a.page.click("#ft-chips >> text=Reading");
  await h.settle(a.page);
  assert.equal((await h.stored(a.page)).journal.length, 2001);
  await h.tab(a.page, "basecamp");
  const [dl] = await Promise.all([a.page.waitForEvent("download"), a.page.click("#exportBtn")]);
  const file = await dl.path();
  const b = await h.open({ hash: "#basecamp" });
  await b.page.setInputFiles("#importFile", file);
  await b.page.locator("#importConfirm button", { hasText: "Replace" }).click();
  await h.settle(b.page);
  await b.page.reload(); await h.settle(b.page);
  assert.equal((await h.stored(b.page)).journal.length, 2001);
  await a.ctx.close(); await b.ctx.close();
});
