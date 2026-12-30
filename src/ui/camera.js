/* ================= camera ================= */
let camMode = "aerial", anim = null, look = false, picking = false, screenFocus = 0;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const tipEl = document.getElementById("tip");
let tipOverride = null;
function setTip(){
  tipEl.innerHTML = tipOverride || (picking ? "<b>Tap any seat</b> to see the view from it"
    : look ? "Drag to look around · tap another seat to move there · double-tap to fly back out"
    : "Tap a stand to edit it · drag the blue handles to reshape it · drag to orbit, scroll or pinch to zoom" + (S.plot.on ? " · on the Ground tab, drag the red dots to reshape the plot" : ""));
  tipEl.classList.toggle("msg", !!(tipOverride || picking || look));
}
function setLook(on){
  look = on; if (!on && crowdClear) clearCrowdNear(null); if (!on) clearObsOutline();
  controls.enableZoom = false; controls.enablePan = !on; // (zooming is done by zoomBy(), below)
  controls.rotateSpeed = on ? -0.35 : 1;
  controls.maxPolarAngle = on ? Math.PI*0.95 : Math.PI*0.49; // in a seat you can crane right up to the roof
  /* On a phone, a seat (or pitchside) takes the whole screen; Aerial or any other view brings the controls back. */
  document.body.classList.toggle("seatfull", on); requestAnimationFrame(resize);
}
function applyLimits(){
  if (look){ controls.minDistance = 0.5; controls.maxDistance = 0.5; }
  else { const R0 = Math.max(LAST.ext[0], LAST.ext[1]); controls.minDistance = 1; controls.maxDistance = R0*7; }
}
function regionFor(key){ return LAST_REGIONS.find(r => r.key === key && r.profs.some(p => p.length)) || LAST_REGIONS.find(r => r.profs.some(p => p.length)); }
/* The aerial view of a real ground: the usual angle, moved in or out until its stands fill the view whatever the screen's
   shape, a little above the middle to clear the counter. (Its plot and streets run off the edges.) */
