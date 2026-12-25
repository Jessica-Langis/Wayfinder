// Renders the retired outdoor scenes from the last commit that still contained their painting code.
// node tools/render-outdoor-archive.js <commit>
const { execSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const h = require("../tests/helpers");
const rev = process.argv[2] || "HEAD", OUT = path.join(h.ROOT, "archive/outdoor-scenes/renders");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-art-"));
  execSync(`git -C "${h.ROOT}" archive ${rev} | tar -x -C "${dir}"`);
  const f = path.join(dir, "js/scene.js"), src = fs.readFileSync(f, "utf8");
  const call = 'buildSceneCore(W,H,"cabin");\n';
  if (!src.includes(call)) throw new Error("this commit no longer has the outdoor code");
  fs.writeFileSync(f, src.replace(call, 'buildSceneCore(W,H,new URLSearchParams(location.search).get("kind"));\n'));
  fs.mkdirSync(OUT, { recursive: true });
  await h.start(); const site = await h.serve(dir);
  const SEASON = { spring: ["spring", "2026-04-15"], lake: ["lake", "2026-07-15"], fall: ["fall", "2026-10-14"] };
  const SHOTS = [["day", "hour=12"], ["evening", "hour=19"], ["night", "hour=23"], ["day-activities", "hour=13&scene=all&pet=dog"], ["dusk-activities", "hour=18.5&scene=all&pet=fox"],
    ["rain", "hour=14&weather=rain"], ["snow", "hour=14&weather=snow"], ["easter", "hour=13&holiday=easter"], ["halloween", "hour=19&holiday=halloween"], ["christmas", "hour=19&holiday=christmas"], ["july4", "hour=22&holiday=july4"]];
  for (const [kind, [season, date]] of Object.entries(SEASON)) for (const [name, q] of SHOTS) {
    const { page, ctx, errors } = await h.open({ url: site.url, time: date + "T12:00:00-07:00", query: `?debug=1&kind=${kind}&season=${season}&${q}`, viewport: { width: 1280, height: 800 } });
    const data = await page.evaluate(() => document.getElementById("scene").toDataURL("image/jpeg", 0.82));
    fs.writeFileSync(path.join(OUT, `${kind}-${name}.jpg`), Buffer.from(data.split(",")[1], "base64"));
    if (errors.filter(e => !/Service Worker|ERR_/.test(e)).length) console.log(kind, name, errors);
    await ctx.close();
  }
  await site.close(); await h.stop(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(fs.readdirSync(OUT).length, "images");
})().catch(e => { console.error(e); process.exit(1); });
