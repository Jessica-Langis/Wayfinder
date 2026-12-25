// Wayfinder offline support.
// The app's files are cached together as one version and served from that version only, so a page never runs with
// scripts, styles or art from a different release. A new version is used only once every file has arrived intact.
//
// The block below is written by tools/stamp.js. Run `npm run stamp` after changing any file in the list.
// -- stamp:start --
const VERSION = "83e568b39544";
const FILES = {
  "index.html": "d4e5ab332399839a91c72881e51613e5cb4c2908262f3d406fcbdedc2d531f21",
  "manifest.webmanifest": "4c14089a58d5ca76149c4b21b185022bebb225526b306ff801dda03183dacc78",
  "icons/favicon-32.png": "5002bfff3a146e9c641a72bf3c7a6be18032a59acd14accddecc2f3bae400310",
  "icons/apple-touch-icon.png": "321209a4b567f7911e21839ba044f2a3ecfba16c72b2a1e1b22cd54fabfa040d",
  "css/base.css": "99380802633a1375a05392444727f528c622d4efe75c381bb95aea613d520c51",
  "css/app.css": "791021972b5962ccdcfdc1a0c317dc27389736b7b0f90df89e84951a0025b244",
  "scene/cabin-art.js": "997ed5c9d2352431cfcd045d3b48e0c5041380fa21ce86a5b1916fdbd7363904",
  "js/content.js": "36bf53bfaf55a8cdd560d792571232978d69993bd2e171e6e21e2743d3d707a2",
  "js/storage.js": "cade02231f224aed273904a3de77aefbd3bd4f4c48b5268cad9821f2c1073c70",
  "js/recommend.js": "353213929bc208f00601ee64572b8e0a34b63051f670133c414b4b2198e96066",
  "js/ui.js": "d78d1f4db760ec0b4046a68d34ba52690e1d9a12468f817a15e205a88cbdd201",
  "js/vision.js": "56d165ea0f370cc90ea2416cdd4031e8e1f04653376ecd5ce86b84874a599ba7",
  "js/today.js": "a8b90e44b25da6322b231130cee9b01e0618222d1223d109bf6bb633de5bc861",
  "js/explore.js": "c72e2bc9b810569ec4beb434665178d447ffe8d1732619deaba7831e0a605081",
  "js/studio.js": "529383042be6604e4d4827a5b364ad1646e4a3ac8d973d65ddb87ac8b80e54ca",
  "js/reading.js": "42742a5ae7154fcfe182684ce84b4147cfdb92eaa81c7a548d3fb1d6b01eae75",
  "js/log-basecamp.js": "69df5c7bd899543f622e4a2c72b42883b8c9b7059ea993f8569bb913084ba59e",
  "js/backup.js": "9f2156ec1a79b1314df8f21778380e7bccdb3024d245d78d5674d607044c144a",
  "js/scene.js": "9d69cae00872a467fb21220f9efd145dfe66ede150727f1d4ff2eaff3019de0a",
  "js/personal.js": "1b6bee99bbe55c87dd8ee9cab7a77a7f85d3fe6eb7822b148639f6e1ec76da70",
  "js/boot.js": "e52c6eec92ade60ed2cc169f9d3b9ae4a5b9b4bd708b5861316820b7efd8aced",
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
