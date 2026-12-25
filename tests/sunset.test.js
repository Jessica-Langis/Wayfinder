// R6: sunrise and sunset within 5 minutes of an independent reference (see tools/make-sun-reference.py).
const test = require("node:test"), assert = require("node:assert");
const h = require("./helpers"), ref = require("./fixtures/sun-reference.json");
test.before(h.start); test.after(h.stop);

test(`sunrise and sunset match the reference on ${Object.keys(ref).length} days`, async () => {
  const { page, ctx } = await h.open();
  const got = await page.evaluate(days => days.map(d => window.wayfinderDebug.sunTimes(d)), Object.keys(ref));
  let worst = 0;
  Object.entries(ref).forEach(([day, want], i) => {
    for (const k of ["rise", "set"]) {
      const off = Math.abs(got[i][k] - want[k]) * 60;
      worst = Math.max(worst, off);
      assert.ok(off <= 5, `${day} ${k}: ${off.toFixed(1)} minutes out`);
    }
  });
  console.log("worst difference, minutes:", worst.toFixed(2));
  await ctx.close();
});
