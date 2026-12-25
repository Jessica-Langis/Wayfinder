// Wayfinder offline support.
// The app's files are cached together as one version and served from that version only, so a page never runs with
// scripts, styles or art from a different release. A new version is used only once every file has arrived intact.
//
// The block below is written by tools/stamp.js. Run `npm run stamp` after changing any file in the list.
// -- stamp:start --
const VERSION = "1845e74e9654";
const FILES = {
  "index.html": "30b022118dfa3def2e1e4d2ea0839298700b3c22cd242f470ebd25b00c81c774",
  "manifest.webmanifest": "60301f7c2f3d9bab886059f122a2e9b986c44fc6215a8efcbcb6dcd595cd5357",
  "icons/favicon-32.png": "5002bfff3a146e9c641a72bf3c7a6be18032a59acd14accddecc2f3bae400310",
  "icons/apple-touch-icon.png": "321209a4b567f7911e21839ba044f2a3ecfba16c72b2a1e1b22cd54fabfa040d",
  "css/base.css": "99380802633a1375a05392444727f528c622d4efe75c381bb95aea613d520c51",
  "css/app.css": "1883524ecbf9b5fa2bf2af084932b4f12b408d7242fdac1bfa5df2aecf2120ea",
  "scene/cabin-art.js": "997ed5c9d2352431cfcd045d3b48e0c5041380fa21ce86a5b1916fdbd7363904",
  "js/content.js": "c60499cb36a44219180859dd34091253c316856cad67159f5162d53271409f09",
  "js/storage.js": "bce9310ee47746d15bda2ad235e86f4cbf87dd899b8e38c138c12529a415ddea",
  "js/recommend.js": "3dee486fa1c1804d3579e155c0a56c0701a6bce5e673ac73110fb5491aaa31f6",
  "js/engine.js": "c3e1f9bb65abf473cff7308df4f6bcc138aa5ae9537d828ea70ab346c181ab95",
  "js/ui.js": "93711cc3dab30af5feee3d4d6ac1bc090c340080f79cb387a5673bf25a812e9d",
  "js/vision.js": "56d165ea0f370cc90ea2416cdd4031e8e1f04653376ecd5ce86b84874a599ba7",
  "js/today.js": "845205ebd84da795a28051557d5b31044fb2c4360ff1bf920c15ac8581caa7fd",
  "js/explore.js": "3cd8a6f7f42bf5a9dc8f917619acd71a028f2c350bbdcd5a1710612a8d135d31",
  "js/studio.js": "f24e03bf1e3efbf48371a0c665eedc40e53a9676846e273a41926541bfbf51e0",
  "js/reading.js": "8e1cbdc346ef3633484072198ef99979593944c32496504c7f40fe8858dccd9c",
  "js/log-basecamp.js": "1eb7c136a1e3209c4c6180ef2dfaa6e72bc83efbf268c91f4e49ef97154d4d67",
  "js/setup.js": "54d23f0ad2b307fa2c00641f26ad311d300914e432870e2cc4c81f0b51abbe12",
  "js/continue.js": "c2f0586ed845ccba5818d543631bd06b56e98eaf83bbdf1b72fc944e838dcf2c",
  "js/keep.js": "ad98d403db691b3b3e03df8873d50c2e59c953c9397d102bf4d3332fe3fa9a76",
  "js/backup.js": "6276ed21d9c9404eec2836e26c4a37220561d74558b200272e0776b30c40ea50",
  "js/scene.js": "fdb372c9eedde296ad3510ac8b4de6309e2848f4ebfb42d342cc7e470396a446",
  "js/personal.js": "28e1367e4443be291694bb78cf1a7eaea5fd2966974b39f224c2cbfed62ad601",
  "js/boot.js": "147f4b65aa60019ab5d7c208fb19a496dae2b38e6da3fcf7308b2fd289c4dadf",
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
