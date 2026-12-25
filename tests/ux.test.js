// Assignment 02: navigation, onboarding and usability.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);
const PHONE = { width: 390, height: 664 };
const visibleView = page => page.evaluate(() => [...document.querySelectorAll("main > .view")].filter(v => !v.hidden).map(v => v.id).join());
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

const undo = async page => { await page.click("#toast .undo"); await h.settle(page); };
const entry = (n, over) => Object.assign({ uid: "u" + n, id: "x" + n, t: "Entry " + n, cat: "make", date: "2026-10-01", note: "" }, over);

test("U3/U4: a log entry can be edited and deleted, and undo puts it back in place", async () => {
  const { page, ctx, errors } = await h.open({ seed: { v: 5, journal: [entry(1), entry(2), entry(3)] } });
  await h.tab(page, "log");
  await page.click('[aria-label="Edit Entry 2"]');
  await page.fill("#e-title", "Renamed"); await page.fill("#e-date", "2026-10-05"); await page.fill("#e-note", "better");
  await h.tab(page, "today"); await h.tab(page, "log"); // nothing typed is lost by looking away
  assert.equal(await page.inputValue("#e-title"), "Renamed");
  await page.click(".entry-edit [type=submit]"); await h.settle(page);
  let j = (await h.stored(page)).journal;
  assert.deepStrictEqual([j[1].t, j[1].date, j[1].note], ["Renamed", "2026-10-05", "better"]);
  assert.match(await page.locator("#logbody .jrow").first().innerText(), /Renamed/, "newest day first");
  await page.click('[aria-label="Edit Renamed"]'); await page.click(".entry-edit .danger"); await h.settle(page);
  assert.equal((await h.stored(page)).journal.length, 2);
  await undo(page);
  assert.deepStrictEqual((await h.stored(page)).journal.map(x => x.uid), ["u1", "u2", "u3"]);
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U5: every entry can be reached, by scrolling on or by searching", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5, journal: Array.from({ length: 190 }, (_, n) => entry(n, { t: n === 180 ? "Larch needle" : "Entry " + n })) } });
  await h.tab(page, "log");
  assert.equal(await page.locator("#logbody .jrow").count(), 40);
  await page.click("#logmore"); await page.click("#logmore");
  assert.equal(await page.locator("#logbody .jrow").count(), 190);
  await page.fill("#logsearch", "larch");
  assert.equal(await page.locator("#logbody .jrow").count(), 1);
  await ctx.close();
});

