const LOCAL = "self.location.origin";
self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.mode !== "navigate") return;
  if (!/(^|\.)icode\.org\.cn$/i.test(url.hostname)) return;
  // Any surviving production IDE navigation (protocol-relative literal, stale
  // cached chunk) is sent to the local mirror instead of the online IDE.
  event.respondWith((async () => {
    const target = new URL("/ide/" + (url.search || ""), LOCAL).href;
    return Response.redirect(target, 302);
  })());
});
