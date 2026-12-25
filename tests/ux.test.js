// Assignment 02: navigation, onboarding and usability.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);
const PHONE = { width: 390, height: 664 };
const visibleView = page => page.evaluate(() => [...document.querySelectorAll(".wrap > .view")].filter(v => !v.hidden).map(v => v.id).join());
const current = page => page.evaluate(() => [...document.querySelectorAll('[aria-current="page"]')].map(a => a.dataset.v || a.id).join());

test("U7: four tabs and a gear, and every old link still opens its section", async () => {
  const { page, ctx, errors } = await h.open({ viewport: PHONE });
  assert.equal(await page.locator("nav.tabs a").count(), 4);
  for (const [hash, view, tab] of [["studio", "v-studio", "make"], ["reading", "v-reading", "make"], ["vision", "v-vision", "make"], ["journal", "v-log", "log"],
    ["supplies", "v-basecamp", "gear"], ["basecamp", "v-basecamp", "gear"], ["settings", "v-basecamp", "gear"], ["explore", "v-explore", "explore"], ["today", "v-today", "today"]]) {
    await h.tab(page, hash);
    assert.equal(await visibleView(page), view, hash);
    assert.equal(await current(page), tab, hash);
  }
  await h.tab(page, "reading"); await h.tab(page, "today"); await h.tab(page, "make");
  assert.equal(await visibleView(page), "v-reading", "the tab reopens where you were");
  await page.locator("#makenav button", { hasText: "Studio" }).click(); await h.settle(page);
  assert.equal(await visibleView(page), "v-studio");
  await page.click("#gear"); await h.settle(page);
  assert.equal(await visibleView(page), "v-basecamp");
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U1: the start button is on screen without scrolling on a small phone", async () => {
  for (const seed of [{ v: 5 }, { v: 5, custom: [{ id: "c1", custom: true, t: "A long title that will certainly wrap onto a second line of the card", cat: "make", mins: 30, where: "home", needs: [], steps: [] }], current: { id: "c1", date: "2026-10-14", started: null, chosen: true } }]) {
    const { page, ctx } = await h.open({ viewport: PHONE, seed });
    const { button, bar } = await page.evaluate(() => ({ button: [...document.querySelectorAll("#card button")].find(b => b.textContent === "I'm doing this").getBoundingClientRect().bottom, bar: document.querySelector("nav.tabs").getBoundingClientRect().top }));
    assert.ok(button <= bar, `button ${button}, tab bar ${bar}`);
    await ctx.close();
  }
});

test("U10: saying you have 20 minutes is one tap, the rest opens with More", async () => {
  const { page, ctx } = await h.open({ viewport: PHONE });
  assert.equal(await page.isVisible("#f-time"), true);
  assert.equal(await page.isVisible("#f-mood"), false);
  await page.locator("#f-time button", { hasText: "20 min" }).click(); await h.settle(page);
  assert.equal((await h.stored(page)).time, 20);
  await page.click("#fsum");
  assert.equal(await page.isVisible("#f-mood"), true);
  await ctx.close();
});

test("U8: empty saved-step panels stay out of the way", async () => {
  const { page, ctx } = await h.open();
  assert.equal(await page.locator("#next-step-today *").count(), 0);
  await h.tab(page, "reading");
  assert.equal(await page.locator("#next-step-reading .panel").count(), 0);
  await page.click("#next-step-reading .add-step");
  assert.equal(await page.locator("#next-step-reading form").count(), 1);
  await page.locator("#next-step-reading button", { hasText: "Cancel" }).click();
  assert.equal(await page.locator("#next-step-reading .add-step").count(), 1);
  await ctx.close();
});
