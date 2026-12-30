/* ================= readout ================= */
const esc = s => String(s).replace(/[&<>"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
const openBd = new Set();
function mergeParts(parts){
  const merged = [];
  for (const p of parts){ const ex = merged.find(q => q.label === p.label);
    if (!ex){ merged.push(Object.assign({}, p, {tiers:(p.tiers || []).map(t => Object.assign({}, t))})); continue; }
    ex.seats += p.seats;
    for (const t of p.tiers || []){ const et = ex.tiers.find(x => x.name === t.name && x.type === t.type);
      if (et){ et.seats += t.seats; et.rows = Math.max(et.rows, t.rows); et.steep = Math.max(et.steep, t.steep); et.evac = Math.max(et.evac, t.evac); et.emerg = Math.max(et.emerg || 0, t.emerg || 0); if (t.c != null) et.c = et.c == null ? t.c : Math.min(et.c, t.c); }
      else ex.tiers.push(Object.assign({}, t)); } }
  return merged;
}
/* Stands on a lower bowl: each side's stand counts the part of the bowl in front of it (with the bowl's tiers listed in
   its table at that side's share), instead of the lower bowl showing as a stand of its own. */
/* (kinds: each side's bowl places by kind of seating. A bowl whose sides differ lists, under each side, the seating that side
   really has, with its own count, not a share of every kind in the bowl.) */
function foldBowlIntoSides(merged, sides, kinds){
  const bowl = merged.find(p => p.key === "B"); if (!sides || !bowl) return merged;
  const out = merged.filter(p => p !== bowl), total = Object.values(sides).reduce((a, b) => a + b, 0) || 1;
  const ofKind = {}; for (const t of bowl.tiers || []) ofKind[t.type] = (ofKind[t.type] || 0) + t.seats;
  for (const [k, n] of Object.entries(sides)){ if (!(n > 0)) continue; const share = n/total, mine = kinds && kinds[k]; let st = out.find(p => p.key === k);
    if (!st){ st = {label: SIDE_NAMES[k], key: k, seats: 0, kinds: "", tiers: []}; out.push(st); }
    st.seats += Math.round(n); st.bowlSeats = Math.round(n);
    const rows = (bowl.tiers || []).map(t => Object.assign({}, t, {name: "Lower bowl: " + t.name.charAt(0).toLowerCase() + t.name.slice(1), seats: Math.round(mine ? (mine[t.type] || 0)*t.seats/(ofKind[t.type] || 1) : t.seats*share)}));
    st.tiers = [...rows.filter(t => !mine || t.seats > 0), ...st.tiers]; }
  return out;
}
function tierTable(tiers, total){
  if (!tiers || !tiers.length) return "";
  const L = S.limits;
  return `<table class="tiers"><thead><tr><th>Tier</th><th>Seating</th><th>Rows</th><th>Fans</th><th>Share</th><th>Steepest</th><th>Sightline</th><th>Empties</th><th>Emergency</th></tr></thead><tbody>${
    tiers.map(t => `<tr${t.bad ? ' class="bad"' : ""}><td>${esc(t.name)}</td><td>${TYPES[t.type].short}</td><td>${t.rows}</td><td>${fmt(t.seats)}</td><td>${total ? Math.round(100*t.seats/total) : 0}%</td><td>${t.steep ? Math.round(t.steep) + "°" : "flat"}</td><td>${t.c == null ? "–" : `<span class="${t.c < L.minC ? "lo" : ""}">${t.c} mm</span>`}</td><td>${t.evac ? `<span class="${t.evac > L.maxEvac ? "lo" : ""}">${t.evac.toFixed(1)} min</span>` : "–"}</td><td>${t.emerg ? `<span class="${t.emerg > (L["evac" + cap1(t.risk)] || 8) ? "lo" : ""}" title="${t.risk} fire risk">${t.emerg.toFixed(1)} min</span>` : "–"}</td></tr>`).join("")}</tbody></table>`;
}
document.getElementById("breakdown").addEventListener("toggle", e => { const d = e.target; if (d.dataset && d.dataset.bd){ if (d.open) openBd.add(d.dataset.bd); else openBd.delete(d.dataset.bd); } }, true);
/* Real grounds to compare against, so a number like 41,000 means something: rounded capacities, biggest first. */
const grounds = list => list.split("|").map(g => [parseInt(g), g.slice(g.indexOf(" ") + 1)]);
const LIKE = {football: grounds(
  "132000 the Narendra Modi Stadium in Ahmedabad|100000 the Melbourne Cricket Ground|94700 Johannesburg's FNB Stadium|90000 Wembley|85000 River Plate's Monumental|83200 Real Madrid's Bernabéu|81400 Dortmund's Signal Iduna Park|77500 Istanbul's Atatürk Olympic Stadium|" +
  "75000 Bayern's Allianz Arena|74200 Manchester United's Old Trafford|73100 the Maracanã|70700 Atlético Madrid's Metropolitano|68100 Benfica's Estádio da Luz|67300 Marseille's Vélodrome|62900 the Tottenham Hotspur Stadium|61300 Liverpool's Anfield|" +
  "60700 Arsenal's Emirates|60400 Celtic Park|59200 Lyon's Groupama Stadium|55400 Ajax's Johan Cruijff ArenA|54700 Napoli's Maradona Stadium|53300 Athletic Bilbao's San Mamés|52800 Everton's Hill Dickinson Stadium|51900 Hampden Park|" +
  "50800 Rangers' Ibrox|50000 Porto's Dragão|48100 Sunderland's Stadium of Light|47500 Feyenoord's De Kuip|46200 Gladbach's Borussia-Park|43200 Aston Villa's Villa Park|41500 Juventus's stadium in Turin|40000 Chelsea's Stamford Bridge|" +
  "37600 Leeds United's Elland Road|34800 Sheffield Wednesday's Hillsborough|33300 Cardiff City Stadium|32300 Leicester City's King Power|31800 Wolves' Molineux|30400 Nottingham Forest's City Ground|29400 Birmingham City's St Andrew's|28000 Bolton's stadium|" +
  "27400 Norwich's Carrow Road|26700 West Brom's Hawthorns|25600 Hull City's MKM Stadium|24400 Bradford City's Valley Parade|23400 Preston's Deepdale|22200 Watford's Vicarage Road|20900 Portsmouth's Fratton Park|19900 Hearts' Tynecastle|" +
  "19400 Millwall's Den|17900 Plymouth's Home Park|17300 Brentford's stadium|16600 Blackpool's Bloomfield Road|15500 Swindon's County Ground|14200 Dundee United's Tannadice|13500 Peterborough's London Road|12500 Oxford United's Kassam Stadium|" +
  "11300 Bournemouth's Vitality Stadium|10300 Luton's Kenilworth Road|9300 Leyton Orient's Brisbane Road|8500 York City's stadium|7800 Hartlepool's Victoria Park|7100 Burton Albion's Pirelli Stadium|6500 Barrow's Holker Street|6100 Altrincham's Moss Lane"), rugby: grounds(
  "82000 Twickenham|81300 the Stade de France|74500 Cardiff's Principality Stadium|67100 Murrayfield|51700 Dublin's Aviva Stadium|42100 Bordeaux's Matmut Atlantique|35500 Toulouse's Stadium Municipal|32000 Paris La Défense Arena|" +
  "27000 Bristol's Ashton Gate|25600 Munster's Thomond Park|20000 Stade Français's Stade Jean-Bouin|18200 Ulster's Ravenhill|16500 Gloucester's Kingsholm|15500 Northampton's Franklin's Gardens|14800 Harlequins' Stoop|13500 Bath's Rec|" +
  "12000 Worcester's Sixways|10200 Newcastle's Kingston Park")};
/* Which real ground a design is a copy of, if it still has that starting design's stands: it isn't compared with itself. */
const standsOf = s => JSON.stringify([s.sport, s.layout, s.bowl.tiers, SIDES.map(k => s.stands[k].tiers)]);
/* Real grounds opened from Start or their own pages (openReal in ground.js): the name of the one open now, and a fingerprint of
   each design as it opened. While the design on screen matches one (after an undo too), its warnings aren't pointed out over the 3D view or on the tab (Results lists them
   all). Ways of looking at it (night, see-through, restricted views in colour) don't count as changing it. */
let realName = "", realNew = false, realSeen = {}; // (realNew: a design has just been opened, and is about to be built)
try { [realName, realSeen] = JSON.parse(localStorage.getItem("groundworks-real")); } catch(e) {}
const fingerprint = () => hashSeed(JSON.stringify(S, (k, v) => /^(night|seeThrough|showObstructed)$/.test(k) ? undefined : v));
const asReal = () => realSeen[fingerprint()];
const copyOf = () => asReal() || (standsOf(S) === standsOf(PRESETS.ot) ? "Old Trafford" : standsOf(S) === standsOf(PRESETS.ibrox) ? "Ibrox" : "");
function likeText(n){
  if (n < 500) return "";
  const own = copyOf(), list = LIKE[S.sport === "rugby" ? "rugby" : "football"].filter(g => !own || !g[1].endsWith(own));
  const near = list.reduce((a, b) => Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a);
  if (Math.abs(n - near[0]) <= near[0]*.02) return `About the same size as ${near[1]}.`;
  const over = list.findIndex(g => g[0] < n); // the biggest ground this one beats
  return over < 0 ? "About the size of a small local ground." : `Bigger than ${list[over][1]}` + (over ? `, smaller than ${list[over - 1][1]}.` : ".");
}
/* Count the capacity up or down to its new value rather than jumping. */
function countTo(el, to){
  const from = el._v == null ? to : el._v; el._v = to;
  cancelAnimationFrame(el._raf);
  if (reduce || from === to){ el.textContent = fmt(to); return; }
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
  const t0 = performance.now(), dur = Math.min(700, 250 + Math.abs(to - from)/60);
  const step = now => { const k = Math.min(1, (now - t0)/dur), e = 1 - Math.pow(1-k, 3); el.textContent = fmt(Math.round(from + (to - from)*e)); if (k < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
}
let wasHard = null, quiet = true;
function renderStats(){
  const D = LAST, L = S.limits; if (!D) return;
  countTo(document.getElementById("cap"), D.total);
  $("like").textContent = likeText(D.total);
  const mix = Object.entries(D.byType).filter(([,v]) => v > 0).map(([k,v]) => `${fmt(v)} ${TYPES[k].short}`);
  document.getElementById("mix").textContent = mix.length > 1 ? mix.join(" · ") : "";
  const cMM = isFinite(D.minC) ? Math.round(D.minC*1000) : null;
  const pill = (ok, good, bad) => `<span class="pill ${ok ? "good" : "bad"}">${ok ? good : bad}</span>`;
  const roofPct = D.total ? Math.min(100, Math.round(100*D.covered/D.total)) : 0;
  const rPct = D.total ? D.restricted/D.total*100 : 0;
  const items = [
    ["Floor", `${+D.F.W.toFixed(1)} × ${+D.F.H.toFixed(1)} m`, ""],
    ["Tallest point", fmt(D.maxH)+" m", ""],
    ["Footprint", `${fmt(D.bounds[1]-D.bounds[0])} × ${fmt(D.bounds[3]-D.bounds[2])} m`, ""],
    ["Under cover", roofPct+"%", ""],
    ["Worst sightline", cMM===null ? "n/a" : cMM+" mm", cMM===null ? "" : pill(cMM >= L.minC, "ok", "low")],
    ["Furthest fan to " + D.farName, fmt(D.far)+" m", pill(D.far <= L.maxView, "ok", "far")],
    ["Slowest stand to empty", D.slowest ? D.slowest.toFixed(1) + " min" : "n/a", D.slowest ? pill(D.slowest <= L.maxEvac, "ok", "slow") : ""],
    ...(D.awayAlloc && D.awayAlloc.seats ? [["Away allocation", `${fmt(D.awayAlloc.seats)} (${(100*D.awayAlloc.seats/Math.max(1, D.total)).toFixed(1)}%)`, ""]] : []),
    ["Slowest emergency evacuation", D.slowestEm ? D.slowestEm.toFixed(1) + " min" : "n/a", D.slowestEm ? pill(!D.issues.some(i => /^emerg:/.test(i.key)), "ok", "slow") : ""]
  ];
  if (D.restricted) items.push(["Restricted view", `${fmt(D.restricted)} seats` + (D.obstructed && D.obstructed.bad ? ` (${fmt(D.obstructed.bad)} badly)` : ""), `<span class="pill ${rPct > 5 ? "bad" : "warn"}">${rPct.toFixed(1)}%</span>`]);
  document.getElementById("metrics").innerHTML = items.map(([k,v,p]) => `<div class="metric"><div class="k">${k}</div><div class="v">${v}${p}</div></div>`).join("");
  renderCards(D.issues);
  const merged = foldBowlIntoSides(mergeParts(D.parts), D.bowlSides, D.bowlKinds);
  const max = Math.max(1, ...merged.map(p => p.seats));
  document.getElementById("standSeats").innerHTML = merged.length ? `<h3 class="bd-h">Fans by stand</h3>` + merged.map(p =>
    `<div class="bd"><div class="bd-row"><span>${esc(p.label)}</span><span>${fmt(p.seats)}</span>${p.bowlSeats ? `<small>including ${fmt(p.bowlSeats)} in the lower bowl in front</small>` : ""}<i><b style="width:${(100*p.seats/max).toFixed(1)}%"></b></i></div></div>`).join("") : "";
  document.getElementById("breakdown").innerHTML = exactFigures(D) + obstructedBreakdown(D) + (merged.length ? `<h3 class="bd-h">Fans by stand and tier</h3>` + merged.map(p =>
    `<details class="bd"${openBd.has(p.label) ? " open" : ""} data-bd="${esc(p.label)}"><summary><span>${esc(p.label)}</span><span>${fmt(p.seats)}</span><small>${esc(p.kinds)}</small><i><b style="width:${(100*p.seats/max).toFixed(1)}%"></b></i></summary>${tierTable(p.tiers, p.seats)}</details>`).join("")
    : '<p class="hint">No stands yet. Give at least one stand a tier to start seating fans.</p>');
  renderSummary(); updateHud();
}
/* Every warning in full, with its exact figures (Results only says what a fan would notice). */
function exactFigures(D){
  return D.issues.length ? `<details class="bd obs"${openBd.has("exact") ? " open" : ""} data-bd="exact"><summary><span>Exact figures for each warning</span><span>${D.issues.length}</span></summary><ul class="exact">${D.issues.map(i => `<li>${esc(i.text)}</li>`).join("")}</ul></details>` : "";
}
/* Restricted views, stand by stand and by what's in the way, each with a "Show me" that turns the colours on and looks at them. */
function obstructedBreakdown(D){
  const O = D.obstructed; if (!O || !D.restricted) return "";
  const rows = Object.entries(O.stands).sort((a, b) => b[1].seats - a[1].seats).map(([id, st]) => {
    const causes = Object.entries(st.causes).sort((a, b) => b[1] - a[1]).map(([c, n]) =>
      `<li><span>${fmt(Math.round(n))} ${VIEW_CAUSES[c]}</span><button class="ghost" data-obs="${id}|${c}">Show me</button></li>`).join("");
    return `<div class="obs-st"><b>${esc(st.name)}</b> <span>${fmt(st.seats)} seats${st.bad ? `, ${fmt(st.bad)} badly` : ""}</span><ul>${causes}</ul></div>`; }).join("");
  return `<details class="bd obs"${openBd.has("obs") ? " open" : ""} data-bd="obs"><summary><span>Restricted views</span><span>${fmt(D.restricted)}</span><small>Seats where something hides part of the play, by stand and by what's in the way</small></summary>${rows}</details>`;
}
document.getElementById("breakdown").addEventListener("click", e => {
  const b = e.target.closest("[data-obs]"); if (!b || !LAST || !LAST.obstructed) return;
  const [id, cause] = b.dataset.obs.split("|"), st = LAST.obstructed.stands[id], at = st && st.spots[cause]; if (!at) return;
  if (!S.showObstructed){ S.showObstructed = true; changed(); }
  showObstructedAt(at);
});
/* Pop-up messages. An optional action (usually Undo) gives a one-tap way back. */
function toast(msg, action, ms){
  const box = $("toasts"), el = document.createElement("div");
  el.className = "toast"; el.innerHTML = `<span>${msg}</span>`;
  if (action){ const b = document.createElement("button"); b.textContent = action.label; b.addEventListener("click", () => { action.run(); close(); }); el.appendChild(b); }
  function close(){ if (!el.isConnected || el.classList.contains("out")) return; el.classList.add("out"); setTimeout(() => el.remove(), reduce ? 0 : 260); }
  while (box.children.length >= 2) box.firstChild.remove();
  box.appendChild(el); setTimeout(close, ms || (action ? 7000 : 4500));
  return el;
}
window.gwToast = msg => toast(msg);
/* A newer version has come down in the background (the live site opens on the copy kept from last time): offer it. */
if (navigator.serviceWorker){ let told = false;
  navigator.serviceWorker.addEventListener("message", e => { if (e.data === "groundworks-update" && !told){ told = true;
    toast("<b>A new version of Stadio is ready.</b>", {label:"Reload", run:() => location.reload()}, 60000); } });
  setTimeout(() => { const c = navigator.serviceWorker.controller; if (c) c.postMessage("groundworks-hello"); }, 1500); } // ask, in case the news came before this page was listening
const UNDO = {label:"Undo", run:() => restore(hIdx - 1)};
function flash(msg, action){ toast(msg, action === undefined && /Undo/.test(msg) ? UNDO : action); }
/* ================= panes: one section of controls at a time, so the 3D view stays in sight ================= */
let pane = "start"; const STAND_PANES = ["seats", "roof", "outside"]; // the three tabs that share the stand picker
try { pane = localStorage.getItem("groundworks-pane") || "start"; } catch(e) {}
/* A lower bowl has no roof or walls of its own, so Roof and Outside open on the main stand instead. */
const emptyBowl = () => (pane === "roof" || pane === "outside") && isHybrid() && tab === "B";
function showPane(name, keepScroll){
  name = {stands:"seats", stats:"results", rules:"results", details:"results"}[name] || name; // tabs that have since been split or folded away
  if (!document.querySelector(`#panes [data-pane="${name}"]`)) name = "start";
  const moved = name !== pane; pane = name;
  document.querySelectorAll("#panes [data-pane]").forEach(b => { b.setAttribute("aria-selected", String(b.dataset.pane === name)); b.tabIndex = b.dataset.pane === name ? 0 : -1; });
  document.querySelectorAll("#panebody > [data-pane]").forEach(el => el.classList.toggle("on", el.dataset.pane.split(" ").includes(name)));
  if (moved && emptyBowl()) selectTab("N");
  sortEditor(); if (!keepScroll) $("panebody").scrollTop = 0;
  M.picked.visible = STAND_PANES.includes(name); redraw(); // the stand being edited is only outlined while its controls are showing
  try { localStorage.setItem("groundworks-pane", name); } catch(e) {}
}
document.getElementById("panes").addEventListener("click", e => { const b = e.target.closest("[data-pane]"); if (b) showPane(b.dataset.pane); });
document.getElementById("panes").addEventListener("keydown", e => {
  const tabs = [...document.querySelectorAll("#panes [data-pane]")], i = tabs.indexOf(document.activeElement); if (i < 0) return;
  const j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
  if (j < 0) return; e.preventDefault(); tabs[j].focus(); showPane(tabs[j].dataset.pane);
});
document.getElementById("hud").addEventListener("click", () => showPane("results"));
/* Folding groups of controls (data-keep) remember whether each was left open or shut. */
let keptOpen = {};
try { keptOpen = JSON.parse(localStorage.getItem("groundworks-open")) || {}; } catch(e) {}
document.querySelectorAll("details[data-keep]").forEach(d => { const k = d.dataset.keep; if (k in keptOpen) d.open = !!keptOpen[k];
  d.addEventListener("toggle", () => { keptOpen[k] = d.open; try { localStorage.setItem("groundworks-open", JSON.stringify(keptOpen)); } catch(e) {} }); });
/* What a change just did, for a few seconds above the count: "+2,400 capacity · +1,800 under cover". Changes made in a quick
   run (a slider being dragged) add up from where the run started; loading a design, a preset or an undo shows nothing. */
const delta = {el:null, base:null, t:0};
function showDelta(wasQuiet){
  const now = {n:LAST.total, c:LAST.covered || 0}, live = delta.el && !delta.el.hidden;
  if (wasQuiet || !delta.last){ delta.last = now; return; }
  const from = live ? delta.base : delta.last; delta.last = now;
  const dn = now.n - from.n, dc = now.c - from.c; if (!dn && !dc) return;
  if (!live) delta.base = from;
  const part = (v, w) => v ? `<span class="${v > 0 ? "up" : "down"}">${v > 0 ? "+" : "−"}${fmt(Math.abs(v))}</span> ${w}` : "";
  const el = delta.el || (delta.el = $("hudDelta")); el.innerHTML = [part(dn, "capacity"), part(dc, "under cover")].filter(Boolean).join(" · "); el.hidden = false;
  clearTimeout(delta.t); delta.t = setTimeout(() => { el.hidden = true; }, 3500);
}
function updateHud(){
  if (!LAST) return;
  showDelta(quiet);
  countTo($("hudCap"), LAST.total);
  $("shareSave").hidden = !hasPlaces(); if (!hasPlaces()) shareMenu(false);
  if (realNew){ realNew = false; if (realName) realSeen[fingerprint()] = realName; store("groundworks-real", [realName, realSeen]); }
  const real = asReal(), hard = toImprove(LAST.issues), geo = cardsOf(LAST.issues, "geo").length; // (cards, not single warnings)
  if (wasHard && !hard && !quiet) toast("✅ <b>Every check passes.</b> Fans can see the play and get out in time.");
  wasHard = hard; quiet = false;
  $("hudChecks").innerHTML = hard && real ? "capacity" : hard ? `capacity · <span class="pill bad">${hard} to improve</span>` : LAST.total ? `capacity · <span class="pill good">checks ok</span>` : `capacity · <span class="pill">add a stand to start</span>`;
  const bd = $("paneBadge"); bd.hidden = !!real || !(hard || geo); bd.textContent = hard || geo; bd.classList.toggle("geo", !hard);
}
/* Warnings put right with a roof's own settings (pillars holding up a tier are on Seats, and so is everything else). */
function roofWarning(is){ const id = cardId(is);
  return !(isHybrid() && is.tab === "B") && (["roof", "match", "bowl:closed", "site:roof"].includes(id) || (id === "pillar" && !(is.fix && /^Take the pillars/.test(is.fix.label)))); }
function showIssue(is){
  if (!is || !is.tab) return;
  selectTab(is.tab, true); const roofy = roofWarning(is); showPane(roofy ? "roof" : "seats");
  requestAnimationFrame(() => {
    const el = is.k !== undefined ? document.querySelector(`#editor .tier[data-k="${is.k}"]`) : (roofy && document.querySelector("#editor > details.roof")) || document.getElementById("editor");
    if (!el) return;
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    el.scrollIntoView({block:"nearest", behavior: reduce ? "auto" : "smooth"});
  });
}

