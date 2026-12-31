// Builds index.html (one self-contained, minified page) from the files in src/.
// three.js and the fonts are packed into the page too, so it never depends on another website being up.
// Run: npm install   (once)   then   npm run build
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { transformSync, buildSync, build as bundle } from "esbuild";
import { minify } from "terser";
import { slimThree, squeezeTagged } from "./slim-three.mjs";
import { groundPages } from "./grounds/pages.mjs";

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const src = f => read("./src/" + f);
const dev = process.argv.includes("--dev"); // unminified, easier to debug

// The app's code, joined in this order into one shared scope: each file can use what the files before it define.
const FILES = [
  "data.js", "core.js",
  "build/basics.js", "build/atmosphere.js", "build/architecture.js", "build/fittings.js", "build/walls.js", "build/roofs-site.js", "build/trusses.js", "build/ground-roof.js", "build/neighbourhood.js", "build/views.js", "build/leveller.js",
  "build/setup.js", "build/gangways.js", "build/tiers.js", "build/stand-outside.js", "build/stand.js", "build/layouts.js", "build/totals.js", "build/track.js", "build/finish.js", "build/stadium.js",
  "ui/cards.js", "ui/readout.js", "ui/camera.js", "ui/stand-editor.js", "ui/ground.js", "ui/saving.js", "ui/simple.js", "ui/welcome.js", "ui/analytics.js",
];
// if the 3D engine didn't arrive (a page cut off part way), boot.js shows a card instead of the app starting
const appCode = FILES.map(src).join("\n");
const js = "(function(){\nif (typeof THREE === \"undefined\" || !THREE.OrbitControls){ if (window.gwNo3D) window.gwNo3D(); return; }\n" + squeezeTagged(appCode) + "\n})();\n";
const css = src("styles.css");
const body = src("body.html");
const boot = src("boot.js");

// three.js only ships as modules now, so its core and the orbit controls are bundled into one plain script that sets
// window.THREE, which the app's code uses. Only the parts the app names (THREE.Something anywhere in its files) are
// kept, which leaves out most of the library; the list is worked out here, so there's nothing to keep up to date.
// Add-ons (camera controls) live in their own files; any of these the app names is bundled too.
const ADDONS = {OrbitControls:"controls/OrbitControls.js"};
const named = [...new Set(appCode.match(/\bTHREE\.[A-Za-z0-9_]+/g).map(n => n.slice(6)))].sort();
const used = named.filter(n => !ADDONS[n]), addons = named.filter(n => ADDONS[n]);
const three = (await bundle({
  stdin: { contents: `import { ${used.join(", ")} } from "three";\n` + addons.map(n => `import { ${n} } from "three/examples/jsm/${ADDONS[n]}";\n`).join("") +
    `window.THREE = { ${named.join(", ")} };`, resolveDir: new URL(".", import.meta.url).pathname },
  bundle: true, minify: !dev, format: "iife", target: "es2020", write: false, legalComments: "none", plugins: [slimThree(appCode)], // (see slim-three.mjs)
})).outputFiles[0].text;

// Vercel Web Analytics: bundle the inject function into the page
const analytics = buildSync({
  stdin: { contents: `import { inject } from "@vercel/analytics";\nwindow.__vercelAnalyticsInject = inject;`, resolveDir: new URL(".", import.meta.url).pathname },
  bundle: true, minify: !dev, format: "iife", target: "es2020", write: false, legalComments: "none",
}).outputFiles[0].text;

