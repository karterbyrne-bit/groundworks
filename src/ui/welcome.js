/* ================= welcome, help and keyboard shortcuts ================= */
const welcome = $("welcome"), help = $("help");
const openSheet = d => { if (d.open) return; if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", ""); };
$("helpBtn").addEventListener("click", () => openSheet(help));
/* A tip on installing it, so it gets its own icon, opens full screen and works offline: on an iPhone or iPad it's Share,
   then Add to Home Screen; where the browser offers to install it (Chrome, Edge), a button. Nothing once it's installed. */
let installAsk = null;
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function installTips(){
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  for (const el of document.querySelectorAll(".install-tip")){
    el.hidden = installed() || !(ios || installAsk);
    el.innerHTML = ios ? "<b>Install it:</b> tap Share, then <b>Add to Home Screen</b>. It gets its own icon, opens full screen and works offline."
      : `<b>Install it</b> to give it its own icon and use it offline. <button class="btn small" data-install>Install</button>`; } }
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installAsk = e; installTips(); });
addEventListener("appinstalled", () => { installAsk = null; installTips(); });
document.addEventListener("click", e => { if (!e.target.closest("[data-install]") || !installAsk) return; installAsk.prompt(); installAsk.userChoice.finally(() => { installAsk = null; installTips(); }); });
installTips();
help.addEventListener("close", () => { if (help.returnValue === "tour") startTour(); });
welcome.addEventListener("close", () => { try { localStorage.setItem("groundworks-welcomed", "1"); } catch(e) {} if (welcome.returnValue === "tour") startTour(); });
/* A quick guided first build, done hands-on. Step 1 waits for a ground to be picked (Next stays hidden till then);
   every later step waits for a real stand and points at it in the 3D view, at the amber outline of the one being edited;
   the Share step only comes once there are places to share. Skip tour works throughout. The step's control is outlined
   by a rule keyed on body[data-coach], so it stays lit when the editor redraws. */
const TOUR = [
  ["start", "#presets", "<b>Pick a ground to start from.</b> Tap any of these, or Surprise me at the top for a random one.", e => e.type === "click" && e.target.closest("#presets [data-p], #randomBtn")],
  ["seats", "#editor", "<b>Change this stand.</b> It's marked in the 3D view (tap another stand to switch). Move a slider or change a setting here.", e => e.target.closest("#editor, #tabs") && (e.type !== "click" || e.target.closest("[data-act], #tabs button"))],
  ["seats", '[data-act="addTier"]', "<b>Add a tier</b> to stack another level of seats on this stand.", e => e.type === "click" && e.target.closest('[data-act="addTier"]')],
  [null, ".cams", "<b>Look round.</b> Drag the 3D view to spin it, pinch or scroll to zoom, or see it <b>From a seat</b>.", e => e.type === "click" && e.target.closest(".cams button, .shows button") || e.type === "drag"],
  [null, "#shareSaveBtn", "<b>Share it.</b> Tap <b>Share &amp; save</b> on the 3D view to copy a link anyone can open, or save a picture.", e => e.type === "click" && e.target.closest("#shareSaveMenu button")]];
let tourAt = -1, tourWait = 0, tourFrom = null, tourPicked = false, pinFor = null; const pinAt = new THREE.Vector3(), pinV = new THREE.Vector3();
const builtSide = () => SIDES.find(k => S.stands[k] && S.stands[k].tiers.length);
const hasStand = () => !!LAST && (LAST.total > 0 || !!builtSide());
const hasPlaces = () => !!LAST && LAST.total > 0;
function tourStep(i){
  clearTimeout(tourWait); tourAt = i; const n = i === 0 || hasPlaces() ? TOUR.length : TOUR.length - 1;
  if (i >= n) return endTour(true); // (with no places yet there's nothing to share, so it ends after looking round)
  const coach = document.body.dataset, next = $("coachNext");
  if (i > 0 && !hasStand()){ // no stand to point at: wait here for one to go up
    coach.coach = "wait"; next.hidden = true; if (pane !== "seats") showPane("seats");
    $("coachStep").textContent = "Quick tour · first, a stand"; $("coachSay").innerHTML = "<b>Put up a stand first.</b> Tap <b>+ Add a stand</b> beside the pitch, or <b>Add a tier</b> here.";
    const add = $("editor").querySelector('[data-act="addTier"]'); if (add) add.scrollIntoView({block:"nearest"}); return; }
  if (i > 0 && S.layout === "stands" && SIDES.includes(tab) && !S.stands[tab].tiers.length) selectTab(builtSide()); // edit, and point at, a stand that's there
  const [p, at, say] = TOUR[i]; coach.coach = i;
  $("coachStep").textContent = `Quick tour · ${i + 1} of ${n}`; $("coachSay").innerHTML = say;
  next.hidden = i === 0 && !tourPicked; next.textContent = i === n - 1 ? "Finish" : "Next";
  if (p && pane !== p) showPane(p);
  const el = document.querySelector(at); if (el && el.closest("#panebody")) el.scrollIntoView({block:"nearest", behavior:reduce ? "auto" : "smooth"});
}
/* Each frame while the tour runs: move on once a stand goes up (or wait again if the last one comes down), and keep the
   marker over the stand being edited. */
