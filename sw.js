// Wayfinder offline support.
// The app's files are cached together as one version and served from that version only, so a page never runs with
// scripts, styles or art from a different release. A new version is used only once every file has arrived intact.
//
// The block below is written by tools/stamp.js. Run `npm run stamp` after changing any file in the list.
// -- stamp:start --
const VERSION = "532f3bcf662f";
const FILES = {
  "index.html": "4c5ab6ebac9f40f34348c1433fb792b5a825a544e39aa5341f1eb12788a94205",
  "manifest.webmanifest": "4c14089a58d5ca76149c4b21b185022bebb225526b306ff801dda03183dacc78",
  "icons/favicon-32.png": "5002bfff3a146e9c641a72bf3c7a6be18032a59acd14accddecc2f3bae400310",
  "icons/apple-touch-icon.png": "321209a4b567f7911e21839ba044f2a3ecfba16c72b2a1e1b22cd54fabfa040d",
  "css/base.css": "99380802633a1375a05392444727f528c622d4efe75c381bb95aea613d520c51",
  "css/app.css": "4c8abcf73aa98a224c36eeb7fe4708cb48fa5dbbcc0917dab86036233a4d75eb",
  "scene/cabin-art.js": "997ed5c9d2352431cfcd045d3b48e0c5041380fa21ce86a5b1916fdbd7363904",
  "js/content.js": "36bf53bfaf55a8cdd560d792571232978d69993bd2e171e6e21e2743d3d707a2",
  "js/storage.js": "cade02231f224aed273904a3de77aefbd3bd4f4c48b5268cad9821f2c1073c70",
  "js/recommend.js": "353213929bc208f00601ee64572b8e0a34b63051f670133c414b4b2198e96066",
  "js/ui.js": "97f8ec25425d52b3d9157fc1009ff806534c92f8aaacbecece38845e9c7d668f",
  "js/vision.js": "e98a74642578548467c24f6f0c392124d7010284daadc6fd7c6493f9bd7b91b1",
  "js/today.js": "eb8f1501b186e73b1f66343b7a1729aaeba0fb9e3b0b3708246c0c175b34f49b",
  "js/explore.js": "fcdaa5ed2f1f2a4a228261ba154d94fcdb8177accce5091e31171f986a8ee18e",
  "js/studio.js": "9eb68f885dab4d82e98cf4dd7b8def914d2ba6b9b7ecff8b7d6e2ace8d1757d8",
  "js/reading.js": "2e471250dbee5e3efbfe961505000956ec09c92ed964e9ca3cfa3ea45b620a54",
  "js/log-basecamp.js": "f485e1639aeddbc5b1575282b1e7b1e00812aa3153a6a3499f037daaf0b80306",
  "js/backup.js": "9f2156ec1a79b1314df8f21778380e7bccdb3024d245d78d5674d607044c144a",
  "js/scene.js": "be5a898c7c40d5528e0049ccd850fae12f289c5e9e6fe0d65ae1bf73770c2fbd",
  "js/personal.js": "7d002310071bd0ee240d3ee62d5115a6b7f5c9989870111c35878cc40b7f7d9e",
  "js/boot.js": "4d62f6bcdf551d818b82d515a5da777c5431d29c0ee6c8c6f73696b417191873",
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
