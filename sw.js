// Offline support and instant opening. On the live site, the copy kept from the last visit is shown straight away, and the latest
// version is fetched quietly in the background, ready for the next visit. With no kept copy (a first visit) it comes
// from the network; with no connection, the kept copy still works. If the page fetched in the background differs from the
// kept copy that's on screen, the page is told, so it can offer a reload.
// Bump VERSION if the list of files, or how copies are filed, changes: everything kept under an older one is thrown away
// (3 cleared out the extra copies of the main page kept by 2, one for every different "?..." someone arrived with).
const VERSION = "groundworks-3";
// A preview address (one of Vercel's test links for a change that isn't live yet) always shows the newest version:
// there, the network is tried first, and the kept copy is only for when there's no connection.
const PREVIEW = /-git-|-projects\.vercel\.app$/.test(location.hostname);
const FILES = ["./", "icon.svg", "icon-192.png", "manifest.webmanifest"];
// Each page or file has one kept copy, filed under its address without anything after a "?" (Facebook and the like add
// their own bits there, and ?wrestleball is read by the page itself, so it's the same file either way). The main page is
// one copy whether it's asked for as / or /index.html. Any other page is only ever filed, and looked for, as itself.
const HOME = new URL("./", location.href).pathname;
const fileAs = url => { const p = new URL(url).pathname; return location.origin + (p === HOME + "index.html" ? HOME : p); };
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// (and remembered, for a page that asks once it's ready to listen: the check can finish before the page has loaded)
let newer = false;
self.addEventListener("message", e => { if (e.data === "groundworks-hello" && newer && e.source) e.source.postMessage("groundworks-update"); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return; // (what the server sends back from /api/ does depend on what's after the "?")
  const key = fileAs(req.url), main = key === location.origin + HOME, kept = () => caches.open(VERSION).then(c => c.match(key));
  const nav = main && req.mode === "navigate" && !PREVIEW, before = nav ? kept() : null;
  if (nav) newer = false; // not known yet for this visit
  const fresh = fetch(req).then(async res => {
    if (!res.ok) return res;
    const copy = res.clone(), old = before && await before;
    const changed = old ? (([a, b]) => a !== b)(await Promise.all([old.text(), res.clone().text()])) : false; // a newer version than the one being shown
    await (await caches.open(VERSION)).put(key, copy); // (kept before the page is told, so a reload is sure to get it)
    if (changed) { newer = true; (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).forEach(c => c.postMessage("groundworks-update")); }
    return res;
  });
  e.waitUntil(fresh.catch(() => {})); // let the background update finish after the kept copy has been shown
  e.respondWith(PREVIEW ? fresh.catch(() => kept().then(hit => hit || Response.error())) : kept().then(hit => hit || fresh));
});
