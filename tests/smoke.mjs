// End-to-end smoke test: opens the built index.html in a real browser at desktop and phone sizes and clicks through
// the main features, failing on any error. Run: npm test   (after npm run build)
// Quick mode (npm run test:quick, what GitHub runs on a pull request): the pinned capacities, then the features once,
// at phone size only.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const types = { html: "text/html", svg: "image/svg+xml", png: "image/png", webmanifest: "application/manifest+json", js: "text/javascript" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split(/[?#]/)[0]).replace(/^\/+/, "") || "index.html";
  try { const body = readFileSync(new URL(path, root)); res.writeHead(200, { "content-type": types[path.split(".").pop()] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`, unlocked = base + "?wrestleball"; // (the owner's view, with Wrestleball offered)

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? "  ok  " : "  FAIL"} ${what}`); if (!ok) failures++; };
const browser = await chromium.launch();
// New visitors start in Simple mode; these checks reach every control, so they run in Advanced unless a check says otherwise.
{ const open = browser.newContext.bind(browser);
  // Old Trafford and Ibrox have no button on Start for now, but their designs are still in the app (and their numbers pinned),
  // so the checks get a plain button for each, unless they ask for the page just as visitors see it (asIs).
  browser.newContext = async ({ asIs, ...o } = {}) => { const c = await open(o);
    if (!asIs) await c.addInitScript(() => addEventListener("DOMContentLoaded", () => { const at = document.querySelector('#presets [data-p="blank"]');
      if (at) at.insertAdjacentHTML("afterend", '<button class="btn" data-p="ot">Old Trafford<small>test</small></button><button class="btn" data-p="ibrox">Ibrox<small>test</small></button>'); }));
    await c.addInitScript(() => { try { if (!localStorage.getItem("groundworks-mode")) localStorage.setItem("groundworks-mode", "advanced"); } catch(e) {} }); return c; }; }

// Pinned numbers: the exact capacity and number of check issues of the default design and every preset, kept in
// tests/expected.json. Any change to the maths that moves one of them fails here, showing the old and new number.
// After a deliberate change, run: npm run update-expected
const expectedFile = new URL("./expected.json", import.meta.url);
const updating = process.argv.includes("--update-expected");
const quick = process.argv.includes("--quick");
{
  console.log("\npinned capacities");
  // a small window: this step only reads numbers, and drawing each design at full size took most of its time
  const ctx = await browser.newContext({ viewport: { width: 420, height: 480 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  await page.goto(unlocked, { timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy());
  const numbers = () => page.evaluate(() => ({ capacity: window.__gw.last().total, issues: window.__gw.last().issues.length }));
  const found = { default: await numbers() };
  await page.click("#welcome [value=\"go\"]");
  for (const p of await page.$$eval("#presets button[data-p]", bs => bs.map(b => b.dataset.p))) {
    await page.evaluate(() => { window.__before = window.__gw.last(); });
    await page.click(`#presets [data-p="${p}"]`);
    await page.waitForFunction(() => !window.__gw.busy() && window.__gw.last() !== window.__before);
    found[p] = await numbers();
  }
  await ctx.close();
  if (updating) {
    writeFileSync(expectedFile, JSON.stringify(found, null, 2) + "\n");
    for (const [k, v] of Object.entries(found)) console.log(`        ${k}: ${v.capacity} capacity, ${v.issues} issue(s)`);
    console.log("\ntests/expected.json updated");
    await browser.close(); server.close(); process.exit(0);
  }
  let expected = {};
  try { expected = JSON.parse(readFileSync(expectedFile, "utf8")); } catch { check(false, "tests/expected.json can be read (run npm run update-expected to make it)"); }
  for (const k of new Set([...Object.keys(expected), ...Object.keys(found)])) {
    const was = expected[k], now = found[k], what = k === "default" ? "the default design" : `preset "${k}"`;
    if (!was) { check(false, `${what} isn't in tests/expected.json (now ${now.capacity} capacity, ${now.issues} issue(s))`); continue; }
    if (!now) { check(false, `${what} is in tests/expected.json but no longer in the app`); continue; }
    check(now.capacity === was.capacity, now.capacity === was.capacity ? `${what} capacity is ${was.capacity}` : `${what} capacity changed: was ${was.capacity}, now ${now.capacity} (${now.capacity > was.capacity ? "+" : ""}${now.capacity - was.capacity})`);
    check(now.issues === was.issues, now.issues === was.issues ? `${what} has ${was.issues} check issue(s)` : `${what} check issues changed: was ${was.issues}, now ${now.issues}`);
  }
}

// Real grounds: the ones on Start come from grounds/grounds.json; each ground page's capacity is the app's, and their warnings
// aren't pointed out until the visitor changes something (Results lists them all along)
{
  console.log("\nreal grounds");
  const list = JSON.parse(readFileSync(new URL("grounds/grounds.json", root), "utf8")), errors = [];
  const ctx = await browser.newContext({ asIs: true, viewport: { width: 390, height: 664 } }), page = await ctx.newPage(); page.setDefaultTimeout(60000); page.on("pageerror", e => errors.push(e.message));
  await ctx.addInitScript(() => { try { localStorage.setItem("groundworks-welcomed", "1"); } catch(e) {} });
  const idle = () => page.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy() && window.__gw.last().total > 0);
  const now = () => page.evaluate(() => ({ cap: window.__gw.last().total, red: !!document.querySelector("#hudChecks .bad") || !document.getElementById("paneBadge").hidden, cards: document.querySelectorAll("#safety .card").length, url: location.search + location.hash }));
  const opened = {};
  for (const g of list){
    await page.goto("about:blank"); await page.goto(`${base}?g=${encodeURIComponent(g.name)}#d=${g.d}`); await idle(); const n = opened[g.slug] = await now();
    check(n.cap === g.cap, `${g.name}'s page has the app's capacity (${g.cap}; the app says ${n.cap})`);
    check(!n.red && n.cards > 0 && !n.url, `${g.name} opened from its page doesn't point out its warnings, but Results lists them`); }
  await page.waitForSelector("#reals [data-ground]");
  const names = await page.$$eval("#reals button", bs => bs.map(b => b.querySelector("span").firstChild.data)), pics = await page.waitForFunction(() => [...document.querySelectorAll("#reals img")].every(i => i.naturalWidth > 0 && /-small/.test(i.src))).then(() => true, () => false);
  check(names.join() === list.map(g => g.name).join() && pics, `Start offers the real grounds, each with its small picture (${names.join(", ")})`);
  check(!(await page.locator('[data-p="ot"], [data-p="ibrox"]').count()), "Old Trafford and Ibrox aren't offered for now");
  for (const g of list){
    await page.evaluate(() => { window.__before = window.__gw.last(); }); await page.click(`#reals [data-ground="${g.slug}"]`);
    await page.waitForFunction(() => window.__gw.last() !== window.__before); await idle(); const n = await now();
    check(!n.red && n.cap === g.cap && n.cards === opened[g.slug].cards, `${g.name} opens from Start the same way`); }
  await page.click("#undoBtn"); await page.waitForTimeout(300); await idle(); const undone = await now();
  await page.click("#nightBtn"); await idle(); const night = await now(); await page.reload(); await idle(); const again = await now();
  await page.click('#panes [data-pane="seats"]'); await page.click('#editor [data-act="addTier"]'); await page.waitForTimeout(300); await idle(); const edited = await now();
  check(!undone.red && !night.red && !again.red && edited.red, "undoing back to a real ground, night and a reload don't bring its warnings up; changing the ground does");
  check(errors.length === 0, "no errors" + (errors.length ? `: ${errors.join("; ")}` : ""));
  await ctx.close();
}

// The checks and one-tap fixes themselves: pieces of seating that share a name, gangways cut short, floodlights in the seats, fixes that do nothing
{
  console.log("\nthe checks and their one-tap fixes");
  const ctx = await browser.newContext({ viewport: { width: 420, height: 480 } });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(60000);
  page.on("pageerror", e => errors.push(e.message));
  const idle = () => page.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy() && window.__gw.last());
  await page.goto(base); await idle();
  await page.evaluate(() => { const w = document.getElementById("welcome"); if (w.open) w.close(); });
  const start = await page.evaluate(() => window.__gw.state()), SIDES = ["N", "S", "E", "W"];
  let n = 0; const open = async change => { const s = JSON.parse(JSON.stringify(start)); change(s); // the default ground with a few changes, opened from a link
    await page.goto(`${base}?t=${++n}#d=j${Buffer.from(JSON.stringify(s)).toString("base64url")}`); await idle(); };
  const tier = (rows, rake, more) => ({type:"seated", rows, rake, auto:true, over:0, gap:3, pillars:false, ...more});
  const fixes = key => page.evaluate(k => { const is = window.__gw.last().issues.find(i => i.key === k); return is ? [is.fix, ...(is.alts || [])].filter(Boolean).map(f => f.label) : null; }, key);
  const press = async (key, label) => { await page.evaluate(([k, l]) => { const L = window.__gw.last().issues, i = L.findIndex(x => x.key === k), j = L[i].alts ? L[i].alts.findIndex(a => a.label === l) : -1; document.querySelector(`#safety [data-fix="${i}"]${j < 0 ? ":not([data-alt])" : `[data-alt="${j}"]`}`).click(); }, [key, label]); await page.waitForTimeout(80); await idle(); };

  // how many gangways an emergency counts on: worked out from how much quicker it is with gates at the front than without
  const gangways = async run => { const t = []; for (const gates of [true, false]){ await open(s => { for (const k of SIDES) s.stands[k].tiers = [tier(k === "N" ? 30 : 6, 24)]; s.design.pitchGates = gates;
      if (run){ for (const k of SIDES) Object.assign(s.stands[k], {run0:run, run1:run}); for (const k in s.corners) s.corners[k].cut = "gap"; } }); t.push(await page.evaluate(() => { const D = window.__gw.last(), S = window.__gw.state(); return {total: D.total, per: 1/(D.slowestEm*S.limits.flow*S.design.gangWidth), N: D.slowestEm}; })); }
    return t; };
  const seatsN = async run => { await open(s => { for (const k of SIDES) s.stands[k].tiers = [tier(k === "N" ? 30 : 6, 24)]; if (run){ for (const k of SIDES) Object.assign(s.stands[k], {run0:run, run1:run}); for (const k in s.corners) s.corners[k].cut = "gap"; } }); return page.evaluate(() => +[...document.querySelectorAll("#breakdown .bd summary")].find(e => /Main stand/.test(e.textContent)).children[1].textContent.match(/[\d,]+/)[0].replace(/,/g, "")); };
  const count = async run => { const [on, off] = await gangways(run); return (on.per - off.per)*await seatsN(run); }, plain = await count(0), clipped = await count(30);
  check(plain > 3 && clipped <= plain + 1.1, `a stand whose ends are cut off at the corners only counts the gangways that reach the front as ways out (${plain.toFixed(1)} on a plain stand, ${clipped.toFixed(1)} on one that runs on 30 m each way)`);

  const inSeats = []; for (const d of [{N:[50,0,18], S:[34,0,35], W:[32,0,17]}, {N:[39,26,9], S:[52,0,17], E:[45,0,8]}]){
    await open(s => { s.floodlights = "masts"; for (const k of SIDES){ s.stands[k].tiers = d[k] ? [tier(d[k][0], 24)] : []; if (d[k]) Object.assign(s.stands[k], {run0:d[k][1], run1:d[k][2]}); } });
    inSeats.push(await page.evaluate(() => window.__gw.last().obstructed.blocks.filter(b => b.cause === "mast").length)); }
  check(inSeats.every(b => !b), `corner floodlights stand clear of stands that run on past the pitch (parts of a stand with one in the way: ${inSeats.join(", ")})`);

  await open(s => { for (const k of SIDES){ s.stands[k].tiers = [tier(26, 24), tier(20, 32, {over:8, pillars:true})]; s.stands[k].roof.support = "columns"; } s.groundRoof = Object.assign({}, s.groundRoof, {on:true}); });
  const offered = await fixes("obstructed:N"), before = await page.evaluate(() => window.__gw.last().restricted); await press("obstructed:N"); const after = await page.evaluate(() => window.__gw.last().restricted);
  check(offered && !offered.includes("Cantilever the roof") && after < before, `under one roof over the whole ground, the fix for pillars does something (${offered}: ${before} restricted seats, then ${after})`);

  // a corner stand too shallow to see from: tucking it lower isn't enough, but fewer rows are, so the stand should still be there
  await open(s => { s.setback = 3; s.keepClose = false; s.standard = "custom"; s.limits.seatRake = 45; s.limits.minC = 60; s.stands.N.tiers = [tier(10, 24)]; s.stands.E.tiers = [tier(10, 24)];
    s.cornerCustom = [tier(20, 20), tier(25, 30, {over:16, gap:9})]; for (const k in s.corners) s.corners[k].mode = k === "NE" ? "stand" : "open"; });
  const key = await page.evaluate(() => (window.__gw.last().issues.find(i => i.key.startsWith("C:") && i.key.includes("corner")) || {}).key), ways = key && await fixes(key); if (key) await press(key, "Tuck it lower");
  const left = await page.evaluate(k => ({mode: window.__gw.state().corners.NE.mode, total: window.__gw.last().total, still: window.__gw.last().issues.some(i => i.key === k)}), key);
  check(key && ways.includes("Tuck it lower") && !left.still && left.mode === "stand", `a one-tap fix goes on to the next option when the first isn't enough (Tuck it lower: ${left.total} places, corner ${left.mode === "stand" ? "kept" : "taken away"})`);

  // low roofs: one that slopes down towards the play hides a high ball, whether it's the stand's own or the one over the whole ground, and raising it works
  const low = {}; for (const [what, over, match] of [["its own roof", false], ["a roof matched to another stand's", false, true], ["one roof over the ground", true]]){
    const roofs = async (tilt, lift) => { await open(s => { for (const k of SIDES){ s.stands[k].tiers = [tier(30, 24)]; Object.assign(s.stands[k].roof, {shape:"slope", support:"none", reach:2, tilt, lift}); } if (match) s.stands.N.roof.match = "S"; if (over) s.groundRoof = Object.assign({}, s.groundRoof, {on:true, shape:"follow", height:"level", cover:"ring", support:"ribs", reach:2, back:1.5, curve:0, tilt, lift}); });
      return page.evaluate(() => window.__gw.last().obstructed.stands.N ? window.__gw.last().obstructed.stands.N.causes.roof || 0 : 0); };
    const high = await roofs(4, 6), droop = await roofs(-12, 2), ways = await fixes("obstructed:N") || []; if (ways[0] === "Raise the roof") await press("obstructed:N");
    const now = await page.evaluate(([over, match]) => { const S = window.__gw.state(); return {lift: over ? S.groundRoof.lift : S.stands[match ? "S" : "N"].roof.lift, left: window.__gw.last().issues.some(i => i.key === "obstructed:N")}; }, [over, match]);
    low[what] = {ok: high === 0 && droop > 100 && ways[0] === "Raise the roof" && now.lift > 2 && !now.left, says: `${Math.round(droop)} seats, clear once raised from 2 m to ${now.lift} m`}; }
  check(Object.values(low).every(r => r.ok), `a low roof sloping down in front of the fans counts as in the way of a high ball, and Raise the roof clears it (${Object.entries(low).map(([k, r]) => k + ": " + r.says).join("; ")})`);
  const roofed = async kind => { await open(s => { for (const k of SIDES){ s.stands[k].tiers = [tier(25, 26)]; Object.assign(s.stands[k].roof, {shape:"slope", support:"none", reach:3, tilt:0, lift:2}); } if (kind){ s.sport = "custom"; s.custom = {kind, W:16.5, H:4.5, r:0, surface:"grass", floor:0}; } });
    return page.evaluate(() => Object.values(window.__gw.last().obstructed.stands).reduce((n, x) => n + (x.causes.roof || 0), 0)); };
  const fb = await roofed(""), wb = await roofed("wrestleball");
  check(fb > 100 && wb === 0, `there's no high ball in Wrestleball, so the same low roof isn't in the way there (${Math.round(fb)} seats in football, ${Math.round(wb)} in Wrestleball)`);
  // a corner stand's own roof, worked with the controls under Corners: it slopes to meet its neighbours', reaches out, and has a height of its own once the roofs aren't all lined up
  await open(s => { s.layout = "hybrid"; s.cornerShape = "curved"; s.corner = 3; s.roofAlign = true; s.bowl.tiers = [tier(20, 24)]; s.cornerCustom = [tier(20, 28)];
    for (const c of ["NE","SE","SW","NW"]) s.corners[c] = {mode:"stand", roof:true};
    for (const k of SIDES){ s.stands[k].tiers = [tier(20, 28)]; Object.assign(s.stands[k], {wrap0:0, wrap1:0}); Object.assign(s.stands[k].roof, {shape:"slope", support:"none", reach:2, tilt:-10, lift:6}); } });
  const settle = async () => { await page.waitForTimeout(100); await idle(); };
  await page.evaluate(() => document.querySelector('#tabs [data-tab="C"]').click()); await settle();
  const corn = async (q, v) => { const there = await page.evaluate(([q, v]) => { const el = document.querySelector("#editor " + q); if (!el) return false; if (el.type === "checkbox") el.click(); else { el.value = v; if (el.type === "range") el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); } return true; }, [q, v]); await settle();
    return page.evaluate(there => { const L = window.__gw.last(), g = key => { const a = L.screenCtx.anchors.find(a => a.key === key), r = a.RR[Math.floor(a.RR.length/2)]; return {front:r.y(0), back:r.y(1), in:r.inner}; }; return {there, seats:L.total, NE:g("NE"), NW:g("NW"), N:g("N")}; }, there); };
  const c0 = await corn("#nothing"), c1 = await corn('[data-croof="NE"][data-cf="tilt"]', "-10"), c2 = await corn('[data-croof="NE"][data-cf="reach"]', "8"), c3 = await corn('.cornerbox [data-p="roofAlign"]'), c4 = await corn('[data-corner="NE"][data-cf="match"]', ""), c5 = await corn('[data-croof="NE"][data-cf="lift"]', "14");
  check([c1, c2, c3, c4, c5].every(c => c.there && c.seats === c0.seats) && c0.NE.front - c0.N.front > 4 && Math.abs(c1.NE.front - c1.N.front) < 1.5 && Math.abs(c1.NW.front - c0.NW.front) < .01 && c1.NE.in - c2.NE.in > 5 && c5.NE.back - c4.NE.back > 7 && Math.abs(c5.N.back - c4.N.back) < .01, `a corner stand's roof can be sloped to meet its neighbours', reach further out and sit higher, on its own (front edges ${(c0.NE.front - c0.N.front).toFixed(1)} m apart, then ${Math.abs(c1.NE.front - c1.N.front).toFixed(1)} m; ${(c5.NE.back - c4.NE.back).toFixed(1)} m higher)`);
  // a side with a roof but no tiers of its own, over a lower bowl: its roof wraps round the corners, up to the stands there, and no seats come or go
  const lone = {}; for (const [what, flat, mode] of [["stands with curved ends", false, "open"], ["stands with flat ends", true, "open"], ["corner stands", true, "stand"]]){
    const at = async wrap => { await open(s => { s.layout = "hybrid"; s.cornerShape = "curved"; s.corner = 12; s.bowl.tiers = [tier(20, 24)]; s.cornerCustom = [tier(8, 28)];
        for (const c of ["NE","SE","SW","NW"]) s.corners[c] = {mode, roof:false};
        for (const k of SIDES){ s.stands[k].tiers = k === "S" ? [] : [tier(15, 30)]; Object.assign(s.stands[k], {wrap0:.2, wrap1:.2, squareEnds:flat && k !== "S"}); Object.assign(s.stands[k].roof, {shape:"slope", support:"none", reach:2, tilt:3, lift:6}); }
        s.stands.S.wrap0 = s.stands.S.wrap1 = wrap; });
      return page.evaluate(() => ({seats: window.__gw.last().total, covered: Math.round(window.__gw.last().covered)})); };
    const off = await at(0), on = await at(1), more = on.covered - off.covered; lone[what] = {ok: on.seats === off.seats && (mode === "stand" ? more === 0 : more > 300), says: `${more} more covered, ${on.seats - off.seats} more seats`}; }
  check(Object.values(lone).every(r => r.ok), `a roof on a side with no tiers wraps round its corners, without taking anyone's seats or a corner stand's place (${Object.entries(lone).map(([k, r]) => k + ": " + r.says).join("; ")})`);
  // a side with no tiers of its own, over a lower bowl, left out from under the one roof: the roof stops short of it, a roof of its own takes over, and its height setting works
  { const bare = async (groof, own) => { await open(s => { s.layout = "hybrid"; s.cornerShape = "curved"; s.corner = 12; s.bowl.tiers = [tier(20, 24)]; s.groundRoof = Object.assign({}, s.groundRoof, {on:true, shape:"follow", cover:"ring", support:"ribs", height:"stands", reach:2, back:1.5, lift:5, tilt:0, curve:0, wall:false});
      for (const k of SIDES){ s.stands[k].tiers = k === "S" ? [] : [tier(15, 30)]; Object.assign(s.stands[k].roof, {shape: k !== "S" || own ? "slope" : "none", support:"none", reach:2, tilt:3, lift:6}); } Object.assign(s.stands.S, {groof, wrap0:1, wrap1:1}); });
    return page.evaluate(() => { const L = window.__gw.last(); let y = null; for (let z=40;z<80 && y == null;z+=1){ const h = window.__gw.hit([9, 120, z], [9, 0, z]); if (h && /^roof/.test(h.what)) y = h.at[1]; } return {seats:L.total, cover:L.covered/L.total, y}; }); };
  const under = await bare({}), left = await bare({under:false}), ownr = await bare({under:false}, true), higher = await bare({lift:8});
  check(under.y != null && under.cover > .95 && left.y == null && left.cover < .85 && ownr.y != null && Math.abs(ownr.y - under.y) > 1 && ownr.cover > .95 && Math.abs(higher.y - under.y - 8) < .5 && [left, ownr, higher].every(r => r.seats === under.seats), `a side with no tiers of its own can be left out from under the one roof, or have the roof over it raised (${Math.round(under.cover*100)}% under cover, ${Math.round(left.cover*100)}% with it left out, ${Math.round(ownr.cover*100)}% with a roof of its own)`); }
  // a taller stand's roof set to match a lower one's: it angles down to it, the stand stays as it is, and it never hides a high ball
  const dip = {}; for (const [what, rows, tilt] of [["a bit taller", 30, 4], ["much taller", 45, 4], ["with a steep tilt of its own", 35, -12]]){
    const at = async match => { await open(s => { for (const k of SIDES){ s.stands[k].tiers = [tier(k === "N" ? rows : 20, 28)]; Object.assign(s.stands[k].roof, {shape:"slope", support:"none", reach:2, tilt:4, lift:5}); } Object.assign(s.stands.N.roof, {match, tilt}); });
      return page.evaluate(() => { const L = window.__gw.last(), g = k => { const ys = []; // looking straight down, from the middle of the pitch out: the roof's front edge, then its back
          for (let d=20;d<130;d+=.1){ const p = k === "N" ? [9, 0, -d] : [d, 0, 7], h = window.__gw.hit([p[0], 90, p[2]], p); if (h && /^roof/.test(h.what)) ys.push(h.at[1]); else if (ys.length) break; } return {front: ys[0], back: ys[ys.length - 1]}; }; return {seats: L.total, low: ((L.obstructed.stands.N || {}).causes || {}).roof || 0, N: g("N"), E: g("E"), said: (L.issues.find(i => i.key.startsWith("match:")) || {}).text || ""}; }); };
    const own = await at(""), on = await at("E"), gap = on.N.front - on.E.front;
    dip[what] = {ok: on.seats === own.seats && !on.low && on.N.back > on.E.back + .5 && (rows < 35 || on.N.front < on.N.back) && (Math.abs(gap) < .15 ? !on.said : gap > 0 && (gap < 1.1 || Math.abs(parseFloat((on.said.match(/stops ([\d.]+) m above/) || [])[1]) - gap) < .2)), gap, says: `front edges ${Math.abs(gap).toFixed(1)} m apart`}; }
  check(Object.values(dip).every(r => r.ok) && Math.abs(dip["a bit taller"].gap) < .15, `a taller stand's roof angles down to match a lower one's, with the same seats and no high ball hidden (${Object.entries(dip).map(([k, r]) => k + ": " + r.says).join("; ")})`);
  check(errors.length === 0, "no errors" + (errors.length ? `:\n        ${errors.join("\n        ")}` : ""));
  await ctx.close();
}

for (const [name, viewport] of [["desktop", { width: 1400, height: 900 }], ["phone", { width: 390, height: 844 }]].filter(([n]) => !quick || n === "phone")) {
  console.log(`\n${name} (${viewport.width}×${viewport.height})`);
  const ctx = await browser.newContext({ viewport, hasTouch: name === "phone" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => { window.__frames = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { window.__frames++; f(t); }); });
  const errors = [], external = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", r => { if (!r.url().startsWith(base) && !r.url().startsWith("data:")) external.push(r.url()); });

  const t0 = Date.now();
  await page.goto(unlocked, { timeout: 120000 });
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
  console.log(`        first frame after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check(external.length === 0, "loads nothing from other websites" + (external.length ? `: ${external.join(", ")}` : ""));
  check(await page.waitForFunction(() => document.getElementById("welcome").open, null, {timeout:5000}).then(() => true, () => false), "welcome card greets a first-time visitor"); // (it opens a moment after the first frame)
  await page.click("#welcome [value=\"go\"]");
  const cap = () => page.evaluate(() => window.__gw.last().total);
  // the layout: seven section tabs that fit without scrolling, folded groups of controls, Night match and the flyover in reach
  check(await page.locator("#panes [data-pane]").count() === 7 && await page.$eval("#panes", n => n.scrollWidth <= n.clientWidth + 1), "the seven section tabs fit without scrolling");
  check(await page.$$eval('details[data-keep^="look-"]', ds => ds.map(d => d.open).join()) === "true,false,false,false,false", "only the first group of the Look tab starts open");
  check(await page.$$eval('details[data-keep^="rules-"], #groundMore', ds => ds.length === 3 && ds.every(d => !d.open)), "the rules and the Ground tab's Advanced section start shut");
  check(await page.locator("#nightBtn").isVisible() && await page.locator('.shows [data-fly="play"]').isVisible(), "Night match and Kick-off flyover sit over the 3D view");
  await page.click("#nightBtn"); await page.waitForTimeout(300); const nightOn = await page.evaluate(() => window.__gw.state().night);
  await page.click("#nightBtn"); await page.waitForTimeout(300);
  // feature use is counted by name, once each, and nothing is sent anywhere from a test or a preview
  const used = await page.evaluate(() => ({names: window.__gw.counted(), script: !!document.querySelector('script[src*="gc.zgo.at"]')}));
  check(used.names.includes("use/nightBtn") && used.names.filter(n => n === "use/nightBtn").length === 1 && used.names.every(n => /^[a-zA-Z0-9]+(\/[A-Za-z0-9.-]+)*$/.test(n)) && !used.script && /off at this address/.test(await page.$eval("#gcStatus", e => e.textContent)), `feature use is counted by name only (${used.names.length} so far), and not sent from a test`);
  // See inside clears the roofs on the first tap, and puts them back on the second
  { const settle = async () => { await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(300); return page.evaluate(() => window.__gw.clearRoofs()); };
    const r0 = await settle(); await page.click("#seeBtn"); const r1 = await settle(); await page.click("#seeBtn"); const r2 = await settle();
    check(r0 === 0 && r1 > 0 && r2 === 0, `See inside makes the roofs see-through straight away, and solid again when tapped off (${r1} roof pieces)`); }
  check(nightOn === true && !(await page.evaluate(() => window.__gw.state().night)), "the Night match button switches the lights on and off");
  await page.$$eval("details[data-keep]", ds => ds.forEach(d => { d.open = true; })); await page.waitForTimeout(200); // open for the clicks below
  check(await page.evaluate(() => { const o = JSON.parse(localStorage.getItem("groundworks-open") || "{}"); return ["look-crowd", "look-pitchside", "ground-advanced", "rules-safety"].every(k => o[k] === true) && Object.values(o).every(Boolean); }), "the app remembers which groups were opened");
  check((await cap()) === 0 && (await page.evaluate(() => window.__gw.state().stands.N.tiers.length)) === 0, "a first visit starts on a bare pitch, with no stands");

  await page.click('[data-p="wrestle"]'); await page.waitForTimeout(300);
  await page.evaluate(() => { const b = document.getElementById("boards"); if (!b.checked){ b.checked = true; b.dispatchEvent(new Event("change")); } });
  await page.waitForTimeout(300);
  check(await page.evaluate(() => window.__gw.boards()), "sponsor boards go round a wrestleball pitch");
  for (const p of ["bowl", "leitch"]) {
    await page.click(`[data-p="${p}"]`); await page.waitForTimeout(300);
    check((await cap()) > 0, `preset "${p}" builds`);
  }
  // obstructed views: the Classic old ground has seats behind its pillars; a modern bowl has almost none. The colours go on and off.
  for (const p of ["leitch", "bowl"]) {
    await page.evaluate(() => { window.__before = window.__gw.last(); });
    await page.click(`[data-p="${p}"]`); await page.waitForFunction(() => !window.__gw.busy() && window.__gw.last() !== window.__before);
    const v = await page.evaluate(() => { const L = window.__gw.last(); return {total: L.total, restricted: L.restricted, pillars: Object.values(L.obstructed.stands).some(s => s.causes.pillar > 0)}; });
    if (p === "leitch") check(v.restricted > 0 && v.pillars, `the Classic old ground has restricted views behind its pillars (${v.restricted} seats)`);
    else check(v.restricted < v.total*.01, `a modern bowl has almost no restricted views (${v.restricted} of ${v.total} seats)`);
  }
  await page.click('[data-p="leitch"]'); await page.waitForTimeout(300);
  await page.click('#panes [data-pane="results"]'); await page.check("#obsToggle"); await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__gw.obsShown())) > 0, "Show obstructed views colours the restricted seats");
  await page.uncheck("#obsToggle"); await page.waitForTimeout(300); await page.click('#panes [data-pane="start"]');
  // upper tiers on their own outline, and façade looks
  for (const p of ["oval", "cartuja"]) {
    await page.click(`[data-p="${p}"]`); await page.waitForTimeout(300);
    check((await cap()) > 20000 && !(await page.evaluate(() => window.__gw.last().issues.length)), `preset "${p}" builds with no warnings`);
  }
  await page.click('#panes [data-pane="ground"]');
  const capBefore = await cap();
  for (const [shape, fit] of [["circle", "fill"], ["follow", "ring"], ["oval", "ring"]]) { await page.click(`label[for="os-${shape}"]`); if (shape !== "follow") await page.click(`label[for="of-${fit}"]`); await page.waitForTimeout(300); }
  check((await cap()) === capBefore, "switching the upper-tier outline round and back restores the stadium");
  await page.click('label[for="of-low"]'); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy()); const capLow = await cap();
  await page.click('label[for="of-ring"]'); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
  check(capLow > capBefore && (await cap()) === capBefore, `the lower tier can grow out to meet the upper tiers on the outline, filling the gap (${capBefore} → ${capLow})`);
  await page.click('#panes [data-pane="outside"]');
  await page.locator('select[data-p="facade.look"]').selectOption("glass"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().bowl.facade.look)) === "glass", "the outside-wall look can be changed");
  check(!(await page.locator('select[data-p="facade.winLook"]').count()), "a look with no windows of its own doesn't offer a Windows menu");
  check(!(await page.locator('select[data-p="facade.street"]').count()), "a look with its own street level (glass and steel) doesn't offer the Street level menu");
  await page.locator('select[data-p="facade.look"]').selectOption("brick"); await page.waitForTimeout(300);
  await page.locator('select[data-p="facade.winLook"]').selectOption("big"); await page.waitForTimeout(300);
  check(await page.evaluate(() => { const f = window.__gw.state().bowl.facade; return f.windows === .75 && f.winSize === 1.5; }), "on brick, the Windows menu sets how many windows and how big");
  await page.locator('select[data-p="facade.look"]').selectOption("sheet"); await page.waitForTimeout(300);
  await page.locator('select[data-p="facade.street"]').selectOption("brick"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().bowl.facade.street)) === "brick" && errors.length === 0, "the street level can be red brick under a different wall above");
  await page.locator('select[data-p="facade.look"]').selectOption("glass"); await page.waitForTimeout(300);
  await page.click('#panes [data-pane="start"]');

  // bowls with parts left out and their own rows on each side, and one roof over the whole ground
  const last = () => page.evaluate(() => { const L = window.__gw.last(); return {total:L.total, covered:L.covered, issues:L.issues.length}; });
  await page.click('[data-p="horseshoe"]'); await page.waitForTimeout(300);
  check((await cap()) > 18000 && !(await last()).issues, 'preset "horseshoe" builds with no warnings');
  await page.click('[data-p="bowl"]'); await page.waitForTimeout(300);
  const fullBowl = await cap();
  await page.click('#panes [data-pane="seats"]');
  await page.click('[data-act="bowlShape"][data-shape="horseshoe"]'); await page.waitForTimeout(300);
  const shoe = await cap();
  check(shoe > 0 && shoe < fullBowl * 0.9, "leaving the end out of a bowl makes a horseshoe");
  await page.click('[data-piece="W"]'); await page.waitForTimeout(300);
  check((await cap()) === fullBowl, "building the end again closes the bowl");
  await page.check('input[data-p="bowlVary"]'); await page.waitForTimeout(300);
  check((await cap()) === fullBowl, "giving each side its own rows starts from the same bowl");
  await page.fill('input[data-p="tiers.0.sideRows.E"]', "10"); await page.waitForTimeout(300);
  check((await cap()) < fullBowl, "one side of a bowl can be made shallower");
  const zigs = await page.evaluate(() => { const r = window.__gw.regions()[0], P = r.profs, n = P.length; let worst = 0;
    for (let k=1;k<3;k++){ let flips = 0, dir = 0;
      for (let i=0;i<n;i++){ const p = P[i][k], q = P[(i+1)%n][k]; if (!p || !q || p.rows < 1 || q.rows < 1 || p.ghost || q.ghost) continue;
        const d = q.hF - p.hF; if (Math.abs(d) < 0.01) continue; const sg = Math.sign(d); if (dir && sg !== dir) flips++; dir = sg; }
      worst = Math.max(worst, flips); }
    return worst; });
  check(zigs <= 4, `upper tiers of a bowl sweep smoothly round its corners, no kinks (${zigs} turns)`);
  await page.click('#panes [data-pane="roof"]'); await page.click('[data-act="toggleRoof"]'); await page.waitForTimeout(300);
  const bare = (await last()).covered;
  await page.check("#grOn"); await page.waitForTimeout(300);
  for (const shape of ["oval", "circle", "follow"]) { await page.selectOption('select[data-p="gr.shape"]', shape); await page.waitForTimeout(300); }
  const roofed = await last();
  check(bare === 0 && roofed.covered > roofed.total * 0.9, "one roof over the whole ground covers the seats");
  await page.click('#panes [data-pane="start"]');
  await page.click('[data-p="ringroof"]');
  await page.waitForFunction(() => !window.__gw.busy() && window.__gw.last().parts.some(p => p.label === "West end"));
  const rr = await last();
  check(rr.total > 15000 && rr.covered / rr.total > 0.9 && !rr.issues, 'preset "ringroof" builds under one roof with no warnings');
  // famous roofs: San Siro's red girders on towers bring its ramp towers; the Allianz swaps them for its cushions
  { await page.click('#panes [data-pane="roof"]'); await page.waitForTimeout(300);
    const famous = async k => { await page.selectOption('select[data-p="gr.famous"]', k); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy()); };
    await famous("sansiro"); const ss = await last(), gS = await page.evaluate(() => window.__gw.state().groundRoof || {}), aS = await page.evaluate(() => window.__gw.state().arch || {});
    await famous("allianz"); const aA = await page.evaluate(() => window.__gw.state().arch || {});
    check(ss.total === rr.total && gS.support === "girders" && gS.colour === "#c8102e" && aS.ramps && !aA.ramps && aA.skin === "cushion" && errors.length === 0, "the one roof can start from a famous roof (San Siro's girders, the Allianz's cushions)");
    await page.click("#undoBtn"); await page.waitForTimeout(200); await page.click("#undoBtn"); await page.waitForTimeout(300); }
  // stand by stand: a stand left out from under the one roof gets its own roof back; another's roof sits higher
  { await page.click('[data-tab="S"]'); await page.waitForTimeout(300);
    await page.uncheck('#editor [data-p="groof.under"]'); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    const own = await page.$eval('#editor select[data-p="roof.shape"]', el => el.value), out = await last();
    await page.click('[data-tab="N"]'); await page.waitForTimeout(300);
    const high = await page.$eval('#editor input[type="range"][data-p="groof.lift"]', el => { el.value = 8; el.dispatchEvent(new Event("input", {bubbles:true})); return true; }).catch(() => false);
    await page.waitForTimeout(600); await page.waitForFunction(() => !window.__gw.busy());
    const st = await page.evaluate(() => window.__gw.state().stands);
    check(own !== "ground" && st.S.groof && st.S.groof.under === false && high && st.N.groof && st.N.groof.lift === 8 && out.total === rr.total && errors.length === 0, "a stand can be left out from under the one roof, and the roof over another raised");
    for (let k=0;k<2;k++){ await page.click("#undoBtn"); await page.waitForTimeout(300); } }
  await page.click('#panes [data-pane="start"]');

  // Ibrox: a deck on towers over an old stand; per-tier looks and lettering; typed plot sizes
  await page.click('[data-p="ibrox"]');
  await page.waitForFunction(() => !window.__gw.busy() && window.__gw.last().parts.some(p => p.label === "Main stand") && window.__gw.state().stands.N.tiers.length === 3);
  const ib = await last();
  check(ib.total > 20000 && !ib.issues, 'preset "ibrox" builds with no warnings');
  await page.click('[data-p="ot"]'); await page.waitForTimeout(300);
  // Old Trafford keeps one warning on purpose: like the real ground, its square corners put the back seats past the 190 m guide
  check(await page.evaluate(() => window.__gw.last().issues.every(i => i.key === "far")), 'preset "ot" builds with no warnings but its furthest fan');
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="N"]'); await page.waitForTimeout(300);
  await page.locator('.tier[data-k="2"] details[data-more] summary').click();
  await page.selectOption('.tier[data-k="2"] select[data-p="tiers.2.support"]', "towers"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().stands.N.tiers[2].hold)) === "towers", "a tier can be held up by towers at each end");
  await page.fill('input[type=number][data-p="tiers.2.trim"]', "12"); await page.waitForTimeout(300);
  check((await page.evaluate(() => { const t = window.__gw.state().stands.N.tiers[2]; return t.trim0 === 12 && t.trim1 === 12; })) && (await cap()) > 0, "a tier can stop short of both ends of its stand");
  { const c1 = await cap(); await page.selectOption('select[data-p="tiers.2.shape"]', "curve"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    check((await page.evaluate(() => window.__gw.state().stands.N.tiers[2].taper)) > 0 && (await cap()) < c1 && await page.locator('input[type=range][data-p="tiers.2.endRows"]').count() > 0, "a tier can curve down towards both ends, with one menu for its shape");
    await page.click("#undoBtn"); await page.waitForTimeout(300); }
  await page.click('#panes [data-pane="outside"]'); await page.fill("#facSign", "GROUNDWORKS"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().stands.N.facade.sign)) === "GROUNDWORKS", "lettering can go on the outside wall");
  // stands own their length: wrapping round into a corner, and corners just fill what's left
  // wrapping needs a rounded corner to go round, so round this ground's corners and start the main stand from the pitch's end
  await page.locator('input[name=cshape][value=curved]').evaluate(el => { el.checked = true; el.dispatchEvent(new Event("change", {bubbles:true})); }); await page.waitForTimeout(300);
  await page.locator('[data-wrap="1"]').evaluate(el => { el.value = "0"; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); }); await page.waitForTimeout(300);
  const beforeWrap = await cap();
  await page.locator('[data-wrap="1"]').evaluate(el => { el.value = "60"; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); }); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().stands.N.wrap1)) === 0.6 && (await cap()) > beforeWrap, "a stand on a bowl can wrap part way round a corner");
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="C"]'); await page.waitForTimeout(200);
  const beforeFill = await cap(); await page.selectOption('select[data-cmode="SE"]', "fill"); await page.waitForTimeout(300);
  const afterFill = await cap();
  // two stands that both come into a corner (here the west and main stands) meet wherever you choose
  await page.selectOption('select[data-cmode="NW"]', "fill"); await page.waitForTimeout(300);
  await page.locator('[data-cmeet="NW"]').evaluate(el => { el.value = "30"; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); }); await page.waitForTimeout(300);
  const met = await page.evaluate(() => { const st = window.__gw.state(); return [st.stands.W.wrap1, st.stands.N.wrap0]; });
  check(met[0] === 0.3 && Math.abs(met[1] - 0.7) < 1e-9 && (await cap()) > 0, "the stands either side of a filled corner can meet wherever you choose");
  await page.selectOption('select[data-cmode="SE"]', "stand"); await page.waitForTimeout(300);
  check(afterFill >= beforeFill && (await cap()) > 0 && (await page.evaluate(() => window.__gw.state().corners.SE.mode)) === "stand", "a corner can be filled by the stands or given its own corner stand");
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="mixed"]'); await page.waitForTimeout(300);
  await page.click('#panes [data-pane="seats"]'); await page.waitForTimeout(200); await page.click('[data-tab="S"]');
  await page.waitForSelector('input[type=number][data-p="run0"]', {state:"visible"}); const shortS = await cap(); await page.fill('input[type=number][data-p="run0"]', "20"); await page.press('input[type=number][data-p="run0"]', "Tab"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().stands.S.run0)) === 20 && (await cap()) > shortS, "a stand can run on past the end of the pitch");
  await page.click('#panes [data-pane="ground"]'); await page.check("#plotOn"); await page.waitForTimeout(300);
  await page.locator("#plotExact summary").click(); await page.fill("#plotW", "260"); await page.press("#plotW", "Enter"); await page.waitForTimeout(300);
  check((await page.evaluate(() => { const xs = window.__gw.state().plot.pts.map(p => p[0]); return Math.max(...xs) - Math.min(...xs); })) === 260, "the plot can be set to an exact width");
  // the plot is reshaped in the Plan view, by screen-sized dots on its corners and labels with each side's length on its sides
  const plotNow = () => page.evaluate(() => window.__gw.state().plot.pts), dragBy = async (loc, dx, dy) => { const b = await loc.boundingBox(), x = b.x + b.width/2, y = b.y + b.height/2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, {steps:6}); await page.mouse.up(); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(200); };
  await page.click('[data-plot="squeeze"]'); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(1200); // (a plot shape goes straight to the Plan view)
  const pp0 = await plotNow(), plan = await page.evaluate(() => window.__gw.cam().mode), nDots = await page.locator("#plotDots [data-pv]:visible").count(), lab = (await page.locator('#plotDots [data-pe="2"]').textContent()).trim();
  await dragBy(page.locator('#plotDots [data-pv="1"]'), 30, -20); const pp1 = await plotNow();
  await dragBy(page.locator('#plotDots [data-pe="2"]'), 25, 25); const pp2 = await plotNow(), same = (a, b) => a[0] === b[0] && a[1] === b[1];
  check(plan === "plan" && nDots === pp0.length && /^\d+ m$/.test(lab) && !same(pp1[1], pp0[1]) && same(pp1[0], pp0[0]) && same(pp1[2], pp0[2]) && pp1.flat().every(Number.isInteger)
    && !same(pp2[2], pp1[2]) && !same(pp2[3], pp1[3]) && same(pp2[0], pp1[0]) && same(pp2[1], pp1[1]) && (await page.locator("#plotDots [data-pv]").count()) > 0,
    `the plot opens From above with a dot on each corner and each side's length (${lab}); a dot drags its corner and a length label its whole side, in whole metres`);
  await page.click('#panes [data-pane="seats"]'); await page.waitForTimeout(200); check((await page.locator("#plotDots [data-pv]").count()) === 0, "the plot's dots are only over the view on the Ground tab");
  await page.click('#panes [data-pane="ground"]');
  // as many tiers as you like: no stopping at four
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="N"]'); await page.waitForTimeout(200);
  const tiersCap = await cap(), tiers0 = await page.evaluate(() => window.__gw.state().stands.N.tiers.length);
  for (let i = 0; i < 4; i++){ await page.click('[data-act="addTier"]'); await page.waitForTimeout(250); }
  const nTiers = await page.evaluate(() => window.__gw.state().stands.N.tiers.length);
  check(nTiers === tiers0 + 4 && nTiers > 4 && (await cap()) > tiersCap, `a stand can have more than four tiers (${nTiers})`);
  check(errors.length === 0, "tall stands build without errors");
  await page.click('#panes [data-pane="start"]');
  // the view from a terrace: standing eye height, with the fans just in front cleared out of the way
  { await page.click('#panes [data-pane="start"]'); await page.click('[data-p="leitch"]'); await page.waitForTimeout(400);
    const spot = await page.evaluate(() => { const reg = window.__gw.regions().find(r => r.profs.some(pp => pp.some(x => x.type === "terrace"))); if (!reg) return null;
      const i = Math.floor(reg.o.length/2), pr = reg.profs[i].find(x => x.type === "terrace"), j = Math.floor(pr.hs.length*0.4), d = pr.front + (j + .5)*pr.T;
      return [reg.o[i][0] + d*reg.v[i][0], pr.hs[j], reg.o[i][1] + d*reg.v[i][1]]; });
    if (spot){ await page.evaluate(([x, y, z]) => window.__gw.seat(x, y, z, true), spot); await page.waitForTimeout(300);
      check(errors.length === 0, "the view from a terrace is at standing height with the fans in front cleared");
      const full = () => page.evaluate(() => document.querySelector(".panel").offsetHeight === 0);
      if (name === "phone") check(await full(), "on a phone the view from a seat fills the screen");
      await page.click('[data-cam="aerial"]'); await page.waitForTimeout(300);
      if (name === "phone") check(!(await full()), "Aerial brings the controls back"); }
    await page.click('#panes [data-pane="start"]'); await page.click('[data-p="mixed"]'); await page.waitForTimeout(300); }
  // a famous kind of stand, and saving a stand to reuse
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="W"]'); await page.waitForTimeout(200);
  { const d = page.locator("details[data-standlib]"); if (!(await d.evaluate(x => x.open))) await d.locator("summary").click(); }
  await page.selectOption("#standPre", "p:yellowwall"); await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__gw.state().stands.W.tiers[0].type)) === "terrace" && errors.length === 0, "a stand can start from a famous kind of stand");
  await page.fill("#standName", "Big end"); await page.click('[data-act="saveStand"]'); await page.waitForTimeout(300);
  await page.click('[data-tab="E"]'); await page.waitForTimeout(200);
  { const d = page.locator("details[data-standlib]"); if (!(await d.evaluate(x => x.open))) await d.locator("summary").click(); }
  await page.selectOption("#standPre", "m:0"); await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__gw.state().stands.E.tiers[0].type)) === "terrace", "a saved stand can be put on another side");
  await page.click('#panes [data-pane="start"]');
  // a blank pitch, and football's hard stop at the pitch and its run-off
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="blank"]'); await page.waitForTimeout(300);
  check((await cap()) === 0 && !(await last()).issues, "the blank pitch has nothing built");
  await page.click('#panes [data-pane="ground"]');
  await page.evaluate(() => { const el = document.getElementById("setback"); el.min = 0; el.value = "1"; el.dispatchEvent(new Event("input", {bubbles:true})); }); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().setback)) >= 3, "stands can't come onto the run-off round a football pitch");
  // surroundings: a road beside the ground, and a building that the east end is cut back to clear
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="mixed"]'); await page.waitForTimeout(300);
  const unboxed = await cap();
  await page.click('#panes [data-pane="ground"]'); await page.click('[data-site="road"]'); await page.waitForTimeout(300);
  check((await cap()) === unboxed && (await page.evaluate(() => window.__gw.state().site.length)) === 1, "a road can be added beside the ground");
  await page.click('[data-site="building"]'); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const [k, v] of [["x", "75"], ["z", "0"]]){ const el = document.querySelector(`input[type=number][data-sf2="${k}"][data-i="1"]`); el.value = v; el.dispatchEvent(new Event("input", {bubbles:true})); } });
  await page.waitForTimeout(400);
  check((await cap()) < unboxed, "a stand is cut back to clear a building");
  // a road through the back of the main stand: built over it (like Villa Park) keeps more seats than being cut back to clear it
  { await page.click('[data-site="road"]'); await page.waitForTimeout(300); const ri = (await page.evaluate(() => window.__gw.state().site.length)) - 1;
    await page.evaluate(ri => { const r = window.__gw.regions().find(g => g.key === "N"), i = Math.floor(r.o.length/2), back = Math.max(...r.profs[i].map(p => p.front + Math.floor(p.rows)*p.T)), z = Math.round(r.o[i][1] + r.v[i][1]*(back - 5));
      for (const [k, v] of [["angle", 0], ["z", z], ["x", 0]]){ // angle first: a road crossing the pitch on the way gets moved off it
        const el = document.querySelector(`input[type=number][data-sf2="${k}"][data-i="${ri}"]`); el.value = String(v); el.dispatchEvent(new Event("input", {bubbles:true})); } }, ri);
    await page.waitForTimeout(400); const cutBack = await cap();
    await page.check(`input[data-sfover="${ri}"]`); await page.waitForTimeout(400); const overIt = await cap();
    check(overIt > cutBack && errors.length === 0, `a stand built over a road keeps more seats than one cut back to clear it (${overIt} vs ${cutBack})`); }
  await page.click('#panes [data-pane="start"]');

  // Save as image: a PNG of the view, at least 1600 pixels wide, with no errors (desktop downloads it)
  if (name === "desktop"){ const dl = page.waitForEvent("download"); await page.click("#shareSaveBtn"); await page.click('[data-ss="image"]'); const d = await dl;
    const png = readFileSync(await d.path()), wide = png.length > 24 ? png.readUInt32BE(16) : 0;
    check(png.slice(1, 4).toString() === "PNG" && wide >= 1600 && /\.png$/.test(d.suggestedFilename()) && errors.length === 0, `Save as image makes a picture (${wide} pixels wide)`); }
  const beforeRandom = await page.evaluate(() => JSON.stringify(window.__gw.state()));
  await page.click("#randomBtn"); await page.waitForTimeout(300);
  check((await cap()) > 0, "Surprise me builds a stadium");
  await page.click("#undoBtn"); await page.waitForTimeout(300);
  check((await page.evaluate(() => JSON.stringify(window.__gw.state()))) === beforeRandom, "Undo goes back to the previous design");

  for (const pane of ["ground", "seats", "roof", "outside", "look", "results", "start"]) await page.click(`#panes [data-pane="${pane}"]`);
  check(await page.locator('#panebody > [data-pane="start"].on').first().isVisible(), "section tabs switch");

  await page.click('#panes [data-pane="results"]');
  const fix = page.locator("[data-fixall]");
  if (await fix.count()) { await fix.click(); await page.waitForTimeout(300); check(await page.locator(".toast").count() > 0, "Fix all reports what it did"); }

  // screens: adding one then switching it to an LED ribbon used to wipe the whole stadium from the 3D view
  await page.click('#panes [data-pane="look"]');
  await page.click("#addScreen"); await page.waitForTimeout(300);
  check(!(await page.evaluate(() => window.__gw.last().issues.some(i => /^Screen/.test(i.text)))), "a new screen is mounted somewhere it fits");
  for (const mount of ["ribbon", "roof", "ribbon"]) { await page.locator("#screens .screen").last().locator('[data-sf="mount"]').selectOption(mount); await page.waitForTimeout(300); }
  check(errors.length === 0 && (await cap()) > 0, "screens and LED ribbons can be added and changed");

  // naming rights and sponsors
  await page.fill("#spTitle", "Kestrel Bank Arena"); await page.fill("#spNames", "ACME\nNORTHLINE"); await page.waitForTimeout(400);
  const sp = await page.evaluate(() => window.__gw.state().sponsors);
  check(sp.title === "Kestrel Bank Arena" && sp.names.join() === "ACME,NORTHLINE" && (await page.locator("#stadiumTitle").textContent()) === "Kestrel Bank Arena", "the ground can be named and given sponsors");
  await page.fill("#spTitle", "<b>Bad</b>"); await page.waitForTimeout(200);
  check(!(await page.evaluate(() => window.__gw.state().sponsors.title)).includes("<"), "markup is stripped from names");
  await page.fill("#spTitle", ""); await page.evaluate(() => document.activeElement.blur());

  // letters in the seats, players on the pitch, the time of day
  const plain = await page.evaluate(() => window.__gw.last().total);
  await page.fill("#seatText", "UNITED"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
  const st0 = await page.evaluate(() => window.__gw.state().seatText);
  check(st0.text === "UNITED" && !!st0.at && (await page.evaluate(() => window.__gw.last().total)) === plain && errors.length === 0, "letters can be spelt out in the seats without changing the capacity");
  await page.fill("#seatText", ""); await page.evaluate(() => document.activeElement.blur());
  if (await page.locator("#players").isVisible()){ await page.check("#players"); await page.waitForTimeout(300); check(errors.length === 0 && (await page.evaluate(() => window.__gw.state().players)), "players can line up for kick-off"); await page.uncheck("#players"); }
  await page.selectOption("#kickoff", "19.75"); await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__gw.state().hour)) === 19.75 && !(await page.evaluate(() => window.__gw.state().night)), "the kick-off time can be set");
  await page.selectOption("#kickoff", "night"); await page.waitForTimeout(300); check(await page.evaluate(() => window.__gw.state().night), "the Kick-off menu can make it a night match");
  await page.selectOption("#kickoff", "15"); await page.waitForTimeout(300);
  // an away end of a chosen size in a chosen stand, and a home end with its own name
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]');
  if (!(await page.locator("#crowd").isChecked())) await page.check("#crowd");
  await page.check("#awayOn"); await page.waitForTimeout(300); await page.selectOption("#awayAt", "E"); await page.selectOption("#awayAnchor", "left");
  await page.fill("#awayCount", "4000"); await page.waitForTimeout(400);
  const al = await page.evaluate(() => window.__gw.last().awayAlloc);
  check(al.seats >= 4000 && al.seats < 4300 && al.gap > 0, `the away end gets the seats it's allocated, with a gap round it (${Math.round(al.seats)})`);
  await page.selectOption("#homeAt", "W"); await page.fill("#homeName", "the kop"); await page.waitForTimeout(300);
  const he = await page.evaluate(() => window.__gw.state().homeEnd);
  check(he.at === "W" && he.name === "THE KOP" && errors.length === 0, "a stand can be the home end, with its own name");
  await page.check("#homeTifo"); await page.fill("#homeTexts", "never walk alone, since 1892"); await page.waitForTimeout(400);
  check(errors.length === 0 && (await page.evaluate(() => window.__gw.state().homeEnd.texts)) === "NEVER WALK ALONE, SINCE 1892", "the home end can have banners and a card display");
  await page.uncheck("#homeTifo");
  // either end can go in a corner
  await page.selectOption("#awayAt", "NE"); await page.selectOption("#homeAt", "SW"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
  const ce = await page.evaluate(() => ({seats: window.__gw.last().awayAlloc.seats, he: window.__gw.state().homeEnd.at}));
  check(ce.seats > 500 && ce.he === "SW" && errors.length === 0, `the away end and the home end can each go in a corner (${Math.round(ce.seats)} away fans)`);
  await page.uncheck("#awayOn"); await page.selectOption("#homeAt", "");
  // a round field round a wrestleball pitch
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="wrestle"]'); await page.waitForTimeout(300); await page.click('#panes [data-pane="ground"]');
  await page.selectOption("#fieldShape", "round"); await page.click('label[for="ly-bowl"]'); await page.waitForTimeout(500);
  const fl = await page.evaluate(() => { const D = window.__gw.last(); return [D.F.W, D.F.H, D.F.pitch && D.F.pitch.W, D.total]; });
  check(Math.abs(fl[0] - fl[1]) < .01 && fl[0] > 20 && fl[2] === 16.5 && fl[3] > 0 && errors.length === 0, "a wrestleball pitch can sit in a round field, with the bowl following it");
  await page.selectOption("#fieldShape", "pitch");

  // players' tunnel, dugouts in each style
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="bowl"]'); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]');
  const noTunnel = await cap(); await page.check("#tnOn"); await page.waitForTimeout(300);
  check((await cap()) < noTunnel && errors.length === 0, "a players' tunnel takes out the front rows where it comes through");
  await page.check("#dgOn"); await page.waitForTimeout(300);
  for (const style of ["sunk", "seats", "bubble"]){ await page.selectOption("#dgStyle", style); await page.waitForTimeout(300); }
  check(errors.length === 0 && (await page.evaluate(() => window.__gw.state().dugouts.style)) === "bubble", "dugouts can be perspex, sunk into the stand or padded seats");
  await page.click('#panes [data-pane="results"]');
  check((await page.$$eval('[data-keep="results-details"] input[type="range"], [data-keep="results-details"] input[type="number"]', els => els.map(e => e.id).filter(id => !/^(ac|vh)/.test(id)))).length === 0, "the Details section has no seat-size, gangway or rule numbers to edit, only access and which guidance to check against");
  // a quick draft while a slider is dragged: the crowd is left out until the finger lifts, and the numbers never change
  { await page.click('#panes [data-pane="ground"]'); await page.evaluate(() => { document.getElementById("groundMore").open = true; document.getElementById("setback").scrollIntoView({block:"center"}); }); await page.waitForTimeout(300);
    const sb = await page.locator("#setback").boundingBox(), y = sb.y + sb.height/2, set0 = await page.evaluate(() => window.__gw.state().setback), cap0 = await cap();
    await page.mouse.move(sb.x + sb.width*0.5, y); await page.mouse.down(); await page.mouse.move(sb.x + sb.width*0.6, y); await page.waitForTimeout(600);
    const during = await page.evaluate(() => ({crowd: !!window.__gw.crowd(), moved: window.__gw.state().setback}));
    await page.mouse.up(); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(300);
    const capDrag = await cap(), after = await page.evaluate(() => !!window.__gw.crowd());
    await page.evaluate(v => { const el = document.getElementById("setback"); el.value = v; el.dispatchEvent(new Event("input", {bubbles:true})); }, set0); await page.waitForTimeout(400);
    check(during.moved !== set0 && !during.crowd && after && capDrag !== cap0 && (await cap()) === cap0 && errors.length === 0, "dragging a slider draws a quick draft without the crowd, and the full stadium comes back when it's let go");
    await page.click('#panes [data-pane="results"]'); }
  // wheelchair spaces meet the guidance when switched on; emergency vehicles get a way onto the pitch
  const beforeAccess = await cap(); await page.check("#acOn"); await page.waitForTimeout(400);
  const acc = await page.evaluate(() => { const D = window.__gw.last(); return {wc:D.wheelchair, short:D.issues.some(i => i.key === "access:spaces")}; });
  check(acc.wc > 100 && !acc.short && (await cap()) < beforeAccess, `wheelchair spaces are added to meet the guidance (${acc.wc})`);
  await page.check("#vhOn"); await page.waitForTimeout(400);
  check(errors.length === 0 && (await page.evaluate(() => window.__gw.state().vehicle.on)), "an emergency vehicle entrance can go through a stand");
  await page.uncheck("#acOn"); await page.uncheck("#vhOn");
  // how fans get into a tier
  await page.click('#panes [data-pane="seats"]'); await page.waitForTimeout(200);
  const tierMore = page.locator('.tier[data-k="0"] details[data-more]').first(); if (!(await tierMore.evaluate(d => d.open))) await tierMore.locator("summary").click();
  const entrySel = page.locator('.tier[data-k="0"] select[data-p$=".entry"]').first();
  await entrySel.selectOption("back"); await page.waitForTimeout(300); const fromBack = await cap();
  await page.locator('.tier[data-k="0"] select[data-p$=".entry"]').first().selectOption("middle"); await page.waitForTimeout(300);
  check((await cap()) < fromBack && await page.locator('.tier[data-k="0"] input[type=range][data-p$=".entryAt"]').count() > 0, "fans can come in from the back, or from the middle at a height you choose");
  await page.locator('.tier[data-k="0"] select[data-p$=".entry"]').first().selectOption("auto"); await page.waitForTimeout(300);
  await page.click('#panes [data-pane="look"]'); await page.uncheck("#tnOn"); await page.uncheck("#dgOn");


  // the big truss over a roof can arch up and land its legs outside, like Stadium Australia's
  { await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(300);
    await page.click('#panes [data-pane="roof"]'); await page.click('[data-tab="N"]'); await page.waitForTimeout(300);
    const c0 = await cap(), h0 = await page.evaluate(() => window.__gw.last().maxH);
    await page.evaluate(() => { window.__gwCheck = true; }); const verts = () => page.evaluate(() => window.__gw.last().verts);
    await page.selectOption('select[data-p="roof.support"]', "toptruss"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy()); const r0 = await verts();
    await page.selectOption('select[data-p="roof.trussEnds"]', "arch");
    await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    check((await cap()) === c0 && (await page.evaluate(() => window.__gw.last().maxH)) > h0 + 10 && errors.length === 0, "the big roof truss can arch over the stand, like Stadium Australia's");
    await page.selectOption('select[data-p="roof.trussEnds"]', "legs"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    const r1 = await verts(); check((await cap()) === c0 && r1 > r0 && !(await page.evaluate(() => window.__gw.last().nan)) && errors.length === 0, "or run straight on out past the ground onto upright legs");
    await page.evaluate(() => { delete window.__gwCheck; });
    await page.click("#undoBtn"); await page.waitForTimeout(200); await page.click("#undoBtn"); await page.waitForTimeout(200); await page.click("#undoBtn"); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]'); }

  // a stand's roof can cover just part of its length
  { await page.click('#panes [data-pane="start"]'); await page.click('[data-p="mixed"]'); await page.waitForTimeout(300);
    await page.click('#panes [data-pane="roof"]'); await page.click('[data-tab="N"]'); await page.waitForTimeout(300);
    const cov = () => page.evaluate(() => window.__gw.last().covered), v0 = await cov(), c0 = await cap();
    await page.locator('input[type=range][data-p="roof.cover"]').evaluate(el => { el.value = "50"; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); });
    await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    check((await cov()) < v0 && (await cap()) === c0 && errors.length === 0, "a roof can cover just part of its stand, and fewer fans are under cover");
    await page.click("#undoBtn"); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]'); }

  // roof pillars can stand at the front, further back or outside the stand, where they block nobody's view
  { await page.click('#panes [data-pane="start"]'); await page.click('[data-p="mixed"]'); await page.waitForTimeout(300);
    await page.click('#panes [data-pane="roof"]'); await page.click('[data-tab="N"]'); await page.waitForTimeout(300);
    const r0 = await page.evaluate(() => window.__gw.last().restricted), c0 = await cap();
    await page.selectOption('select[data-p="roof.support"]', "col:outside"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    const r1 = await page.evaluate(() => window.__gw.last().restricted);
    check(r1 < r0 && (await cap()) === c0 && errors.length === 0, `roof pillars moved outside the stand stop blocking views (${r0} → ${r1} restricted seats)`);
    await page.selectOption('select[data-p="roof.support"]', "col:front"); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]'); }

  // a bowl tier can slope down towards the corners, like the Emirates' upper tier
  { await page.click('#panes [data-pane="start"]'); await page.click('[data-p="bowl"]'); await page.waitForTimeout(300);
    await page.click('#panes [data-pane="seats"]'); await page.waitForTimeout(300); const c0 = await cap();
    await page.locator('input[type=range][data-p="tiers.2.taper"]').evaluate(el => { el.value = "50"; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); });
    await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy()); const c1 = await cap();
    check(c1 < c0 && c1 > c0*0.7 && !(await page.evaluate(() => window.__gw.last().issues.length)) && errors.length === 0, `a bowl's upper tier can slope down towards the corners (${c0} → ${c1})`);
    await page.click("#undoBtn"); await page.waitForTimeout(300); await page.click('#panes [data-pane="look"]'); }

  // memory stays flat: picking colour after colour mustn't leave old materials behind
  const memBefore = await page.evaluate(() => window.__gw.memory());
  for (let i = 0; i < 25; i++){ await page.evaluate(i => { const el = document.querySelector('input[type=color][data-p]'); el.value = "#" + (0x204060 + i*0x050301).toString(16); el.dispatchEvent(new Event("input", {bubbles:true})); }, i); await page.waitForTimeout(40); }
  await page.waitForFunction(() => !window.__gw.busy());
  const memAfter = await page.evaluate(() => window.__gw.memory());
  check(memAfter.materials <= memBefore.materials + 3 && memAfter.textures <= memBefore.textures + 3, `memory stays flat after many colour changes (${memBefore.materials}→${memAfter.materials} materials)`);
  // the 3D view goes to sleep when nothing moves (on a slow machine, give it time to draw its last, still frame first)
  for (let k = 0; k < 20; k++) if (!(await page.evaluate(async () => { const n0 = window.__frames; await new Promise(res => setTimeout(res, 700)); return window.__frames - n0; }))) break;
  const framesIdle = await page.evaluate(async () => { const n0 = window.__frames; await new Promise(res => setTimeout(res, 1000)); return window.__frames - n0; });
  check(framesIdle === 0, `nothing is redrawn while the stadium sits still (${framesIdle} frames in a second)`);

  // share link round trip: copy a link, open it in a fresh page, get the same stadium
  const before = await page.evaluate(() => JSON.stringify(window.__gw.state()));
  const link = await page.evaluate(async () => { let url = ""; navigator.clipboard.writeText = async t => { url = t; }; navigator.share = undefined; document.getElementById("shareBtn").click(); for (let i = 0; i < 100 && !url; i++) await new Promise(r => setTimeout(r, 100)); return url; });
  check(/#d=z/.test(link), "Share makes a compressed link");
  // opened somewhere new (its own storage, so it can't just show the design saved there)
  const ctx2 = await browser.newContext({ viewport }), page2 = await ctx2.newPage(); page2.setDefaultTimeout(120000);
  page2.on("pageerror", e => errors.push(e.message));
  await page2.goto(link.replace(/^https?:\/\/[^/]+\//, base));
  await page2.waitForFunction(() => document.documentElement.classList.contains("ready"));
  await page2.waitForTimeout(800);
  check((await page2.evaluate(() => JSON.stringify(window.__gw.state()))) === before, "the shared link opens the same stadium");
  check(!page2.url().includes("#d="), "the link is tidied out of the address bar");
  await ctx2.close();

  // a tampered link is refused instead of being run
  const bad = await ctx.newPage();
  await bad.goto(base + "#d=j" + Buffer.from(JSON.stringify({ version: 6, sport: "football", stands: {}, bowl: {}, limits: {}, types: {}, seat: "<img src=x onerror=alert(1)>" })).toString("base64url"));
  await bad.waitForFunction(() => document.documentElement.classList.contains("ready"));
  await bad.waitForTimeout(500);
  check(!(await bad.evaluate(() => window.__gw.state().seat.includes("<"))), "a tampered link is refused");
  await bad.close();

  // a damaged share link is refused with a message, and the current design is left alone
  const keep = await page.evaluate(() => JSON.stringify(window.__gw.state()));
  const halfDesign = await page.evaluate(() => { const st = window.__gw.state(); delete st.stands.N.tiers; st.bowl.tiers = [{type:"seated"}]; return JSON.stringify(st); });
  const asLink = Buffer.from(halfDesign).toString("base64url");
  for (const [code, what] of [[asLink, "half a design"], [asLink.slice(0, asLink.length >> 1), "a link cut off part way"]]){
    await page.evaluate(c => { location.hash = "#d=j" + c; }, code); await page.waitForTimeout(500);
    check((await page.evaluate(() => JSON.stringify(window.__gw.state()))) === keep && /didn't contain a design/.test(await page.locator(".toast").last().textContent()), `${what} is refused with a message`);
  }

  await page.keyboard.press("?");
  check(await page.locator("#help").evaluate(d => d.open), "? opens help");
  await page.keyboard.press("Escape");

  // a bowl with different seating on each side: each side's results list the seating that side really has
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(400);
  await page.click('#panes [data-pane="seats"]'); await page.click('#tabs [data-tab="B"]'); await page.waitForTimeout(300);
  await page.check('input[data-p="bowlVary"]'); await page.waitForTimeout(300);
  await page.selectOption('select[data-p="tiers.0.sideType.E"]', "terrace"); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(400);
  // (the east end's count takes in half of each corner beside it, and a corner between two kinds of seating is built as seats, so it isn't all terracing)
  { const k = await page.evaluate(() => { const D = window.__gw.last(), q = D.bowlKinds, sum = o => Object.values(o).reduce((a, b) => a + b, 0); return {east: (q.E.terrace || 0)/sum(q.E), main: (q.N.terrace || 0)/sum(q.N), adds: Math.abs(sum(q.N) - D.bowlSides.N) < 1}; });
    check(k.east > 0.5 && k.main < 0.1 && k.adds && errors.length === 0, `with terracing on the east side of the bowl only, it's counted under the east end and not the main stand (${Math.round(k.east*100)}% and ${Math.round(k.main*100)}%)`); }
  // changing a stand's architecture changes its outside only: its tiers, roof and capacity stay as they were
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(400);
  await page.click('#panes [data-pane="seats"]'); await page.click('#tabs [data-tab="N"]'); await page.waitForTimeout(300);
  { const snap = () => page.evaluate(() => { const st = window.__gw.state().stands.N; return {style: st.style, keep: JSON.stringify([st.tiers, st.roof]), cap: window.__gw.last().total}; });
    const a = await snap(), other = await page.$eval("#sty", (el, cur) => [...el.options].map(o => o.value).find(v => v !== cur), a.style);
    await page.selectOption("#sty", other); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(400); const b2 = await snap();
    check(b2.style === other && b2.keep === a.keep && b2.cap === a.cap && errors.length === 0, `changing a stand's architecture keeps its tiers, roof and capacity (${a.style} to ${b2.style}, ${b2.cap})`); }
  // saved designs can be kept in groups, listed under their own headings, and moved between them
  await page.click('#panes [data-pane="start"]');
  for (const [nm, grp] of [["First", "League A"], ["Second", "League A"], ["Loose", ""]]){ await page.fill("#saveName", nm); await page.fill("#saveGroup", grp); await page.click("#saveBtn"); await page.waitForTimeout(200); }
  const heads = () => page.$$eval("#saveList li.grp", ls => ls.map(l => l.innerText.replace(/\s+/g, " ")));
  const h1 = await heads(), firstIs = await page.$eval("#saveList li", l => l.innerText.includes("Loose"));
  page.once("dialog", d => d.accept("League B")); await page.locator("#saveList li", {hasText: "Loose"}).locator("[data-grp]").click(); await page.waitForTimeout(300);
  const h2 = await heads();
  check(h1.length === 1 && /League A 2 stadiums/.test(h1[0]) && firstIs && h2.length === 2 && /League B 1 stadium /.test(h2[1]) && errors.length === 0, `saved designs can be grouped, and a design moved to another group (${h2.join("; ")})`);
  // the design that's open can be saved over with Save changes, instead of only being saved again as a new copy
  { const saves = () => page.evaluate(() => JSON.parse(localStorage.getItem("groundworks-designs") || "[]")), s0 = await saves(), asNew = (await page.textContent("#saveBtn")).trim();
    const was = s0.find(d => d.name === "Loose");
    await page.click('#panes [data-pane="seats"]'); await page.locator('[data-act="addTier"]').first().click(); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(300);
    const capNow = await cap(); await page.click('#panes [data-pane="start"]'); await page.locator("#saveList li.open [data-upd]").click(); await page.waitForTimeout(300);
    const s1 = await saves(), now = s1.find(d => d.name === "Loose");
    check(asNew === "Save as new" && s1.length === s0.length && now.at === was.at && now.cap === capNow && capNow !== was.cap && errors.length === 0, `the design that's open can be saved over with Save changes (${was.cap} to ${now.cap}, still ${s1.length} saved)`); }
  // the camera: choose a seat, tap another seat to move there, and double-tap to fly back out
  await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(400);
  { const cam = () => page.evaluate(() => window.__gw.cam()), cv = page.locator("#view canvas").first();
    await page.click('.cams [data-cam="seat"]'); await page.waitForTimeout(1200);
    let bx = await cv.boundingBox(), sat = null; for (const [fx, fy] of [[.5,.42],[.5,.6],[.3,.5],[.7,.5]]){ await page.mouse.click(bx.x + bx.width*fx, bx.y + bx.height*fy); await page.waitForTimeout(1400); sat = await cam(); if (sat.seat) break; }
    await page.waitForTimeout(400); bx = await cv.boundingBox(); let hop = sat;
    for (const [fx, fy] of [[.3,.5],[.7,.5],[.15,.55],[.85,.55],[.5,.45]]){ await page.mouse.click(bx.x + bx.width*fx, bx.y + bx.height*fy); await page.waitForTimeout(1400); hop = await cam(); if (hop.p.join() !== sat.p.join()) break; }
    await page.evaluate(([x, y]) => { const c = document.querySelector("#view canvas"); for (let i=0;i<2;i++) for (const t of ["pointerdown", "pointerup"]) c.dispatchEvent(new PointerEvent(t, {clientX:x, clientY:y, button:0, buttons: t === "pointerdown" ? 1 : 0, bubbles:true, pointerId:1, isPrimary:true})); }, [bx.x + bx.width*.5, bx.y + bx.height*.2]);
    await page.waitForTimeout(1500); const out = await cam();
    check(sat.seat && hop.seat && hop.p.join() !== sat.p.join() && !out.seat && out.mode === "aerial" && errors.length === 0, "from a seat, a tap on another seat moves there, and a double tap flies back out to the Aerial view"); }
  // zooming (the wheel, or a two-finger pinch on a phone) closes in on the spot under the pointer, right up to it, and keeps it there
  { await page.click('.cams [data-cam="aerial"]'); await page.waitForTimeout(1500);
    const cv = page.locator("#view canvas").first(), bx = await cv.boundingBox(), px = bx.x + bx.width*.5, py = bx.y + bx.height*.55;
    await page.mouse.move(px, py); let w = null; for (let i=0;i<24;i++){ await page.mouse.wheel(0, -240); await page.waitForTimeout(150); w = await page.evaluate(() => window.__gw.zoomInfo()); if (w && w.away <= 6) break; } // (as many notches as it takes: how far away the spot is depends on the screen)
    check(w && w.away <= 6 && Math.hypot(w.screen[0] - px, w.screen[1] - py) < 20 && errors.length === 0, `the wheel zooms right up to the spot under the pointer, and keeps it there (${w ? w.away + " m away" : "no spot"})`);
    // right up against a wall, zooming on isn't stopped dead: it carries on towards what's beyond
    { const ex = await page.evaluate(() => window.__gw.last().ext), dist = () => page.evaluate(() => Math.hypot(...window.__gw.cam().p));
      await page.evaluate(([x, z]) => window.__gw.look([x, 18, z], [0, 18, 0]), [0, -(ex[1] + 2.5)]); await page.waitForTimeout(900);
      const d0 = await dist(); await page.mouse.move(bx.x + bx.width*.5, bx.y + bx.height*.5); for (let i=0;i<10;i++){ await page.mouse.wheel(0, -240); await page.waitForTimeout(120); } await page.waitForTimeout(400);
      const d1 = await dist(); check(d1 < d0 - 1.5 && errors.length === 0, `zooming on isn't stopped dead by a wall 2.5 m in front of the camera (${Math.round(d0)} m from the middle, then ${Math.round(d1)} m)`); }
    // and from outside the ground, zooming in on a stand carries on through its wall and back into the stadium
    { const ex = await page.evaluate(() => window.__gw.last().ext), dist = () => page.evaluate(() => Math.hypot(...window.__gw.cam().p));
      await page.evaluate(([x, z]) => window.__gw.look([x, 18, z], [0, 18, 0]), [0, -(ex[1] + 25)]); await page.waitForTimeout(900);
      await page.mouse.move(bx.x + bx.width*.5, bx.y + bx.height*.5); let d1 = 0; for (let i=0;i<40;i++){ await page.mouse.wheel(0, -240); await page.waitForTimeout(120); d1 = await dist(); if (d1 < ex[1] - 8) break; }
      check(d1 < ex[1] - 8 && errors.length === 0, `zooming in from outside carries on through the wall and back into the stadium (${Math.round(d1)} m from the middle; the back wall is ${Math.round(ex[1])} m out)`); }
    if (name === "phone"){ await page.click('.cams [data-cam="aerial"]'); await page.waitForTimeout(1500);
      const cdp = await ctx.newCDPSession(page), cx = bx.x + bx.width*.5, cy = bx.y + bx.height*.45, tt = (type, d) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints: type === "touchEnd" ? [] : [{x: cx - d, y: cy, id: 1}, {x: cx + d, y: cy, id: 2}]});
      let info = null; for (let k=0;k<3;k++){ await tt("touchStart", 24); for (let d = 28; d <= 110; d += 4){ await tt("touchMove", d); await page.waitForTimeout(20); } info = await page.evaluate(() => window.__gw.zoomInfo()); await tt("touchEnd"); await page.waitForTimeout(500); if (info && info.away <= 6) break; }
      const after = await page.evaluate(() => window.__gw.cam());
      check(info && info.away <= 6 && Math.hypot(info.screen[0] - cx, info.screen[1] - cy) < 20 && after.mode === "aerial" && errors.length === 0, `a two-finger pinch closes in on the spot between the fingers, and doesn't fly back out (${info ? info.away + " m away" : "no spot"})`); } }
  // the kick-off flyover: the counter and buttons hide while it plays, a key stops it, and it ends on a title with the capacity
  await page.evaluate(() => document.querySelector('.shows [data-fly="play"]').click()); await page.waitForTimeout(1500);
  const flying = await page.evaluate(() => ({on: document.body.classList.contains("flying"), hud: getComputedStyle(document.getElementById("hud")).visibility}));
  await page.keyboard.press("x"); await page.waitForTimeout(400);
  const stopped = await page.evaluate(() => !document.body.classList.contains("flying") && !document.getElementById("flyTitle").classList.contains("on"));
  await page.evaluate(() => document.querySelector('.shows [data-fly="play"]').click());
  await page.waitForFunction(() => !document.body.classList.contains("flying") && document.getElementById("flyTitle").classList.contains("on"), null, {timeout: 60000}).catch(() => {});
  const fin = await page.evaluate(() => ({title: document.getElementById("flyTitle").innerText, cap: window.__gw.last().total.toLocaleString("en-GB"), hud: getComputedStyle(document.getElementById("hud")).visibility}));
  await page.waitForTimeout(2500); const waving = await page.evaluate(() => { const c = window.__gw.crowd(); return c ? c.standing : -1; }); // the Mexican wave that follows it
  check(flying.on && flying.hud === "hidden" && stopped && fin.title.includes(fin.cap) && fin.hud === "visible" && waving > 0 && errors.length === 0, `the kick-off flyover hides the counter while it plays, stops on a key, and ends on a title with the capacity and a Mexican wave (${fin.title.replace(/\s+/g, " ")}, ${waving} fans up)`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: new URL(`../tests/screenshot-${name}.png`, import.meta.url).pathname });
  check(errors.length === 0, "no errors" + (errors.length ? `:\n        ${errors.join("\n        ")}` : ""));
  await ctx.close();
}

