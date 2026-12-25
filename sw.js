// Wayfinder offline support.
// The app's files are cached together as one version and served from that version only, so a page never runs with
// scripts, styles or art from a different release. A new version is used only once every file has arrived intact.
//
// The block below is written by tools/stamp.js. Run `npm run stamp` after changing any file in the list.
// -- stamp:start --
const VERSION = "3aa4f9148804";
const FILES = {
  "index.html": "5c3d238ee81f25f53b06af65888558e03e44352ff390fe021fac4072b959e377",
  "manifest.webmanifest": "160c4925cab2745171901d715b71c5a35e265abc32651674050bfcbb927b8009",
  "icons/favicon-32.png": "5002bfff3a146e9c641a72bf3c7a6be18032a59acd14accddecc2f3bae400310",
  "icons/apple-touch-icon.png": "321209a4b567f7911e21839ba044f2a3ecfba16c72b2a1e1b22cd54fabfa040d",
  "css/base.css": "99380802633a1375a05392444727f528c622d4efe75c381bb95aea613d520c51",
  "css/app.css": "9ab0ea126d78d1f3abc1456e836641adc5ab1f880aebcbfc025735ac775b22bc",
  "scene/cabin-art.js": "997ed5c9d2352431cfcd045d3b48e0c5041380fa21ce86a5b1916fdbd7363904",
  "js/content.js": "7322f8ccbc15559e8648e942c1d04cceed5722706ffd588c818cffbc75b6c9cc",
  "js/storage.js": "33ed271f27e9dbc980f3ba1dd8097f51c5ca599917546b21fdde6539f0910f5a",
  "js/recommend.js": "3dee486fa1c1804d3579e155c0a56c0701a6bce5e673ac73110fb5491aaa31f6",
  "js/engine.js": "66375575161cdd2815a91ad1908af107ac53137f43068b3d3c7b0dacc4e9b8ce",
  "js/ui.js": "d78d1f4db760ec0b4046a68d34ba52690e1d9a12468f817a15e205a88cbdd201",
  "js/vision.js": "56d165ea0f370cc90ea2416cdd4031e8e1f04653376ecd5ce86b84874a599ba7",
  "js/today.js": "342013853aaf2ddb26eb149d78f07b0a0f82ba689e80f710246a7a35584b57d0",
  "js/explore.js": "c72e2bc9b810569ec4beb434665178d447ffe8d1732619deaba7831e0a605081",
  "js/studio.js": "529142de6a14e2c224bc633c58e39dcb5a9fe1d3e01d5ebd29d0c7a4ce7938fc",
  "js/reading.js": "8e1cbdc346ef3633484072198ef99979593944c32496504c7f40fe8858dccd9c",
  "js/log-basecamp.js": "81dfc476d17910f2e0d1789177be2a82f3c8b0ba8923fbb92c1e7d4f162349ec",
  "js/setup.js": "528e724c08a38a0c8c63d3fae9c756e72e7433ad98e50d9c21a4be0ac67f731a",
  "js/continue.js": "6d940d9978e8000ee3f8ee0ba9f0dc88db4f6ea0e073da7eb3e4f747fad92b7e",
  "js/backup.js": "6276ed21d9c9404eec2836e26c4a37220561d74558b200272e0776b30c40ea50",
  "js/scene.js": "beda972f5545e33657f00635cae6b8fa000210a5c8523deafc686bd5c4ae93a3",
  "js/personal.js": "28e1367e4443be291694bb78cf1a7eaea5fd2966974b39f224c2cbfed62ad601",
  "js/boot.js": "3d99de9ac0f4301916dd83296939849c7554046f4a4f2707513070670ae885c4",
  "icons/icon-192.png": "f69a778d775dd1a0bfa6182df85188bad53781649c00ce5fafa429e2c276685e",
  "icons/icon-512.png": "72268e5fe920df1f36f2cec6b78ae4bbd77ec156dc977c0f06d243d42767e934"
};
// -- stamp:end --

const PREFIX = "wayfinder-";              // other apps may share this origin: never touch a cache without it
const CACHE = PREFIX + "app-" + VERSION;
const FONTS = PREFIX + "fonts";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const at = path => new URL(path, self.registration.scope).href;

async function sha256(buffer) {
  const d = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    // Fetch and check everything before writing anything.
    const got = await Promise.all(Object.entries(FILES).map(async ([path, hash]) => {
      const res = await fetch(at(path), { cache: "reload" });
      if (!res.ok) throw new Error(path + " " + res.status);
      const body = await res.arrayBuffer();
      if (await sha256(body) !== hash) throw new Error(path + " does not match this version");
      return [path, new Response(body, { status: 200, headers: { "content-type": res.headers.get("content-type") || "" } })];
    }));
    const cache = await caches.open(CACHE);
    for (const [path, res] of got) await cache.put(at(path), res);
    await self.skipWaiting();
  })());
});

async function dropOldVersions() {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== FONTS).map(k => caches.delete(k)));
}
self.addEventListener("activate", e => {
  e.waitUntil(dropOldVersions().then(() => self.clients.claim()));
});

async function fromCache(name, key, req) {
  const cache = await caches.open(name);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (name === FONTS && (res.ok || res.type === "opaque")) cache.put(key, res.clone());
  return res;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) { e.respondWith(fromCache(FONTS, req.url, req)); return; }
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  let path = url.pathname.slice(scope.pathname.length);
  if (path === "" && req.mode === "navigate") path = "index.html";
  // The previous worker may still have been finishing a download when we took over, and recreated its cache.
  if (req.mode === "navigate") e.waitUntil(dropOldVersions());
  if (Object.prototype.hasOwnProperty.call(FILES, path)) e.respondWith(fromCache(CACHE, at(path), req));
});