function tourPin(){
  if (tourAt < 0) return; requestAnimationFrame(tourPin);
  const waiting = document.body.dataset.coach === "wait";
  if (tourAt > 0 && waiting === hasStand() && !pending && !drafted) return tourStep(tourAt); // (once the stadium has caught up)
  const pin = $("coachPin"), want = tourAt > 0 && !waiting && LAST && camera === persp && !look && !fly;
  if (want && pinFor !== LAST){ pinFor = LAST; const box = new THREE.Box3(); group.traverse(o => { if (o.isMesh && o.material === M.picked) box.expandByObject(o); });
    if (!box.isEmpty()) box.getCenter(pinAt);
    else { const [x, z] = HINT_AT[builtSide() || "N"], d = LAST.set + 12; pinAt.set(x*(LAST.F.W/2 + d), 8, z*(LAST.F.H/2 + d)); } }
  if (want) pinV.copy(pinAt).project(camera);
  const show = want && pinV.z < 1 && Math.abs(pinV.x) < 1 && Math.abs(pinV.y) < 1; pin.hidden = !show;
  if (show){ const r = renderer.domElement.getBoundingClientRect(); pin.style.left = (pinV.x + 1)/2*r.width + "px"; pin.style.top = (1 - pinV.y)/2*r.height + "px"; }
}
function startTour(){ tourPicked = false; pinFor = null; $("coach").hidden = false; document.body.classList.add("coaching"); tourStep(0); requestAnimationFrame(tourPin); }
function endTour(done){
  clearTimeout(tourWait); tourAt = -1; $("coach").hidden = true; $("coachPin").hidden = true; document.body.classList.remove("coaching"); delete document.body.dataset.coach;
  if (done) toast("<b>That's the tour.</b> Have fun building: Help has it again any time.");
}
$("coachNext").addEventListener("click", () => tourStep(tourAt + 1));
$("coachSkip").addEventListener("click", () => endTour(false));
const tourSaw = e => { if (tourAt < 0 || document.body.dataset.coach === "wait" || e.target.closest("#coach") || !TOUR[tourAt][3](e)) return;
  const i = tourAt; if (i === 0){ tourPicked = true; $("coachNext").hidden = false; } clearTimeout(tourWait); tourWait = setTimeout(() => { if (tourAt === i) tourStep(i + 1); }, reduce ? 300 : 900); };
for (const t of ["click", "input", "change"]) document.addEventListener(t, tourSaw, true);
document.addEventListener("pointerdown", e => { tourFrom = e.target.closest("#view") ? [e.clientX, e.clientY] : null; }, true);
document.addEventListener("pointerup", e => { if (tourFrom && Math.hypot(e.clientX - tourFrom[0], e.clientY - tourFrom[1]) > 30) tourSaw({type:"drag", target:e.target}); tourFrom = null; }, true);
document.addEventListener("wheel", e => { if (e.target.closest && e.target.closest("#view")) tourSaw({type:"drag", target:e.target}); }, {capture:true, passive:true});
document.addEventListener("keydown", e => { if (e.key === "Escape" && tourAt >= 0 && !welcome.open && !help.open) endTour(false); });
for (const d of [welcome, help]) d.addEventListener("click", e => { // tap outside the card to close
  const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); });
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, [contenteditable]") || welcome.open || help.open) return;
  const k = e.key, panes = [...document.querySelectorAll("#panes [data-pane]")];
  if (k === "?"){ openSheet(help); }
  else if (/^[1-7]$/.test(k)) showPane(panes[+k - 1].dataset.pane);
  else if (k === "a") goCam("aerial");
  else if (k === "p") goCam("plan");
  else if (k === "f") goCam("seat");
  else if (k === "n"){ S.night = !S.night; changed(); }
  else if (k === "r") randomStadium();
  else return;
  e.preventDefault();
});

