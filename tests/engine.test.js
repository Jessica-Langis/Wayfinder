// Recommendation rules, learning, resume, free time and weather. Clock and weather are mocked.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const clean = errors => assert.deepStrictEqual(errors.filter(e => !/Service Worker|ERR_/.test(e)), []);
// waitForFunction polls on animation frames, which the mocked clock holds still; poll from here instead.
async function until(page, fn) {
  // Small steps of the mocked clock, so the app's own 10-second fetch timeout doesn't fire while a busy machine catches up.
  for (let n = 0; n < 150; n++) { if (await page.evaluate(fn)) return; await page.clock.runFor(20); await page.waitForTimeout(100); }
  assert.fail("never happened: " + fn);
}
const card = (id, over) => Object.assign({ id, custom: true, t: "Card " + id, cat: "make", mins: 30, where: "home", needs: [], steps: ["one", "two"] }, over);
const entry = (n, over) => Object.assign({ uid: "u" + n, id: "x" + n, t: "Entry " + n, cat: "make", date: "2026-10-10", note: "" }, over);
// Many draws with a fixed random sequence, without saving: what comes up, by card and category.
const sample = (page, n = 600) => page.evaluate(n => {
  let seed = 12345; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // The card dealt at load is random, so start the sample from a clean history.
  const cards = {}, cats = {}, before = state.current, history = state.todayHistory;
  state.current = null; state.todayHistory = [];
  for (let k = 0; k < n; k++) { draw(); const i = state.current && findIdea(state.current.id); if (i) { cards[i.id] = (cards[i.id] || 0) + 1; cats[i.cat] = (cats[i.cat] || 0) + 1; } }
  Math.random = real; state.current = before; state.todayHistory = history;
  return { cards, cats, n };
}, n);
const eligibleCards = page => page.evaluate(() => eligible().map(i => ({ id: i.id, cat: i.cat, mins: i.mins, where: i.where, needs: i.needs, evening: !!i.evening })));

test("hard rules hold in every season, time of day and weather: supplies, time, place and daylight", async () => {
  for (const time of ["2026-01-12T09:00:00-08:00", "2026-04-15T13:00:00-07:00", "2026-07-15T19:30:00-07:00", "2026-10-14T16:30:00-07:00"]) {
    for (const weather of ["clear", "rain"]) {
      const { page, ctx, errors } = await h.open({ time, query: "?debug=1&weather=" + weather, seed: { v: 5, shelf: ["paper", "sketch"], time: 30 } });
      const pool = await eligibleCards(page);
      assert.ok(pool.length, time);
      assert.ok(pool.every(i => i.mins <= 30 && i.needs.every(n => ["paper", "sketch"].includes(n))), time);
      if (weather === "rain") assert.ok(pool.every(i => i.where !== "out"), time);
      clean(errors);
      await ctx.close();
    }
  }
});

test("time of day never sets mood or energy", async () => {
  for (const time of ["2026-10-14T08:00:00-07:00", "2026-10-14T21:00:00-07:00"]) {
    const { page, ctx } = await h.open({ time });
    assert.deepStrictEqual(await page.evaluate(() => [state.mood, energyNow()]), ["any", ""]);
    await ctx.close();
  }
});

test("learning: enjoyed categories come up more, disliked less, nothing disappears, and reset forgets it", async () => {
  const plain = await h.open({ seed: { v: 5 } });
  const before = await sample(plain.page);
  await plain.ctx.close();
  const journal = Array.from({ length: 12 }, (_, n) => entry(n, { cat: "learn", feel: "again" }))
    .concat(Array.from({ length: 4 }, (_, n) => entry(20 + n, { cat: "nest", feel: "nope", date: "2026-09-01" })));
  const { page, ctx } = await h.open({ seed: { v: 5, journal } });
  const after = await sample(page), share = (r, c) => (r.cats[c] || 0) / r.n;
  assert.ok(share(after, "learn") > share(before, "learn") * 1.3, JSON.stringify([before.cats, after.cats]));
  assert.ok(share(after, "nest") < share(before, "nest"));
  assert.ok(Object.keys(after.cats).length >= 6, "variety kept");
  assert.ok(Math.max(...Object.values(after.cats)) / after.n <= 0.52, "no category takes over");
  await h.tab(page, "basecamp");
  await page.click("#forget-learned"); await h.settle(page);
  const s = await h.stored(page);
  assert.equal(s.journal.length, 16, "history untouched");
  assert.deepStrictEqual(await page.evaluate(() => learnedScores()), {});
  await page.click("#toast .undo"); await h.settle(page);
  assert.ok(Object.keys(await page.evaluate(() => learnedScores())).length);
  await ctx.close();
});

