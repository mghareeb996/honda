/* service worker — بيخلي التطبيق يفتح من غير نت (شل التطبيق بس، البيانات بتيجي من الشيت) */
const CACHE = "honda-v41";
const ASSETS = ["./", "./index.html", "./style.css", "./fonts/montserrat-800.woff", "./bg-wind.svg", "./bg-wind-light.svg", "./account.js", "./bg-sedan.svg", "./app.js", "./api.js", "./export.js", "./service.js", "./ptr.js", "./data.js", "./version.json",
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
  /* صفحة التطبيق نفسها: الشبكة الأول عشان أي نسخة جديدة توصل فورًا */
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(hit => hit || caches.match("./index.html"))));
    return;
  }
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

/* ---------- إشعارات ---------- */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "الهوندا", {
    body: d.body || "",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: d.tag || "honda",
    renotify: true,
    data: { url: d.url || "./" }
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if ("focus" in c) return c.focus().then(w => (w && target !== "./" && w.navigate) ? w.navigate(target).catch(() => w) : w);
    }
    return self.clients.openWindow(target);
  }));
});