// Buttons that used to do the wrong thing: each one is pressed on a design where it went wrong
{
  console.log("\nbuttons do what they say");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(60000);
  page.on("pageerror", e => errors.push(e.message));
  const idle = () => page.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy() && window.__gw.last());
  await page.goto(base); await idle();
  await page.evaluate(() => { const w = document.getElementById("welcome"); if (w.open) w.close(); });
  const start = await page.evaluate(() => window.__gw.state());
  let n = 0; const open = async change => { const s = JSON.parse(JSON.stringify(start)); change(s); // the default ground with a few changes, opened from a link
    await page.goto(`${base}?t=${++n}#d=j${Buffer.from(JSON.stringify(s)).toString("base64url")}`); await idle(); };
  const press = async sel => { await page.evaluate(q => document.querySelector(q).click(), sel); await page.waitForTimeout(80); await idle(); }, state = () => page.evaluate(() => window.__gw.state()), seats = () => page.evaluate(() => window.__gw.last().total);
  const tier = (rows, more) => ({type:"seated", rows, rake:22, auto:true, over:0, gap:3, pillars:false, ...more}), square = [[-100,-90],[100,-90],[100,90],[-100,90]];

  await open(s => { s.layout = "hybrid"; s.stands.N.tiers = [tier(12)]; });
  await press('[data-tab="N"]'); await press('[data-act="scale"][data-scale="small"]'); const small = (await state()).stands.N.tiers.length;
  await press('[data-act="scale"][data-scale="major"]'); const major = (await state()).stands.N.tiers.length;
  check(small === 1 && major === 1, `with stands on a lower bowl, Quick size always leaves a tier (small ${small}, two-tier ${major})`);
  await open(s => { s.layout = "hybrid"; s.stands.N.style = "terrace"; s.stands.N.tiers = [tier(12)]; });
  await press('[data-tab="N"]'); await press('[data-act="reset"]'); const reset = (await state()).stands.N;
  check(reset.tiers.length >= 1, `and so does Reset, for a style with one tier (${reset.tiers.length} left)`);

  await open(s => { s.sport = "athletics"; s.layout = "stands"; for (const k in s.stands) s.stands[k].tiers = []; });
  await press("#modeSimple"); await page.waitForTimeout(500); const over = await page.locator("#sideHints button").count(), cap = await seats();
  check(over === 0 && cap > 0, `in Simple, a finished athletics bowl has no Add a stand buttons over it (${over}, with ${cap} seats)`); await press("#modeAdvanced");

  await open(s => { s.stands.N.tiers = [tier(20)]; }); await press('[data-tab="N"]'); // look straight at the handle on the stand's back row, so it's in the middle of the view
  await page.evaluate(() => { const h = window.__gw.last().handles.find(q => q.kind === "depth"); window.__gw.look([h.x, h.y + 40, h.z + 60], [h.x, h.y, h.z]); }); await page.waitForTimeout(500);
  { const bx = await page.locator("#view canvas").first().boundingBox(), cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{x, y, id: 1}]});
    const x = bx.x + bx.width/2, y = bx.y + bx.height/2, shape = async () => JSON.stringify((await state()).stands), cam = () => page.evaluate(() => window.__gw.cam().p.join());
    const s0 = await shape(); await touch("touchStart", x, y); for (let i=1;i<6;i++) await touch("touchMove", x, y - i*8); await touch("touchCancel"); await page.waitForTimeout(300); await idle();
    const s1 = await shape(), c1 = await cam(), y2 = bx.y + bx.height*.3; await touch("touchStart", x - 80, y2); for (let i=1;i<12;i++){ await touch("touchMove", x - 80 + i*12, y2); await page.waitForTimeout(20); } await touch("touchEnd"); await page.waitForTimeout(400); await idle();
    const s2 = await shape(), c2 = await cam();
    check(s1 !== s0 && s2 === s1 && c2 !== c1, `when the phone interrupts a drag, the next swipe turns the view and leaves the stand alone (the drag reshaped it: ${s1 !== s0}, the swipe did: ${s2 !== s1}, the view turned: ${c2 !== c1})`); }

  // roads along the plot's four sides: 0 (north), 1 (east), 2 (south), 3 (west)
  const road = (i, x, z, angle) => ({kind:"road", x, z, angle, length:200, width:8, over:false, snap:{i, t:.25}}), roads = s => { s.plot = Object.assign({}, s.plot, {on:true, pts:square}); s.site = [road(0, -50, -95.5, 0), road(1, 105.5, -45, 90), road(2, 50, 95.5, 0), road(3, -105.5, 45, 90)]; };
  const where = async () => (await state()).site.map(f => [f.x, f.z, f.angle % 180]), side = ([x, z]) => Math.abs(z)/90 > Math.abs(x)/100 ? (z < 0 ? "N" : "S") : x > 0 ? "E" : "W", near = (a, b) => a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) <= 2 && Math.abs(p[2] - b[i][2]) <= 2);
  await open(roads); await press("#plotAdd"); const r0 = [[-50,-95.5,0],[105.5,-45,90],[50,95.5,0],[-105.5,45,90]], r1 = await where(), five = (await state()).plot.pts.length;
  await press('[data-pdel="1"]'); const r2 = await where();
  check(five === 5 && near(r1, r0) && near(r2, r0), `adding a corner to the plot, or taking it away again, leaves the roads along its edges where they were (${r1.map(side).join("")}, ${r2.map(side).join("")})`);
  // and a plot whose west side comes to a point: sides 0 and 4 meet at it, with 1 (north), 2 (east) and 3 (south)
  await open(s => { s.plot = Object.assign({}, s.plot, {on:true, pts:[[-140,0],[-100,-90],[100,-90],[100,90],[-100,90]]}); s.site = [road(0, -135, -25, 114), road(1, -50, -95.5, 0), road(2, 105.5, -45, 90), road(3, 50, 95.5, 0), road(4, -115, 70, 66)]; });
  await press("#crowd"); const r3 = await where(); await press('[data-pdel="0"]'); const r4 = await where(), snaps = (await state()).site.map(f => f.snap ? f.snap.i : "free");
  check(near(r4, r3) && snaps.join() === "free,0,1,2,free", `taking away a corner of the plot frees the roads along the two sides that went, and the others keep to theirs (${r4.map(side).join("")}: ${snaps.join(", ")})`);

  await open(s => { Object.assign(s.stands.N, {dist:9, run0:3, run1:4, wrap0:0, wrap1:0, name:"The Copied End", tiers:[tier(11)]}); Object.assign(s.stands.S, {dist:14, run0:-6, run1:-7, wrap0:0, wrap1:0, name:"The Pasted End"}); });
  await press('[data-tab="N"]'); await press('[data-act="copy"]'); await press('[data-tab="S"]'); await press('[data-act="paste"]');
  { const p = (await state()).stands.S; check(p.tiers.length === 1 && p.tiers[0].rows === 11 && [p.dist, p.run0, p.run1, p.name].join() === "14,-6,-7,The Pasted End", `Paste settings brings the tiers and leaves the stand's distance, length and name alone (${[p.dist, p.run0, p.run1, p.name].join(", ")})`); }

  const corners = s => { for (const k in s.corners) Object.assign(s.corners[k], {shape:"square", r:0}); }, plain = {}, odd = {};
  for (const lay of ["bowl", "hybrid"]){ await open(s => { s.layout = lay; }); plain[lay] = await seats(); await open(s => { s.layout = lay; corners(s); }); odd[lay] = await seats(); }
  check(plain.bowl === odd.bowl && plain.hybrid !== odd.hybrid && (await state()).corners.NE.shape === "square", `corner shapes set in another layout don't change a bowl, and are kept for switching back (bowl ${plain.bowl}, ${odd.bowl})`);

  // stair towers round a bowl whose outside is another shape from its front row: found by looking in at the wall from all round, above the trees
  await open(s => { s.layout = "bowl"; s.crowd = false; s.town = "fields"; s.corner = 0; s.bowl.tiers = [tier(26), tier(30, {gap:4})]; s.bowl.roof.shape = "none"; s.outer = {shape:"oval", fit:"low", size:0}; s.arch = {skin:"none"}; s.bowl.facade = {look:"plain", towers:true, gates:true}; });
  { const spots = await page.evaluate(() => { const out = [], N = 1440; for (let k=0;k<N;k++){ const q = k/N*2*Math.PI, h = window.__gw.hit([Math.cos(q)*400, 15, Math.sin(q)*400], [0, 15, 0]); out.push(h && /^(tower|glaze)$/.test(h.what) ? [h.at[0], h.at[2]] : null); }
      const runs = []; let from = out.findIndex(x => !x); for (let k=0;k<N;k++){ const x = out[(from + k)%N]; if (x){ if (!runs.length || !runs[runs.length-1].open) runs.push(Object.assign([], {open:true})); runs[runs.length-1].push(x); } else if (runs.length) runs[runs.length-1].open = false; }
      return runs.map(r => [0, 1].map(j => r.reduce((a, x) => a + x[j], 0)/r.length)); });
    const gaps = spots.map((p, i) => { const q = spots[(i+1)%spots.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }), most = Math.max(...gaps), least = Math.min(...gaps);
    check(spots.length >= 4 && spots.length % 4 === 0 && most < least*1.15, `stair towers stand evenly round the outside of a bowl (${spots.length} of them, ${least.toFixed(0)} to ${most.toFixed(0)} m apart)`); }

  // an upper tier on an oval, hanging over the back of the corners below: its front wall goes behind the last row, not in front of it
  await open(s => { s.layout = "bowl"; s.cornerShape = "curved"; s.crowd = false; s.town = "fields"; s.corner = 0; s.setback = 5; s.bowl.tiers = [tier(20, {type:"terrace", rake:18, auto:false}), tier(16, {rake:28, auto:false}), tier(10, {over:-1.5})]; s.bowl.roof.shape = "none"; s.outer = {shape:"oval", fit:"low", size:-3}; s.arch = {skin:"none"}; s.bowl.facade = {look:"plain"}; });
  { const walls = await page.evaluate(() => { let n = 0; for (const [cx, cz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) for (const q of [.2, .4, .6, .8, 1, 1.2, 1.4]){ // along a line of sight from the last row of the terrace, about 12 m back from the corner of the pitch's surround, to the pitch
        const x = cx*(52.5 + Math.cos(q)*11.8), z = cz*(34 + Math.sin(q)*11.8), h = window.__gw.hit([x, 4.3, z], [cx*40, 1, cz*22]); if (h && Math.hypot(h.at[0] - x, h.at[2] - z) < 5) n++; } return n; });
    check(walls === 0, `no wall in front of the last rows a tier hangs over (${walls} of 28 places had one)`); }

  // a grand main entrance on a bowl goes in the middle of the main side, wherever the bowl starts being drawn from
  for (const shape of ["follow", "oval"]){ await open(s => { s.layout = "bowl"; s.crowd = false; s.town = "fields"; s.bowl.tiers = [tier(24), tier(24, {gap:4})]; s.bowl.roof.shape = "none"; s.outer = {shape, fit:"fill", size:0}; s.arch = {skin:"none"}; s.bowl.facade = {look:"plain", colour:"#ffffff", sign:"STADIO", mainEntrance:true}; });
    const at = await page.evaluate(() => { const xs = [], round = []; for (let x=-60;x<=60;x+=1){ const h = window.__gw.hit([x, 12, -300], [x, 12, 0]); if (h && h.what === "glassClad") xs.push(x); } for (let x=-60;x<=60;x+=4){ const h = window.__gw.hit([x, 12, 300], [x, 12, 0]); if (h && h.what === "glassClad") round.push(x); } return {n:xs.length, mid:(xs[0] + xs[xs.length-1])/2, round:round.length}; });
    check(at.n > 20 && Math.abs(at.mid) < 4 && !at.round, `a bowl's grand entrance is in the middle of its main side (${shape}: ${at.n} m of glass, ${at.n ? at.mid.toFixed(1) : "-"} m off the middle)`);
    const board = await page.evaluate(() => { const top = window.__gw.last().maxH, seen = new Set(); for (let y=top*.75;y<top*1.05;y+=.8) for (let x=-15;x<=15;x+=.75){ const h = window.__gw.hit([x, y, -300], [x, y, 0]); if (h) seen.add(h.what); } return [...seen].map(String); });
    check(board.some(k => k.startsWith("fascia")), `the name over a grand entrance has a board behind it, so it shows on a white wall (${shape})`); }

  // club colours: the fans' own, whatever colour the seats are
  await open(s => { s.layout = "bowl"; s.seat = "#474747"; s.seat2 = "#ffffff"; s.crowd = true; s.town = "fields"; s.bowl.tiers = [tier(20), tier(20, {gap:4})]; s.bowl.roof.shape = "none"; s.arch = {skin:"none"}; });
  { const picks = () => page.evaluate(() => ["seatColour", "club", "club2"].map(i => document.getElementById(i).value).join()), set = async (id, v) => { await page.evaluate(([id, v]) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); }, [id, v]); await page.waitForTimeout(100); await page.waitForFunction(() => !window.__gw.busy()); };
    const red = async () => { await page.evaluate(() => { document.getElementById("toasts").innerHTML = ""; window.__gw.look([0, 60, 60], [0, 8, -30]); }); await page.waitForTimeout(400); const d = (await page.locator("#view canvas").first().screenshot()).toString("base64"); // how much of the picture is club red
      return page.evaluate(async d => { const im = new Image(); im.src = "data:image/png;base64," + d; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i=0;i<p.length;i+=4) if (p[i] > 90 && p[i+1] < p[i]*.45 && p[i+2] < p[i]*.45) n++; return n/(p.length/4); }, d); };
    const before = await picks(), none = await red(); await set("club", "#d1121f"); const after = await picks(), some = await red(); await set("seatColour", "#1f4fa3"); const kept = await picks();
    check(before === "#474747,#474747,#ffffff" && after === "#474747,#d1121f,#ffffff" && kept === "#1f4fa3,#d1121f,#ffffff" && some > none*3 && some > none + .02, `club colours follow the seats until they're picked, then dress the fans and leave the seats alone (${(100*none).toFixed(1)}% red, then ${(100*some).toFixed(1)}%)`); }

  // the running track guide: a picture laid over a football or rugby ground, and nothing more
  { const guide = async () => page.evaluate(() => ({on: document.getElementById("trackGuide").checked, offered: !document.getElementById("trackBox").hidden})), sums = async () => page.evaluate(() => { const L = window.__gw.last(); return [L.total, L.issues.length, L.covered, L.maxH].join(); });
    const shot = async () => { let was, now; await page.evaluate(() => { document.getElementById("toasts").innerHTML = ""; }); for (let k=0;k<40 && (!now || now !== was);k++){ was = now; await page.waitForTimeout(400); now = (await page.screenshot()).toString("base64"); } return now; }, // once the picture is still, however slow the machine, and with no message over it
      moved = (a, b) => page.evaluate(async two => { // how much of the picture changed
      const px = await Promise.all(two.map(async d => { const im = new Image(); im.src = "data:image/png;base64," + d; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
      let n = 0; for (let i=0;i<px[0].length;i+=4) if (Math.abs(px[0][i] - px[1][i]) + Math.abs(px[0][i+1] - px[1][i+1]) + Math.abs(px[0][i+2] - px[1][i+2]) > 40) n++; return n/(px[0].length/4); }, [a, b]);
    await open(s => { s.crowd = false; }); await press('[data-pane="start"]'); await press('[data-cam="plan"]');
    const before = await sums(), none = await guide(), a = await shot(); await press("#trackGuide"); const after = await sums(), b = await shot(), kept = (await state()).trackGuide; await press("#trackGuide"); const c = await shot(), drawn = await moved(a, b), left = await moved(a, c);
    check(!none.on && none.offered && kept === true && drawn > .01 && left < drawn/10 && before === after, `the running track shows over the ground when it's switched on, goes when it's off, and changes no seats, checks or cover (${(100*drawn).toFixed(1)}% of the picture, then ${(100*left).toFixed(1)}%)`);
    await open(s => { s.trackGuide = true; }); const linked = await guide(); await press("#sp-rugby"); const rugby = await guide(); await press("#sp-athletics"); const athletics = await guide();
    check(linked.on && rugby.offered && !athletics.offered, "it's kept in a shared link, offered for rugby too, and not for athletics, which has a real one");
    const simple = async on => { await open(s => { s.trackGuide = on; }); await press("#modeSimple"); await press('#panes [data-pane="ground"]'); const v = await page.isVisible("#trackGuide"); await press("#modeAdvanced"); return v; };
    check(await simple(true) && !(await simple(false)), "Simple only shows the switch when a design has the track on, to take it off"); }
  check(errors.length === 0, "no errors" + (errors.length ? `:\n        ${errors.join("\n        ")}` : ""));
  await ctx.close();
}

// Simple mode, as a first-time visitor sees it: fewer controls, Share & save in one button, famous roofs one tap away
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("seen")){ localStorage.setItem("groundworks-mode", "simple"); sessionStorage.setItem("seen", "1"); } } catch(e) {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  await page.goto(base);
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
  await page.waitForFunction(() => document.getElementById("welcome").open, null, {timeout:5000}).catch(() => {}); await page.click("#welcome [value=\"go\"]").catch(() => {});
  const shown = sel => page.evaluate(s => { const e = document.querySelector(s); return !!(e && e.offsetParent); }, sel);
  check(await page.evaluate(() => document.body.classList.contains("simple")) && await page.$eval('[data-keep="results-details"]', d => getComputedStyle(d).display === "none"), "\n  Simple mode hides the Details section");
  check((await page.locator("#help #reportLink").getAttribute("href")) === "mailto:stadio.stadiumapp@gmail.com", "Help has a Report a problem email link");
  check(!(await page.locator('[data-p="wrestle"]').count()) && !(await page.locator('[data-kind="wrestleball"]').count()), "Wrestleball isn't offered to an ordinary visitor (only with ?wrestleball on the address)");
  await page.click('#panes [data-pane="start"]');
  const inSimple = sel => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest(".adv"); }, sel);
  check(await inSimple('[data-keep="look-night"]') && await inSimple('[data-keep="look-night"] [data-fly="play"]'), "Simple shows Night and spectacle with the kick-off flyover");
  { const hints = await page.locator("#sideHints button:not([hidden])").count(); await page.click('[data-p="blank"]'); await page.waitForTimeout(600); const bareShare = await shown("#shareSaveBtn");
    const h = page.locator("#sideHints button:not([hidden])").first(), n0 = await page.locator("#sideHints button").count(); await h.click(); await page.waitForTimeout(800); await page.waitForFunction(() => !window.__gw.busy());
    check(n0 >= 3 && (await page.evaluate(() => window.__gw.last().total)) > 0 && (await page.locator("#sideHints button").count()) === n0 - 1, `on a bare pitch in Simple, each empty side has an Add a stand button that builds a stand (${n0} sides, ${hints} in view at first)`);
    // Share & save: over the 3D view once a stand is built, on every tab, in Simple and Advanced, clear of the capacity
    const tabs = await page.$$eval("#panes [data-pane]", bs => bs.map(b => b.dataset.pane)), missing = [];
    const clear = () => page.evaluate(() => { const box = id => document.getElementById(id).getBoundingClientRect(), b = box("shareSaveBtn"), h = box("hud"), v = box("view");
      return b.width > 0 && b.left >= h.right && b.right <= v.right && b.bottom <= v.bottom && Math.abs(b.bottom - h.bottom) < 2 && document.elementFromPoint(b.x + b.width/2, b.y + b.height/2).closest("#shareSaveBtn") !== null; });
    for (const mode of ["Advanced", "Simple"]){ await page.click("#mode" + mode); for (const t of tabs){ await page.click(`#panes [data-pane="${t}"]`); if (!(await clear())) missing.push(mode + " " + t); } }
    await page.setViewportSize({width:320, height:568}); await page.waitForTimeout(200); if (!(await clear())) missing.push("a small phone"); await page.setViewportSize({width:390, height:844});
    check(!bareShare && !missing.length && tabs.length === 7, `Share & save shows over the 3D view once a stand is built, on every tab, beside the capacity (${bareShare ? "but it shows on a bare pitch too" : missing.length ? "NOT on " + missing.join(", ") : "all " + tabs.length + " tabs, in Simple and Advanced"})`);
    await page.click("#shareSaveBtn"); const opts = await page.$$eval("#shareSaveMenu button", bs => bs.filter(b => b.offsetParent).map(b => b.dataset.ss).join(" "));
    await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t; }; navigator.share = undefined; }); await page.click('[data-ss="link"]');
    const copied = await page.waitForFunction(() => /#d=/.test(window.__copied || ""), null, {timeout:10000}).then(() => true, () => false), names = await page.evaluate(() => window.__gw.counted());
    const away = await page.evaluate(() => { const out = []; for (const c of ["present", "flying"]){ document.body.classList.add(c); const s = document.getElementById("shareSaveBtn"); out.push(!s.offsetParent || getComputedStyle(s).visibility === "hidden"); document.body.classList.remove(c); } return out; });
    check(opts === "link image video poster save" && copied && !(await shown("#shareSaveMenu")) && ["use/shareSaveBtn", "ss/link", "use/shareBtn"].every(n => names.includes(n)) && away.every(Boolean), `Share & save has its five options, copies a link, is counted by the same names as before, and hides for the flyover and presentation mode (${opts})`);
    await page.click('#panes [data-pane="start"]'); await page.click('[data-p="ot"]'); await page.waitForTimeout(600); await page.waitForFunction(() => !window.__gw.busy()); } // back to a full ground for the checks below
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="N"]');
  check(!(await shown('[data-act="addBoxes"]')) && (await page.click('#panes [data-pane="roof"]'), await shown('[data-act="famousRoof"]')), "a stand shows its simple controls, with the famous roofs one tap away");
  await page.click('[data-act="famousRoof"][data-f="cardiff"]');
  await page.waitForFunction(() => !window.__gw.busy());
  check(await page.evaluate(() => window.__gw.state().groundRoof.on && window.__gw.state().groundRoof.support === "cornermasts"), "one tap puts Cardiff's roof over the ground");
  await page.click('[data-act="famousRoof"][data-f="sansiro"]'); await page.waitForFunction(() => !window.__gw.busy()); // (a roof that closes over the play covers every stand, so it's one that leaves the play open)
  check(await shown('#editor [data-p="groof.under"]') && await shown('#editor input[type="range"][data-p="groof.lift"]'), "in Simple, each stand can be left out from under the one roof, or have the roof over it nudged");
  { const cov = () => page.evaluate(() => window.__gw.last().covered), c0 = await cov(); // a stand on top of the bowl, left out with no roof of its own, is left open
    await page.uncheck('#editor [data-p="groof.under"]'); await page.waitForFunction(() => !window.__gw.busy());
    await page.selectOption('#editor select[data-p="roof.shape"]', "none"); await page.waitForTimeout(400); await page.waitForFunction(() => !window.__gw.busy());
    const c1 = await cov(); check(c1 < c0 - 1000, `a stand on top of the bowl left out from under the one roof, with no roof of its own, is left open (${c0} covered, then ${c1})`);
    await page.click("#undoBtn"); await page.waitForTimeout(300); await page.click("#undoBtn"); await page.waitForTimeout(300); }
  await page.click("#modeAdvanced");
  await page.click('#panes [data-pane="results"]'); const det = await shown('[data-keep="results-details"]'); await page.click('#panes [data-pane="seats"]');
  check(det && await shown('[data-act="addBoxes"]'), "Advanced brings every control back");
  await ctx.close();
  // the quick tour: Show me round on the welcome card walks through a first build, each step moving on when it's done
  { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("seen")){ localStorage.setItem("groundworks-mode", "simple"); sessionStorage.setItem("seen", "1"); } } catch(e) {} });
    const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120000); page.on("pageerror", e => errors.push(e.message));
    await page.goto(base); await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
    await page.waitForFunction(() => document.getElementById("welcome").open, null, {timeout:5000}); await page.click('#welcome [value="tour"]');
    const at = n => page.waitForFunction(n => (document.body.dataset.coach === undefined ? -1 : +document.body.dataset.coach) === n, n, {timeout:5000}).then(() => true, () => false);
    const went = [await at(0)], nextHid = await page.locator("#coachNext").isHidden();
    await page.click('#presets [data-p="ot"]'); went.push(await at(1));
    const pinOn = async () => { const p = await page.locator("#coachPin").boundingBox(), c = await page.locator("#view canvas").first().boundingBox();
      return !!p && await page.locator("#coachPin").isVisible() && p.x + p.width/2 > c.x && p.x + p.width/2 < c.x + c.width && p.y + p.height/2 > c.y && p.y + p.height/2 < c.y + c.height; };
    await page.waitForTimeout(400); const pinned = await pinOn();
    await page.locator("#tabs button").nth(1).click(); went.push(await at(2));
    const cap0 = await page.evaluate(() => window.__gw.last().total); await page.locator('[data-act="addTier"]').first().click(); went.push(await at(3));
    await page.waitForFunction(() => !window.__gw.busy()); const cap1 = await page.evaluate(() => window.__gw.last().total);
    await page.click('.cams [data-cam="plan"]'); went.push(await at(4));
    const lit = await page.$eval("#shareSaveBtn", b => getComputedStyle(b).outlineStyle) === "solid" && await page.locator("#shareSaveBtn").isVisible();
    await page.click("#coachNext"); went.push(await at(-1));
    const ended = await page.locator("#coach").isHidden() && /the tour/.test(await page.locator("#toasts").innerText());
    check(went.every(Boolean) && nextHid && pinned && lit && ended && cap1 > cap0 && errors.length === 0, `Show me round walks a first build in five steps: Next waits for a ground to be picked, then it points at a real stand in the 3D view (${went.map(Number).join("")}${nextHid ? "" : ", Next showed too soon"}${pinned ? "" : ", no marker on the stand"})`);
    await page.click("#helpBtn"); await page.click("#tourBtn"); const again = await at(0) && await page.locator("#coach").isVisible();
    // on a bare pitch it waits for a stand before going on, and goes back to waiting if the last one comes down
    const waits = () => page.waitForFunction(() => document.body.dataset.coach === "wait", null, {timeout:5000}).then(() => true, () => false);
    await page.click('#presets [data-p="blank"]'); const waited = await waits() && await page.locator("#coachNext").isHidden() && await page.locator("#coachPin").isHidden();
    await page.locator("#sideHints button:not([hidden])").first().click(); const built = await at(1); await page.waitForTimeout(400); const pinBuilt = await pinOn();
    await page.click("#undoBtn"); const waitedAgain = await waits(); // (undo takes the stand back down)
    await page.click("#coachSkip"); const skipped = await at(-1) && await page.locator("#coach").isHidden() && await page.locator("#coachPin").isHidden();
    check(waited && built && pinBuilt && waitedAgain && errors.length === 0, `on a bare pitch the tour waits for a stand, then points at it, and waits again if it comes down (${[waited, built, pinBuilt, waitedAgain].map(Number).join("")})`);
    await page.reload(); await page.waitForFunction(() => document.documentElement.classList.contains("ready")); await page.waitForTimeout(1200);
    check(again && skipped && !(await page.evaluate(() => document.getElementById("welcome").open)) && await page.locator("#coach").isHidden() && errors.length === 0, "the tour can be taken again from Help, skipped at any step, and isn't pushed on a returning visitor");
    await ctx.close(); }
}

