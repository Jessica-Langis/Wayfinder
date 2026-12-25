// Content preservation and a walk through every feature area.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers"), was = require("./fixtures/content-94fa7ef.json");
test.before(h.start); test.after(h.stop);

const clean = errors => assert.deepStrictEqual(errors.filter(e => !/Service Worker|ERR_/.test(e)), []);

test("every card, trail, place and built-in book is still there", async () => {
  const { page, ctx } = await h.open();
  const now = await page.evaluate("({cards:DECK.map(c=>c.id),trails:TRAILS.map(t=>[t.id,t.stages.length]),places:PLACES.map(p=>p.id),books:LOCAL_BOOKS.map(b=>b[0])})");
  // Cards can be added, but none may disappear or change place: ratings and history point at these ids.
  assert.deepStrictEqual(now.cards.filter(id => was.cards.includes(id)), was.cards);
  assert.equal(new Set(now.cards).size, now.cards.length, "ids are unique");
  assert.deepStrictEqual({ ...now, cards: 0 }, { ...was, cards: 0 });
  await ctx.close();
});

test("studio, reading, explore, postcards and custom categories work", async () => {
  const seed = { v: 5, journal: [{ uid: "j", id: "eve-read", t: "Read", cat: "read", date: "2026-09-10", note: "n" }], books: [{ id: "b", title: "Done one", status: "done", finished: "2026-09-02", lines: [{ text: "a line" }] }], birthday: "10-14" };
  const { page, ctx, errors } = await h.open({ seed });
  await h.tab(page, "studio");
  await page.locator("#sparkform [type=submit]").click(); await h.settle(page);
  await page.locator("#studionav button", { hasText: "Blank slate" }).click(); await page.click("#slate-new");
  await page.locator("#studionav button", { hasText: "Remix" }).click();
  await page.click("#quickadd"); await page.fill("#q-title", "rust and sage"); await page.press("#q-title", "Enter");
  await h.tab(page, "reading");
  await page.click("#findGo"); await h.settle(page);
  assert.match(await page.locator("#v-reading").innerText(), /Interested/);
  await h.tab(page, "explore");
  for (const name of ["Skill Trails", "Field Guide"]) { await page.locator("#exnav button", { hasText: name }).click(); await h.settle(page, 200); }
  await h.tab(page, "log");
  await page.locator("#lognav button", { hasText: "Postcards" }).click(); await h.settle(page);
  await page.click("#rc-prev"); await h.settle(page);
  assert.match(await page.getAttribute("#rc-card", "src"), /^(data|blob):/);
  await h.tab(page, "basecamp");
  await page.evaluate(() => { for (const d of document.querySelectorAll("#v-basecamp details")) d.open = true; });
  await page.fill("#cc-name", "Gardening"); await page.locator("#cc-form [type=submit]").click();
  assert.equal((await h.stored(page)).customCats[0].label, "Gardening");
  await h.tab(page, "today");
  await page.click("#hero", { position: { x: 900, y: 60 } });
  clean(errors);
  assert.equal((await h.stored(page)).custom.length, 1);
  await ctx.close();
});

test("vision board shows cached boards and saves through the script", async () => {
  const url = "https://script.google.com/macros/s/fake/exec";
  const { page, ctx, errors } = await h.open({ storage: { "wayfinder.visionlink": JSON.stringify({ url, session: "s" }) } });
  const boards = [{ id: "bd", name: "Room", order: 0 }], pins = [];
  await ctx.route("https://script.google.com/**", async route => {
    const body = JSON.parse(route.request().postData() || "{}");
    if (body.action === "savePin") pins.push(body.pin);
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, boards, pins }) });
  });
  await h.tab(page, "vision"); await page.waitForTimeout(500); await h.settle(page);
  await page.evaluate(() => { document.getElementById("vb-addbox").open = true; });
  await page.fill("#vb-caption", "green walls");
  await page.evaluate(() => document.getElementById("vb-form").requestSubmit());
  await page.waitForTimeout(500); await h.settle(page);
  assert.equal(pins.length, 1);
  assert.match(await page.locator("#v-vision").innerText(), /green walls/);
  assert.equal(await page.inputValue("#vb-caption"), "", "form clears after a successful save");
  clean(errors);
  await ctx.close();
});

const LOOKS = ["season=cabin&hour=12", "season=spring&hour=6", "season=lake&hour=19", "season=fall&hour=23", "weather=rain", "weather=snow", "weather=storm", "weather=fog", "holiday=christmas", "holiday=halloween", "pet=cat", "pet=dog", "pet=fox", "moon=0.5", "scene=all"];
test("the cabin draws under every season, hour, weather, holiday and pet", async () => {
  for (const q of LOOKS) {
    const { page, ctx, errors } = await h.open({ query: "?debug=1&" + q });
    const painted = await page.evaluate(() => { const c = document.getElementById("scene"); return c.width > 0 && c.getContext("2d").getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] > 0; });
    assert.ok(painted, q);
    clean(errors);
    await ctx.close();
  }
});

test("tapping the cabin still answers, and the phone view still drags", async () => {
  const { page, ctx, errors } = await h.open({ query: "?debug=1&pet=cat&hour=13" });
  const tapped = await page.evaluate(() => {
    const at = (x, y) => { const r = document.getElementById("scene").getBoundingClientRect(); sceneTap({ clientX: r.left + x, clientY: r.top + y }); };
    return ["fire", "pet"].map(id => { const t = scene.hot.find(t => t.id === id); if (t) at(t.x, t.y); return !!t && id in scene.fx; })
      .concat((at(scene.cab.gx + scene.cab.gw / 2, scene.cab.gy + scene.cab.gh / 3), scene.bursts.some(b => b.kind === "birds" || b.kind === "pulse")));
  });
  assert.deepStrictEqual(tapped, [true, true, true]);
  clean(errors);
  await ctx.close();
  const phone = await h.open({ viewport: { width: 390, height: 800 } });
  await phone.page.waitForTimeout(300);
  const range = await phone.page.evaluate(() => scene.cab.range);
  if (range) {
    const before = await phone.page.evaluate(() => scene.cab.x0);
    await phone.page.mouse.move(300, 250); await phone.page.mouse.down(); await phone.page.mouse.move(80, 252, { steps: 6 }); await phone.page.mouse.up();
    assert.notEqual(await phone.page.evaluate(() => scene.cab.x0), before);
  }
  clean(phone.errors);
  await phone.ctx.close();
});

test("R10: the scene idles slowly, speeds up for a tap, and stops off screen", async () => {
  const { page, ctx } = await h.open({ time: null, query: "?debug=1&hour=13" });
  await page.waitForFunction(() => CX.ready);
  await page.evaluate(() => { window.frames_ = 0; const paint = paintScene; paintScene = t => { window.frames_++; paint(t); }; });
  const frames = async () => { await page.evaluate(() => { frames_ = 0; }); await page.waitForTimeout(1000); return page.evaluate(() => frames_); };
  const idle = await frames();
  assert.ok(idle >= 4 && idle <= 10, "idle " + idle);
  await page.evaluate(() => addBurst("spark", 100, 100));
  assert.ok(await frames() > idle + 3, "a reaction animates faster");
  await page.evaluate(() => { document.body.style.minHeight = "4000px"; scrollTo(0, 2000); });
  await page.waitForTimeout(300);
  assert.equal(await frames(), 0, "off screen");
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  assert.ok(await frames() >= 4, "resumes");
  await ctx.close();
});
