// Ground pages: one small, plain web page per real ground built in Stadio (buildstadio.app/grounds/<slug>/), plus a list
// of them at /grounds/. They're ordinary pages search engines can read: a picture, a few facts, and a button that opens
// the ground in 3D in the app. grounds.json also fills "Real grounds" on the app's Start tab, in the same order; the app
// reads it when it opens, so changing it doesn't change index.html. To add a ground: build it in Stadio, add an entry to
// grounds.json (its design code is the part after #d= in a long share link; cap is the capacity the app shows for it) and
// a 1200 x 630 picture named <slug>.jpg. A small one for the Start tab, <slug>-small.jpg (360 x 204), is optional.
// An entry with "preset" instead of a design code is one of the app's own starting designs: on the Start tab, with no page.
// Names are used only to say which real ground a build is a model of. No crests, kits or sponsor names.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";

const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const n = v => v.toLocaleString("en-GB");
const NOTE = "Stadio is fan-made and isn't affiliated with, or endorsed by, any club or stadium. Each ground is a model built by eye in Stadio; its capacity is Stadio's estimate for this build, not the ground's official figure.";

const head = (site, path, title, desc, img, ld) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${site}${path}">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Stadio">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${site}${path}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
:root{--bg:#eef1ec;--card:#f7f8f5;--ink:#17201b;--soft:#55625a;--line:#d3d9d1;--accent:#2b5a87;--on:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#111714;--card:#18201c;--ink:#eef1ec;--soft:#a9b5ad;--line:#2c3631;--accent:#7fb2e0;--on:#0d1a26}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 48px}
nav{font-size:15px;margin-bottom:14px}nav a{color:var(--soft)}
h1{font-size:clamp(28px,6vw,40px);line-height:1.1;margin:6px 0 12px}
h2{font-size:20px;margin:28px 0 8px}
img{width:100%;height:auto;border-radius:12px;display:block;border:1px solid var(--line)}
.lede{font-size:18px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0;padding:0;list-style:none}
.facts li{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.facts b{display:block;font-size:13px;color:var(--soft);font-weight:600}
.go{display:inline-block;background:var(--accent);color:var(--on);text-decoration:none;font-weight:700;padding:13px 22px;border-radius:10px;margin:6px 0;min-height:44px}
.list{list-style:none;padding:0;display:grid;gap:14px}
.list a{display:block;color:inherit;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.list a span{display:block;padding:10px 14px}.list img{border:0;border-radius:0}
small{color:var(--soft);display:block;margin-top:32px;font-size:14px}
a{color:var(--accent)}
</style>
</head>
<body>
<main>
`;
const foot = `<small>${esc(NOTE)}</small>
</main>
</body>
</html>
`;

export function groundPages(dist, site){
  const all = JSON.parse(readFileSync(new URL("./grounds.json", import.meta.url), "utf8")), G = all.filter(g => g.d);
  const dir = new URL("grounds/", dist); mkdirSync(dir, { recursive: true });
  for (const f of ["grounds.json", ...all.map(g => `${g.slug}-small.jpg`)]) if (existsSync(new URL(f, import.meta.url))) copyFileSync(new URL(f, import.meta.url), new URL(f, dir));
  for (const g of G){
    const path = `grounds/${g.slug}/`, img = `${site}grounds/${g.slug}.jpg`, open = `/?g=${encodeURIComponent(g.name)}#d=${g.d}`;
    const title = `${g.name} 3D model (${g.club}) | Stadio`;
    const desc = `Explore a 3D model of ${g.name}, home of ${g.club} in ${g.city}. Walk round it, see the view from any seat, then change it or build your own ground, free in your browser.`;
    const others = G.filter(o => o !== g).map(o => `<a href="/grounds/${o.slug}/">${esc(o.name)}</a>`).join(" · ");
    copyFileSync(new URL(`./${g.slug}.jpg`, import.meta.url), new URL(`${g.slug}.jpg`, dir));
    mkdirSync(new URL(`${g.slug}/`, dir), { recursive: true });
    writeFileSync(new URL(`${g.slug}/index.html`, dir), head(site, path, title, desc, img, {
      "@context": "https://schema.org", "@type": "WebPage", name: title, url: site + path, description: desc, image: img,
      isPartOf: { "@type": "WebSite", name: "Stadio", url: site },
      about: { "@type": "StadiumOrArena", name: g.name, address: { "@type": "PostalAddress", addressLocality: g.city, addressCountry: g.country } },
    }) + `<nav><a href="/">Stadio</a> › <a href="/grounds/">Grounds</a> › ${esc(g.name)}</nav>
<h1>${esc(g.name)} in 3D</h1>
<img src="/grounds/${g.slug}.jpg" width="1200" height="630" alt="A 3D model of ${esc(g.name)} built in Stadio">
<p class="lede">${esc(g.intro)}</p>
<p><a class="go" href="${open}">Open ${esc(g.name)} in 3D</a></p>
<ul class="facts">
<li><b>Home of</b>${esc(g.club)}</li>
<li><b>Where</b>${esc(g.city)}, ${esc(g.country)}</li>
<li><b>Opened</b>${g.opened}</li>
<li><b>This build holds</b>${n(g.cap)}</li>
</ul>
<h2>What's in this build</h2>
<ul>${g.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
<h2>Make it your own</h2>
<p>Open it in Stadio and tap any stand to reshape it: add a tier, change the roof, fill in a corner, switch on the floodlights for a night match, or sit in any seat to see the view. When you're happy, share a link to your version.</p>
<p><a class="go" href="${open}">Open in 3D</a></p>
<h2>More grounds</h2>
<p>${others} · <a href="/grounds/">All grounds</a> · <a href="/">Start from a bare pitch</a></p>
` + foot);
  }
  const title = "Famous grounds in 3D | Stadio", desc = "Real football and rugby grounds rebuilt in 3D in Stadio. Open one, walk round it, change it, or build your own stadium, free in your browser.";
  writeFileSync(new URL("index.html", dir), head(site, "grounds/", title, desc, `${site}og.png`, {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: site + "grounds/", description: desc,
    hasPart: G.map(g => ({ "@type": "WebPage", name: `${g.name} in 3D`, url: `${site}grounds/${g.slug}/` })),
  }) + `<nav><a href="/">Stadio</a> › Grounds</nav>
<h1>Famous grounds in 3D</h1>
<p class="lede">Real grounds, rebuilt in Stadio. Open one to walk round it, sit in any seat, or change it into your own.</p>
<ul class="list">${G.map(g => `<li><a href="/grounds/${g.slug}/"><img src="/grounds/${g.slug}.jpg" width="1200" height="630" alt="" loading="lazy"><span><b>${esc(g.name)}</b>, ${esc(g.club)} · ${esc(g.city)}</span></a></li>`).join("\n")}</ul>
<p><a class="go" href="/">Build your own stadium</a></p>
` + foot);
  return ["grounds/", ...G.map(g => `grounds/${g.slug}/`)];
}
