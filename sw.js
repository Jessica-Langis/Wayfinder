// Wayfinder offline support.
// Pages: network first (so updates show right away), saved copy when offline.
// Icons, manifest and fonts: saved copy first, refreshed in the background.
const CACHE = "wayfinder-v5"; // bump when the app changes shape, so the old offline copy is cleared on activate
const SHELL = [
  "./",
  "manifest.webmanifest",
  "scene/cabin-art.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png"
];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}

async function pageRequest(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await withTimeout(fetch(req), 5000);
    if (res.ok) cache.put("./", res.clone());
    return res;
  } catch (err) {
    return (await cache.match("./")) || (await cache.match(req)) || Response.error();
  }
}

async function assetRequest(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const fresh = fetch(req).then(res => {
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  }).catch(() => cached);
  return cached || fresh;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === self.location.origin) {
    e.respondWith(pageRequest(req));
  } else if (url.origin === self.location.origin || FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(assetRequest(req));
  }
});