test("U3: books can be edited and removed wherever they are", async () => {
  const books = [{ id: "r", title: "Now", status: "reading", lines: [] }, { id: "w", title: "Later", status: "want", lines: [] }, { id: "d", title: "Done", status: "done", finished: "2026-09-01", lines: [] }];
  const { page, ctx, errors } = await h.open({ seed: { v: 5, books } });
  await h.tab(page, "reading");
  for (const [title, open] of [["Now"], ["Later"], ["Done", true]]) {
    if (open) await page.click('#bookshelf [aria-label="Done"]');
    await page.click(`[aria-label="Edit ${title}"]`);
    await page.fill("#be-title", title + " 2"); await page.press("#be-title", "Enter"); await h.settle(page);
    assert.ok((await h.stored(page)).books.some(b => b.title === title + " 2"), title);
    await page.click(`[aria-label="Remove ${title} 2"]`); await h.settle(page);
    assert.equal((await h.stored(page)).books.length, 2, title);
    await undo(page);
    assert.equal((await h.stored(page)).books.length, 3, title);
  }
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U3/U4: your own cards can be edited, removed and brought back; other removals undo too", async () => {
  const card = { id: "c1", custom: true, t: "Mine", cat: "make", mins: 45, where: "home", needs: ["paper"], steps: ["one"] };
  const { page, ctx, errors } = await h.open({ seed: { v: 5, custom: [card], vault: [{ id: "v1", kind: "note", text: "rust", date: "2026-10-01" }], customPlaces: [{ id: "p1", custom: true, name: "Bench", kind: "park", seasons: ["any"] }] } });
  await h.tab(page, "basecamp");
  await page.locator("#customList button", { hasText: "Edit" }).click();
  assert.equal(await page.inputValue("#a-min"), "45");
  await page.fill("#a-title", "Mine, better"); await page.click("#a-save"); await h.settle(page);
  let s = await h.stored(page);
  assert.deepStrictEqual([s.custom.length, s.custom[0].id, s.custom[0].t, s.custom[0].mins, s.custom[0].needs], [1, "c1", "Mine, better", 45, ["paper"]]);
  await page.locator("#customList button", { hasText: "Remove" }).click(); await h.settle(page);
  assert.equal((await h.stored(page)).custom.length, 0);
  await undo(page);
  assert.equal((await h.stored(page)).custom.length, 1);
  await h.tab(page, "studio");
  await page.locator("#vault button", { hasText: "Remove" }).click(); await undo(page);
  await h.tab(page, "explore"); await page.locator("#exnav button", { hasText: "Field Guide" }).click();
  await page.locator("#placefilter button", { hasText: "All" }).click();
  await page.locator("#places button", { hasText: "Remove" }).click(); await undo(page);
  s = await h.stored(page);
  assert.deepStrictEqual([s.vault.length, s.customPlaces.length], [1, 1]);
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

const card = { id: "c1", custom: true, t: "Mine", cat: "make", mins: 30, where: "home", needs: [], steps: [] };
const old = () => ({ v: 5, custom: [card], current: { id: "c1", date: "2026-10-12", started: "3:00 PM" } });

test("U6: a card started on an earlier day asks whether you finished, and 'yes' logs it on that day", async () => {
  const { page, ctx, errors } = await h.open({ seed: old() });
  assert.match(await page.locator("#card").innerText(), /Did you finish this\?[\s\S]*Monday, Oct 12 at 3:00 PM/);
  await page.locator("#card button", { hasText: "Yes, log it" }).click();
  await page.fill("#donenote", "done on Monday");
  await page.locator("#card button", { hasText: "Done, log it" }).click(); await h.settle(page);
  const s = await h.stored(page);
  assert.deepStrictEqual([s.journal[0].date, s.journal[0].note], ["2026-10-12", "done on Monday"]);
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U6: 'not yet' keeps it and remembers when it began; 'set it aside' offers something else", async () => {
  let { page, ctx } = await h.open({ seed: old() });
  await page.locator("#card button", { hasText: "Not yet" }).click();
  assert.match(await page.locator("#card .status").innerText(), /Started Monday at 3:00 PM/);
  assert.equal((await h.stored(page)).current.id, "c1");
  await page.reload(); await h.settle(page);
  assert.doesNotMatch(await page.locator("#card").innerText(), /Did you finish/, "not asked again the same day");
  await ctx.close();
  ({ page, ctx } = await h.open({ seed: old() }));
  await page.locator("#card button", { hasText: "Set it aside" }).click(); await h.settle(page);
  const s = await h.stored(page);
  assert.notEqual(s.current.id, "c1"); assert.equal(s.journal.length, 0); assert.equal(s.custom.length, 1);
  await ctx.close();
});

test("U2: a new visitor answers three questions and gets a card that fits them", async () => {
  const { page, ctx, errors } = await h.open({ fresh: true, viewport: PHONE });
  assert.equal(await page.isVisible("#card"), false);
  assert.equal(await page.locator('#setup [aria-pressed="true"]').count(), 0, "nothing is assumed");
  await page.locator("#setup button", { hasText: "Sketchbook" }).click();
  await page.click("#setup-next");
  await page.locator("#setup-time button", { hasText: "30 min" }).click(); await page.selectOption("#setup-start", "16");
  await page.click("#setup-next");
  await page.locator("#setup button", { hasText: "Make" }).click();
  await page.click("#setup-next"); await h.settle(page);
  const s = await h.stored(page);
  assert.deepStrictEqual([s.setup, s.shelf, s.time, s.prefs.start, s.likes], ["", ["sketch"], 30, 16, ["make"]]);
  assert.equal(await page.isVisible("#card h2"), true);
  const needs = await page.evaluate(() => findIdea(state.current.id).needs);
  assert.ok(needs.every(n => n === "sketch"), needs.join());
  await page.reload(); await h.settle(page);
  assert.equal(await page.isVisible("#setup"), false, "asked once");
  await h.tab(page, "basecamp"); await page.click("#setup-again"); await h.settle(page);
  assert.equal(await page.locator('#setup [aria-pressed="true"]').count(), 1, "starts from what's saved");
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U2: it can be skipped, survives being left half done, and never appears over existing data", async () => {
  let { page, ctx } = await h.open({ fresh: true });
  await page.reload(); await h.settle(page);
  assert.equal(await page.isVisible("#setup"), true, "still waiting after a reload");
  await page.click("#setup-skip"); await h.settle(page);
  const s = await h.stored(page);
  assert.equal(s.setup, ""); assert.ok(s.shelf.length > 5); assert.equal(await page.isVisible("#card h2"), true);
  await ctx.close();
  for (const name of ["first-release", "deployed-bc5135a", "redesign-455d1cf", "current-94fa7ef"]) {
    const fx = require(`./fixtures/${name}.json`);
    ({ page, ctx } = await h.open({ raw: JSON.stringify(fx.data || fx) }));
    assert.equal(await page.isVisible("#setup"), false, name);
    await ctx.close();
  }
});

const small = page => page.evaluate(() => [...document.querySelectorAll("button, .btn, summary, select, input:not([type=checkbox]):not([type=file]), textarea, nav a, a.gear")]
  .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest("[hidden]") && !e.matches(".sr-only, .spine") && getComputedStyle(e).visibility !== "hidden" && r.height < 43.5; })
  .map(e => (e.id || e.className || e.tagName) + " " + Math.round(e.getBoundingClientRect().height)));