// keeping people's work safe: nothing is called saved unless it was stored, a shared link never costs you your own design,
// silly sizes can't freeze the app, nothing typed is counted, and Compare brings older designs up to date first
{
  console.log("\nkeeping work safe");
  const ctx = await browser.newContext({ viewport: { width: 420, height: 700 } });
  // (window.__full: the browser refuses to store saved designs and stands, as when its storage is full)
  await ctx.addInitScript(() => { localStorage.setItem("groundworks-welcomed", "1"); const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, v){ if (window.__full && /designs|stands/.test(k)) throw new DOMException("full", "QuotaExceededError"); return set.call(this, k, v); }; });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(60000); page.on("pageerror", e => errors.push(e.message));
  const ready = async p => { await p.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy()); await p.waitForTimeout(200); };
  const settle = async () => { await page.waitForTimeout(100); await page.waitForFunction(() => !window.__gw.busy()); await page.waitForTimeout(100); };
  const state = () => page.evaluate(() => window.__gw.state()), saves = () => page.evaluate(() => JSON.parse(localStorage.getItem("groundworks-designs") || "[]"));
  const full = on => page.evaluate(on => { window.__full = on; document.getElementById("toasts").innerHTML = ""; }, on), said = () => page.locator("#toasts").innerText();
  const preset = async k => { await page.click('#panes [data-pane="start"]'); await page.click(`#presets [data-p="${k}"]`); await settle(); };
  await page.goto(base); await ready(page);
  const designs = {}; for (const k of ["bowl", "wall", "leitch", "mixed", "ot"]){ await preset(k); designs[k] = await state(); }
  const cap = () => page.evaluate(() => window.__gw.last().total);

  // 1. "Saved" only when it was
  await full(true); await page.fill("#saveName", "Mine"); await page.click("#saveBtn"); await page.waitForTimeout(200);
  const t1 = await said(), n1 = (await saves()).length, typedName = await page.inputValue("#saveName");
  check(/Couldn.t save/.test(t1) && !/Saved “/.test(t1) && n1 === 0 && typedName === "Mine", "Save says it couldn't, and not that it did, when the browser refuses to store the design");
  await full(false); await page.click("#saveBtn"); await page.waitForTimeout(200); const t2 = await said(), s2 = await saves();
  await full(true); await page.locator("#saveList li.open [data-upd]").click(); await page.waitForTimeout(200); const t3 = await said();
  check(/Saved “Mine”/.test(t2) && s2.length === 1 && /Couldn.t save/.test(t3) && !/Saved your changes/.test(t3), "Save still works when it can, and Save changes is just as honest when it can't");
  await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="N"]'); await settle();
  { const d = page.locator("details[data-standlib]"); if (!(await d.evaluate(x => x.open))) await d.locator("summary").click(); }
  await full(true); await page.fill("#standName", "Home end"); await page.click('[data-act="saveStand"]'); await page.waitForTimeout(200); const t4 = await said();
  check(/Couldn.t save/.test(t4) && !/Saved “/.test(t4), "Save to my stands doesn't say saved when it wasn't");
  await full(false);

  // 2. a shared link keeps the visitor's own design first
  const link = async st => { await page.evaluate(() => { document.getElementById("toasts").innerHTML = ""; }); await page.evaluate(c => { location.hash = "#d=j" + c; }, Buffer.from(JSON.stringify(st)).toString("base64url"));
    await page.waitForFunction(() => /shared stadium|didn't contain/.test(document.getElementById("toasts").innerText)); await settle(); return said(); };
  const kept = async () => (await saves()).filter(d => d.name === "Before opening a link");
  await preset("wall"); await page.click('#panes [data-pane="seats"]'); await page.locator('[data-act="addTier"]').first().click(); await settle(); const mine = await state();
  const say = await link(designs.bowl), k1 = await kept();
  check(k1.length === 1 && JSON.stringify(k1[0].state) === JSON.stringify(mine) && /Before opening a link/.test(say) && (await state()).layout === "bowl", "opening a shared link keeps the visitor's own design in Saved designs first");
  await page.reload(); await ready(page); await link(designs.leitch); const k2 = await kept();
  check(k2.length === 1 && JSON.stringify(k2[0].state) === JSON.stringify(mine), "a second link opened straight after doesn't push it out");
  await page.click('#panes [data-pane="seats"]'); await page.locator('[data-act="addTier"]').first().click(); await settle(); const mine2 = await state(); await link(designs.bowl); const k3 = await kept();
  check(k3.length === 1 && JSON.stringify(k3[0].state) === JSON.stringify(mine2), "there's only ever one of these: the next design kept replaces it");
  await preset("mixed"); await page.click('#panes [data-pane="start"]'); await page.fill("#saveName", "Safe already"); await page.click("#saveBtn"); await page.waitForTimeout(200); await page.reload(); await ready(page); await link(designs.bowl); const k4 = await kept();
  await preset("blank"); await link(designs.leitch); const k5 = await kept();
  check([k4, k5].every(k => k.length === 1 && JSON.stringify(k[0].state) === JSON.stringify(mine2)), "a design that's already saved, or a bare pitch, isn't kept again");
  await preset("wall"); await full(true); const say6 = await link(designs.bowl); await full(false);
  check(/Couldn.t save/.test(say6) && (await state()).layout === "bowl", "if the visitor's own design can't be kept, it says so");

  // 3. silly sizes, typed or already saved
  await preset("mixed"); await page.click('#panes [data-pane="seats"]'); await page.click('[data-tab="N"]'); await settle();
  await page.fill('#editor input[type=number][data-p="tiers.0.rows"]', "600"); await page.press('#editor input[type=number][data-p="tiers.0.rows"]', "Tab"); await settle();
  const rows = (await state()).stands.N.tiers[0].rows, box = await page.inputValue('#editor input[type=number][data-p="tiers.0.rows"]');
  await page.click('#panes [data-pane="roof"]'); await page.fill('#editor input[type=number][data-p="roof.lift"]', "5000"); await page.press('#editor input[type=number][data-p="roof.lift"]', "Tab"); await settle(); const lift = (await state()).stands.N.roof.lift;
  await page.click('#panes [data-pane="ground"]'); await page.evaluate(() => { document.getElementById("groundMore").open = true; document.querySelector('[data-site="road"]').click(); }); await settle();
  await page.evaluate(() => { const el = document.querySelector('input[type=number][data-sf2="length"]'); el.value = "9000"; el.dispatchEvent(new Event("input", {bubbles:true})); }); await settle(); const long = (await state()).site[0].length;
  await page.evaluate(() => { const on = document.getElementById("plotOn"), w = document.getElementById("plotW"); on.checked = true; on.dispatchEvent(new Event("change")); w.value = "5000"; w.dispatchEvent(new Event("change")); }); await settle();
  const xs = (await state()).plot.pts.map(p => p[0]), wide = Math.max(...xs) - Math.min(...xs);
  check(rows === 200 && box === "200" && lift === 40 && long === 1000 && Math.abs(wide - 1000) <= 1, `typed sizes stop at their limits (${rows} rows, roof ${lift} m up, a ${long} m road, a ${wide} m plot)`);
  { const huge = await ctx.newPage(); await huge.goto(base); await ready(huge); await huge.evaluate(st => { st.stands.N.tiers[0].rows = 1e7; localStorage.setItem("groundworks-v6", JSON.stringify(st)); }, designs.mixed);
    await huge.reload({waitUntil: "commit"}); const ok = await huge.waitForFunction(() => document.documentElement.classList.contains("ready") && window.__gw.state().stands.N.tiers[0].rows === 200 && window.__gw.last().total > 0, null, {timeout: 30000}).then(() => true, () => false);
    check(ok, "a design already kept with ten million rows opens, with 200"); await Promise.race([huge.close(), new Promise(r => setTimeout(r, 5000))]); }

  // 4. hand-made links: too many or too big surroundings, sizes that would never finish, and choices that don't exist
  const bad = JSON.parse(JSON.stringify(designs.ot)); Object.assign(bad, {layout:"pyramid", cornerShape:"wavy", setback:1e7, site:Array.from({length:500}, (_, i) => ({kind:i % 2 ? "houses" : "road", x:0, z:-200, angle:0, length:1e7, width:1e7, height:1e7}))}); bad.corners.NE.shape = "wavy"; bad.stands.N.style = "castle";
  const t7 = await link(bad), b = await state();
  check(/shared stadium/.test(t7) && b.layout === "stands" && b.cornerShape === "curved" && !b.corners.NE.shape && b.stands.N.style === "modern" && b.site.length <= 100 && b.site.every(f => f.length <= 2000 && f.width <= 200 && (f.height || 0) <= 200) && b.setback <= 200, `a hand-made link is brought back to sensible sizes and real choices (${b.site.length} surroundings kept)`);
  // a design laid out as a ring of stands, from before the ring was taken out
  const ringed = more => { const d = JSON.parse(JSON.stringify(designs.mixed)); d.layout = "ring"; const N = JSON.parse(JSON.stringify(d.stands.N)); Object.assign(N.roof, {shape:"gable"}); N.tiers[0].rows = 17;
    d.ring = {turn:0, gap:6, stands:[Object.assign(JSON.parse(JSON.stringify(N)), {name:"Gap", share:1, tiers:[]}), Object.assign(N, {name:"Pavilion", share:2})]}; d.tunnel = {on:true, side:"R1"}; return Object.assign(d, more); };
  const tr = await link(ringed()), r1 = await state(), seats1 = await page.evaluate(() => window.__gw.last().total);
  check(/switched to a bowl/i.test(tr) && r1.layout === "bowl" && !r1.ring && r1.bowl.tiers[0].rows === 17 && r1.bowl.roof.shape === "slope" && !r1.bowl.name && seats1 > 0, `an old ring of stands opens as a bowl like its first stand, and says so (${seats1} seats)`);
  const odd = []; for (const ring of [undefined, null, {stands:"x"}, {stands:[null, {tiers:[]}]}]){ await link(ringed({ring})); const s = await state(); odd.push(s.layout === "bowl" && !s.ring); }
  check(odd.every(Boolean), "and so does one whose ring is missing, empty or damaged");
  const same = []; for (const k in designs){ await link(designs[k]); same.push(JSON.stringify(await state()) === JSON.stringify(designs[k])); }
  check(same.every(Boolean), "links to ordinary designs open exactly as they were");

  // 5. nothing anyone typed is counted
  // (named in a saved design, though the app no longer asks for a stand's name)
  const named = JSON.parse(JSON.stringify(designs.leitch)); for (const k in named.stands) named.stands[k].name = "Zebedee" + k;
  await link(named); await page.click('#panes [data-pane="results"]'); await page.evaluate(() => { document.querySelector("#breakdown details.obs").open = true; }); await page.evaluate(() => document.querySelector("[data-obs]").click()); await settle();
  const names = await page.evaluate(() => window.__gw.counted());
  check(names.some(n => /^obs\/[a-z]+$/.test(n)) && !names.some(n => /zebedee/i.test(n)), "Show me on a restricted view is counted without the stand's name");

  // 6. Compare brings older designs up to date, just as opening them does
  const old = JSON.parse(JSON.stringify(designs.leitch)); delete old.cornersV; for (const c in old.corners) old.corners[c] = {mode:"blend", tiers:"all", roof:true}; for (const k in old.stands) for (const f of ["run0", "run1", "wrap0", "wrap1"]) delete old.stands[k][f];
  const cricket = JSON.parse(JSON.stringify(old)); cricket.sport = "cricket";
  await page.evaluate(l => localStorage.setItem("groundworks-designs", JSON.stringify(l)), [{name:"Old", at:1, cap:1, state:old}, {name:"Older", at:2, cap:1, state:cricket}]); await preset("bowl"); await page.reload(); await ready(page);
  await page.click('#panes [data-pane="results"]'); await page.evaluate(() => { document.getElementById("toasts").innerHTML = ""; document.getElementById("cmpA").value = "0"; document.getElementById("cmpB").value = "1"; document.getElementById("cmpBtn").click(); }); await settle();
  const got = await page.$$eval("#cmpOut tbody tr", ts => ts.length ? [...ts[0].querySelectorAll("td")].map(t => +t.textContent.replace(/,/g, "")) : []), quiet = !/cricket/i.test(await said());
  const opened = []; await page.click('#panes [data-pane="start"]'); for (const i of [0, 1]){ await page.locator(`#saveList [data-load="${i}"]`).click(); await settle(); opened.push(await cap()); }
  check(got.length === 2 && got.join() === opened.join() && quiet, `Compare gives older saved designs the same figures as opening them (${got.join(" and ") || "nothing"}; opened, ${opened.join(" and ")})`);
  check(errors.length === 0, "no errors while keeping work safe" + (errors.length ? `: ${errors.join("; ")}` : ""));
  await ctx.close();
}

// a broken saved design shows the recovery card, not a blank page
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  await page.goto(base);
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
  await page.evaluate(() => { const st = window.__gw.state(); st.stands.N.tiers = 5; localStorage.setItem("groundworks-v6", JSON.stringify(st)); });
  await page.reload();
  await page.waitForSelector("#fatal:not([hidden])");
  check(true, "\n  a damaged saved design shows the recovery card");
  await page.click("[data-fresh]");
  await page.waitForFunction(() => document.documentElement.classList.contains("ready"));
  check((await page.evaluate(() => window.__gw.last().total)) === 0 && !(await page.evaluate(() => window.__gw.state().stands.N.tiers.length)), "Start with a fresh design recovers, on a bare pitch");
  await ctx.close();
}

