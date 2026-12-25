// Quick ideas, a year ago, the wall of things made, and the seasonal additions.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);
const clean = errors => assert.deepStrictEqual(errors.filter(e => !/Service Worker|ERR_/.test(e)), []);
const PHONE = { width: 390, height: 664 };
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpUOgAAAABJRU5ErkJggg==", "base64");
const entry = (n, over) => Object.assign({ uid: "u" + n, id: "x" + n, t: "Entry " + n, cat: "make", date: "2026-10-10", note: "" }, over);

test("an idea can be saved in two taps from any screen, and is kept if you close the box", async () => {
  const { page, ctx, errors } = await h.open({ viewport: PHONE });
  await h.tab(page, "explore");
  await page.click("#quickadd");
  await page.fill("#q-title", "Try a granny square");
  await page.click("#q-cancel"); await page.click("#quickadd");
  assert.equal(await page.inputValue("#q-title"), "Try a granny square");
  await page.press("#q-title", "Enter"); await h.settle(page);
  const c = (await h.stored(page)).custom[0];
  assert.deepStrictEqual([c.t, c.cat, c.mins, c.where, c.needs], ["Try a granny square", "make", 30, "home", []]);
  assert.equal(await page.isVisible("#quick"), false);
  assert.ok(await page.evaluate(id => eligible().some(i => i.id === id), c.id), "can be dealt");
  clean(errors);
  await ctx.close();
});

test("the home-screen shortcut opens straight to the box", async () => {
  const { page, ctx, errors } = await h.open({ hash: "#add" });
  assert.equal(await page.isVisible("#q-title"), true);
  assert.equal(await page.evaluate(() => location.hash), "#today");
  clean(errors);
  await ctx.close();
});