test("old habits fade, so preferences can change", async () => {
  const journal = Array.from({ length: 8 }, (_, n) => entry(n, { cat: "play", date: "2026-02-01" })).concat([entry(30, { cat: "cook" })]);
  const { page, ctx } = await h.open({ seed: { v: 5, journal } });
  const s = await page.evaluate(() => learnedScores());
  assert.ok(s.cook > s.play, JSON.stringify(s));
  await ctx.close();
});

test("'Not for me' is absolute; repeated skips only lower the odds for a while", async () => {
  const skips = Array.from({ length: 6 }, (_, n) => ({ id: "p2", date: "2026-10-0" + (n + 5), passed: true }));
  const { page, ctx } = await h.open({ seed: { v: 5, ratings: { p1: "nope" }, todayHistory: skips, shelf: ["sketch"] } });
  const ids = (await eligibleCards(page)).map(i => i.id);
  assert.ok(!ids.includes("p1"));
  assert.ok(ids.includes("p2"), "skipped is not banned");
  const f = await page.evaluate(() => Object.fromEntries(scoreFactors(findIdea("p2"))));
  assert.equal(f.skippedCard, 0.6); assert.ok(f.skippedKind >= 0.8);
  await page.clock.setSystemTime(new Date("2026-11-20T14:00:00-08:00"));
  assert.equal(await page.evaluate(() => scoreFactors(findIdea("p2")).some(x => x[0].startsWith("skipped"))), false);
  await ctx.close();
});

test("near-identical cards rest together", async () => {
  const { page, ctx } = await h.open({ time: "2026-07-15T13:00:00-07:00", seed: { v: 5, shelf: ["sup", "car"], journal: [entry(1, { id: "wu1", cat: "wander", date: "2026-07-13" })] } });
  assert.ok(!(await eligibleCards(page)).some(i => i.id === "w9"));
  await ctx.close();
});

test("the reason shown comes from a factor that really applies", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5 } });
  const bad = await page.evaluate(() => {
    const out = [];
    for (const i of DECK) {
      state.current = { id: i.id, date: today(), started: null };
      const why = explain(i);
      if (/daylight/.test(why) && !(i.where === "out" && daylightOK(i, planWindow(i.evening)))) out.push([i.id, why]);
      if (/everything you need/.test(why) && !i.needs.every(n => owned().has(n))) out.push([i.id, why]);
      if (/time you have/.test(why) && !(i.mins <= state.time)) out.push([i.id, why]);
      if (/enjoyed|asked|wondered|trail|You said/.test(why)) out.push([i.id, why]); // nothing saved could justify these
      state.current.chosen = true; if (explain(i)) out.push([i.id, "explained a hand-picked card"]);
    }
    return out;
  });
  assert.deepStrictEqual(bad, []);
  await ctx.close();
});

const stored = h.stored, btn = (page, scope, name) => page.locator(scope + " button", { hasText: name }).first();

test("several unfinished activities keep their own notes and steps, and can be resumed, put off, finished or let go", async () => {
  const custom = [card("a"), card("b")];
  const { page, ctx, errors } = await h.open({ seed: { v: 5, custom, current: { id: "a", date: "2026-10-14", started: null } } });
  await btn(page, "#card", "I'm doing this").click();
  await h.openNote(page);
  await page.fill("#donenote", "note for a"); await page.locator("#card .ticks input").first().check(); await h.settle(page);
  await btn(page, "#card", "Finish another day").click(); await h.settle(page);
  assert.notEqual((await stored(page)).current.id, "a");
  page.on("dialog", d => d.accept());
  await page.evaluate(() => setCurrent("b")); await btn(page, "#card", "I'm doing this").click();
  await h.openNote(page);
  await page.fill("#donenote", "note for b"); await h.settle(page);
  await page.evaluate(() => setCurrent("eve-rest")); await h.settle(page); // moving on without saying
  let u = (await stored(page)).unfinished;
  assert.deepStrictEqual(u.map(r => [r.id, r.why, r.draft, r.ticks]), [["b", "interrupted", "note for b", []], ["a", "postponed", "note for a", [0]]]);
  assert.match(await page.locator("#resume").innerText(), /Card b/);
  assert.doesNotMatch(await page.locator("#resume").innerText(), /Card a|overdue|late/i, "the postponed one waits");
  const dealt = await sample(page, 300);
  assert.ok(!dealt.cards.a && !dealt.cards.b, "unfinished cards are never dealt at random");

  await btn(page, "#resume", "Resume").click(); await h.settle(page);
  assert.equal(await page.inputValue("#donenote"), "note for b");
  await btn(page, "#card", "Done").click(); await h.settle(page);
  assert.equal((await stored(page)).journal[0].note, "note for b");
  assert.deepStrictEqual((await stored(page)).unfinished.map(r => r.id), ["a"]);

  await page.click("#resume-all"); await btn(page, ".resume-list", "Done").click(); await h.settle(page);
  assert.equal(await page.inputValue("#donenote"), "note for a");
  assert.equal(await page.locator("#card .ticks input").first().isChecked(), true);
  await btn(page, "#card", "Finish another day").click(); await h.settle(page);
  await page.click("#resume-all").catch(() => {});
  if (!(await page.isVisible(".resume-list"))) await page.click("#resume-all");
  await btn(page, ".resume-list", "Let go").click(); await h.settle(page);
  assert.equal((await stored(page)).unfinished.length, 0); assert.equal((await stored(page)).journal.length, 1, "letting go logs nothing");
  await page.click("#toast .undo"); await h.settle(page);
  assert.equal((await stored(page)).unfinished.length, 1);
  clean(errors);
  await ctx.close();
});