// a returning visitor never gets stuck on an old version, whatever follows the "?" in the address they arrive by
{
  console.log("\nkept copies and new versions");
  // a small website of our own, which can publish a new version, or drop off the internet, and counts nothing as cached
  let version = "one", down = false;
  const app = readFileSync(new URL("index.html", root), "utf8"), small = what => `<!doctype html><title>${what}</title><body data-v="${what} ${version}">`;
  const site = createServer((req, res) => {
    if (down) return void req.socket.destroy();
    const path = req.url.split("?")[0], html = path === "/" || path === "/index.html" ? app.replace("<body", `<body data-v="main ${version}"`) : /^\/(grounds|s)\/./.test(path) ? small(path) : null;
    if (html){ res.writeHead(200, { "content-type": "text/html", "cache-control": "no-cache" }); return void res.end(html); }
    try { const body = readFileSync(new URL("." + path, root)); res.writeHead(200, { "content-type": types[path.split(".").pop()] || "application/octet-stream", "cache-control": "no-cache" }); res.end(body); } catch { res.writeHead(404); res.end(); }
  }).listen(0);
  const at = `http://localhost:${site.address().port}/`, ctx = await browser.newContext({ viewport: { width: 420, height: 480 } }), page = await ctx.newPage(); page.setDefaultTimeout(60000);
  await ctx.addInitScript(() => { try { localStorage.setItem("groundworks-welcomed", "1"); } catch(e) {} });
  const shows = () => page.evaluate(() => document.body.dataset.v), go = async to => { await page.goto(at + to); return shows(); }, told = () => page.evaluate(() => /new version/i.test(document.getElementById("toasts").innerText));
  const ready = () => page.waitForFunction(() => document.documentElement.classList.contains("ready"));
  const copies = () => page.evaluate(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()){ const u = new URL(r.url); if (/^\/(index\.html)?$/.test(u.pathname)) out.push(u.pathname + u.search); } return out; });
  // a device that already has extra copies from before, then the first visit that keeps the app
  await page.goto(at + "grounds/carrow-road/"); // (a page that doesn't set anything up by itself here)
  await page.evaluate(async () => { const c = await caches.open("groundworks-2"); for (const u of ["/", "/index.html", "/?fbclid=old", "/?utm_source=x"]) await c.put(u, new Response("<body data-v='main ancient'>", { headers: { "content-type": "text/html" } })); });
  await page.evaluate(async () => { await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => { navigator.serviceWorker.addEventListener("controllerchange", r); setTimeout(r, 10000); }); });
  const tidy = await copies();
  check(tidy.length === 1 && tidy[0] === "/", `extra copies of the main page already on a device are cleared out (${tidy.join(", ")})`);
  await page.evaluate(async () => { for (const k of await caches.keys()) for (const u of ["/?fbclid=old", "/?utm_source=x"]) await (await caches.open(k)).delete(u); }); // (so what follows starts clean either way)
  const v1 = await go(""); await ready(); await page.waitForTimeout(1000);
  version = "two"; const v2 = await go("?fbclid=abc"); await ready();
  const offered = await page.waitForFunction(() => /new version/i.test(document.getElementById("toasts").innerText), null, { timeout: 15000 }).then(() => true, () => false);
  await page.reload(); const v3 = await shows(); await ready(); await page.waitForTimeout(3000); const nagged = await told();
  const v4 = await go("?utm_source=mail"); await ready(); await page.waitForTimeout(3000); const nagged2 = await told(), one = await copies();
  check(v1 === "main one" && v2 === "main one" && offered && v3 === "main two" && v4 === "main two", `arriving with a "?" address opens at once on the kept copy, offers the new version, and has it after one reload (${[v1, v2, v3, v4].join(", ")})`);
  check(!nagged && !nagged2 && one.length === 1, `the "new version" message doesn't come back once it's been taken, and one copy is kept (${one.join(", ")})`);
  // other pages are never mixed up with the main one, and ?wrestleball and #d= links still reach the app
  const g1 = await go("grounds/carrow-road/?fbclid=abc"), s1 = await go("s/abcd1234"), s2 = await go("s/wxyz5678?fbclid=abc"), home = await go("?wrestleball"); await ready();
  const wrestle = await page.locator('[data-p="wrestle"]').count();
  await page.click('#presets [data-p="bowl"]'); await page.waitForFunction(() => !window.__gw.busy()); const code = Buffer.from(JSON.stringify(await page.evaluate(() => window.__gw.state()))).toString("base64url");
  await page.click('#presets [data-p="blank"]'); await page.waitForFunction(() => !window.__gw.busy()); await go("?fbclid=abc#d=j" + code); await ready();
  const linked = await page.waitForFunction(() => window.__gw.state().layout === "bowl" && window.__gw.last().total > 0, null, { timeout: 20000 }).then(() => true, () => false);
  check(g1 === "/grounds/carrow-road/ two" && s1 === "/s/abcd1234 two" && s2 === "/s/wxyz5678 two" && home === "main two" && wrestle > 0 && linked, "ground pages, short links, ?wrestleball and shared designs each still open what they should");
  // and with no connection
  down = true; const off = [await go(""), await go("?fbclid=another"), await go("index.html"), await go("grounds/carrow-road/?x=1")]; await go("?offline"); await ready();
  const lost = await page.goto(at + "s/never123").then(() => shows(), () => "nothing");
  check(off.join() === "main two,main two,main two,/grounds/carrow-road/ two" && lost === "nothing", "it all still opens with no connection, and a short link never opened before doesn't turn into the main page");
  await ctx.close(); site.closeAllConnections(); site.close();
}