function syncUI(){
  const F = field(), lay = layoutOf();
  document.querySelector(`input[name=sport][value=${S.sport}]`).checked = true;
  $("ly-stands").disabled = !!F.noStands; $("ly-bowl").disabled = false; $("ly-hybrid").disabled = false;
  document.querySelector(`input[name=layout][value=${lay}]`).checked = true;
  document.querySelector(`input[name=cshape][value=${S.cornerShape || "curved"}]`).checked = true;
  $("layoutNote").textContent = lay === "hybrid" ? "A continuous lower bowl, with each side free to have its own tiers and roof above it."
    : lay === "bowl" ? "One continuous bowl. Under Seats you can leave out a side, for a horseshoe, or give each side its own depth." : "Four separate stands, joined by corners if you want them.";
  $("sportNote").textContent = F.note;
  $("customFloor").hidden = $("floorExact").hidden = !F.custom;
  { const FS = fieldShapeOf(), can = canShapeField(S.sport); $("fieldShapeBox").hidden = !can; $("fieldShape").value = FS.shape;
    $("fieldMarginRow").hidden = $("fieldShapeHint").hidden = FS.shape === "pitch"; $("fieldMargin").value = FS.margin; $("o-fieldMargin").textContent = FS.margin + " m"; }
  $("kinds").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.kind === S.custom.kind)));
  $("cornerRow").hidden = lay === "stands" || S.cornerShape === "square" || (F.r > 0 && (F.custom || F.noStands));
  for (const [id, key] of [["nW","W"],["nH","H"],["nR","r"]]) if (document.activeElement !== $(id)) $(id).value = S.custom[key];
  $("floorSummary").textContent = `${S.custom.W} × ${S.custom.H} m`;
  const so = (id, v, txt) => { $(id).value = v; if ($("o-"+id) && txt !== undefined) $("o-"+id).textContent = txt; };
  so("floorRows", S.custom.floor || 0, (S.custom.floor || 0) ? S.custom.floor + " rows" : "none");
  const effSet = LAST ? LAST.set : S.setback;
  const hs = hardStop(); $("runoffNote").hidden = S.sport !== "football"; $("setback").min = Math.max(1, hs);
  $("runoffNote").textContent = `Football keeps a ${hs} m run-off round the pitch, so the gap can't go below it: stands, pull-out seats, roads, buildings and the plot boundary all stop at it.`;
  so("setback", S.setback, S.setback + " m" + (effSet > S.setback + 0.01 ? ` (${+effSet.toFixed(1)} m to fit floor seats)` : ""));
  so("corner", S.corner, S.corner + " m");
  const OU = Object.assign({shape:"follow", fit:"ring", size:0}, S.outer || {}), upper = lay === "bowl" ? S.bowl.tiers.length > 1 : SIDES.some(s => S.stands[s].tiers.length);
  $("outerBox").hidden = lay === "stands";
  document.querySelector(`input[name=outerShape][value=${OU.shape}]`).checked = true;
  document.querySelector(`input[name=outerFit][value=${OU.fit}]`).checked = true;
  $("outerMore").hidden = OU.shape === "follow" || !upper;
  so("outerSize", OU.size, (OU.size > 0 ? "+" : "") + OU.size + " m");
  $("outerFitNote").textContent = OU.fit === "fill" ? "The upper tiers grow back until their back row, outer wall and roof trace the outline, so the corners get deeper." : OU.fit === "low" ? "The lower tier grows back until it meets the upper tiers on the outline, filling the gap, like the Monumental's seats over its old running track. Auto steepness fits it snugly under them; set your own and the upper tiers rise to suit." : "The front of the upper tiers sits on the outline, floating back from the lower tier along the sides.";
  $("outerNone").textContent = upper ? "" : (lay === "bowl" ? "Add a second tier to the bowl (under Seats) to use this." : "Give a stand some tiers above the lower bowl (under Seats) to use this.");
  $("outerNone").hidden = upper;
  { const f = upper && LAST && LAST.ovalFit, n = v => v === 1 ? "1 row" : v + " rows"; $("ovalFitNote").hidden = !f;
    if (f){ const what = f.round ? "circle" : "oval", size = f.round ? `${Math.round(f.W)} m across` : `${Math.round(f.W)} × ${Math.round(f.H)} m`;
      $("ovalFitNote").textContent = (f.past > .5 ? `${f.tried ? "An oval would be" : `This ${what} is`} too big for your plot by about ${Math.ceil(f.past)} m.` : f.tried ? "An oval would fit." : `This ${what} fits.`)
        + ` It's ${size}, with room inside it for ${n(f.rows.corner)} of the lower tier at the tightest corner, ${f.rows.N} along the sides and ${f.rows.E} at the ends.`
        + (f.held ? ` It's as small as it can go: any smaller and it would cut into the front row.` : "")
        + (S.sport === "athletics" ? "" : f.track ? ` It's too small to have had a 400 m running track inside: it would need to be about ${f.track} m bigger all round.` : " A 400 m running track would fit inside it."); } }
  $("grOn").checked = groundRoofOn();
  $("plotOn").checked = S.plot.on; $("plotBox").hidden = !S.plot.on; $("plotClip").checked = S.plot.clip;
  if (S.plot.pts && plotDrawn !== JSON.stringify(S.plot.pts)) renderPlot();
  if (siteDrawn !== JSON.stringify(S.site || [])) renderSite();
  $("boards").checked = !!S.boards;
  { const BS = boardSetOf(), D = LAST, FP = D ? pitchOf(D.F) : null; $("boardRows").hidden = !S.boards;
    const roomX = D ? D.set + (D.F.W - FP.W)/2 - 1 : 99, roomZ = D ? D.set + (D.F.H - FP.H)/2 - 1 : 99, tight = BS.end > roomX + .01 || BS.side > roomZ + .01;
    $("bdNote").hidden = !tight; $("bdNote").textContent = tight ? `The stands are close, so the boards stop a metre short of them (${Math.max(0, Math.min(BS.end, roomX)).toFixed(1)} m behind the goals, ${Math.max(0, Math.min(BS.side, roomZ)).toFixed(1)} m from the touchlines).` : ""; }
  const AR = Object.assign({skin:"none", skinShape:"round"}, S.arch || {});
  $("skin").value = AR.skin;
  for (const k of ["arch","ramps","towers","plaza"]) $("a-"+k).checked = !!AR[k];
  $("archAt").value = ["main", "diagonal", "cross"].includes(AR.archAt) ? AR.archAt : "main"; $("archAtRow").hidden = !AR.arch;
  $("town").value = TOWNS[S.town] ? S.town : "terraces";
  $("statues").value = String(Math.max(0, Math.min(4, S.statues | 0)));
  $("spectacle").checked = !!(S.halo || S.flares); $("flaresHint").hidden = !!homeEndOf().at;
  $("flood").value = floodMode(); if (!$("screens").contains(document.activeElement) && screensDrawn !== JSON.stringify(Array.isArray(S.screens) ? S.screens : screenList(LAST && LAST.closedAt))) renderScreens();
  { const SP = sponsorsOf(); if (document.activeElement !== $("spTitle")) $("spTitle").value = SP.title || "";
    if (document.activeElement !== $("spNames")) $("spNames").value = SP.names.join("\n");
    if (document.activeElement !== $("spTitleColour")) $("spTitleColour").value = SP.titleColour || "#ffffff";
    $("spOnStand").checked = SP.onStand !== false; $("spTitleRow").hidden = $("spOnStandRow").hidden = !SP.title;
    $("stadiumTitle").textContent = SP.title || ""; $("stadiumTitle").hidden = !SP.title; }
  $("kickoff").value = S.night ? "night" : [12.5, 15, 19.75].reduce((a, b) => Math.abs(b - (S.hour == null ? 15 : S.hour)) < Math.abs(a - (S.hour == null ? 15 : S.hour)) ? b : a) + "";
  { const TNs = tunnelOf(), DGs = dugoutsOf(), opts = tdSides(), sel = (id, val) => { $(id).innerHTML = opts.map(([k, n]) => `<option value="${k}"${k === val ? " selected" : ""}>${esc(n)}</option>`).join(""); };
    $("tdBox").hidden = !hasDugouts();
    $("tnOn").checked = TNs.on; $("tnRows").hidden = !TNs.on; sel("tnAt", TNs.at);
    $("tnPos").value = TNs.pos; $("o-tnPos").textContent = TNs.pos ? `${Math.abs(TNs.pos)} m ${TNs.pos < 0 ? "left" : "right"}` : "middle";
    $("tnWidth").value = TNs.width; $("o-tnWidth").textContent = TNs.width + " m";
    $("tnExtend").checked = TNs.extend !== false; if (document.activeElement !== $("tnColour")) $("tnColour").value = TNs.colour || S.seat;
    $("dgOn").checked = DGs.on; $("dgRows").hidden = !DGs.on; $("dgStyle").value = DGs.style; sel("dgAt", DGs.at);
    $("dgLength").value = DGs.length; $("o-dgLength").textContent = DGs.length + " m";
    $("dgGap").value = DGs.gap; $("o-dgGap").textContent = DGs.gap + " m";
    if (document.activeElement !== $("dgColour")) $("dgColour").value = DGs.colour || "#1d2a3a"; }
  $("players").checked = !!S.players; $("playersRow").hidden = !["football","rugby"].includes(S.sport);
  $("crowd").checked = S.crowd !== false; $("trackGuide").checked = !!S.trackGuide; $("trackBox").hidden = !canGuide(); $("trackBox").classList.toggle("adv", !S.trackGuide); // (Simple only shows it when a design has one, to take it off)
  { const AW = awayOf(), fillPct = Math.round(100*(S.crowdFill == null ? 0.93 : S.crowdFill));
    $("crowdBox").hidden = S.crowd === false; $("crowdFill").value = fillPct; $("o-crowdFill").textContent = fillPct + "%";
    const HEs = homeEndOf(), AL = LAST && LAST.awayAlloc, opts = tdSides().concat(CORNERS.filter(c => (AL && AL.corners || []).includes(c.key) || c.key === AW.at || c.key === HEs.at).map(c => [c.key, c.name.toLowerCase()]));
    $("awayOn").checked = AW.on; $("awayRows").hidden = !AW.on;
    $("awayAt").innerHTML = opts.map(([k, n]) => `<option value="${k}"${k === AW.at ? " selected" : ""}>${esc(n)}</option>`).join("");
    $("awayAnchor").value = AW.anchor;
    if (document.activeElement !== $("awayCount")) $("awayCount").value = AW.count != null ? AW.count : Math.min(3000, Math.round((LAST ? LAST.total : 0)*0.1/100)*100);
    $("awayNote").textContent = AL && AW.on ? `${fmt(AL.seats)} seats given to away fans${AL.gap ? `, ${fmt(AL.gap)} left empty to keep the fans apart` : ""}.` : "";
    if (document.activeElement !== $("awayColour")) $("awayColour").value = AW.colour;
    $("homeAt").innerHTML = `<option value="">None</option>` + opts.map(([k, n]) => `<option value="${k}"${k === HEs.at ? " selected" : ""}>${esc(n)}</option>`).join("");
    $("homeRows").hidden = !HEs.at; if (document.activeElement !== $("homeName")) $("homeName").value = HEs.name || "";
    $("homeFlags").checked = HEs.flags !== false; $("homeBanners").checked = HEs.banners !== false; $("homeTifo").checked = !!HEs.tifo;
    $("homeTextsRow").hidden = $("homeTexts").hidden = HEs.banners === false; if (document.activeElement !== $("homeTexts")) $("homeTexts").value = HEs.texts || "";
    $("stewards").checked = S.stewards !== false; }
  $("seeBtn").setAttribute("aria-pressed", String(!!S.seeThrough)); $("nightBtn").setAttribute("aria-pressed", String(!!S.night));
  { const T = S.seatText || {}, opts = seatTextStands();
    if (document.activeElement !== $("seatText")) $("seatText").value = T.text || "";
    $("seatTextAt").innerHTML = opts.map(([k, n]) => `<option value="${k}"${k === T.at ? " selected" : ""}>${esc(n)}</option>`).join("");
    $("seatTextAtRow").hidden = !T.text; }
  $("seatPattern").value = S.seatPattern || "solid"; $("seat2Row").hidden = (S.seatPattern || "solid") === "solid" && !(S.seatText && S.seatText.text);
  if (document.activeElement !== $("seat2")) $("seat2").value = S.seat2 || "#f2f2f2";
  if (document.activeElement !== $("seatColour")) $("seatColour").value = S.seat;
  clubOf().forEach((c, i) => { const el = $(i ? "club2" : "club"); if (document.activeElement !== el) el.value = c; });
  syncSizes(); syncLimits();
}
let pending = false, recam = false;
/* Football's hard stop: push anything that has crept onto the pitch or its run-off back off it. */
function keepPitchClear(){
  const hard = hardStop(); if (!hard) return;
  const F = field(), hx = F.W/2 + hard, hz = F.H/2 + hard, zone = [[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
  if (S.setback < hard) S.setback = hard;
  for (const s2 of SIDES) if (S.stands[s2].dist != null && S.stands[s2].dist < hard) S.stands[s2].dist = hard;
  // surroundings: slide each one straight out from the middle until it's clear
  const overlaps = f => { const P = featurePoly(f, 0); return P.some(q => inPoly(q, zone)) || zone.some(q => inPoly(q, P)) ||
    P.some((a, i) => { const b = P[(i+1)%4]; return zone.some((c, j) => { const d = zone[(j+1)%4], den = cross([b[0]-a[0], b[1]-a[1]], [d[0]-c[0], d[1]-c[1]]); if (Math.abs(den) < 1e-9) return false;
      const t = cross([c[0]-a[0], c[1]-a[1]], [d[0]-c[0], d[1]-c[1]])/den, u = cross([c[0]-a[0], c[1]-a[1]], [b[0]-a[0], b[1]-a[1]])/den; return t > 0 && t < 1 && u > 0 && u < 1; }); }); };
  for (const f of (Array.isArray(S.site) ? S.site : [])){ let n = 0; const l = Math.hypot(f.x, f.z) || 1; let ux = f.x/l, uz = f.z/l; if (!ux && !uz) uz = 1;
    while (overlaps(f) && n++ < 400){ f.x = Math.round((f.x + ux) * 10)/10; f.z = Math.round((f.z + uz) * 10)/10; } }
  // the plot: corners can't be inside the zone, and the zone's corners must be inside the plot
  if (S.plot.on && S.plot.pts){ const pts = S.plot.pts;
    for (const q of pts) if (Math.abs(q[0]) < hx && Math.abs(q[1]) < hz){ if (hx - Math.abs(q[0]) < hz - Math.abs(q[1])) q[0] = Math.sign(q[0] || 1)*Math.ceil(hx + .5); else q[1] = Math.sign(q[1] || 1)*Math.ceil(hz + .5); }
    for (let n=0;n<40;n++){ const out = zone.find(c => !inPoly(c, pts)); if (!out) break;
      let bi = 0, bd = Infinity; pts.forEach((a, i) => { const b = pts[(i+1)%pts.length], ex = b[0]-a[0], ez = b[1]-a[1], L = Math.hypot(ex, ez) || 1, d = Math.abs(cross([out[0]-a[0], out[1]-a[1]], [ex, ez]))/L; if (d < bd){ bd = d; bi = i; } });
      const a = pts[bi], b = pts[(bi+1)%pts.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; let nx = -(b[1]-a[1])/L, nz = (b[0]-a[0])/L;
      if (nx*(a[0]+b[0]) + nz*(a[1]+b[1]) < 0){ nx = -nx; nz = -nz; } // push away from the middle
      const step = bd + 1; for (const q of [a, b]){ q[0] = Math.round(q[0] + nx*step); q[1] = Math.round(q[1] + nz*step); } } }
}
/* While a finger (or the mouse button) is down on a slider or a handle, rebuilds are quick drafts (see DRAFT); lifting it
   builds the full stadium straight away. */
let fingerDown = false, wantDraft = false, drafted = false;
addEventListener("pointerdown", () => { fingerDown = true; }, true);
for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, e => { if (ev === "blur" && e.target !== window) return; fingerDown = false; if (drafted) changed(false, true); }, true); // (blur: only the whole window losing focus, not a button)
function changed(moveCam, coalesce){
  if (moveCam) recam = true;
  keepPitchClear(); followSnappedRoads(); // roads that run along the plot's edge move with it
  syncUI(); renderTabs(); save(coalesce);
  wantDraft = pending ? wantDraft && !!coalesce && fingerDown : !!coalesce && fingerDown;
  if (pending) return; pending = true;
  requestAnimationFrame(() => { pending = false; DRAFT = wantDraft; try { build(); } finally { drafted = DRAFT; DRAFT = false; } syncUI(); renderSummary(); if (recam){ recam = false; if (camMode !== "seat") goCam(camMode); } });
}

showPane(pane, true); applyTheme(); fixTab(); if (isHybrid()) tab = "B"; if (emptyBowl()) tab = "N"; renderEditor(); renderViews(); renderSaves(); syncUI(); build(); record(); resize(); setLook(false); goCam("aerial", true); setTip();
wake();
/* Hand over from the loading screen once the first frame is drawn, then greet first-time visitors. */
requestAnimationFrame(() => requestAnimationFrame(async () => {
  if (window.gwStarted) window.gwStarted();
  noteSwappedSport();
  const shared = await openFromLink();
  let seen = false; try { seen = !!localStorage.getItem("groundworks-welcomed"); } catch(e) { seen = true; }
  if (!seen && !shared) setTimeout(() => openSheet(welcome), reduce ? 0 : 450);
}));
window.addEventListener("hashchange", openFromLink);
/* read-only hook for automated checks */
window.__gw = {state:() => JSON.parse(JSON.stringify(S)), last:() => LAST, seat:(x, y, z, standing) => seatView({x, y, z}, standing, true), busy:() => pending || drafted, boards:() => { let n = 0; group.traverse(o => { if (o.userData.ads) n++; }); return n > 0; }, crowd:() => { if (!CROWD) return null; const a = CROWD.bodies.instanceMatrix.array; let up = 0; for (let i=0;i<CROWD.n;i++) if (a[i*16+13] > CROWD.base[0][i*16+13] + 0.05) up++; return {n:CROWD.n, standing:up}; }, memory:() => Object.assign({materials:Object.keys(M).length, programs:renderer.info.programs.length}, renderer.info.memory), regions:() => LAST_REGIONS, zoomInfo:() => { if (!zoomHit) return null; const r = renderer.domElement.getBoundingClientRect(), v = zoomHit.clone().project(camera); return {hit: zoomHit.toArray().map(q => Math.round(q*10)/10), away: Math.round(camera.position.distanceTo(zoomHit)*10)/10, screen: [r.left + (v.x + 1)/2*r.width, r.top + (1 - v.y)/2*r.height].map(Math.round)}; }, cam:() => ({p: camera.position.toArray().map(v => Math.round(v*10)/10), seat: look, mode: camMode}), clearRoofs:() => { let n = 0; group.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && o.userData.stadium && m.opacity <= .18) n++; }); return n; }, obsShown:() => { let n = 0; group.traverse(o => { if (o.material === M.obsSlight || o.material === M.obsBad) n++; }); return n; }, settle:settleNow, hit:(p, t) => { // the first thing met going from p to t: what it's made of, where, its colour and its glow
  const a = new THREE.Vector3(...p), d = new THREE.Vector3(...t).sub(a); ray.far = d.length(); ray.set(a, d.normalize()); const h = ray.intersectObjects(group.children, false)[0]; ray.far = Infinity; if (!h) return null;
  const m = h.object.material; return {what: CLOCK_FACES.includes(m) ? "clock" : Object.keys(M).find(k => M[k] === m) || (m.map ? "sign" : ""), at: h.point.toArray(), colour: m.color ? "#" + m.color.getHexString() : "", glow: m.emissive && m.emissive.getHex() ? m.emissiveIntensity : 0}; }, look:(p, t, stand) => { anim = null; if (stand){ picking = false; setLook(true); } moveCam(new THREE.Vector3(...p), new THREE.Vector3(...t), true); invalidate(); }};
