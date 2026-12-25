// Saved data written by every earlier version still loads with nothing lost.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const h = require("./helpers");
test.before(h.start); test.after(h.stop);

const DIR = path.join(__dirname, "fixtures");
for (const file of fs.readdirSync(DIR).filter(f => /^(first|deployed|redesign|current)/.test(f))) {
  test("migrates " + file, async () => {
    const old = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"));
    const { page, errors, ctx } = await h.open({ raw: JSON.stringify(old) });
    const now = await h.stored(page);
    assert.deepStrictEqual(errors.filter(e => !/Service Worker/.test(e)), []);
    for (const j of old.journal) assert.ok(now.journal.some(x => x.t === j.t && x.date === j.date && (x.note || "") === (j.note || "")), "journal " + j.t);
    for (const c of old.custom) assert.ok(now.custom.some(x => x.id === c.id && x.t === c.t), "card " + c.t);
    for (const b of old.books) assert.ok(now.books.some(x => x.id === b.id && x.title === b.title && x.status === b.status), "book " + b.title);
    assert.ok(now.v >= 5);
    if ((old.v || 1) < 5) {
      const copy = await page.evaluate(() => localStorage.getItem("trailhead.v1.before-v5"));
      assert.equal(JSON.parse(copy).state.journal.length, old.journal.length, "pre-upgrade copy");
    }
    await ctx.close();
  });
}
