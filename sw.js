// Wayfinder offline support.
// The app's files are cached together as one version and served from that version only, so a page never runs with
// scripts, styles or art from a different release. A new version is used only once every file has arrived intact.
//
// The block below is written by tools/stamp.js. Run `npm run stamp` after changing any file in the list.
// -- stamp:start --
const VERSION = "87c988b6ef8e";
const FILES = {
  "index.html": "72f050ae6014b3073f5669a715884c2cfe7256d89d11ed860527400c7db09bb1",
  "manifest.webmanifest": "60301f7c2f3d9bab886059f122a2e9b986c44fc6215a8efcbcb6dcd595cd5357",
  "icons/favicon-32.png": "5002bfff3a146e9c641a72bf3c7a6be18032a59acd14accddecc2f3bae400310",
  "icons/apple-touch-icon.png": "321209a4b567f7911e21839ba044f2a3ecfba16c72b2a1e1b22cd54fabfa040d",
  "css/base.css": "99380802633a1375a05392444727f528c622d4efe75c381bb95aea613d520c51",
  "css/app.css": "3a05f76d2782c805b79ee5b37b21a8e8d165c33243ea7a71e3741e27153dcb08",
  "scene/cabin-art.js": "997ed5c9d2352431cfcd045d3b48e0c5041380fa21ce86a5b1916fdbd7363904",
  "js/content.js": "1b679aa68bc8e94209ce85d1f7891e53dda364c112119d6e9f24b9794de5e784",
  "js/storage.js": "4d19108855baeda62da03f1800624c61961f18d3a8dc42065970480a86688477",
  "js/recommend.js": "3dee486fa1c1804d3579e155c0a56c0701a6bce5e673ac73110fb5491aaa31f6",
  "js/engine.js": "66375575161cdd2815a91ad1908af107ac53137f43068b3d3c7b0dacc4e9b8ce",
  "js/ui.js": "a6612c3acfb17cc678b12673ba40bccea60e728bd14338bb85bb383431790956",
  "js/vision.js": "56d165ea0f370cc90ea2416cdd4031e8e1f04653376ecd5ce86b84874a599ba7",
  "js/today.js": "1ff35ba1014a93c00085ddc1e1463f458b95d94c62585b0a02c43d1743e47c17",
  "js/explore.js": "234ff6a37123db3fed8e2e82661c1ae449d8f75c93ee43f4cdc5a105db84dbd8",
  "js/studio.js": "f24e03bf1e3efbf48371a0c665eedc40e53a9676846e273a41926541bfbf51e0",
  "js/reading.js": "8e1cbdc346ef3633484072198ef99979593944c32496504c7f40fe8858dccd9c",
  "js/log-basecamp.js": "3b8e546a4ec35d5fe210b2852354de745f41136334443a816f714de33c0ffd19",
  "js/setup.js": "54d23f0ad2b307fa2c00641f26ad311d300914e432870e2cc4c81f0b51abbe12",
  "js/continue.js": "6d940d9978e8000ee3f8ee0ba9f0dc88db4f6ea0e073da7eb3e4f747fad92b7e",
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