// if the 3D engine doesn't arrive (a page cut off on a patchy connection), say so instead of showing a blank screen
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  await page.route(base, async route => { const parts = readFileSync(new URL("index.html", root), "utf8").split("<script>");
    parts[2] = parts[2].slice(parts[2].indexOf("</script>")); await route.fulfill({contentType:"text/html", body:parts.join("<script>")}); });
  await page.goto(base);
  await page.waitForSelector("#fatal:not([hidden])");
  check(/3D view/.test(await page.locator("#fatal h2").textContent()), "a missing 3D engine shows a 'couldn't load the 3D view' card");
  await ctx.close();
}

// The outside walls, every look of them: names, clocks and the main entrance in front of whatever sticks out, roads
// under a stand kept clear, nothing standing up above a stand's lower ends, and the club colour. (window.__gw.hit says
// what's met first along a line, so a line from the street to the wall shows what's in front there.)
{
  console.log("\noutside walls");
  const ctx = await browser.newContext({ viewport: { width: 420, height: 480 } });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(60000);
  page.on("pageerror", e => errors.push(e.message));
  const idle = () => page.waitForFunction(() => document.documentElement.classList.contains("ready") && !window.__gw.busy() && window.__gw.last());
  await page.goto(base); await idle(); const start = await page.evaluate(() => window.__gw.state());
  const tier = (rows, rake, more) => ({type:"seated", rows, rake, auto:true, over:0, gap:3, pillars:false, ...more});
  // a name on the main stand, a clock on the opposite one, a main entrance on the east, and on the west a road underneath and lower ends
  const open = async (look, change) => { const s = JSON.parse(JSON.stringify(start)); s.scenery = "model"; s.crowd = false; s.seat = "#1f5fbf";
    for (const k of "NSEW") Object.assign(s.stands[k], {tiers:[tier(26, 24), tier(24, 32, {over:3, gap:4})], facade:{look}, roof:{...s.stands[k].roof, shape:"none"}});
    s.stands.N.facade.sign = "STADIO"; s.stands.N.facade.signAt = "wall"; s.stands.S.facade.clock = "wall"; s.stands.E.facade.mainEntrance = true; s.stands.W.tiers[1].taper = .7;
    s.site = [{kind:"road", x:-95, z:12, angle:0, length:120, width:9, over:true}]; if (change) change(s);
    await page.evaluate(h => { window.__was = window.__gw.last(); location.hash = h; }, "d=j" + Buffer.from(JSON.stringify(s)).toString("base64url")); await page.waitForFunction(() => window.__gw.last() !== window.__was); await idle(); };
  const measure = ref => page.evaluate(ref => { const hit = window.__gw.hit, r = {}, top = 32;
    r.wall = ref ? ref.wall : {N: hit([0, 12, -150], [0, 12, 0]).at[2], W: hit([-150, 12, 0], [0, 12, 0]).at[0]}; const N = r.wall.N, W = r.wall.W;
    r.sign = 0; for (let y=top - 12;y<=top;y+=1.3) for (let x=-9;x<=9;x+=1.5){ const h = hit([x, y, N - 20], [x, y, N + 1]); if (h && h.what === "sign") r.sign++; }
    r.clock = 0; for (let y=top - 10;y<=top - 1;y+=1.5) for (let x=-3;x<=3;x+=1.5){ const h = hit([x, y, -N + 20], [x, y, -N - 1]); if (h && h.what === "clock") r.clock++; }
    const door = []; for (const y of [7, 11, 15]) for (let z=-7;z<=7;z+=3.5){ const h = hit([130, y, z], [0, y, z]); door.push(h ? h.at[0] : 0); } r.door = Math.max(...door) - Math.min(...door); // (flat glass between its mullions)
    r.road = 0; for (let z=9;z<=15;z+=2) for (const y of [1, 3]) if (hit([W - 20, y, z], [W + .5, y, z])) r.road++;
    const zs = [-33, -30, -27, -24, -21, -18, 21, 24, 27, 30, 33]; r.tops = ref ? ref.tops : zs.map(z => { for (let y=top + 2;y>5;y-=.25) if (hit([W - 20, y, z], [W + 25, y, z])) return y; return 0; });
    r.above = zs.filter((z, i) => hit([W - 20, r.tops[i] + 1.9, z], [W + 25, r.tops[i] + 1.9, z])).length; return r; }, ref);
  await open("plain"); const plain = await measure(), looks = quick ? ["temple", "concrete"] : ["brick", "timber", "deco", "decotower", "temple", "arcade", "concrete", "sheet", "fins", "glass", "veil", "grid", "pixels", "boca", "seventies", "cookie", "exposed"], bad = {sign:[], clock:[], door:[], road:[], above:[]};
  for (const look of looks){ await open(look); const m = await measure(plain);
    if (m.sign < plain.sign*.9) bad.sign.push(look); if (m.clock < plain.clock*.9) bad.clock.push(look); if (m.door > .4) bad.door.push(look); if (m.road) bad.road.push(look); if (m.above) bad.above.push(look); }
  const none = l => l.length ? "not on: " + l.join(", ") : `all ${looks.length} looks checked`;
  check(plain.sign > 15 && !bad.sign.length, `a stand's name on its outside wall is in front of everything (${none(bad.sign)})`);
  check(plain.clock > 8 && !bad.clock.length, `and so is a clock there (${none(bad.clock)})`);
  check(plain.door < .4 && !bad.door.length, `nothing stands in front of a grand main entrance (${none(bad.door)})`);
  check(!plain.road && !bad.road.length, `nothing hangs across a road that runs under a stand (${none(bad.road)})`);
  check(!plain.above && !bad.above.length, `nothing sticks up above the lower ends of a stand (${none(bad.above)})`);
  const colours = () => page.evaluate(N => { const all = new Set(); for (let y=8;y<30;y+=5) for (let x=-48;x<=48;x+=4){ const h = window.__gw.hit([x, y, N - 20], [x, y, N + 1]); if (h) all.add(h.colour); } return [...all]; }, plain.wall.N), club = {};
  for (const look of ["pixels", "grid"]){ await open(look); const own = await colours(); await open(look, s => { s.stands.N.facade.accent = "#e07b00"; }); club[look] = [own.includes("#1f5fbf"), (await colours()).includes("#e07b00")]; }
  check(Object.values(club).flat().every(Boolean), `the fading panels and the big diamonds are in the seat colour, or the accent colour once there is one (${JSON.stringify(club)})`);
  await open("sheet", s => { s.stands.N.facade = {look:"sheet", accent:"#e07b00"}; });
  const glow = () => page.evaluate(N => { for (let y=20;y<32;y+=.25){ const h = window.__gw.hit([3, y, N - 20], [3, y, N + 1]); if (h && h.colour === "#e07b00") return h.glow; } return -1; }, plain.wall.N);
  const night = async () => { await page.evaluate(() => document.getElementById("nightBtn").click()); await page.waitForTimeout(100); await idle(); return glow(); }, day0 = await glow(), dark = await night(), day1 = await night();
  check(day0 === 0 && dark > 0 && day1 === 0, `a stripe in an accent colour lights up at night and goes out again by day (${day0}, ${dark}, ${day1})`);
  // a name and a clock on the same wall: where each is along it (lines 0.8 m apart), whatever the wall, with a long name, and over a main entrance
  const along = () => page.evaluate(N => { const at = {sign:[], clock:[]}; for (const y of [24, 25.5, 27, 28.5, 30]) for (let x=-48;x<=48;x+=.8){ const h = window.__gw.hit([x, y, N - 20], [x, y, N + 1]); if (h && at[h.what]) at[h.what].push(x); } return Object.fromEntries(Object.entries(at).map(([k, l]) => [k, l.length ? [Math.min(...l), Math.max(...l)] : null])); }, plain.wall.N);
  const beside = {}, both = (name, more) => s => Object.assign(s.stands.N.facade, {sign:name, clock:"wall", ...more});
  for (const [what, look, change] of [...(quick ? ["plain", "temple"] : ["plain", "decotower", "temple", "concrete", "sheet", "boca"]).map(l => [l, l, both("STADIO")]), ["long name", "plain", both("THE GREAT NORTH ROAD STAND")], ["main entrance", "plain", both("STADIO", {mainEntrance:true})]]){
    await open(look, change); const p = await along(); beside[what] = !!p.sign && !!p.clock && p.clock[1] - p.clock[0] > 5 && (p.clock[0] > p.sign[1] || p.clock[1] < p.sign[0]); }
  check(Object.values(beside).every(Boolean), `a clock on the same wall as a stand's name goes beside it, not behind it (${Object.entries(beside).map(([k, ok]) => k + (ok ? "" : ": NOT")).join(", ")})`);
  check(errors.length === 0, "no errors" + (errors.length ? `:\n        ${errors.join("\n        ")}` : ""));
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