test("putting something off three times stops it being brought up, and it stays in the list", async () => {
  const unfinished = [{ id: "a", t: "Card a", cat: "make", ticks: [], draft: "", until: "", why: "interrupted", touched: "2026-10-12", started: "3:00 PM", since: "2026-10-12" }];
  const { page, ctx } = await h.open({ seed: { v: 5, custom: [card("a")], unfinished } });
  for (let n = 0; n < 3; n++) {
    await btn(page, "#resume", "Not today").click(); await h.settle(page);
    assert.equal(await page.locator("#resume .resume").count(), 0);
    await page.clock.setSystemTime(new Date(`2026-10-${16 + n * 2}T14:00:00-07:00`));
    await page.reload(); await h.settle(page);
  }
  assert.equal(await page.locator("#resume .resume").count(), 0);
  assert.match(await page.textContent("#resume-all"), /Unfinished \(1\)/);
  await ctx.close();
});

test("a progress photo stays with the activity, into the log and the backup", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpUOgAAAABJRU5ErkJggg==", "base64");
  const { page, ctx, errors } = await h.open({ seed: { v: 5, custom: [card("a")], current: { id: "a", date: "2026-10-14", started: null } } });
  await btn(page, "#card", "I'm doing this").click();
  await page.setInputFiles("#progressphoto", { name: "p.png", mimeType: "image/png", buffer: png });
  await until(page, () => !!state.current.photo);
  await btn(page, "#card", "Finish another day").click(); await h.settle(page);
  const photo = (await stored(page)).unfinished[0].photo;
  assert.ok(photo);
  await h.tab(page, "basecamp");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#exportBtn")]);
  assert.ok(JSON.parse(require("fs").readFileSync(await dl.path())).photos[photo]);
  await h.tab(page, "today");
  await page.click("#resume-all"); await btn(page, ".resume-list", "Done").click(); await h.settle(page);
  await btn(page, "#card", "Done").click(); await h.settle(page);
  assert.equal((await stored(page)).journal[0].photo, photo);
  clean(errors);
  await ctx.close();
});

test("finishing a trail stop moves the trail on, and a started trail is favoured", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5, shelf: ["hoop", "blanks"], time: 90, journal: [entry(1, { id: "he1", cat: "learn", date: "2026-10-01" })] } });
  const ids = (await eligibleCards(page)).map(i => i.id);
  assert.ok(ids.includes("l3") && !ids.includes("he1") && !ids.includes("l4"));
  assert.ok(await page.evaluate(() => scoreFactors(findIdea("l3")).some(f => f[0] === "trail")));
  await ctx.close();
});

test("alternatives: up to five different intentions, the same every time, choosable", async () => {
  const { page, ctx, errors } = await h.open({ seed: { v: 5 } });
  await page.click("#alts-toggle");
  const labels = await page.locator("#alts .mono").allInnerTexts(), first = await page.locator("#alts .alts").innerText();
  assert.ok(labels.length >= 4 && new Set(labels).size === labels.length, labels.join());
  await page.click("#alts-toggle"); await page.click("#alts-toggle");
  assert.equal(await page.locator("#alts .alts").innerText(), first);
  const title = await page.locator("#alts .resume strong").first().innerText();
  await page.locator("#alts button", { hasText: "Do this instead" }).first().click(); await h.settle(page);
  assert.equal(await page.innerText("#card h2"), title);
  clean(errors);
  await ctx.close();
});

test("usual free time sets today's length, a tap overrides it until tomorrow", async () => {
  const freeTime = { weekday: { mins: 30, start: 17 }, weekend: { mins: 180, start: 10 }, days: { 5: { mins: 60, start: 0 } } };
  const { page, ctx, errors } = await h.open({ seed: { v: 5, freeTime } });
  assert.deepStrictEqual(await page.evaluate(() => [state.time, startHour()]), [30, 17]); // Wednesday
  await page.locator("#f-time button", { hasText: "90 min" }).click(); await h.settle(page);
  await page.reload(); await h.settle(page);
  assert.equal((await stored(page)).time, 90, "override holds");
  for (const [when, mins] of [["2026-10-15", 30], ["2026-10-16", 60], ["2026-10-17", 180]]) {
    await page.clock.setSystemTime(new Date(when + "T12:00:00-07:00"));
    await page.reload(); await h.settle(page);
    assert.equal((await stored(page)).time, mins, when);
  }
  await h.tab(page, "basecamp"); await page.click("#freebox summary");
  await page.selectOption("#ft-mins-weekend", "20"); await h.settle(page);
  assert.equal((await stored(page)).time, 20);
  clean(errors);
  await ctx.close();
});