function fillView(){
  const b = LAST.bounds, H = LAST.maxH, cam = persp.clone(), t = new THREE.Vector3((b[0] + b[1])/2, H*.3, (b[2] + b[3])/2), v = new THREE.Vector3(), k = Math.tan(persp.fov*Math.PI/360);
  let L = 300;
  for (let n=0;n<12;n++){
    cam.position.set(.59, .45, .67).normalize().multiplyScalar(L).add(t); cam.lookAt(t); cam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i=0;i<8;i++){ v.set(b[i & 1], i & 4 ? H : 0, b[2 + (i >> 1 & 1)]).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const right = (x0 + x1)/2*L*k*cam.aspect, on = ((y0 + y1)/2 - .08)*L*k/.45; // how far off centre it is, across the view and away from the camera
    t.x += right*.75 - on*.66; t.z -= right*.66 + on*.75; L *= Math.max((x1 - x0)/1.94, (y1 - y0)/1.8);
  }
  return {p:cam.position, t};
}
function camTarget(mode){
  const D = LAST, R0 = Math.max(D.ext[0], D.ext[1]);
  if (mode === "plan"){ // high enough to take in the whole ground (a plot included) on this screen's shape, sitting just above the counter at the bottom of the view
    const t = Math.tan(persp.fov*Math.PI/360), H = renderer.domElement.clientHeight || 600, f = 1.3*H/Math.max(H/2, H - 60), h = Math.max(R0*1.5, f*Math.max(D.ext[1]/t, D.ext[0]/(t*persp.aspect))), dz = 60/H*h*t;
    return {p:new THREE.Vector3(0, h, dz + 0.1), t:new THREE.Vector3(0, 0, dz)}; }
  if (mode === "side") return {p:new THREE.Vector3(R0*2.6, Math.max(12, D.maxH*0.45), 0), t:new THREE.Vector3(0, Math.max(10, D.maxH*0.4), 0)};
  if (mode === "pitch"){
    const p = new THREE.Vector3(-D.F.W*0.12, 1.7 + focusY, D.F.H/2 + Math.min(D.set*0.5, 4));
    const aim = new THREE.Vector3(D.F.W*0.08, 2 + focusY + R0*0.05, -D.F.H/2);
    return {p, t:p.clone().add(aim.sub(p).normalize().multiplyScalar(0.5))};
  }
  if (mode === "screen"){
    const sp = D.screenSpots && D.screenSpots[screenFocus]; if (!sp) return camTarget("aerial");
    // orbit round the screen from out over the play, so dragging and zooming still work normally
    const t = new THREE.Vector3(...sp), flat = Math.hypot(sp[0], sp[2]);
    const p = flat < 5 ? new THREE.Vector3(D.F.W*0.3, Math.max(4, sp[1]*0.45), D.F.H*0.3) // hanging over the centre: look up at it from the play
      : new THREE.Vector3(-sp[0]*0.3, Math.max(5, sp[1]*0.55), -sp[2]*0.3);
    return {p, t};
  }
  if (mode === "exterior" || mode === "under"){
    const r = regionFor(tab === "B" || tab === "C" || tab === "F" ? "N" : tab); if (!r) return camTarget("aerial");
    const i = Math.floor(r.o.length/2), live = r.profs[i].length ? r.profs[i] : r.profs.find(p => p.length) || [];
    if (!live.length) return camTarget("aerial");
    const back = Math.max(...live.map(p => p.front + nRows(p)*p.T)), top = Math.max(...live.map(p => p.hs[nRows(p)-1]));
    const vl = Math.hypot(r.v[i][0], r.v[i][1]) || 1, u = [r.v[i][0]/vl, r.v[i][1]/vl];
    if (mode === "exterior"){
      const b = [r.o[i][0] + r.v[i][0]*back, r.o[i][1] + r.v[i][1]*back];
      let out = top*1.6 + 40;
      if (S.scenery !== "model"){ // stand in the street outside the ground, not among the houses round it
        const ex = D.ext[0] + 10, ez = D.ext[1] + 10, P = S.plot.on && S.plot.pts ? S.plot.pts : [[-ex,-ez],[ex,-ez],[ex,ez],[-ex,ez]], e = exitDist(P, b, u, 0);
        if (e > 0 && e < 1e3) out = Math.min(out, e + 7); }
      return {p:new THREE.Vector3(b[0] + u[0]*out, 3 + top*0.15, b[1] + u[1]*out), t:new THREE.Vector3(b[0], top*0.55, b[1])};
    }
    const p0 = live[live.length-1], n = nRows(p0), d = p0.front + (n - 1.5)*p0.T, q = [r.o[i][0] + r.v[i][0]*d, r.o[i][1] + r.v[i][1]*d];
    const p = new THREE.Vector3(q[0], p0.hs[n-2 >= 0 ? n-2 : 0] + 1.2, q[1]);
    const dir = new THREE.Vector3(-u[0], 0.55, -u[1]).normalize().multiplyScalar(0.5);
    return {p, t:p.clone().add(dir), look:true};
  }
  if (realName) return fillView();
  const R1 = Math.max(R0, D.maxH*0.9); // a small, tall ground needs the camera further out and higher, above the roof
  return {p:new THREE.Vector3(R1*1.3, Math.max(R1*0.95, D.maxH*1.5), R1*1.5), t:new THREE.Vector3(0, Math.min(6, R0*0.05), 0)};
}
function moveCam(p, t, instant){
  controls.minDistance = 0; controls.maxDistance = Infinity;
  if (instant || reduce){ camera.position.copy(p); controls.target.copy(t); applyLimits(); controls.update(); return; }
  anim = {p0:camera.position.clone(), t0:controls.target.clone(), p, t, start:performance.now()}; wake();
}
function goCam(mode, instant){
  clearObsOutline();
  picking = mode === "seat"; tipOverride = null;
  view.classList.toggle("picking", picking);
  camMode = mode;
  document.querySelectorAll("[data-cam]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cam===mode)));
  if (mode === "seat"){ setLook(false); const {p,t:tt} = camTarget("aerial"); moveCam(p, tt, instant); setTip(); return; }
  const tg = camTarget(mode);
  setLook(mode === "pitch" || !!tg.look);
  moveCam(tg.p, tg.t, instant); setTip();
}
document.querySelectorAll("[data-cam]").forEach(b => b.addEventListener("click", () => { goCam(b.dataset.cam); closeMore(); }));
const spinBtn = document.getElementById("spin");
spinBtn.addEventListener("click", () => { controls.autoRotate = !controls.autoRotate; wake(); spinBtn.setAttribute("aria-pressed", String(controls.autoRotate)); });
document.getElementById("presentBtn").addEventListener("click", () => { document.body.classList.add("present"); closeMore(); setTimeout(resize, 30); });
document.getElementById("exitPresent").addEventListener("click", () => { document.body.classList.remove("present"); setTimeout(resize, 30); });
const moreBtn = document.getElementById("moreBtn"), moreBox = document.getElementById("moreViews");
function closeMore(){ moreBox.hidden = true; moreBtn.setAttribute("aria-expanded", "false"); }
moreBtn.addEventListener("click", () => { moreBox.hidden = !moreBox.hidden; moreBtn.setAttribute("aria-expanded", String(!moreBox.hidden)); });
/* camera bookmarks (views saved in older designs still show, and can be deleted; new ones can no longer be added) */
function renderViews(){
  const el = document.getElementById("bookmarks");
  el.innerHTML = (S.views || []).map((v,i) => `<span class="chip"><button data-view="${i}">${esc(v.name)}</button><button class="x" data-delview="${i}" aria-label="Delete ${esc(v.name)}">×</button></span>`).join("");
  el.hidden = !(S.views || []).length;
}
document.getElementById("bookmarks").addEventListener("click", e => {
  const b = e.target.closest("[data-view]"), d = e.target.closest("[data-delview]");
  if (b){ const v = S.views[+b.dataset.view]; setLook(!!v.look); picking = false; moveCam(new THREE.Vector3(...v.p), new THREE.Vector3(...v.t)); }
  if (d){ S.views.splice(+d.dataset.delview, 1); save(); renderViews(); }
});

/* pointer: seat picking, tapping a stand, dragging handles and the plot */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0,1,0), 0), hitPt = new THREE.Vector3();
let downAt = null, drag = null, lastTap = null;
/* Zooming (the wheel, a trackpad or a two-finger pinch) is done here, not by the 3D engine's own controls. It closes in on
   the spot you are pointing at, between your fingers or under the pointer, and keeps that spot where your fingers are as
   it goes, so a pinch on a stand's back rows carries on right up to those rows and can't stop short in mid-air. The spot is
   found when the pinch starts: the first thing in view there, or the seats behind it when that is a roof. The camera
   stops a few metres short of it and doesn't turn, and the view then turns round the place you have zoomed in on. */
