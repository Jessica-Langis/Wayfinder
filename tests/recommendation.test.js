// C1 (evening variety) and U13 ("Not for me" is respected everywhere).
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const mine = { id: "c-mine", custom: true, t: "My own card", cat: "make", mins: 30, where: "home", needs: [], steps: [], why: "", pair: "" };
const EVENING = "2026-10-14T16:30:00-07:00";
const isEvening = id => id.startsWith("eve-");

for (const [label, time] of [["October", EVENING], ["July", "2026-07-15T16:30:00-07:00"], ["January", "2027-01-13T16:30:00-08:00"]]) {
  test(`C1 ${label}: 100 evening redraws show 30+ distinct cards, evening cards lead`, async () => {
    const { page, ctx } = await h.open({ time });
    const seen = await h.redraws(page, 100);
    assert.ok(Object.keys(seen).length >= 30, "distinct: " + Object.keys(seen).length);
    const evening = Object.entries(seen).filter(([id]) => isEvening(id)).reduce((a, [, n]) => a + n, 0);
    assert.ok(evening >= 35, "evening share: " + evening);
    await ctx.close();
  });
}

test("C1: your own cards appear in the evening", async () => {
  const { page, ctx } = await h.open({ time: EVENING, seed: { v: 5, custom: [mine] } });
  const seen = await h.redraws(page, 600);
  assert.ok(seen["c-mine"] > 0);
  await ctx.close();
});

test("C1: after 6 pm, no daytime-outdoor card is offered for tomorrow", async () => {
  const { page, ctx } = await h.open({ time: "2026-07-15T18:30:00-07:00" });
  await h.redraws(page, 1);
  for (let i = 0; i < 80; i++) {
    await h.redraws(page, 1);
    assert.ok(!(await page.locator("#card").innerText()).includes("for tomorrow afternoon"));
  }
  await ctx.close();
});

// Every card except a handful is rated "Not for me"; none of those may be offered.
async function rejectMost(page) {
  return page.evaluate(() => window.wayfinderDebug.eligible({ loose: true }));
}
for (const [label, time] of [["afternoon", "2026-10-14T14:10:00-07:00"], ["evening", EVENING]]) {
  test(`U13 ${label}: rejected cards never come from the daily draw or Surprise me`, async () => {
    const probe = await h.open({ time });
    const ids = await rejectMost(probe.page);
    await probe.ctx.close();
    const nope = ids.filter((_, i) => i % 2 === 0);
    const { page, ctx } = await h.open({ time, seed: { v: 5, ratings: Object.fromEntries(nope.map(i => [i, "nope"])) } });
    const drawn = await h.redraws(page, 300), surprised = await h.surprises(page, 400);
    assert.deepStrictEqual(nope.filter(i => drawn[i]), [], "daily draw");
    assert.deepStrictEqual(nope.filter(i => surprised[i]), [], "surprise");
    await ctx.close();
  });
}

test("U13: a restored card, saved step, Memory Box and unlock list skip rejected cards", async () => {
  const card = { ...mine, id: "c-no", t: "Rejected idea" }, locked = { ...mine, id: "c-locked", t: "Rejected locked idea", needs: ["yarn"] };
  const seed = {
    v: 5, custom: [card, locked], ratings: { "c-no": "nope", "c-locked": "nope" },
    current: { id: "c-no", date: "2026-10-14", started: null, window: "day" },
    nextSteps: { today: { cardId: "c-no", title: "Rejected idea", step: "s", mins: 10, where: "home", energy: "low" } },
    journal: [{ uid: "j1", id: "c-no", t: "Rejected idea", cat: "make", date: "2026-09-01", kept: true }]
  };
  const { page, ctx } = await h.open({ seed });
  assert.notEqual((await h.stored(page)).current.id, "c-no", "restored card");
  assert.ok(!(await page.locator("#next-step-match").innerText()).includes("Rejected idea"), "saved next step");
  assert.ok(!(await page.locator("#under").innerText()).includes("Rejected idea"), "memory box");
  await h.tab(page, "basecamp");
  assert.ok(!(await page.locator("#almost").innerText()).includes("Rejected locked idea"), "almost ready");
  await ctx.close();
});

test("U13: a hidden card can be brought back, and is not deleted", async () => {
  const { page, ctx } = await h.open({ seed: { v: 5, custom: [mine], ratings: { "c-mine": "nope" } }, hash: "#basecamp" });
  await page.locator("#hiddenList button", { hasText: "Bring back" }).click();
  const s = await h.stored(page);
  assert.equal(s.ratings["c-mine"], undefined);
  assert.equal(s.custom.length, 1);
  await ctx.close();
});