// A forecast with dry mild hours from 2 to 5 pm, rain otherwise.
const forecast = day => {
  const time = Array.from({ length: 24 }, (_, n) => `${day}T${String(n).padStart(2, "0")}:00`), dry = n => n >= 14 && n < 17;
  return { current: { temperature_2m: 60, weather_code: 1, wind_speed_10m: 4 },
    hourly: { time, temperature_2m: time.map(() => 60), precipitation_probability: time.map((_, n) => dry(n) ? 5 : 80), weather_code: time.map((_, n) => dry(n) ? 1 : 61), wind_speed_10m: time.map(() => 4) } };
};
const WX = { "wayfinder.weather": JSON.stringify({ on: true, lat: 47.4, lon: -120.3, at: 0 }) };

test("forecast: shows a window worded as a forecast, goes quiet when stale, offline or off", async () => {
  const context = await h.browser().newContext({ timezoneId: "America/Los_Angeles", locale: "en-US", serviceWorkers: "block" });
  let online = true;
  await context.route(u => u.hostname !== "localhost" && u.protocol.startsWith("http"), r => {
    const u = r.request().url();
    if (online && u.startsWith("https://api.open-meteo.com/")) return r.fulfill({ json: forecast("2026-10-14"), headers: { "access-control-allow-origin": "*" } });
    if (online && u.includes("geocoding-api")) return r.fulfill({ json: { results: [{ name: "Spokane", latitude: 47.66, longitude: -117.43 }] }, headers: { "access-control-allow-origin": "*" } });
    return r.abort();
  });
  const { page, ctx, errors } = await h.open({ context, query: "", storage: WX });
  await until(page, () => !!dryWindow());
  assert.match(await page.textContent("#wxwindow"), /Looks dry and mild .*5:00 PM.*read /);
  await h.tab(page, "basecamp");
  await page.evaluate(() => { for (const d of document.querySelectorAll("#v-basecamp details")) d.open = true; });
  await page.fill("#wx-town", "Spokane"); await page.press("#wx-town", "Enter");
  // "Showing", not just the name: the "Looking up" message names the town before the answer arrives.
  await until(page, () => /Showing Spokane/.test(document.getElementById("wx-status").textContent));
  online = false;
  await page.clock.setSystemTime(new Date("2026-10-14T23:00:00-07:00"));
  await page.reload(); await h.settle(page);
  await h.tab(page, "today"); // the reload stayed on Settings
  assert.equal(await page.isVisible("#wxwindow"), false, "stale");
  assert.equal(await page.isVisible("#card h2"), true, "offline still deals a card");
  await h.tab(page, "basecamp"); await page.click("#wx-off"); await h.settle(page);
  assert.equal(await page.evaluate(() => dryWindow()), null);
  clean(errors.filter(e => !/Failed to load/.test(e)));
  await ctx.close();
});

test("older saved data gains the new fields and keeps everything else", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5, journal: [entry(1)], freeTime: "junk", unfinished: null, somethingNew: 7 } });
  const s = await stored(page);
  assert.deepStrictEqual([s.unfinished, s.freeTime.weekday, s.learnedFrom, s.somethingNew, s.journal.length], [[], { mins: 0, start: 0 }, 0, 7, 1]);
  assert.equal(s._legacy.quarantine.freeTime[0], "junk");
  await ctx.close();
});

test("turning weather off while a forecast is loading stays off", async () => {
  const context = await h.browser().newContext({ timezoneId: "America/Los_Angeles", locale: "en-US", serviceWorkers: "block" });
  let release, asked = false;
  const held = new Promise(ok => release = ok);
  await context.route(u => u.hostname !== "localhost" && u.protocol.startsWith("http"), async r => {
    if (!r.request().url().includes("api.open-meteo.com")) return r.abort();
    asked = true; await held;
    return r.fulfill({ json: forecast("2026-10-14"), headers: { "access-control-allow-origin": "*" } });
  });
  const { page, ctx } = await h.open({ context, query: "", storage: WX });
  for (let n = 0; n < 50 && !asked; n++) await page.waitForTimeout(100);
  assert.ok(asked);
  await page.evaluate(() => wxTurnOff());
  release(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => localStorage.getItem("wayfinder.weather")), "{}");
  await ctx.close();
});