let zoomHit = null, zoomPast = null, wheelAt = 0, wheelXY = [0, 0], multiAt = 0, pinch = null;
const pts = new Map();
function zoomSpot(x, y){
  const r = renderer.domElement.getBoundingClientRect(), all = group.children.filter(m => m.userData.stadium || m.userData.seat);
  const cast = (dx, dy, list, from = 4) => { ndc.set(((x + dx - r.left)/r.width)*2 - 1, -((y + dy - r.top)/r.height)*2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false).find(h => h.distance >= from); }; // (a surface right up against the camera is never the spot: being close to a wall must not stop you zooming on towards what's beyond it)
  let best = null; for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]){ const h = cast(dx, dy, all); if (h && (!best || h.distance < best.distance)) best = h; } // (the nearest of five, so a gap at the edge of a stand doesn't send it far behind)
  if (best){ const m = [].concat(best.object.material)[0], key = Object.keys(M).find(k => M[k] === m) || "";
    if (/^roof/.test(key)){ const seat = cast(0, 0, all.filter(q => q.userData.seat)); if (seat && seat.distance - best.distance < 80) best = seat; } } // a roof isn't what's being aimed at when seats lie under it
  zoomPast = null;
  if (best){ // and what lies behind it, for when the camera is already up against it and still closing in (back in through a wall)
    const far = cast(0, 0, all.filter(q => q !== best.object), best.distance + 5); zoomPast = far ? far.point.clone() : null; // (past the wall's own layers: its frames, glass and ledges)
    return best.point.clone(); }
  /* Nothing in view there (the sky, or the far side of a wall that can only be seen from the front): aim at the middle of the
     stadium, along the line you're pointing, so a zoom always carries you back in and never off into the distance. */
  ndc.set(((x - r.left)/r.width)*2 - 1, -((y - r.top)/r.height)*2 + 1); ray.setFromCamera(ndc, camera);
  const mid = new THREE.Vector3(0, Math.max(6, LAST.maxH*0.3), 0), t = Math.max(8, mid.clone().sub(ray.ray.origin).dot(ray.ray.direction));
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
}
function zoomBy(k){ // k above 1 closes in on the spot, below 1 backs away from it
  if (!zoomHit || !LAST || look || fly || anim) return;
  if (k > 1 && zoomPast && zoomHit.distanceTo(camera.position) < 5.5){ zoomHit = zoomPast; zoomPast = null; } // pressed up against it: carry on through
  const c = camera.position, d = zoomHit.clone().sub(c), L = d.length(); if (L < 1e-3) return;
  const fwd = camera.getWorldDirection(new THREE.Vector3()), L2 = Math.max(L/k, Math.min(L, 5)), to = zoomHit.clone().addScaledVector(d, -L2/L);
  if (k < 1 && to.length() > Math.max(LAST.ext[0], LAST.ext[1])*4.5 && to.length() > c.length()) return; // as far out as the view goes
  c.copy(to); controls.target.copy(c).addScaledVector(fwd, Math.max(3, zoomHit.clone().sub(c).dot(fwd)));
  invalidate();
}
view.addEventListener("wheel", e => {
  if (look || fly || anim || !LAST) return; e.preventDefault();
  const now = performance.now(); if (!zoomHit || now - wheelAt > 250 || Math.hypot(e.clientX - wheelXY[0], e.clientY - wheelXY[1]) > 8) zoomHit = zoomSpot(e.clientX, e.clientY);
  wheelAt = now; wheelXY = [e.clientX, e.clientY]; zoomBy(Math.exp(-e.deltaY*(e.deltaMode === 1 ? 0.04 : 0.0016)));
}, {capture: true, passive: false});
const pinchGap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
renderer.domElement.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; if (e.isPrimary) pts.clear(); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2){ multiAt = performance.now(); pinch = {gap: pinchGap() || 1}; const [a, b] = [...pts.values()]; zoomHit = look || fly || anim || !LAST ? null : zoomSpot((a[0] + b[0])/2, (a[1] + b[1])/2); } }, true);
renderer.domElement.addEventListener("pointermove", e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts.size === 2 && !drag){ const g = pinchGap(); if (g > 4 && pinch.gap > 4) zoomBy(g/pinch.gap); pinch.gap = g; } }, true);
for (const ev of ["pointerup", "pointercancel"]) renderer.domElement.addEventListener(ev, e => { if (pts.delete(e.pointerId) && pts.size < 2){ if (pinch) multiAt = performance.now(); pinch = null; } }, true);
/* The seat under a tap, or the nearest one to it: a finger is a blunt pointer and seats are small from the air, so a tap
   that just misses still lands in the stand (it looks a little further out each time, up to about a fingertip away). */
function seatNear(e){
  const seats = group.children.filter(m => m.userData.seat), r = renderer.domElement.getBoundingClientRect();
  for (const d of [0, 10, 20, 32]) for (let a = 0; a < (d ? 8 : 1); a++){
    ndc.set(((e.clientX + Math.cos(a*Math.PI/4)*d - r.left)/r.width)*2 - 1, -((e.clientY + Math.sin(a*Math.PI/4)*d - r.top)/r.height)*2 + 1); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(seats, false); if (h.length) return h[0]; }
  return null;
}
function setNdc(e){ const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left)/r.width)*2 - 1, -((e.clientY - r.top)/r.height)*2 + 1); ray.setFromCamera(ndc, camera); }
function groundAt(e){ setNdc(e); return ray.ray.intersectPlane(groundPlane, hitPt) ? hitPt.clone() : null; }
/* The plot's corners and sides, as dots and length labels over the view while the Ground tab is open: a corner's dot drags
   that corner, a side's label (its length in metres) drags the whole side square to itself. They're sized on the screen,
   not in the stadium, so they're as easy to catch zoomed right out on a phone as close up. */
const plotV = new THREE.Vector3();
function plotDots(){
  const box = $("plotDots"), P = S.plot.pts, on = !!(S.plot.on && P && LAST && LAST.poly && document.querySelector('#panebody > [data-pane="ground"].on') && !look && !fly && camera === persp);
  const key = on ? String(P.length) : ""; // (rebuilt only when corners come or go, so a dot being dragged stays put under the finger)
  if (box.dataset.k !== key){ box.dataset.k = key; box.innerHTML = on ? P.map((_, i) => `<b data-pv="${i}" title="Drag to move this corner"></b><span data-pe="${i}" title="Drag to move this side"></span>`).join("") : ""; }
  if (!on) return; const r = renderer.domElement.getBoundingClientRect();
  for (const el of box.children){ const v = el.dataset.pv != null, i = +(v ? el.dataset.pv : el.dataset.pe), a = P[i], b = P[(i+1) % P.length];
    plotV.set(v ? a[0] : (a[0] + b[0])/2, 0, v ? a[1] : (a[1] + b[1])/2).project(camera);
    el.hidden = plotV.z > 1; el.style.left = (plotV.x + 1)/2*r.width + "px"; el.style.top = (1 - plotV.y)/2*r.height + "px";
    if (!v){ const t = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])) + " m"; if (el.textContent !== t) el.textContent = t; } }
}
function handleHit(e){ if (look || picking) return null; setNdc(e); const hs = group.children.filter(m => m.userData.handle); const h = ray.intersectObjects(hs, false); return h.length ? h[0].object.userData.handle : null; }
const clamp = (x,a,b) => Math.max(a, Math.min(b, x));
const r05 = x => Math.round(x*2)/2;
/* ================= kick-off flyover =================
   Fifteen seconds in four shots: arriving at street level outside the main stand and rising over its roof; sweeping round
   the top of the stands, looking down into the bowl; diving in through the open sky over the pitch and skimming low along
   the touchline; then settling pitchside for kick-off, where the ground's name and capacity come up, the crowd does a
   Mexican wave and (at a night match) the fireworks go off, and it hands over to the Pitchside view. The buttons and the
   capacity counter are hidden while it plays. A tap or a key stops it where it is. Where the browser can record the view
   it can be saved as a short video to share: a 1080 x 1350 portrait clip (the shape social feeds like) with "STADIO" and the
   web address along the bottom, which keeps rolling through the finale so the name, capacity, wave and fireworks are in it.
   With reduced motion asked for, it's a slow fade between four views. */
