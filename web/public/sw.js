const CACHE = "planova-v13";
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const html = await (await fetch("/")).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll(["/", "/manifest.webmanifest", "/icon-192.png", "/scenes/meadow.webp", "/scenes/lotus.webp", ...assets]);
})()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.endsWith(".mp4")) return;
  const save = (key) => fetch(e.request).then(async (r) => { if (r.ok) await (await caches.open(CACHE)).put(key, r.clone()); return r; });
  if (e.request.mode === "navigate") e.respondWith(save("/").catch(() => caches.match("/")));
  else e.respondWith(caches.match(e.request).then((hit) => hit ?? save(e.request)));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then((open) => (open[0] ? open[0].focus() : clients.openWindow("/"))));
});
