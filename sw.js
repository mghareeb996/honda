/* service worker — بيخلي التطبيق يفتح من غير نت (شل التطبيق بس، البيانات بتيجي من الشيت) */
const CACHE = "honda-v7";
const ASSETS = ["./", "./index.html", "./style.css", "./app.js", "./api.js", "./data.js",
  "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;  // الباك اند بيمشي على الشبكة
  e.respondWith(
    caches.match(e.request)
      .then(hit => hit || fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }))
      .catch(() => caches.match("./index.html"))
  );
});
