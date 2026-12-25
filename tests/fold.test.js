// The start button has to be reachable without scrolling whichever card is dealt, not just the ones a random draw happens to pick.
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);
const PHONE = { width: 390, height: 664 };

const lowest = page => page.evaluate(() => {
  const bar = document.querySelector("nav.tabs").getBoundingClientRect().top;
  let worst = { id: "", spare: 1e9 };
  for (const card of DECK) {
    state.current = { id: card.id, date: today(), started: null };
    renderCard();
    scrollTo(0, 0);
    const b = [...document.querySelectorAll("#card button")].find(x => x.textContent === "I'm doing this");
    const spare = bar - b.getBoundingClientRect().bottom;
    if (spare < worst.spare) worst = { id: card.id, spare: Math.round(spare) };
  }
  return worst;
});

test("every card leaves the start button on screen on a small phone", async () => {
  const { page, ctx } = await h.open({ viewport: PHONE });
  const worst = await lowest(page);
  assert.ok(worst.spare >= 0, JSON.stringify(worst));
  await ctx.close();
});

// With something unfinished, Resume is the first action; the new card sits below it and may need a small scroll.
test("...and with something unfinished, Resume is on screen", async () => {
  const unfinished = [{ id: "m13", t: "Wind five bobbins", cat: "make", ticks: [0, 1], draft: "", until: "", why: "interrupted", touched: "2026-10-12", started: "3:00 PM", since: "2026-10-12" }];
  const { page, ctx } = await h.open({ viewport: PHONE, seed: { v: 5, unfinished } });
  const [resume, title, bar] = await page.evaluate(() => [
    [...document.querySelectorAll("#resume button")].find(b => b.textContent === "Resume").getBoundingClientRect().bottom,
    document.querySelector("#card h2").getBoundingClientRect().bottom,
    document.querySelector("nav.tabs").getBoundingClientRect().top]);
  assert.ok(resume <= bar, JSON.stringify({ resume, title, bar }));
  await ctx.close();
});