test("something from this week in an earlier year shows on Today, and nothing else does", async () => {
  const journal = [entry(1, { t: "Last year's tote", date: "2025-10-16" }), entry(2, { t: "Last month", date: "2026-09-14" }), entry(3, { t: "Far off", date: "2025-11-20" })];
  const { page, ctx } = await h.open({ seed: { v: 5, journal } });
  assert.match(await page.locator("#yearago").innerText(), /this time last year[\s\S]*Last year's tote/i);
  await page.clock.setSystemTime(new Date("2026-06-01T12:00:00-07:00"));
  await page.reload(); await h.settle(page);
  assert.equal(await page.locator("#yearago").count(), 0);
  await ctx.close();
});

test("the wall shows what was made by season, and takes a photo afterwards", async () => {
  const journal = [entry(1, { t: "Tote", date: "2026-12-05" }), entry(2, { t: "Spring patch", date: "2026-04-02" }), entry(3, { t: "A walk", cat: "wander" }), entry(4, { t: "Gamed", cat: "play", free: true })];
  const { page, ctx, errors } = await h.open({ viewport: PHONE, seed: { v: 5, journal, ui: { log: "wall" } } });
  await h.tab(page, "log");
  assert.deepStrictEqual(await page.locator(".wall-season h3").allInnerTexts(), ["Winter 2026–27", "Spring 2026"]);
  assert.equal(await page.locator(".walltile").count(), 2);
  await page.setInputFiles('[aria-label="Add a photo of Tote"]', { name: "p.png", mimeType: "image/png", buffer: png });
  await h.settle(page);
  await page.locator(".walltile img").waitFor();
  assert.ok((await h.stored(page)).journal[0].photo);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  clean(errors);
  await ctx.close();
});

test("new winter and spring cards are offered in their season only", async () => {
  for (const [time, mine, other] of [["2027-01-12T17:00:00-08:00", /^wn/, /^sp\d/], ["2027-04-12T17:00:00-07:00", /^sp\d/, /^wn/]]) {
    const { page, ctx } = await h.open({ time, seed: { v: 5, time: 180, timeDay: time.slice(0, 10) } });
    const ids = await page.evaluate(() => eligible().map(i => i.id));
    assert.ok(ids.filter(i => mine.test(i)).length >= 5, ids.join());
    assert.ok(!ids.some(i => other.test(i)));
    await ctx.close();
  }
});

test("ideas of every kind are in one list, and nothing saved earlier is lost", async () => {
  const seed = { v: 5, custom: [{ id: "c1", custom: true, t: "My card", cat: "make", mins: 30, where: "home", needs: [], steps: [] }],
    curiosities: [{ id: "q1", text: "try pottery", added: "2026-10-01" }], vault: [{ id: "v1", kind: "note", text: "rust and sage", date: "2026-10-01" }],
    journal: [entry(1, { t: "A quiet walk", cat: "wander", kept: true })], ui: { log: "box" },
    nextSteps: { studio: { title: "Finish the tote", step: "Press it", mins: 30, where: "home", energy: "low", date: "" } } };
  const { page, ctx, errors } = await h.open({ viewport: PHONE, seed });
  await h.tab(page, "explore");
  const list = await page.locator("#ideas").innerText();
  for (const t of ["My card", "try pottery", "rust and sage"]) assert.ok(list.includes(t), t);
  await h.tab(page, "studio");
  assert.match(await page.locator("#next-step-studio").innerText(), /Finish the tote/);
  assert.equal(await page.locator(".add-step").count(), 0);
  await h.tab(page, "log");
  assert.match(await page.locator("#logbody").innerText(), /A quiet walk/);
  clean(errors);
  await ctx.close();
});

test("Settings opens as a short list, and a section unfolds when tapped", async () => {
  const { page, ctx, errors } = await h.open({ viewport: PHONE, hash: "#basecamp", folded: true });
  assert.equal(await page.isVisible("#exportBtn"), false);
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  assert.ok(screens < 3, String(screens));
  await page.getByRole("button", { name: "Backup", exact: true }).click();
  assert.equal(await page.isVisible("#exportBtn"), true);
  assert.equal(await page.getByRole("button", { name: "Backup", exact: true }).getAttribute("aria-expanded"), "true");
  clean(errors);
  await ctx.close();
});

test("finishing is one tap, with note and photo tucked away until wanted", async () => {
  const { page, ctx, errors } = await h.open({ viewport: PHONE });
  await page.click("#card >> text=I'm doing this");
  assert.equal(await page.isVisible("#donenote"), false);
  assert.equal(await page.locator('#card input[type="file"]').count(), 1);
  await page.locator("#card button", { hasText: /^Done$/ }).click(); await h.settle(page);
  assert.equal((await h.stored(page)).journal.length, 1);
  clean(errors);
  await ctx.close();
});

test("with no usual time set, evenings start small and mornings start long", async () => {
  const { page, ctx } = await h.open({ time: "2026-10-14T18:30:00-07:00" });
  assert.equal((await h.stored(page)).time, 30);
  await page.clock.setSystemTime(new Date("2026-10-15T09:00:00-07:00"));
  await page.reload(); await h.settle(page);
  assert.equal((await h.stored(page)).time, 180);
  await ctx.close();
  const short = await h.open({ time: "2026-10-14T18:30:00-07:00", seed: { v: 5, time: 10 } });
  assert.equal((await h.stored(short.page)).time, 10, "a shorter choice is left alone");
  await short.ctx.close();
});

test("a photo still saving when you tap Done or Finish another day is not lost", async () => {
  for (const [button, where] of [[/^Done$/, "journal"], [/^Finish another day$/, "unfinished"]]) {
    const { page, ctx, errors } = await h.open({ viewport: PHONE });
    await h.startCard(page);
    // A big camera photo on a slow phone.
    await page.evaluate(() => { const put = photos.put; photos.put = async (...a) => { await new Promise(r => setTimeout(r, 800)); return put(...a); }; });
    await page.setInputFiles("#progressphoto", { name: "p.png", mimeType: "image/png", buffer: png });
    await page.locator("#card button", { hasText: button }).click();
    for (let n = 0; n < 20; n++) { await page.clock.runFor(200); await page.waitForTimeout(50); }
    assert.ok((await h.stored(page))[where][0].photo, where);
    clean(errors);
    await ctx.close();
  }
});
