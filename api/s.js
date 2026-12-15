// Opening a short link, buildstadio.app/s/<id> (vercel.json sends it here as ?id=<id>). People get a page that moves
// straight on to the app with the design in the address, so it opens exactly as a long link would. Social apps, which
// don't run the page's script, read its preview tags instead: the stadium's name, its capacity and its own picture
// (served by this same function with &img=1).
import { get } from "@vercel/blob";

const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

async function fetchKept(path) {
  for (const access of ["private", "public"]) {
    try { const r = await get(path, { access }); if (r && r.statusCode === 200) return r; } catch { /* try the other kind of store */ }
  }
  return null;
}

export async function GET(request) {
  const url = new URL(request.url), SITE = url.origin + "/", id = url.searchParams.get("id") || "";
  const forever = { "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" };
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return notFound();
  if (url.searchParams.get("img")) {
    const r = await fetchKept(`s/${id}.jpg`);
    return r ? new Response(r.stream, { headers: { "Content-Type": "image/jpeg", ...forever } }) : new Response("Not found", { status: 404 });
  }
  const r = await fetchKept(`s/${id}.json`);
  if (!r) return notFound();
  let s; try { s = JSON.parse(await new Response(r.stream).text()); } catch { return notFound(); }
  if (!s || typeof s.d !== "string" || !/^[zj][A-Za-z0-9_-]+$/.test(s.d)) return notFound();
  const name = s.name || "A stadium", cap = s.cap ? s.cap.toLocaleString("en-GB") : "";
  const title = cap ? `${name}: ${cap} capacity` : name, desc = "Built in Stadio. Open it in 3D, walk round it, and build your own.";
  const here = `${SITE}s/${id}`, pic = `${SITE}api/s?id=${id}&img=1`, app = `/#d=${s.d}`;
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Stadio</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website"><meta property="og:site_name" content="Stadio">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${here}"><meta property="og:image" content="${pic}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>body{font:16px system-ui,sans-serif;background:#111714;color:#eef1ec;display:grid;place-items:center;min-height:90vh;margin:0}a{color:#7cf0c8}</style>
</head><body><p>Opening <a href="${app}">${esc(name)} in Stadio</a>…</p>
<script>location.replace(${JSON.stringify(app)});</script></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", ...forever } });
}

function notFound() {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stadio</title></head>
<body style="font:16px system-ui,sans-serif;padding:2em">That stadium link didn't work. It may have been cut short when it was copied. <a href="/">Build your own stadium</a>.</body></html>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