test("U11: touch targets are at least 44px on every screen", async () => {
  const seed = { v: 5, journal: [entry(1)], books: [{ id: "r", title: "Now", status: "reading", lines: [] }, { id: "w", title: "Later", status: "want", lines: [] }],
    custom: [card], vault: [{ id: "v1", kind: "note", text: "rust", date: "2026-10-01" }] };
  const { page, ctx } = await h.open({ viewport: PHONE, seed });
  for (const view of ["today", "explore", "studio", "reading", "vision", "log", "basecamp"]) {
    await h.tab(page, view);
    assert.deepStrictEqual(await small(page), [], view);
  }
  await ctx.close();
});

test("U11: landmarks, keyboard focus after actions, scene facts, landscape", async () => {
  const { page, ctx, errors } = await h.open({ query: "?debug=1&pet=cat" });
  assert.deepStrictEqual(await page.evaluate(() => ["header", "nav", "main", "footer"].map(t => document.querySelectorAll("body " + t).length >= 1)), [true, true, true, true]);
  const focused = () => page.evaluate(() => { const a = document.activeElement; return a === document.body ? "body" : a.tagName + "." + a.className; });
  await page.locator("#card button", { hasText: "I'm doing this" }).press("Enter");
  assert.match(await focused(), /status/);
  await page.locator("#card button", { hasText: "Not finished" }).press("Enter");
  assert.match(await focused(), /^H2/);
  await page.locator("#card button", { hasText: "Not this one" }).press("Enter"); await h.settle(page);
  assert.match(await focused(), /^H[23]/);
  assert.match(await page.textContent("#announce"), /Today's card: /);
  await page.locator("#moonfact").press("Enter");
  assert.match(await page.textContent("#toast"), /moon/i);
  await page.locator("#petfact").press("Enter");
  assert.match(await page.textContent("#toast"), /cat|blink/i);
  await page.setViewportSize({ width: 844, height: 390 }); await h.settle(page);
  assert.ok(await page.evaluate(() => document.getElementById("hero").offsetHeight) <= 130);
  assert.equal(JSON.parse(require("fs").readFileSync(h.ROOT + "/manifest.webmanifest")).orientation, "any");
  assert.deepStrictEqual(errors.filter(e => !/ERR_|Service/.test(e)), []);
  await ctx.close();
});

test("U9: nothing sends you to a feature this site doesn't have", async () => {
  const { page, ctx } = await h.open();
  await h.tab(page, "reading"); await page.click("#findGo"); await h.settle(page);
  assert.doesNotMatch(await page.textContent("#findStatus"), /Claude/);
  await ctx.close();
});