// Latin subsets only: the page is in English. font-display:swap shows text straight away in a fallback font.
const FONTS = [
  // Numbers and small labels use each device's own typewriter-style font (see --f-mono in styles.css), to keep the page small.
  // All in src/fonts. Inter Display Bold isn't on npm as its own font: Inter (OFL, see INTER-LICENSE.txt) fixed at its
  // display size and bold, and trimmed to the letters, accents and punctuation headlines use. IBM Plex Sans (OFL, see
  // PLEX-LICENSE.txt) is @fontsource's Latin subset with the hinting taken out (pyftsubset --no-hinting), which
  // today's browsers ignore anyway: same letters, a quarter smaller.
  ["Inter Display", "inter-display", [700]],
  ["IBM Plex Sans", "ibm-plex-sans", [400, 500]], // 500 also stands in for bold (styles.css turns off fake bold)
];
const fontCss = FONTS.flatMap(([family, pkg, weights]) => weights.map(w => {
  const file = `./src/fonts/${pkg}-latin-${w}.woff2`;
  const data = readFileSync(new URL(file, import.meta.url)).toString("base64");
  return `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
})).join("\n");

const min = (code, loader) => dev ? code : transformSync(code, { minify: true, target: "es2020", loader }).code;
// the app's code and three.js are squeezed again by terser, which gets them about 3% smaller than esbuild does alone
const squeeze = async code => dev ? code : (await minify(code, {ecma: 2020, compress: {passes: 3}, format: {ecma: 2020}})).code;
const outJs = await squeeze(min(js, "js")), outThree = await squeeze(three);
const outBoot = min(boot, "js");
const outCss = min(css, "css");
const outBody = dev ? body : body.replace(/\n\s+/g, "\n");

// The site's one true address, used for search engines (canonical link, sitemap) and link previews.
const SITE = process.env.SITE_URL || "https://www.buildstadio.app/";
// Worded round what people search for (Search Console and keyword volumes, Dec 2026): "stadium builder",
// "design a football stadium", "stadium designer", "stadium creator".
const TITLE = "Stadio: Free Stadium Builder – Design a Football Stadium in 3D";
const DESC = "Stadio is a free 3D stadium builder and stadium designer that runs in your browser. Design your own football stadium from a real ground or a bare pitch, see the view from any seat, check capacity and safety as you build, and watch it under the lights in a kick-off flyover.";

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#eef1ec" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111714" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="${SITE}">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-192.png">
<link rel="manifest" href="manifest.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Stadio">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}og.png?v=2"><!-- bump v when og.png changes, so apps that cached the old card fetch the new one -->
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({"@context": "https://schema.org", "@type": "WebApplication", name: "Stadio", url: SITE, description: DESC,
  applicationCategory: "DesignApplication", operatingSystem: "Any (runs in the browser)", browserRequirements: "Requires WebGL",
  isAccessibleForFree: true, offers: {"@type": "Offer", price: "0", priceCurrency: "GBP"}, image: SITE + "og.png",
  alternateName: ["Stadio stadium builder", "Stadio stadium creator"], inLanguage: "en-GB",
  keywords: "stadium builder, stadium designer, stadium creator, design a football stadium, football stadium design, 3D stadium builder",
  featureList: ["Design a football, rugby or athletics stadium in 3D", "Start from a real ground or a bare pitch", "See the view from any seat",
    "Capacity and safety checks as you build", "Kick-off flyover under the floodlights", "Share your stadium with a link"]})}</script>
<style>${fontCss}
${outCss}</style>
</head>
<body>
${outBody}
<script>${outBoot}</script>
<script>${outThree}</script>
<script>${outJs}</script>
<script>${analytics}</script>
<script>if(window.__vercelAnalyticsInject&&location.protocol==="https:"&&!/localhost|-git-|-projects\\.vercel\\.app$/.test(location.hostname)){window.__vercelAnalyticsInject();}</script>
</body>
</html>
`;
writeFileSync(new URL("./index.html", import.meta.url), html);
// dist/ holds just the files a web host needs (Vercel, Netlify and similar publish this folder).
const dist = new URL("./dist/", import.meta.url);
rmSync(dist, { recursive: true, force: true }); mkdirSync(dist);
writeFileSync(new URL("index.html", dist), html);
// Search engines may crawl everything (link-preview bots need the share pictures under /api/), and here's the list of
// pages. Share links (/s/...) ask not to be listed in search results themselves.
writeFileSync(new URL("robots.txt", dist), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
const pages = ["", ...groundPages(dist, SITE)]; // the app, then a page per real ground (grounds/pages.mjs)
// llms.txt: a short plain-text summary for AI assistants (ChatGPT, Claude, Perplexity and the like), which mostly read
// a page's text without running its code, so they can't see what the 3D app does. See llmstxt.org.
writeFileSync(new URL("llms.txt", dist), `# Stadio

> ${DESC}

Stadio (${SITE}) is a free stadium builder for football, rugby and athletics fans. Nothing to install or sign up for: it runs in any modern browser, on a phone or a computer.

## What you can do
- Design your own football stadium in 3D, stand by stand: tiers, roofs, corners, walls and floodlights
- Start from a famous real ground, a ready-made layout or a bare pitch, or tap "Surprise me"
- See the view from any seat, with obstructed views marked
- Get the capacity and safety checks as you build, with one-tap fixes
- Watch your ground under the lights in a kick-off flyover
- Share your stadium with a link

## Pages
- [Stadio, the stadium builder](${SITE}): the app itself
- [Real grounds built in Stadio](${SITE}grounds/)
${JSON.parse(read("./grounds/grounds.json")).map(g => `- [${g.name}, ${g.city}: built in Stadio](${SITE}grounds/${g.slug}/)`).join("\n")}
`);
writeFileSync(new URL("sitemap.xml", dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
for (const f of ["sw.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "og.png"]) copyFileSync(new URL("./" + f, import.meta.url), new URL(f, dist));
console.log(`index.html written: ${(html.length / 1024).toFixed(0)} KB${dev ? " (dev, unminified)" : ""}`);