let fly = null, touring = null;
const ease = f => f < .5 ? 2*f*f : 1 - Math.pow(-2*f + 2, 2)/2;
function flyKeys(){ // [when (0 to 1), where the camera is, what it looks at]
  const D = LAST, ex = D.ext[0], ez = D.ext[1], R = Math.max(ex, ez), H = Math.max(D.maxH, 12), fw = D.F.W/2, fh = D.F.H/2, rr = R*1.08, top = H + 15, out = Math.max(45, H*1.5);
  const end = camTarget("pitch"), ahead = end.t.clone().sub(end.p).normalize().multiplyScalar(60).add(end.p), at = (a, y) => [Math.cos(a)*rr, y, Math.sin(a)*rr];
  return [
    [0, [-ex*.6, 2.2, -(ez + out)], [0, H*.45, -ez]],            // the street outside the main stand, far enough back to take it all in
    [.11, [-ex*.3, H*.45, -(ez + out*.9)], [0, H*.45, -ez*.8]],
    [.21, [ex*.15, top + 8, -(ez + out*.4)], [0, 4, 0]],         // up and over its roof
    [.33, at(-.45, top + 2), [0, 3, 0]],                         // round the top of the stands
    [.45, at(.8, top), [0, 3, 0]],
    [.56, at(2.0, top - 3), [0, 3, 0]],
    [.63, [-fw*1.05, H + 7, fh*1.25], [0, 2, -fh*.4]],           // in over the roof's front edge
    [.71, [-fw*.85, Math.max(9, H*.3), fh*.7], [fw*.1, 4, -fh]], // down through the open sky over the pitch
    [.80, [-fw*.95, 4.5, fh*.1], [fw*.3, 7, -fh*1.8]],           // low along the touchline, past the crowd
    [.90, [-fw*.55, 2.6, fh*.75], [fw*.05, H*.3, -ez]],
    [1, end.p.toArray(), ahead.toArray()]];                      // pitchside, for kick-off
}
function flyPose(k){
  k = k*.5 + k*k*(3 - 2*k)*.5; // eases away at the start and settles at the end
  const K = fly && fly.keys || flyKeys(), n = K.length; let i = 0; while (i < n - 2 && k > K[i+1][0]) i++;
  const f = Math.min(1, Math.max(0, (k - K[i][0])/(K[i+1][0] - K[i][0])));
  const cr = (j, f) => { const a = K[Math.max(0, i-1)][j], b = K[i][j], c = K[i+1][j], d = K[Math.min(n-1, i+2)][j]; // a smooth curve through the points
    return new THREE.Vector3(...[0, 1, 2].map(q => .5*(2*b[q] + (c[q] - a[q])*f + (2*a[q] - 5*b[q] + 4*c[q] - d[q])*f*f + (3*b[q] - 3*c[q] + d[q] - a[q])*f*f*f))); };
  const p = cr(1, f); p.y = Math.max(1.6, p.y); return {p, t:cr(2, f)};
}
/* The title over the last shot, and the finish. */
function flyTitle(on){ const el = document.getElementById("flyTitle"), name = sponsorsOf().title || "";
  if (on && LAST) el.innerHTML = (name ? `<b>${esc(name)}</b>` : "") + `<span>${fmt(LAST.total)}${name ? "" : " capacity"}</span>`;
  el.classList.toggle("on", !!on); if (REC) REC.title = on ? performance.now() : 0; }
function flyDone(f, finale){ document.body.classList.remove("flying"); clearTimeout(flyDone.t); if (f && f.rec){ if (finale){ TICKERS.add(() => !!REC); setTimeout(() => f.rec.stop(), 4500); } else f.rec.stop(); }
  if (!finale){ flyTitle(false); return; }
  flyDone.t = setTimeout(() => flyTitle(false), 4500);
  if (S.crowd !== false){ const t0 = performance.now(); TICKERS.add(now => waveTick(now - t0)); }
  if (S.night) startFireworks(); wake(); }
const canRecord = !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
/* The video is drawn on its own canvas: each frame of the 3D view, cropped to fill it, with the branding on top. It's
   copied straight after each render, before the browser clears the 3D canvas. mp4 first: X and Instagram won't take webm. */
