// Compares two copies of the app with the same simulated people, and writes docs/SIMULATION_RESULTS.md.
// Needs a copy of the earlier app:  git worktree add /tmp/wf-before <commit>
//   node tools/simulate.js --before=/tmp/wf-before
// Deterministic: both the app's draws and the simulated person's choices use fixed random sequences.
const fs = require("fs"), path = require("path");
const h = require("../tests/helpers");

const before = process.argv.find(a => a.startsWith("--before="))?.slice(9);
if (!before) { console.error("usage: node tools/simulate.js --before=<folder with the earlier app>"); process.exit(1); }
const SEEDS = [11, 23, 37, 41, 53, 67, 79, 97];
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// How likely each simulated person is to take up a card of a given category.
const likes = favourites => (card, day) => card.chore ? 0.05 : favourites(day).includes(card.cat) ? 0.8 : 0.2;
const PEOPLE = {
  "Likes making and learning": { days: 60, p: likes(() => ["make", "learn"]) },
  "Likes reading and games": { days: 60, p: likes(() => ["read", "play"]) },
  "Taste changes on day 46": { days: 90, p: likes(d => d < 45 ? ["make"] : ["wander", "cook", "play"]), from: 45 },
  "Takes anything": { days: 60, p: () => 0.6 }
};

async function run(url, person, seed) {
  const { page, ctx } = await h.open({ url, time: "2026-03-02T16:00:00-08:00" });
  await page.evaluate(seed => { let s = seed; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.confirm = () => true; }, seed);
  const user = rng(seed * 7 + 1), days = [];
  for (let d = 0; d < person.days; d++) {
    await page.clock.setSystemTime(new Date(Date.UTC(2026, 2, 2 + d, 23, 30)));
    let offer = await page.evaluate(() => { state.current = null; state.pending = null; draw(); const i = state.current && findIdea(state.current.id); if (i) recordToday(i.id); return i && { id: i.id, cat: i.cat, chore: !!i.chore, p: null }; });
    let first = null, tries = 0;
    while (offer && tries < 3) {
      tries++;
      const chance = person.p(offer, d);
      if (!first) first = { ...offer, chance };
      if (user() < chance) {
        const again = chance > 0.5 && user() < 0.4;
        await page.evaluate(([id, again]) => {
          const i = findIdea(id), entry = { uid: uid("j"), at: Date.now(), id, t: i.t, cat: i.cat, date: today(), note: "" };
          if (again) { entry.feel = "again"; state.ratings[id] = "again"; }
          state.journal.unshift(entry);
          if (i.first) state.interests[topicOf(i)] = "maybe";
        }, [offer.id, again]);
        break;
      }
      offer = await page.evaluate(id => { recordToday(id, true); draw(id); const i = state.current && findIdea(state.current.id); if (i && i.id !== id) recordToday(i.id); return i && i.id !== id ? { id: i.id, cat: i.cat, chore: !!i.chore } : null; }, offer.id);
    }
    if (first) days.push({ d, ...first });
  }
  await ctx.close();
  return days;
}

