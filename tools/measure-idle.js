// Main-thread busy share while the app sits idle, in headless Chromium. node tools/measure-idle.js [seconds]
const h = require("../tests/helpers");
const SECS = +process.argv[2] || 10;
(async () => {
  await h.start();
  for (const [name, vp] of [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 800 }]]) {
    const { page, ctx } = await h.open({ time: null, viewport: vp });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    const busy = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value])).TaskDuration;
    const share = async () => { await page.waitForTimeout(1500); const a = await busy(); await page.waitForTimeout(SECS * 1000); return (100 * (await busy() - a) / SECS).toFixed(1) + "%"; };
    const visible = await share();
    await page.evaluate(() => { document.body.style.minHeight = "4000px"; scrollTo(0, 2000); });
    console.log(name, "scene on screen", visible, "| scrolled out of view", await share());
    await ctx.close();
  }
  await h.stop();
})();