let REC = null;
function recFrame(){ if (!REC) return;
  const {cv, g} = REC, W = cv.width, H = cv.height, src = renderer.domElement, sw = src.width, sh = src.height, s = Math.max(W/sw, H/sh);
  g.drawImage(src, (W - sw*s)/2, (H - sh*s)/2, sw*s, sh*s);
  const fade = g.createLinearGradient(0, H - 300, 0, H); fade.addColorStop(0, "rgba(13,27,42,0)"); fade.addColorStop(1, "rgba(13,27,42,.85)");
  g.fillStyle = fade; g.fillRect(0, H - 300, W, 300); g.textBaseline = "alphabetic"; g.textAlign = "left";
  if (REC.title && LAST && LAST.total){ const a = Math.min(1, (performance.now() - REC.title)/600), name = sponsorsOf().title || "";
    g.globalAlpha = a; g.fillStyle = "#fff"; g.font = "700 64px 'Inter Display', 'Arial', sans-serif"; if (name) g.fillText(name.slice(0, 26), 56, H - 170, W - 112);
    g.fillStyle = "#7cf0c8"; g.font = "700 46px 'Inter Display', 'Arial', sans-serif"; g.fillText(fmt(LAST.total) + " capacity", 56, name ? H - 110 : H - 150); g.globalAlpha = 1; }
  g.fillStyle = "#fff"; g.font = "700 34px 'Inter Display', 'Arial', sans-serif"; g.fillText("STADIO", 56, H - 48);
  g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,.85)"; g.font = "600 28px system-ui, sans-serif"; g.fillText(REC.site, W - 56, H - 50);
}
function recordView(){
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"], type = types.find(t => MediaRecorder.isTypeSupported(t));
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350;
  const site = /^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? (location.host + location.pathname.replace(/index\.html$/, "")).replace(/\/$/, "") : "Build your own stadium";
  REC = {cv, g: cv.getContext("2d"), site, title: 0}; recFrame();
  const stream = cv.captureStream(30), rec = new MediaRecorder(stream, type ? {mimeType:type, videoBitsPerSecond:8e6} : undefined), chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = async () => { REC = null; stream.getTracks().forEach(t => t.stop()); if (!chunks.length) return;
    const blob = new Blob(chunks, {type: rec.mimeType || "video/webm"}), fname = "kick-off-flyover." + (/mp4/.test(blob.type) ? "mp4" : "webm"), file = new File([blob], fname, {type:blob.type});
    if (navigator.canShare && matchMedia("(pointer:coarse)").matches && navigator.canShare({files:[file]})){ try { await navigator.share({files:[file], title:"Kick-off at " + (sponsorsOf().title || "my stadium")}); return; } catch(e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast("<b>Flyover saved as a video.</b> It's in your downloads, ready to post."); };
  rec.start(500); return rec;
}
function kickoff(record){
  if (!LAST || fly || touring || REC) return; closeMore();
  picking = false; view.classList.remove("picking"); setLook(false); controls.autoRotate = false; anim = null;
  const rec = record && canRecord ? recordView() : null;
  if (reduce) return fadeTour(rec);
  fly = {start: performance.now(), dur: 15000, rec, keys: flyKeys()}; document.body.classList.add("flying"); flyTitle(false); wake();
}
/* With reduced motion: four views, faded through black, about four seconds each. */
function fadeTour(rec){
  const veil = document.getElementById("veil"), views = ["aerial", "side", "exterior", "pitch"]; let i = 0; touring = {rec};
  const next = () => { if (!touring) return; veil.classList.add("on");
    setTimeout(() => { if (!touring) return; goCam(views[i], true); veil.classList.remove("on"); i++;
      if (i < views.length) touring.t = setTimeout(next, 3200); else { touring.t = setTimeout(() => { if (touring && touring.rec) touring.rec.stop(); touring = null; }, 2400); } }, 900); };
  next();
}
function stopFlying(){
  if (fly){ const f = fly; fly = null; controls.update(); flyDone(f, false); invalidate(); }
  if (touring){ clearTimeout(touring.t); if (touring.rec) touring.rec.stop(); touring = null; document.getElementById("veil").classList.remove("on"); }
}
addEventListener("pointerdown", e => { if ((fly || touring) && !e.target.closest("[data-fly]")) stopFlying(); }, true);
addEventListener("keydown", () => { if (fly || touring) stopFlying(); }, true);
document.querySelectorAll("[data-fly]").forEach(b => b.addEventListener("click", () => kickoff(b.dataset.fly === "record")));
document.querySelectorAll("[data-fly='record']").forEach(b => { b.hidden = !canRecord; });
renderer.domElement.addEventListener("pointerdown", e => {
  downAt = [e.clientX, e.clientY]; if (e.button !== 0) return;
  const h = handleHit(e);
  if (h){ const vl = Math.hypot(h.v[0], h.v[1]) || 1, n = new THREE.Vector3(-h.v[1]/vl, 0, h.v[0]/vl);
    drag = {type:"h", h, plane:new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(h.x, h.y, h.z))};
    controls.enabled = false; try { renderer.domElement.setPointerCapture(e.pointerId); } catch(err) {} return; }
  const p = groundAt(e), ph = siteHandleNear(p);
  if (ph){ drag = Object.assign(ph, {start:[p.x, p.z], pts:clone(S.plot.pts)}); controls.enabled = false; try { renderer.domElement.setPointerCapture(e.pointerId); } catch(err) {} }
});
const viewMove = e => {
  if (drag && drag.type === "h"){
    setNdc(e); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(drag.plane, p)) return;
    const h = drag.h, vv = h.v[0]*h.v[0] + h.v[1]*h.v[1] || 1, d = ((p.x - h.o[0])*h.v[0] + (p.z - h.o[1])*h.v[1])/vv;
    if (h.kind === "depth"){ const rows = clamp(Math.round((d - h.front)/h.T), h.side ? 1 : 2, 90);
      if (h.side) h.ref.sideRows = Object.assign({}, h.ref.sideRows, {[h.side]:rows}); else h.ref.rows = rows; }
    if (h.kind === "over"){ h.ref.over = clamp(r05(h.lowerBack - d), -15, 40); h.ref.gap = clamp(r05(p.y - h.lowerBackH), 1.5, 40); }
    if (h.kind === "roof"){ h.cfg.roof.reach = clamp(r05(h.front - d), -40, 40); h.cfg.roof.lift = clamp(r05(p.y - h.top), 1.5, 40); }
    if (h.kind === "dist") h.cfg.dist = clamp(r05(d), Math.max(1, hardStop()), 80);
    changed(false, true); return;
  }
  if (drag){
    const p = groundAt(e); if (!p) return;
    if (drag.type === "site"){ const f = S.site[drag.i]; if (!f) return;
      if (drag.end){ f.angle = Math.round(((Math.atan2(p.z - f.z, p.x - f.x)*180/Math.PI) + 360) % 180); f.length = Math.max(5, Math.round(2*Math.hypot(p.x - f.x, p.z - f.z))); }
      else { f.x = Math.round(p.x); f.z = Math.round(p.z); snapRoad(f); } // a road brought near the plot's edge runs along it
      changed(false, true); return; }
    const dx = p.x - drag.start[0], dz = p.z - drag.start[1], pts = clone(drag.pts);
    if (drag.type === "v"){ const q = [Math.round(drag.pts[drag.i][0] + dx), Math.round(drag.pts[drag.i][1] + dz)], n = pts.length; // a corner within 2 m of square with a neighbour snaps square
      for (const nb of [pts[(drag.i + n - 1) % n], pts[(drag.i + 1) % n]]) for (const k of [0, 1]) if (Math.abs(q[k] - nb[k]) <= 2) q[k] = nb[k];
      pts[drag.i] = q; }
    else { const a = pts[drag.i], b = pts[(drag.i+1)%pts.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, n = [-(b[1]-a[1])/l, (b[0]-a[0])/l], s = dx*n[0] + dz*n[1];
      for (const q of [a, b]){ q[0] = Math.round(q[0] + n[0]*s); q[1] = Math.round(q[1] + n[1]*s); } }
    S.plot.pts = pts; changed(false, true); return;
  }
  if (e.buttons) return;
  view.style.cursor = handleHit(e) || siteHandleNear(groundAt(e)) ? "grab" : "";
};
renderer.domElement.addEventListener("pointermove", viewMove);
document.getElementById("plotDots").addEventListener("pointerdown", e => { const t = e.target.closest("[data-pv],[data-pe]"), p = t && e.button === 0 && groundAt(e); if (!p) return;
  drag = {type: t.dataset.pv != null ? "v" : "e", i: +(t.dataset.pv != null ? t.dataset.pv : t.dataset.pe), start:[p.x, p.z], pts:clone(S.plot.pts)};
  controls.enabled = false; e.preventDefault(); try { t.setPointerCapture(e.pointerId); } catch(err) {} });
document.getElementById("plotDots").addEventListener("pointermove", e => { if (drag) viewMove(e); });
for (const ev of ["pointerup", "pointercancel"]) document.getElementById("plotDots").addEventListener(ev, () => { if (!drag) return; drag = null; controls.enabled = true; flash("<b>Plot reshaped.</b> Not what you meant?", UNDO); });
const endDrag = () => { const wasH = drag.type === "h"; drag = null; controls.enabled = true; if (wasH){ renderEditor(); flash("<b>Stand reshaped.</b> Not what you meant?", UNDO); } };
renderer.domElement.addEventListener("pointercancel", () => { downAt = null; if (drag) endDrag(); }); // the phone took the touch away (a call, a swipe from the edge)
renderer.domElement.addEventListener("pointerup", e => {
  if (drag) return endDrag();
  if (!downAt || Math.hypot(e.clientX-downAt[0], e.clientY-downAt[1]) > 6 || performance.now() - multiAt < 500) return; // (a finger lifting at the end of a pinch isn't a tap)
  const now = performance.now(), twice = lastTap && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30; lastTap = twice ? null : {t: now, x: e.clientX, y: e.clientY};
  if (twice && !picking){ goCam("aerial"); return; } // a double tap is the way back out, from anywhere
  if (picking || look){ // choosing a seat (or, already in one, tapping another to move there)
    const hit = seatNear(e);
    if (!hit){ if (picking) tipEl.innerHTML = "<b>That's not a seat.</b> Tap on the coloured seating."; return; }
    const he = homeEndOf().at; seatView(hit.point, ["terrace","rail"].includes(hit.object.userData.kind) || (!!he && (standAt(hit.point) === he || inCorner(he, hit.point.x, hit.point.z))));
    return;
  }
  const hits = ray.intersectObjects(group.children.filter(m => m.userData.stadium), false); if (!hits.length) return;
  const key = standAt(hits[0].point); if (key) selectTab(key, true);
});
/* The view from a spot in the stands, looking at the middle of the play. Fans stand on terraces and rail seats (and all
   through the home end), so their eyes are higher; the fans right round them are cleared so the view isn't a wall of heads. */
function seatView(h, standing, instant){
  const f = [0,0], p = new THREE.Vector3(h.x, h.y + (standing ? 1.65 : 1.2), h.z);
  const aim = new THREE.Vector3(f[0], focusY + 1, f[1]).sub(p).normalize().multiplyScalar(0.5);
  picking = false; view.classList.remove("picking"); setLook(true); clearCrowdNear([h.x, h.y + 1, h.z]); moveCam(p, p.clone().add(aim), instant); setTip();
  seatObstruction(h);
}
/* In a seat with a restricted view: say so, and outline what's in the way in yellow until the camera moves on. */
var obsOutline = null; // var: setLook can clear it before this line has run
function clearObsOutline(){ if (obsOutline){ obsOutline.parent && obsOutline.parent.remove(obsOutline); obsOutline.geometry.dispose(); obsOutline = null; } }
function seatObstruction(h){
  clearObsOutline(); const O = LAST && LAST.obstructed; if (!O) return;
  let best = null, bd = 5; for (const b of O.blocks){ const d = Math.hypot(b.x - h.x, b.z - h.z, (b.y - h.y - 1.2)*.5); if (d < bd){ bd = d; best = b; } }
  if (!best) return;
  toast(`<b>${best.sev === 2 ? "Badly restricted view" : "Restricted view"}:</b> this seat is ${VIEW_CAUSES[best.cause]}, so part of the play is hidden. It's outlined in yellow.`);
  const w = best.blocker, pts = []; if (!w) return;
  const box = (x0, y0, z0, x1, y1, z1) => { const c = [[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
    for (const [a, b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]) pts.push(...c[a], ...c[b]); };
  if (w.post){ const p = w.post, r = Math.max(.4, p.r); box(p.x - r, p.y0, p.z - r, p.x + r, Math.min(p.y1, h.y + 40), p.z + r); }
  else if (w.edge){ const o = w.edge.o[w.i], v = w.edge.v[w.i], vl = Math.hypot(v[0], v[1]) || 1, t = [-v[1]/vl*8, v[0]/vl*8], c = [o[0] + v[0]*w.q, o[1] + v[1]*w.q];
    pts.push(c[0] - t[0], w.y, c[1] - t[1], c[0] + t[0], w.y, c[1] + t[1], c[0] - t[0], w.y - .3, c[1] - t[1], c[0] + t[0], w.y - .3, c[1] + t[1]); }
  else if (w.a){ const y0 = w.wall ? w.wall.y0 : 0, y1 = w.wall ? w.wall.y1 : w.a[1];
    pts.push(w.a[0], y0, w.a[2], w.b[0], y0, w.b[2], w.a[0], y1, w.a[2], w.b[0], y1, w.b[2], w.a[0], y0, w.a[2], w.a[0], y1, w.a[2], w.b[0], y0, w.b[2], w.b[0], y1, w.b[2]); }
  if (!pts.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  obsOutline = new THREE.LineSegments(g, new THREE.LineBasicMaterial({color:0xffd400, depthTest:false, transparent:true}));
  obsOutline.renderOrder = 20; scene.add(obsOutline); wake();
}
/* "Show me" for restricted views: from over the play, looking at the spot in the stand. */
function showObstructedAt(at){
  clearObsOutline(); if (camMode === "seat" || look) goCam("aerial", true);
  const d = Math.hypot(at[0], at[2]) || 1, out = [at[0]/d, at[2]/d], back = Math.min(60, d*.7);
  moveCam(new THREE.Vector3(at[0] - out[0]*back, at[1] + 28, at[2] - out[1]*back), new THREE.Vector3(at[0], at[1], at[2]));
}
/* Which stand is under a point: the region whose seating slice lies nearest. */
function standAt(p){
  const D = LAST; if (!D) return null;
  if (D.lay === "bowl") return "B";
  const F = D.F; if (Math.abs(p.x) < F.W/2 && Math.abs(p.z) < F.H/2) return null;
  let best = null, bestD = Infinity;
  for (const r of LAST_REGIONS){
    for (let i=0;i<r.o.length;i++){
      const live = r.profs[i].filter(x => nRows(x) >= 1); if (!live.length) continue;
      for (const pr of live) for (const d of [pr.front, (pr.front + pr.front + nRows(pr)*pr.T)/2, pr.front + nRows(pr)*pr.T]){
        const q = [r.o[i][0] + d*r.v[i][0], r.o[i][1] + d*r.v[i][1]], h = heightAt([pr], Math.min(d, pr.front + nRows(pr)*pr.T - .01));
        const dd = Math.hypot(q[0]-p.x, q[1]-p.z) + Math.abs(h - p.y)*0.5;
        if (dd < bestD){ bestD = dd; best = r.key; }
      }
    }
  }
  return bestD < 40 ? best : null;
}
function selectTab(key, fromView){
  if (key === "F") return;
  tab = key; renderEditor(); changed(false, true);
  if (fromView){
    const name = key === "B" ? (isHybrid() ? "the lower bowl" : "the bowl") : key === "C" ? "the corners" : /^R/.test(key) ? tabName(key) : "the " + SIDE_NAMES[key].toLowerCase();
    tipOverride = `<b>Editing ${name}.</b> Drag the blue handles, or use the panel.`; setTip();
    showPane(STAND_PANES.includes(pane) ? pane : "seats");
    clearTimeout(selectTab.t); selectTab.t = setTimeout(() => { tipOverride = null; setTip(); }, 4500);
  }
}
/* Keep the orbiting camera out of solid structure but let it go anywhere above the seats, including under roofs. */
function constrain(){
  const D = LAST; if (!D || look || anim || fly) return;
  const fx = D.F.W/2 + D.set, fz = D.F.H/2 + D.set, tg = controls.target, c = camera.position;
  const ex = Math.max(fx*1.5, D.ext[0] + 5), ez = Math.max(fz*1.5, D.ext[1] + 5); // (the view can centre anywhere in the ground, out to the back of its stands)
  tg.x = clamp(tg.x, -ex, ex); tg.z = clamp(tg.z, -ez, ez); tg.y = clamp(tg.y, 0, Math.max(30, D.maxH));
  let minY = 1.2 + focusY;
  for (const r of LAST_REGIONS){
    let bi = -1, bl = Infinity, bd = 0;
    for (let i=0;i<r.o.length;i+=1){ const vv = r.v[i][0]*r.v[i][0] + r.v[i][1]*r.v[i][1] || 1, d = ((c.x - r.o[i][0])*r.v[i][0] + (c.z - r.o[i][1])*r.v[i][1])/vv;
      if (d < 0) continue; // a slice on the far side of the ground, pointing away from the camera
      const lat = Math.hypot(c.x - (r.o[i][0] + d*r.v[i][0]), c.z - (r.o[i][1] + d*r.v[i][1])); if (lat < bl){ bl = lat; bi = i; bd = d; } }
    if (bi < 0 || bl > 5) continue;
    // anywhere over a stand, keep above its highest seats there, however low the camera has come (so zooming out or orbiting low never ends up inside it)
    const live = r.profs[bi]; for (const p of live){ const n = nRows(p); if (n < 1) continue;
      if (bd >= p.front - .5 && bd <= p.front + n*p.T + 1){ const h = p.hs[clamp(Math.floor((bd - p.front)/p.T), 0, n-1)] + 1.4; if (c.y < h + 1.5) minY = Math.max(minY, h); } }
  }
  if (c.y < minY) c.y = minY;
}
function resize(){ const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); persp.aspect = w/h;
  // in a seat on a tall phone screen, widen the view so it takes in as much from side to side as a wide screen would
  persp.fov = look && w < h*1.4 ? Math.min(95, 2*Math.atan(Math.tan(21*Math.PI/180)*1.4*h/w)*180/Math.PI) : 42; persp.updateProjectionMatrix(); invalidate();
  if (camera === ortho){ const hh = (ortho.top - ortho.bottom)/2; ortho.left = -hh*w/h; ortho.right = hh*w/h; ortho.updateProjectionMatrix(); } }
new ResizeObserver(resize).observe(view);
/* Phones draw moving frames at a lower sharpness to stay smooth, then redraw the still frame at the screen's own
   sharpness, so the crowd, trusses and lettering come out crisp once the camera stops. */
const FAST_PR = renderer.getPixelRatio(), SHARP_PR = LIGHT ? Math.min(2.5, window.devicePixelRatio || 1) : FAST_PR;
const sharpen = on => { const pr = on ? SHARP_PR : FAST_PR; if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr); };
/* The frame loop stops altogether once nothing has moved for half a second, so a stadium left on screen uses no power.
   Anything that changes the view (a touch, a key, a camera move or a rebuild) wakes it again. */
var awake = false, idle = 0, settleTimer = 0;
/* Where the camera was last drawn from: the controls can report a "change" every frame while held at a distance limit
   (as in the pitchside view) without the view moving at all, so only a real shift counts as a move. */
const lastCamP = new THREE.Vector3(), lastCamT = new THREE.Vector3();
/* A moment after the last ordinary frame, if nothing has moved since, draw it once more at the
   screen's full sharpness. A timer rather than counting frames, since some browsers stop sending frames once the
   picture stops changing. */
/* Finish any camera glide at once (for automated checks and screenshots, where frames come slowly). */
function settleNow(){
  if (anim){ camera.position.copy(anim.p); controls.target.copy(anim.t); anim = null; applyLimits(); }
  const d = controls.enableDamping; controls.enableDamping = false; controls.update(); controls.enableDamping = d; redraw();
}
function settleSharp(){ clearTimeout(settleTimer); settleTimer = setTimeout(() => { if (SHARP_PR !== FAST_PR && !anim && !fly && !controls.autoRotate) requestAnimationFrame(() => { if (!anim && !dirty){ sharpen(true); renderer.render(scene, camera); idle = 31; } }); }, 300); } // the still frame is the last: sleep straight after it
/* The nearest thing the camera draws. From well outside the ground it can be metres off, which leaves the 3D view far better at
   telling close surfaces apart a long way away (a window from the wall it's in), so walls don't come out in specks and stripes. */
scene.onBeforeRender = (r, s, c) => { if (c !== persp || !LAST) return; const p = c.position, b = LAST.bounds, out = Math.max(b[0] - p.x, p.x - b[1], b[2] - p.z, p.z - b[3], p.y - LAST.maxH);
  const n = Math.max(.2, Math.min(4, out*.08, (p.y - 12)*.3)); if (Math.abs(n - c.near) > c.near*.1){ c.near = n; c.updateProjectionMatrix(); } };
/* Things that move on their own for a while (a Mexican wave). Each is called every frame until it returns false. */
var TICKERS = new Set(); // var: invalidate() can call wake() before this line has run
function wake(){ idle = 0; if (!awake){ awake = true; requestAnimationFrame(loop); } if (SPECTACLE && !SPECTACLE.ticking) spectacleWake(); }
function loop(now){
  if (fly){ const k = Math.min(1, (now - fly.start)/fly.dur), q = flyPose(k); // the kick-off flyover: the camera is flown, not orbited
    camera.position.copy(q.p); controls.target.copy(q.t); camera.lookAt(q.t); sharpen(false); renderer.render(scene, camera); recFrame(); idle = 0;
    if (k > .86 && !fly.titled){ fly.titled = true; flyTitle(true); }
    if (k >= 1){ const f = fly; fly = null; goCam("pitch", true); flyDone(f, true); }
    requestAnimationFrame(loop); return; }
  if (anim){ const k = Math.min(1, (now - anim.start)/850), e = 1 - Math.pow(1-k, 3);
    camera.position.lerpVectors(anim.p0, anim.p, e); controls.target.lerpVectors(anim.t0, anim.t, e);
    if (k===1){ anim = null; applyLimits(); } }
  const moved = controls.update() && (camera.position.distanceToSquared(lastCamP) > 1e-6 || controls.target.distanceToSquared(lastCamT) > 1e-6); constrain();
  lastCamP.copy(camera.position); lastCamT.copy(controls.target);
  let ticked = false; for (const f of TICKERS){ ticked = true; if (!f(now)) TICKERS.delete(f); }
  if (moved || anim || ticked || dirty > 0){ sharpen(false); renderer.render(scene, camera); recFrame(); sideHints(); plotDots(); if (dirty > 0) dirty--; idle = 0; settleSharp(); }
  else idle++;
  if (idle > 30 && !controls.autoRotate && !document.hidden){ awake = false; return; }
  requestAnimationFrame(loop);
}
for (const ev of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) addEventListener(ev, wake, {passive:true, capture:true});
function applyTheme(fromMood){
  if (S && S.night && fromMood !== true){ applyMood(); return; }
  if (S && S.scenery !== "model"){ realScenery(false); invalidate(); return; }
  plainScenery();
  const cs = getComputedStyle(document.documentElement);
  scene.background = new THREE.Color(cs.getPropertyValue("--scene").trim() || "#dde5de");
  groundMat.color.set(cs.getPropertyValue("--ground").trim() || "#c3cbc0");
  plazaMat.color.set(cs.getPropertyValue("--plaza").trim() || "#d4d8d1");
  invalidate();
}
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});