function measure(days, from = 0) {
  const some = days.filter(x => x.d >= from), share = {};
  some.forEach(x => share[x.cat] = (share[x.cat] || 0) + 1);
  // the most different kinds missing from any 14 days in a row
  let fewest = 99;
  for (let a = 0; a + 14 <= some.length; a++) fewest = Math.min(fewest, new Set(some.slice(a, a + 14).map(x => x.cat)).size);
  return { relevance: some.reduce((s, x) => s + x.chance, 0) / some.length, cards: new Set(some.map(x => x.id)).size,
    kinds: Object.keys(share).length, fewest, top: Math.max(...Object.values(share)) / some.length };
}
const mean = (rows, k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
const pct = x => Math.round(x * 100) + "%";

// Fixed situations: what each version would draw from.
const SITUATIONS = [
  ["Winter morning, 30 min", "2026-01-12T09:00:00-08:00", 30, ""], ["Winter evening, 3 hrs", "2026-01-12T19:00:00-08:00", 180, ""],
  ["Spring afternoon, 1 hr", "2026-04-15T13:00:00-07:00", 60, ""], ["Summer afternoon, 3 hrs", "2026-07-15T14:00:00-07:00", 180, "clear"],
  ["Summer evening, 30 min", "2026-07-15T19:30:00-07:00", 30, ""], ["Autumn rain, 90 min", "2026-10-14T14:00:00-07:00", 90, "rain"],
  ["Autumn after work, 20 min", "2026-10-14T17:30:00-07:00", 20, ""], ["No supplies, 1 hr", "2026-10-14T14:00:00-07:00", 60, "", []]
];
async function situation(url, [, time, mins, weather, shelf]) {
  const seed = { v: 5, time: mins }; if (shelf) seed.shelf = shelf;
  const { page, ctx } = await h.open({ url, time, seed, query: "?debug=1" + (weather ? "&weather=" + weather : "") });
  const out = await page.evaluate(() => {
    let s = 5; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    state.todayHistory = []; const cats = {}; const pool = eligible().length;
    for (let k = 0; k < 500; k++) { state.current = null; draw(); const i = state.current && findIdea(state.current.id); if (i) cats[i.cat] = (cats[i.cat] || 0) + 1; }
    return { pool, top: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => c + " " + Math.round(n / 5) + "%").join(", ") };
  });
  await ctx.close();
  return out;
}

(async () => {
  await h.start();
  const old = await h.serve(path.resolve(before));
  const builds = [["Before", old.url], ["After", h.site().url]];
  let md = "# Simulation results\n\nProduced by `node tools/simulate.js`. \"Before\" is the app as released after Assignment 02; \"After\" is Assignment 03. Each person was run with " + SEEDS.length + " fixed random sequences. These are simulated people with simple tastes: they show the direction and size of the effect, not how a real person will feel about it.\n\n";
  md += "- **Relevance**: chance the first card of the day is one the person takes up.\n- **Cards / kinds**: different cards and categories seen.\n- **Fewest kinds in 14 days**: the narrowest fortnight.\n- **Largest share**: the most-offered category.\n\n| Person | Build | Relevance | Cards | Kinds | Fewest kinds in 14 days | Largest share |\n|---|---|---|---|---|---|---|\n";
  for (const [name, person] of Object.entries(PEOPLE)) {
    for (const [label, url] of builds) {
      const rows = [], late = [];
      for (const seed of SEEDS) { const days = await run(url, person, seed); rows.push(measure(days)); late.push(measure(days, person.from || person.days - 30)); }
      const line = (who, r) => `| ${who} | ${label} | ${pct(mean(r, "relevance"))} | ${mean(r, "cards").toFixed(0)} | ${mean(r, "kinds").toFixed(1)} | ${mean(r, "fewest").toFixed(1)} | ${pct(mean(r, "top"))} |\n`;
      md += line(name, rows) + line(name + (person.from ? ", after the change" : ", last 30 days"), late);
      console.log(name, label, pct(mean(rows, "relevance")), pct(mean(late, "relevance")), mean(rows, "kinds").toFixed(1), pct(mean(rows, "top")));
    }
  }
  md += "\n## Fixed situations (no history; 500 draws each)\n\n| Situation | Before: pool | Before: top three | After: pool | After: top three |\n|---|---|---|---|---|\n";
  for (const s of SITUATIONS) { const a = await situation(old.url, s), b = await situation(h.site().url, s); md += `| ${s[0]} | ${a.pool} | ${a.top} | ${b.pool} | ${b.top} |\n`; }
  fs.writeFileSync(path.join(__dirname, "..", "docs", "SIMULATION_RESULTS.md"), md);
  await old.close(); await h.stop();
})();
