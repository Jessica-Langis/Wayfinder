// What already worked before Assignment 01 and must keep working.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const TABS = ["today", "explore", "studio", "reading", "vision", "log", "basecamp"];

test("every tab renders without errors", async () => {
  const { page, errors, ctx } = await h.open();
  for (const t of TABS) {
    await h.tab(page, t);
    assert.ok((await page.locator("#v-" + t).innerText()).length > 20, t);
  }
  assert.deepStrictEqual(errors.filter(e => !/Service Worker/.test(e)), []);
  await ctx.close();
});

test("start, note and log a card", async () => {
  const { page, ctx } = await h.open();
  const id = (await h.stored(page)).current.id;
  await h.startCard(page);
  await page.fill("#donenote", "went well");
  await page.click("#card >> text=Done, log it");
  await h.settle(page);
  const s = await h.stored(page);
  assert.equal(s.journal[0].id, id);
  assert.equal(s.journal[0].note, "went well");
  await ctx.close();
});

test("add a custom card, a book and a free-time entry", async () => {
  const { page, ctx } = await h.open({ hash: "#basecamp" });
  await page.evaluate(() => {
    const set = (i, v) => { document.getElementById(i).value = v; };
    set("a-title", "Mine"); set("a-min", "30"); document.getElementById("addform").requestSubmit();
    set("b-title", "A book"); document.getElementById("bookform").requestSubmit();
  });
  await h.tab(page, "today");
  await page.click("#ft-chips >> text=Reading");
  await h.settle(page);
  const s = await h.stored(page);
  assert.equal(s.custom[0].t, "Mine");
  assert.equal(s.books[0].title, "A book");
  assert.equal(s.journal[0].t, "Reading");
  await ctx.close();
});

test("backup file restores on a clean profile", async () => {
  const seed = { v: 5, journal: [{ uid: "j1", id: "x", t: "Seeded walk", cat: "wander", date: "2026-10-01", note: "n", kept: true }], books: [{ id: "b1", title: "Seeded", status: "want" }] };
  const a = await h.open({ seed, hash: "#basecamp" });
  const [dl] = await Promise.all([a.page.waitForEvent("download"), a.page.click("#exportBtn")]);
  const file = await dl.path();
  const b = await h.open({ hash: "#basecamp" });
  await b.page.setInputFiles("#importFile", file);
  await b.page.locator("#importConfirm button", { hasText: "Replace" }).click();
  await h.settle(b.page);
  const s = await h.stored(b.page);
  assert.equal(s.journal[0].t, "Seeded walk");
  assert.equal(s.books[0].title, "Seeded");
  await a.ctx.close(); await b.ctx.close();
});

test("works offline after the first visit", async () => {
  const { page, ctx } = await h.open({ sw: true, time: null });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("#card h2");
  await ctx.close();
});