/* ================= undo / redo ================= */
const hist = [], HMAX = 120; let hIdx = -1, hLast = 0, restoring = false;
/* The saved design that's open now (by when it was saved), so changes can be saved back over it. Each undo step remembers
   which one was open, so undoing back past opening it forgets it again. Opening anything else forgets it too. */
const histSave = []; let openSave = (() => { try { return +localStorage.getItem("groundworks-open-save") || null; } catch(e) { return null; } })();
function setOpenSave(at, newStep){ openSave = at || null; if (hIdx >= 0 && !newStep) histSave[hIdx] = openSave; // (a design being opened gets its own new undo step)
  try { if (openSave) localStorage.setItem("groundworks-open-save", String(openSave)); else localStorage.removeItem("groundworks-open-save"); } catch(e) {} }
function record(coalesce){
  if (restoring) return;
  const s = JSON.stringify(S); if (hist[hIdx] === s) return;
  const now = performance.now();
  if (coalesce && hIdx === hist.length - 1 && hIdx > 0 && now - hLast < 700){ hist[hIdx] = s; histSave[hIdx] = openSave; }
  else { hist.splice(hIdx + 1); histSave.splice(hIdx + 1); hist.push(s); histSave.push(openSave); if (hist.length > HMAX){ hist.shift(); histSave.shift(); } hIdx = hist.length - 1; }
  hLast = now; syncHistBtns();
}
function restore(i){
  if (i < 0 || i >= hist.length) return;
  hIdx = i; restoring = true; quiet = true; S = JSON.parse(hist[i]); if (emptyBowl()) tab = "N"; setSeatColours(); renderEditor(); renderViews(); changed(false, true); restoring = false; syncHistBtns();
  setOpenSave(histSave[i]); if (typeof renderSaves === "function") renderSaves();
}
function syncHistBtns(){ document.getElementById("undoBtn").disabled = hIdx <= 0; document.getElementById("redoBtn").disabled = hIdx >= hist.length - 1; }
document.getElementById("undoBtn").addEventListener("click", () => restore(hIdx - 1));
document.getElementById("redoBtn").addEventListener("click", () => restore(hIdx + 1));
document.addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || e.target.matches("input[type=text], input[type=number], textarea")) return;
  if (e.key.toLowerCase() === "z"){ e.preventDefault(); restore(e.shiftKey ? hIdx + 1 : hIdx - 1); }
  if (e.key.toLowerCase() === "y"){ e.preventDefault(); restore(hIdx + 1); }
});
function save(coalesce){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} record(coalesce); }

