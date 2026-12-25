// Builds synthetic saved-data fixtures by running each historical version of the app and using its own forms.
// Run from the project folder: node tools/make-fixtures.js
const { execSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const h = require("../tests/helpers");
const VERSIONS = [["first-release", "e6475d4"], ["deployed-bc5135a", "bc5135a"], ["redesign-455d1cf", "455d1cf"], ["current-94fa7ef", "94fa7ef"]];
(async () => {
  await h.start();
  for (const [name, rev] of VERSIONS) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-"));
    execSync(`git archive ${rev} | tar -x -C ${dir}`);
    const site = await h.serve(dir);
    const { page, ctx, errors } = await h.open({ url: site.url, query: "", time: "2026-10-14T13:00:00-07:00" });
    const click = async sel => { if (await page.locator(sel).count()) { await page.locator(sel).first().click({ force: true }); await h.settle(page); return true; } return false; };
    await click("#card >> text=I'm doing this");
    if (await page.locator("#donenote").count()) await page.fill("#donenote", "a synthetic note from " + name);
    await click("#card >> text=Done, log it");
    await page.evaluate(() => {
      const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      const send = id => { const f = document.getElementById(id); if (f) f.requestSubmit(); };
      set("a-title", "My own synthetic idea"); set("a-min", "30"); send("addform");
      set("b-title", "Synthetic Finished Book"); set("b-author", "A. Writer"); set("b-pages", "200"); set("b-status", "done"); send("bookform");
      set("b-title", "Synthetic Current Book"); set("b-pages", "300"); set("b-status", "reading"); send("bookform");
    });
    await h.settle(page);
    const saved = await h.stored(page);
    if (!saved.journal.length || !saved.custom.length || !saved.books.length) throw new Error(name + ": the old version did not save all records " + errors);
    fs.writeFileSync(path.join(h.ROOT, "tests/fixtures", name + ".json"), JSON.stringify(saved, null, 1) + "\n");
    console.log(name, "journal", saved.journal.length, "custom", saved.custom.length, "books", saved.books.length, "v", saved.v);
    await ctx.close(); await site.close(); fs.rmSync(dir, { recursive: true, force: true });
  }
  await h.stop();
})().catch(e => { console.error(e); process.exit(1); });
