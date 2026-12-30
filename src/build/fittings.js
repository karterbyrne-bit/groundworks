/* ================= floodlights and screens ================= */
const FLOODS = {none:"No floodlights", masts:"Corner masts", pylons:"Lattice pylons in the corners", roof:"Along the roof edges"};
/* Where the four floodlight masts (or pylons) stand: on the line of the pitch's diagonal at each corner, in the open
   corner just past the corner of the play when the corner is open, or just behind the stands there (8 m out) when it's
   built up; round a round ground, a third of the way round from each end, just behind the stands. As [x, z, sx, sz, h]:
   sx and sz say which corner, and h is how tall they all are: high enough that the lamps are 25 degrees up from the centre
   spot (the usual rule for lighting a match) and well clear of the stands' roofs (top). */
function floodMastSpots(F, sext, outline, top, anchors){
  const roundish = F.r >= Math.min(F.W, F.H)/2 - 1, a = Math.PI/6, out = [], off = S.arch && S.arch.ramps ? 30 : 8; // (beyond the spiral ramp at that corner, when there is one)
  for (const sx of [-1,1]) for (const sz of [-1,1]){
    const th = roundish ? Math.atan2(sz*Math.sin(a), sx*Math.cos(a)) : Math.atan2(sz*F.H, sx*F.W), r0 = roundish ? 0 : Math.hypot(F.W, F.H)/2 + 12;
    let rb = 0; for (const p of outline){ let da = Math.abs(Math.atan2(p[1], p[0]) - th); if (da > Math.PI) da = 2*Math.PI - da; if (da < (roundish ? .06 : .2)) rb = Math.max(rb, Math.hypot(p[0], p[1])); }
    let r = rb ? Math.max(r0, rb + off) : r0 || Math.hypot(sext[0], sext[1]) + off; const room = floodMode() === "pylons" ? 6 : 3; // clear of the stand by this much
    while (r < 400 && inAStand(anchors, Math.cos(th)*r, Math.sin(th)*r, room)) r++; // a stand running on past the pitch can reach this far round: further out, until it's clear
    out.push([Math.cos(th)*r, Math.sin(th)*r, sx, sz]); }
  const h = Math.max(30, (top || 0) + 12, ...out.map(p => .47*Math.hypot(p[0], p[1]))); out.forEach(p => p.push(h));
  return out;
}
/* Whether a spot on the ground is in, or within `room` metres of, any stand: slice by slice, from its front row to its back wall. */
function inAStand(anchors, x, z, room){
  const near = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0])*dx + (z - a[1])*dz)/(dx*dx + dz*dz || 1))); return Math.hypot(a[0] + dx*t - x, a[1] + dz*t - z) < room; };
  return anchors.some(g => g.info.some((p, i) => { const j = (i + 1) % g.m, q = g.info[j]; if (!p || !q || (!j && !g.closed)) return false;
    const c = [g.pt(i, p.front), g.pt(j, q.front), g.pt(j, q.back), g.pt(i, p.back)]; return inPoly([x, z], c) || c.some((a, k) => near(a, c[(k + 1) % 4])); }));
}
function floodMode(){ if (S.floodlights) return S.floodlights; if (!S.lights) return "none"; return S.arch && S.arch.pylons ? "pylons" : "masts"; }
const SCREEN_AT = {N:"Main stand", S:"Opposite stand", E:"East end", W:"West end", NE:"Main / East corner", SE:"East / Opposite corner", SW:"Opposite / West corner", NW:"West / Main corner", centre:"Hanging over the centre"};
const SCREEN_MOUNTS = {gap:"Between the back row and the roof", roof:"Hung from the roof's front edge", top:"On top of the roof or stand", back:"On legs behind the stand", ribbon:"LED ribbon along the tier fronts"};
/* The screens in use: the saved list, or (for older designs) the old east-end screen and the arena's centre-hung one. */
function screenList(closedAt){
  if (Array.isArray(S.screens)) return S.screens;
  const out = []; if (closedAt) out.push({at:"centre", mount:"gap", size:10, pos:0}); if (S.scoreboard) out.push({at:"E", mount:"back", size:20, pos:0}); return out;
}
const dirOf = at => { if (SIDE_DIR[at]) return SIDE_DIR[at]; const a = SIDE_DIR[at[0]], b = SIDE_DIR[at[1]], x = a[0]+b[0], z = a[1]+b[1], l = Math.hypot(x,z) || 1; return [x/l, z/l]; };
function planScreens(F, anchors, closedAt, outerTop, set, issue){
  const plans = [];
  screenList(closedAt).forEach((sc, idx) => {
    const w = Math.max(3, Math.min(60, sc.size || 16)), label = `Screen ${idx+1} (${(SCREEN_AT[sc.at] || "").toLowerCase()})`, key = "screen:" + idx;
    if (sc.at === "centre"){
      const sz = Math.min(w, Math.max(3, Math.min(F.W, F.H)*0.6)), y = closedAt ? Math.max(focusY + 8, closedAt - sz*0.6 - 2) : Math.max(focusY + 12, outerTop*0.75);
      plans.push({kind:"cube", x:0, y, z:0, w:sz, h:sz*0.56, cable: closedAt ? closedAt + 2 : null, idx});
      if (!closedAt) issue(`${label} hangs over the play with no closed roof to hang it from. It's drawn on cables, but a real one would need a roof or a gantry.`, key, "geo", {fix:null, who:label, card:"screen-cable"});
      return;
    }
    const dir = dirOf(sc.at), perp = [-dir[1], dir[0]], corner = sc.at.length === 2;
    let cands = [];
    for (const g of anchors) for (let i=0;i<g.m;i++){ if (!g.info[i]) continue;
      const vl = Math.hypot(g.v[i][0], g.v[i][1]) || 1, dot = (g.v[i][0]*dir[0] + g.v[i][1]*dir[1])/vl; if (dot < (corner ? 0.95 : 0.9)) continue;
      const fp = g.pt(i, g.info[i].front);
      cands.push({g, i, lat: fp[0]*perp[0] + fp[1]*perp[1], own: g.key === sc.at}); }
    if (cands.some(c => c.own)) cands = cands.filter(c => c.own);
    if (!cands.length && sc.mount === "ribbon"){ issue(`${label}: there's no stand there to run an LED ribbon along, so it isn't drawn. Pick a stand, or another way to mount it.`, key, "geo", {fix:null, who:label, card:"screen-none"}); return; }
    if (!cands.length){ // nothing built there: stand it on legs in the open
      const r = corner ? Math.hypot(F.W/2, F.H/2) + set + 8 : (dir[0] ? F.W/2 : F.H/2) + set + 6;
      const x = dir[0]*r + perp[0]*(sc.pos||0)/100*(dir[0] ? F.H/2 : F.W/2), z = dir[1]*r + perp[1]*(sc.pos||0)/100*(dir[0] ? F.H/2 : F.W/2);
      plans.push({kind:"board", x, y:6 + w*0.21, z, w, h:w*0.42, n:[-dir[0], -dir[1]], legs:6, idx});
      issue(`${label}: there's no stand there, so it stands on legs in the open.`, key, "geo", {fix:null, who:label, card:"screen-legs"}); return;
    }
    const lo = Math.min(...cands.map(c => c.lat)), hi = Math.max(...cands.map(c => c.lat)), target = (lo + hi)/2 + (sc.pos || 0)/100*(hi - lo)/2;
    const c = cands.reduce((a,b) => Math.abs(b.lat - target) < Math.abs(a.lat - target) ? b : a), g = c.g, i = c.i, x = g.info[i], R = g.RR ? g.RR[i] : null;
    const vl = Math.hypot(g.v[i][0], g.v[i][1]) || 1, n = [-g.v[i][0]/vl, -g.v[i][1]/vl];
    const P = d => g.pt(i, d);
    const lay2 = layoutOf(), cfgRef = sc.at in S.stands && (lay2 === "stands" || lay2 === "hybrid") ? S.stands[sc.at] : (g.key === "B" ? S.bowl : null);
    const gRoof = underGroundRoof(g.key), roofRef = gRoof ? S.groundRoof : cfgRef && cfgRef.roof;
    let h = w*0.42, mount = sc.mount || "gap";
    if (mount === "ribbon"){ // aim the camera at the front of the tiers, halfway along
      const pr = (g.profs[i] || []).slice(g.drawFrom).filter(q => q && !q.ghost && nRows(q) >= 1), top = pr[pr.length - 1], f = pr.length ? pr[0].front : x.front;
      const q = P(f); plans.push({kind:"ribbon", g, idx, x:q[0], y: top && top.stacked ? top.hF : 3, z:q[1]}); return; }
    if ((mount === "gap" || mount === "roof") && !R){
      issue(`${label}: there's no roof over that part of the stand to hang it from, so it sits on top of the back row instead.`, key, "geo", {who:label, card:"screen-top", fix: cfgRef && !gRoof ? {label:"Give that stand a roof", run:() => { cfgRef.roof.shape = "slope"; return true; }} : null}); mount = "top"; }
    if (mount === "gap"){
      const d = x.back - 0.6, f = Math.max(0, Math.min(1, (d - R.inner)/Math.max(.1, R.outer - R.inner))), ceil = R.y(f) - 0.5, floorY = x.top + 0.2, avail = ceil - floorY;
      if (avail < h){
        const need = h - avail;
        if (avail < 2.5 || need > 0.5) issue(`${label} needs ${h.toFixed(1)} m between the back row and the roof but there's only ${Math.max(0, avail).toFixed(1)} m, so it's squashed. Raise that roof to fit it properly.`, key, "geo",
          {who:label, card:"screen-squash", fix: roofRef ? {label:`Raise the roof ${need.toFixed(1)} m`, run:() => { roofRef.lift = (roofRef.lift || 0) + need + 0.2; return true; }} : null});
        h = Math.max(1.2, avail); }
      const p = P(d); plans.push({kind:"board", x:p[0], y:floorY + h/2, z:p[1], w, h, n, hang: ceil, idx});
    } else if (mount === "roof"){
      const d = R.inner + 1.2, top = R.y(0) - 0.6, bottom = top - h, below = heightAt(x.prof, d) + 2.6;
      if (bottom < below) issue(`${label} hangs down into the fans below the roof edge. Raise the roof or use a smaller screen.`, key, "geo",
        {who:label, card:"screen-low", fix: roofRef ? {label:`Raise the roof ${(below - bottom).toFixed(1)} m`, run:() => { roofRef.lift = (roofRef.lift || 0) + (below - bottom) + 0.2; return true; }} : null});
      const p = P(d); plans.push({kind:"board", x:p[0], y:top - h/2, z:p[1], w, h, n, hang: top + 0.6, idx});
    } else if (mount === "top"){
      const d = R ? (R.inner + R.outer)/2 : x.back - 1, base = (R ? Math.max(R.y(0), R.y(1)) : x.top) + 1, p = P(d);
      plans.push({kind:"board", x:p[0], y:base + 1.5 + h/2, z:p[1], w, h, n, legs: base, idx});
    } else {
      const d = (R ? R.outer : x.back) + 3, base = (R ? Math.max(R.y(0), R.y(1)) : x.top) + 2, p = P(d);
      plans.push({kind:"board", x:p[0], y:base + h/2, z:p[1], w, h, n, legs:0, legTop: base, idx});
    }
  });
  return plans;
}
const boardTex = {};
function scoreboardTexture(){
  const club = clubOf()[0], k = club + S.sport; if (boardTex[k]) return boardTex[k];
  const c = document.createElement("canvas"); c.width = 512; c.height = 216; const g = c.getContext("2d");
  g.fillStyle = "#06090d"; g.fillRect(0,0,512,216); g.fillStyle = club; g.fillRect(0,0,512,26); g.fillRect(0,190,512,26);
  g.fillStyle = shine(club) > .6 ? "#1b2329" : "#ffffff"; g.font = "bold 18px sans-serif"; g.textAlign = "center"; g.fillText("STADIO", 256, 20); g.fillStyle = "#ffffff";
  g.font = "bold 74px sans-serif"; g.fillText("2 – 1", 256, 128);
  g.font = "bold 30px sans-serif"; g.fillText("HOME", 96, 120); g.fillText("AWAY", 416, 120);
  g.fillStyle = "#ffd65a"; g.font = "bold 26px monospace"; g.fillText("63:12", 256, 172);
  const t = canvasTex(c); t.keep = true; return (boardTex[k] = t);
}
/* ================= sponsors =================
   Advertising boards round the pitch and LED ribbons along the tier fronts show the sponsors' names, each on a panel in
   its own colours, glowing a little (more at night). The stadium can carry a sponsor's name too (naming rights). */
const boardSetOf = () => Object.assign({end:5, side:4, height:0.9}, S.boardSet || {}); // how far the pitch-side boards sit from the play, and how tall
const DEFAULT_SPONSORS = ["STADIO", "KESTREL BANK", "NORTHLINE RAIL", "BLUEPEAK", "ORBIT FM", "HARBOUR ALES"];
const sponsorsOf = () => Object.assign({names:DEFAULT_SPONSORS.slice(), title:"", titleColour:"#ffffff", onStand:true}, S.sponsors || {});
const AD_PANEL = 7, AD_COLOURS = [["#0b2a5b","#ffffff"],["#ffd23f","#111111"],["#c8102e","#ffffff"],["#111111","#7cf0c8"],["#f4f4f0","#0b2a5b"],["#1f7a3a","#ffffff"],["#5a2ca0","#ffd23f"],["#ff6a13","#ffffff"]];
const adMats = {}, ADS_USED = new Set();
function adMaterial(){
  const names = sponsorsOf().names.map(n => String(n).trim().toUpperCase().slice(0, 24)).filter(Boolean).slice(0, 8), list = names.length ? names : ["YOUR AD HERE"];
  const key = list.join("|"); ADS_USED.add(key); if (adMats[key]) return adMats[key];
  const font = "700 44px 'Inter Display', 'Arial', sans-serif", W = 512, H = 72, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = W*list.length; c.height = H;
  list.forEach((name, i) => { let h = 0; for (const ch of name) h = (h*31 + ch.charCodeAt(0)) >>> 0; const [bg, fg] = AD_COLOURS[(h + i) % AD_COLOURS.length];
    g.fillStyle = bg; g.fillRect(i*W, 0, W, H); g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    const tw = g.measureText(name).width, s2 = Math.min(1, (W - 40)/tw); g.save(); g.translate(i*W + W/2, H/2 + 2); g.scale(s2, 1); g.fillText(name, 0, 0); g.restore(); });
  const cache = !document.fonts || document.fonts.check(font), t = canvasTex(c);
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(1/(AD_PANEL*list.length), 1); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.keep = cache;
  const m = new THREE.MeshStandardMaterial({map:t, emissive:0xffffff, emissiveMap:t, roughness:.45, side:THREE.FrontSide}); m.keep = cache;
  if (cache) adMats[key] = m;
  return m;
}
/* One run of adverts: quads {a, b, h, view} in order along the run, where view is a point the readers are looking from,
   so the names read the right way round from there. */
/* Banners hung over the tier fronts in the home end: long cloth panels in the club's two colours, carrying the fans' own
   words (or the home end's name), read from across the ground. */
function bannerMaterial(){
  const HE = homeEndOf(), texts = String(HE.texts || "").split(",").map(t => t.trim().toUpperCase().slice(0, 24)).filter(Boolean);
  const list = texts.length ? texts : [HE.name || "HOME END", (sponsorsOf().title || "OUR GROUND").toUpperCase(), "TOGETHER", "SINCE 1888"];
  const [a, b] = clubOf(), key = "B|" + list.join("|") + a + b; ADS_USED.add(key); if (adMats[key]) return adMats[key];
  const font = "700 44px 'Inter Display', 'Arial', sans-serif", W = 640, H = 120, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = W*list.length; c.height = H;
  list.forEach((t, i) => { const bg = i % 2 ? b : a, fg = i % 2 ? a : b; g.fillStyle = bg; g.fillRect(i*W, 0, W, H); g.fillStyle = fg; g.fillRect(i*W, 8, W, 6); g.fillRect(i*W, H - 14, W, 6);
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; const tw = g.measureText(t).width, sx = Math.min(1, (W - 50)/tw);
    g.save(); g.translate(i*W + W/2, H/2 + 2); g.scale(sx, 1); g.fillText(t, 0, 0); g.restore(); });
  const cache = !document.fonts || document.fonts.check(font), t = canvasTex(c);
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(1/(9*list.length), 1); t.keep = cache;
  const m = new THREE.MeshStandardMaterial({map:t, roughness:.9, side:THREE.FrontSide}); m.keep = cache; if (cache) adMats[key] = m; return m;
}
function adStrip(quads, matIn){
  const pos = [], uv = []; let acc = 0;
  for (const q of quads){
    const dx = q.b[0] - q.a[0], dz = q.b[2] - q.a[2], len = Math.hypot(dx, dz); if (len < 1e-3) continue;
    const vx = q.view[0] - (q.a[0] + q.b[0])/2, vz = q.view[1] - (q.a[2] + q.b[2])/2, sg = dx*vz - dz*vx >= 0 ? 1 : -1; // left to right for the reader
    const u0 = acc*sg, u1 = (acc + len)*sg; acc += len;
    const A = q.a, B = q.b, C = [B[0], B[1] + q.h, B[2]], D = [A[0], A[1] + q.h, A[2]];
    // wind each face towards its readers, so it can be drawn one-sided and never shows mirrored or fights the board's back
    const nx = -(dz), nz = dx, toward = nx*vx + nz*vz > 0;
    if (toward){ pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(u0,0, u1,0, u1,1, u0,0, u1,1, u0,1); }
    else { pos.push(...A, ...C, ...B, ...A, ...D, ...C); uv.push(u0,0, u1,1, u1,0, u0,0, u0,1, u1,1); }
  }
  if (!pos.length) return;
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const mat = matIn || adMaterial(); if (!matIn) mat.emissiveIntensity = S.night ? 1.1 : .4;
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.userData.stadium = true; mesh.userData.ads = true; group.add(mesh);
}
/* ================= players' tunnel and dugouts =================
   The tunnel comes out of the front of a stand: its front rows are taken out, leaving a walled pit with the dark tunnel
   mouth at the back, and an optional extending tunnel reaching onto the pitch. Dugouts sit either side of halfway:
   perspex shelters by the touchline, sunk into the front rows, or simply padded seats in the front rows. */
const TUNNEL = {on:false, at:"N", pos:0, width:4, extend:true, colour:""};
const DUGOUTS = {on:false, at:"N", style:"bubble", length:10, gap:5, colour:""};
const DUGOUT_STYLES = {bubble:"Perspex shelters by the touchline", sunk:"Sunk into the front of the stand", seats:"Padded seats in the front rows"};
const tunnelOf = () => Object.assign({}, TUNNEL, S.tunnel || {});
const dugoutsOf = () => Object.assign({}, DUGOUTS, S.dugouts || {});
/* Emergency vehicle access: a way onto the pitch for an ambulance or fire engine, through a stand (its lower rows taken
   out for a 4.5 m high opening) at any point along it. */
const VEHICLE = {on:false, at:"W", pos:22, width:4.5}; // towards a corner, clear of the goal
const vehicleOf = () => Object.assign({}, VEHICLE, S.vehicle || {});
/* Wheelchair spaces: level platforms, each space with a companion seat beside it, spread round every stand. */
const ACCESS = {on:false, at:"back", per:2, length:9, arrange:"spread"};
const ACCESS_AT = {front:"Front of the lower tier", middle:"Middle of the lower tier, by an entrance", back:"Back of the lower tier", upper:"Front of the top tier",
  upperBack:"Back of the top tier", spread:"Spread over several levels (lower tier front and back, top tier front)"};
const ACCESS_ARRANGE = {spread:"Spread evenly along the stand", middle:"Grouped together in the middle", ends:"Towards each end", left:"Grouped at the left-hand end", right:"Grouped at the right-hand end"};
/* A stand's own wheelchair platforms: anything it doesn't set comes from the ground-wide settings. */
const standAccessOf = cfg => { const A = accessOf(), own = (cfg && cfg.access) || {}, n = own.count != null ? own.count : cfg && cfg.accessCount != null ? cfg.accessCount : A.per;
  return Object.assign({}, A, {per: Math.max(0, Math.round(n))}, own.at ? {at:own.at} : {}, own.length ? {length:own.length} : {}, own.arrange ? {arrange:own.arrange} : {}); };
const accessOf = () => Object.assign({}, ACCESS, S.access || {});
/* How many wheelchair spaces guidance asks for, by capacity (after the UK Accessible Stadia guide's table for new grounds). */
const wheelchairNeed = cap => cap <= 0 ? 0 : cap < 10000 ? Math.max(6, Math.ceil(cap/100)) : cap < 20000 ? 100 + Math.ceil((cap - 10000)*5/1000)
  : cap < 40000 ? 150 + Math.ceil((cap - 20000)*3/1000) : 210 + Math.ceil((cap - 40000)*2/1000);
/* How fans get into a tier's seats: from the middle (exit tunnels, or vomitories, partway up), from the back, or from the
   front. Auto keeps the old behaviour: a deep tier at ground level from the middle, everything else from the back. */
const ENTRY = {auto:"Automatic", middle:"From the middle (exit tunnels partway up)", back:"From the back", front:"From the front"};
const hasDugouts = () => S.sport === "football" || S.sport === "rugby" || (S.sport === "custom" && ["wrestleball", "plain"].includes(S.custom.kind));
/* One screen-face material per club colour, kept between rebuilds rather than made afresh every change. */
const faceMats = {};
function screenFace(){
  const k = clubOf()[0] + S.sport, m = faceMats[k] || (faceMats[k] = new THREE.MeshStandardMaterial({map:scoreboardTexture(), emissive:0xffffff, emissiveMap:scoreboardTexture(), roughness:.4}));
  m.keep = true; m.emissiveIntensity = S.night ? 1 : .55; return m;
}
function drawScreens(plans, bf, anchors){
  if (!plans.length) return;
  const face = screenFace();
  for (const p of plans){
    if (p.kind === "ribbon"){ // LED boards along every tier front of that stand
      const g = p.g, rows = {}; // the sponsors' adverts run along each tier front, read from across the ground
      for (let i=0;i<g.m - (g.closed ? 0 : 1);i++){ const j = (i+1)%g.m, A0 = g.profs[i], B0 = g.profs[j];
        for (let k=g.drawFrom;k<Math.min(A0.length, B0.length);k++){ const a = A0[k], c = B0[k]; if (!a || !c || a.ghost || c.ghost || nRows(a) < 1 || nRows(c) < 1) continue;
          const ya = a.stacked ? a.hF - 1.4 : 0.15, yc = c.stacked ? c.hF - 1.4 : 0.15, hh = a.stacked ? 1.1 : 0.85;
          const pa = g.pt(i, a.front - .06), pc = g.pt(j, c.front - .06);
          (rows[k] = rows[k] || []).push({a:[pa[0],ya,pa[1]], b:[pc[0],yc,pc[1]], h:hh, view:[0, 0]}); } }
      for (const k in rows) adStrip(rows[k]);
      continue; }
    if (p.kind === "cube"){
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.w*0.8), [face, face, M.screen, M.screen, face, face]); m.position.set(p.x, p.y, p.z); m.userData.stadium = true; group.add(m);
      const top = p.cable || p.y + 30; for (const [sx,sz] of [[1,1],[-1,1],[1,-1],[-1,-1]]){ const x = sx*p.w*0.35, z = sz*p.w*0.3;
        quad(bf("cable"), [x-.05, p.y + p.h/2, z], [x+.05, p.y + p.h/2, z], [x+.05, top, z], [x-.05, top, z]); }
      continue; }
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, 0.6), [M.screen, M.screen, M.screen, M.screen, face, M.screen]);
    m.position.set(p.x, p.y, p.z); m.lookAt(p.x + p.n[0], p.y, p.z + p.n[1]); m.castShadow = true; m.userData.stadium = true; group.add(m);
    const tg = [-p.n[1], p.n[0]], ends = [-p.w*0.35, p.w*0.35].map(s2 => [p.x + tg[0]*s2 - p.n[0]*.5, p.z + tg[1]*s2 - p.n[1]*.5]);
    if (p.hang != null && p.hang > p.y + p.h/2) for (const e of ends) post(bf("steel"), e[0], e[1], p.y + p.h/2, p.hang, .15);
    if (p.legs != null) for (const e of ends) post(bf("steel"), e[0], e[1], p.legs, p.legTop != null ? p.legTop : p.y - p.h/2, .6);
  }
}
/* Executive boxes, like the row along the back of Filbert Street's main stand: the front rows of the tier are open
   seats outside the boxes, behind a glass rail; the rows behind them are inside the boxes, glazed from their floor to
   a ceiling a little above the back row, with a dark band over the glass and a wall between one box and the next every
   few metres. A single row is all inside. Drawn one stretch of the tier at a time (u0, u1: how far along the stand). */
const BOX_WIDTH = 4.5;
function execBoxes(buf, V, i, j1, p0, p1, n0, n1, u0, u1){
  const out = n => n >= 2 ? Math.floor(n/2) : 0, s0 = out(n0), s1 = out(n1); // how many rows sit outside
  const g0 = p0.front + s0*p0.T, g1 = p1.front + s1*p1.T, f0 = p0.hs[s0], f1 = p1.hs[s1]; // where the glass stands, and its floor
  const top0 = p0.hs[n0 - 1] + 2.6, top1 = p1.hs[n1 - 1] + 2.6;
  if (s0 || s1) quad(buf("glass"), V(i, p0.front, p0.hF), V(j1, p1.front, p1.hF), V(j1, p1.front, p1.hF + 1.1), V(i, p0.front, p0.hF + 1.1)); // the rail in front of the open seats
  quad(buf("glass"), V(i, g0, f0), V(j1, g1, f1), V(j1, g1, top1), V(i, g0, top0));
  quad(buf("dark"), V(i, g0 - .05, top0), V(j1, g1 - .05, top1), V(j1, g1 - .05, top1 + .7), V(i, g0 - .05, top0 + .7)); // the band over the glass
  quad(buf("concrete"), V(i, g0, top0 + .7), V(j1, g1, top1 + .7), V(j1, p1.back, top1 + .7), V(i, p0.back, top0 + .7)); // the ceiling
  if (Math.floor(u0/BOX_WIDTH) !== Math.floor(u1/BOX_WIDTH)){ // a wall between two boxes, with a mullion at the front
    quad(buf("riser"), V(i, g0 + .05, f0), V(i, p0.back, p0.hs[n0 - 1]), V(i, p0.back, top0), V(i, g0 + .05, top0));
    bar(buf("steel"), V(i, g0 - .03, f0), V(i, g0 - .03, top0), .14); }
}
/* The emergency vehicle way carries on through the stand and out of its outside wall (or, under a bank, out of a
   concrete portal at the bank's foot), with a road in from outside, so an ambulance can actually get in. w: the way's
   ends along the stand (s0, s1), its middle (c), its height (top) and Q(s, d, y), a point d out from the front. */
function vehicleWayOut(buf, w, info, RRout, roofOn, profs, under, cum){
  const {Q, s0, s1, c, top} = w; let k = 0; while (k < cum.length - 1 && cum[k + 1] <= c) k++;
  const x = info[k]; if (!x) return; const ra = roofOn && RRout && RRout[k], wall = ra ? ra.outer : x.back, H = Math.min(top, 4.6), cb = buf("concrete");
  const bc = under === "bank" ? bankCrest(profs[k]) : null, foot = bc ? Math.max(wall, bc.foot) : wall; // (under a bank, out at its foot)
  quad(buf("road"), Q(s0, wall - .3, .04), Q(s1, wall - .3, .04), Q(s1, foot + 10, .04), Q(s0, foot + 10, .04)); // the road in from outside
  if (foot > wall + .5){ const dp = Math.max(wall, foot - 4); // a portal standing out of the bank's foot
    quad(cb, Q(s0 - .6, dp, H + .5), Q(s1 + .6, dp, H + .5), Q(s1 + .6, foot, H + .5), Q(s0 - .6, foot, H + .5));
    for (const e of [s0 - .6, s1 + .6]) quad(cb, Q(e, dp, 0), Q(e, foot, 0), Q(e, foot, H + .5), Q(e, dp, H + .5));
    quad(cb, Q(s0 - .6, foot, H), Q(s1 + .6, foot, H), Q(s1 + .6, foot, H + .5), Q(s0 - .6, foot, H + .5)); }
  quad(buf("void"), Q(s0, foot + .18, .04), Q(s1, foot + .18, .04), Q(s1, foot + .18, H), Q(s0, foot + .18, H)); // the opening (in front of any gate the wall has there)
  for (const e of [s0, s1]) for (let y=0;y<H - .2;y+=.8) quad(buf("barrier"), Q(e, foot + .2, y), Q(e + (e === s0 ? -.3 : .3), foot + .2, y), Q(e + (e === s0 ? -.3 : .3), foot + .2, y + .4), Q(e, foot + .2, y + .4)); // hazard stripes up each side
  const g = Q(c, foot + .22, H + .25); post(buf("emerg"), g[0], g[2], H + .1, H + .45, .7);
}
/* The stand being edited, picked out in bright amber: a line round its front, its back and its ends, just above the
   seats, so on a small screen you can see at a glance which stand the controls are changing. */
function outlineStand(buf, m, info, pt, closed){
  const b = buf("picked"), P = (i, d, y) => { const q = pt(i, d); return [q[0], y, q[1]]; }, live = []; for (let i=0;i<m;i++) if (info[i]) live.push(i); if (!live.length) return;
  for (let n=0;n<live.length;n++){ const i = live[n], j = live[n+1] != null ? live[n+1] : (closed ? live[0] : null); if (j == null || (!closed && j !== i + 1)) continue;
    const a = info[i], c = info[j]; bar(b, P(i, a.front - .3, 1.4), P(j, c.front - .3, 1.4), .55); bar(b, P(i, a.back + .3, a.top + 1.2), P(j, c.back + .3, c.top + 1.2), .55); }
  if (!closed) for (const i of [live[0], live[live.length - 1]]){ const a = info[i]; bar(b, P(i, a.front - .3, 1.4), P(i, a.back + .3, a.top + 1.2), .55); }
}
/* What's behind and under a stand that has no building: a banked terrace's grassy earth bank sloping away from the
   back row to the ground, or a temporary stand's bare scaffold of steel tubes (an upright under every other row every
   2.5 m along, with rails and cross-braces along the back). */
/* Under a tier that overhangs the one below: a shaded concourse wall behind the covered back row, from that row up to the
   underside of the tier above, so you look into shadow there and not through to the pale inside of the stand's outer wall. */
function overhangBackWall(buf, V, i, j1, p0, p1, bk0, bk1, t0, t1){
  const at = (p, bk, t) => { const d = Math.min(p.lowerBack, bk) + .05; return [d, lerp(p.hF - 1.5, t - 1.5, Math.min(1, (d - p.front)/Math.max(.1, bk - p.front)))]; };
  if (bk0 < p0.lowerBack - .3 || bk1 < p1.lowerBack - .3) return; // it ends out over the seats below: they carry on behind it, in the open
  const [d0, y0] = at(p0, bk0, t0), [d1, y1] = at(p1, bk1, t1);
  if (y0 > p0.lowerBackH + .3 && y1 > p1.lowerBackH + .3) quad(buf("tierUnder"), V(i, d0, p0.lowerBackH), V(j1, d1, p1.lowerBackH), V(j1, d1, y1), V(i, d0, y0));
}
function standUnder(buf, V, i, j1, p0, p1, bk0, bk1, t0, t1, base, kind, u0, u1, grow, lim0 = Infinity, lim1 = Infinity, pr0, pr1){ // lim: how far out the plot lets the bank go; pr: each slice's tiers
  if (kind === "bank"){ const c0 = bankCrest(pr0 || [p0], lim0), c1 = bankCrest(pr1 || [p1], lim1), g0 = V(i, c0.foot, 0), g1 = V(j1, c1.foot, 0), b = buf("bank");
    if (c0.crest > bk0 + .1 || c1.crest > bk1 + .1) quad(b, V(i, bk0, t0 + .2), V(j1, bk1, t1 + .2), V(j1, c1.crest, t1 + .2), V(i, c0.crest, t0 + .2)); // level ground on top, under the stand above and a walk behind it
    quad(b, V(i, c0.crest, t0 + .2), V(j1, c1.crest, t1 + .2), V(j1, c1.foot, base(j1, c1.foot)), V(i, c0.foot, base(i, c0.foot)));
    grow(g0[0], g0[2]); grow(g1[0], g1[2]); return; }
  const sb = buf("steel");
  if (Math.floor(u0/2.5) !== Math.floor(u1/2.5)) for (let j=0;j<p0.hs.length;j+=2){ const d = p0.front + (j + .5)*p0.T; bar(sb, V(i, d, base(i, d)), V(i, d, p0.hs[j]), .1); }
  for (const f of [.33, .66]) bar(sb, V(i, bk0, t0*f), V(j1, bk1, t1*f), .08); // rails along the back
  bar(sb, V(i, bk0, base(i, bk0)), V(j1, bk1, Math.min(t0, t1)*.9), .07); bar(sb, V(i, bk0, t0 + 1.1), V(j1, bk1, t1 + 1.1), .07); // a brace, and the guard rail along the top
}
/* The ways into a banked terrace, matching how its fans get in: with exit tunnels partway up, each tunnel runs on
   through the bank to a concrete tunnel mouth standing out of its foot; coming in at the back, a flight of steps climbs the bank,
   with a handrail each side. across(w, d, y, side) is a point d out from the front, w to one side of the slice. */
function bankWay(buf, across, bk, hBack, kind, lim = Infinity, pr){ // bk, hBack: how far out the back of the terrace is, and how high its back row; lim: the plot's edge; pr: the slice's tiers
  const top = hBack + .2, c = pr ? bankCrest(pr, lim) : null, w = S.design.exitWidth/2; if (c) bk = c.crest; const foot = c ? c.foot : Math.max(bk + .4, Math.min(bk + 1 + (top - .2)*1.7, lim));
  const bankY = d => Math.max(0, top*(1 - (d - bk)/(foot - bk))), cb = buf("concrete");
  if (kind === "tunnel"){ const dp = Math.max(bk + .5, bk + (foot - bk)*(1 - 3/top)), H = 3; // a concrete tunnel mouth standing out of the bank's foot
    quad(cb, across(w + .6, dp, H, -1), across(w + .6, dp, H, 1), across(w + .6, foot, H, 1), across(w + .6, foot, H, -1));
    for (const side of [-1, 1]) quad(cb, across(w + .6, dp, 0, side), across(w + .6, foot, 0, side), across(w + .6, foot, H, side), across(w + .6, dp, H, side));
    quad(cb, across(w + .6, foot, 0, -1), across(w + .6, foot, 0, 1), across(w + .6, foot, H, 1), across(w + .6, foot, H, -1));
    quad(buf("void"), across(w, foot + .03, 0, -1), across(w, foot + .03, 0, 1), across(w, foot + .03, 2.4, 1), across(w, foot + .03, 2.4, -1));
    quad(cb, across(w, foot, .03, -1), across(w, foot, .03, 1), across(w, foot + 3, .03, 1), across(w, foot + 3, .03, -1)); return; }
  quad(cb, across(w, bk, top + .02, -1), across(w, bk, top + .02, 1), across(w, foot, .05, 1), across(w, foot, .05, -1)); // the flight up the bank
  const steps = Math.max(2, Math.round(top/.6));
  for (let q=1;q<steps;q++){ const d = lerp(foot, bk, q/steps), y = bankY(d) + .03; quad(buf("barrier"), across(w, d, y, -1), across(w, d, y, 1), across(w, d + .08, y, 1), across(w, d + .08, y, -1)); }
  for (const side of [-1, 1]) bar(buf("steel"), across(w, foot, 1, side), across(w, bk, top + 1, side), .06);
}
/* The end of a banked terrace: rather than stopping in a sheer wall, the earth falls away sideways from the end of
   every step to the ground, and (where nothing stands on top) rounds off to meet the bank behind. P3(d, y, w) is the
   point d out from the front, y up, and w past the end of the stand. */
function bankEnd(buf, P3, p, joinBack, crest){
  const b = buf("bank"), n = p.hs.length, T = p.T, run = h => 1 + h*1.7, h = j => p.hs[j] + .2;
  for (let j=0;j<n;j++){ const a = p.front + j*T, c = a + T;
    quad(b, P3(a, h(j), 0), P3(c, h(j), 0), P3(c, 0, run(h(j))), P3(a, 0, run(h(j))));
    if (j < n - 1) quad(b, P3(c, h(j), 0), P3(c, h(j+1), 0), P3(c, 0, run(h(j+1))), P3(c, 0, run(h(j)))); }
  const bk0 = p.front + n*T, bk = Math.max(bk0, crest || 0), t = h(n - 1), R = run(t), K = 4;
  if (bk > bk0 + .1) quad(b, P3(bk0, t, 0), P3(bk, t, 0), P3(bk, 0, R), P3(bk0, 0, R)); // the level top falls away sideways too
  else if (!joinBack) return;
  for (let k=0;k<K;k++){ const f0 = k/K*Math.PI/2, f1 = (k+1)/K*Math.PI/2; tri(b, P3(bk, t, 0), P3(bk + R*Math.cos(f0), 0, R*Math.sin(f0)), P3(bk + R*Math.cos(f1), 0, R*Math.sin(f1))); } // a quarter round between the end and the back
}
/* How high a banked terrace's earth is, d out from the front, at one slice (pr: its tiers, the banked one first): the
   steps' own height over the terrace, then the bank falling away behind it. A stand built over the terrace stands on it. */
function bankHeight(pr, d, lim = Infinity){
  const c = bankCrest(pr, lim); if (!c) return 0;
  return d <= c.crest ? c.top : Math.max(0, c.top*(1 - (d - c.crest)/(c.foot - c.crest)));
}
/* Where a bank's top ends and its foot is, at one slice: with a stand built on top, the earth stays level out past the
   back of it, leaving a 3 m walk behind, before it slopes away (rather than the stand's back wall standing halfway down
   the slope). bk: the back of the banked terrace; top: how high its earth is there. */
function bankCrest(pr, lim = Infinity){
  const live = pr.filter(q => q && !q.ghost && q.hs.length), p = live[0]; if (!p) return null;
  const n = p.hs.length, bk = p.front + n*p.T, top = p.hs[n - 1] + .2;
  const crest = Math.max(bk, Math.min(Math.max(bk, ...live.slice(1).map(q => q.back + 3)), lim - 1.5)), foot = Math.max(crest + .4, Math.min(crest + 1 + (top - .2)*1.7, lim));
  return {bk, top, crest, foot};
}
/* A stand's roof is never left floating at an open end: a glazed end screen closes the gap between the end of the
   stand's top tier (its seats, stepping up to the back row) and the underside of the roof, as real stands have. It never
   comes down below that top tier, so it doesn't cut across the seats of a tier below, or of a bowl carrying on round the corner. */
function roofEndScreens(RR, info, V, buf, key){
  const live = []; for (let i=0;i<RR.length;i++) if (RR[i] && info[i]) live.push(i); if (!live.length) return;
  const g = buf("glassClad"), K = CORNERS.some(c => cornerPlan(c).cut) ? 40 : 8;
  for (const [e, i] of [[0, live[0]], [1, live[live.length-1]]]){ if (e === 1 && live.length === 1) break; if (standJoinedAt(key, e)) continue; // where it joins its neighbour, the seats carry on: no screen
    const a = RR[i], x = info[i], tiers = (x.prof || []).filter(p => !p.ghost && nRows(p) >= 1); if (!tiers.length) continue;
    const tt = tiers[tiers.length-1], d0 = Math.max(a.inner, tt.front), sp = a.outer - d0; if (sp < 1) continue;
    const y = d => a.y((d - a.inner)/Math.max(1e-6, a.outer - a.inner)), seat = d => heightAt([tt], Math.min(d, tt.front + nRows(tt)*tt.T - 1e-3));
    const h = d => Math.min(y(d) - .2, seat(d));
    for (let k=0;k<K;k++){ const da = d0 + sp*k/K, db = d0 + sp*(k+1)/K; quad(g, V(i,da,h(da)), V(i,db,h(db)), V(i,db,y(db) - .2), V(i,da,y(da) - .2)); } }
}
/* The way out between two stands that both run on past the pitch: a paved path from the pitch, along the gap between their
   clipped corners and out behind them, with green emergency gates at the pitch end and from the stand on each side. q: where the stands' fronts would cross;
   far: how far the gap runs back. */
function gapRoute(buf, q, far){
  const k = Math.SQRT1_2, dir = [Math.sign(q[0])*k, Math.sign(q[1])*k], hw = GAP_WAY/2, at = (d, w, y) => [q[0] + dir[0]*d - dir[1]*w, y, q[1] + dir[1]*d + dir[0]*w];
  quad(buf("aisle"), at(-1.2, -hw, .05), at(-1.2, hw, .05), at(far*1.42 + 9, hw, .05), at(far*1.42 + 9, -hw, .05));
  for (const w of [-hw, hw]) bar(buf("emerg"), at(0, w, 0), at(0, w, 2.3), .14);
  bar(buf("emerg"), at(0, -hw, 2.3), at(0, hw, 2.3), .14);
  for (const y of [.35, .75, 1.15]) bar(buf("steel"), at(0, -hw, y), at(0, hw, y), .06);
  for (const w of [-1, 1].map(e => e*(CUT_GAP.gap*k - .08))){ // and a gate into it from the front tier of the stand on each side
    for (const d of [1.6, 1.6 + GAP_WAY/2]) bar(buf("emerg"), at(d, w, 0), at(d, w, 1.5), .12);
    for (const y of [.3, .7, 1.1, 1.5]) bar(buf("emerg"), at(1.6, w, y), at(1.6 + GAP_WAY/2, w, y), y > 1.4 ? .12 : .05); }
}
/* Whether a side stand's end (0 at the start of its run, 1 at the end) joins up with the next stand: it wraps round the
   corner into it, the next one wraps round to meet it, or a corner stand fills the corner between them. */
function standJoinedAt(key, e){
  const ck = SIDE_ENDS[key] && SIDE_ENDS[key][e], c = ck && CORNERS.find(q => q.key === ck); if (!c) return false;
  const has = k => S.stands[k] && S.stands[k].tiers && (S.stands[k].tiers.length || roofOnly(k)), A = S.stands[c.a], B = S.stands[c.b], cm = S.corners && S.corners[ck];
  return (cm && cm.mode === "stand") || (has(c.a) && (A.wrap1 || 0) > 0) || (has(c.b) && (B.wrap0 || 0) > 0);
}
/* A grand main entrance in the middle of a stand's back wall, built into it: a tall glass atrium across the middle,
   most of the wall's height, framed in steel with a floor every 4.5 m, wide steps up to its doors under a slim canopy in
   the club colour, the stadium's name in big letters above it (unless the stand has its own lettering), and a ticket office and a club shop as shopfronts in the wall
   either side. at(d, w, y): a point d out from the wall, w along it, y up; top: the wall's height; half: the atrium's half-width. */
function mainEntrance(buf, at, wallKey, top, half, name, reach, twin){
  /* reach(w, y0, y1): how far the wall's own columns, ramps and ledges stand out, up to w either side of the middle. Each
     part of the entrance is brought forward of them (by out), so nothing is left standing in front of it. */
  // (with the club's name over the doors, it returns half the width to keep clear for the name and the glass front)
  let out = 0; const at0 = at; at = (d, w, y) => at0(d ? d + out : 0, w, y);
  const panel = (key, d, w0, w1, y0, y1) => quad(buf(key), at(d,w0,y0), at(d,w1,y0), at(d,w1,y1), at(d,w0,y1));
  const box = (key, d0, d1, w0, w1, y0, y1) => { panel(key, d1, w0, w1, y0, y1); quad(buf(key), at(d0,w0,y1), at(d1,w0,y1), at(d1,w1,y1), at(d0,w1,y1)); quad(buf(key), at(d0,w0,y0), at(d1,w0,y0), at(d1,w1,y0), at(d0,w1,y0));
    for (const w of [w0, w1]) quad(buf(key), at(d0,w,y0), at(d1,w,y0), at(d1,w,y1), at(d0,w,y1)); };
  const sign = (text, d, w0, w1, y0, y1) => { const m = signMaterial(String(text).slice(0, 30).toUpperCase(), "#ffffff"); m.emissiveIntensity = S.night ? .9 : .35;
    const h = y1 - y0, wd = Math.min(w1 - w0, h*m.aspect), wc = (w0 + w1)/2, A = at(d, wc + wd/2, y0), B = at(d, wc - wd/2, y0), C = at(d, wc - wd/2, y1), D = at(d, wc + wd/2, y1);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,0, 1,1, 0,1], 2)); g.computeVertexNormals();
    const me = new THREE.Mesh(g, m); me.userData.stadium = true; group.add(me); return wd/2; };
  if (top < 9) return; const club = tint("roofSolid", S.seat), H = Math.max(8, top*.75), W = Math.max(8, half), F = .6; out = Math.max(0, reach(W + .6, 0, H + .6) - 1.1);
  box("frame", 0, 1.2, -W - .6, W + .6, 0, H + .6);                                                      // the atrium's steel frame, standing proud of the wall
  panel("glassClad", 1.25, -W, W, F, H); panel("window", 1.15, -W, W, F, H);                              // its glass, over the dark of the foyer
  for (let w = -W; w <= W + .01; w += W/Math.max(2, Math.round(W/3))) box("frame", 1.2, 1.4, w - .1, w + .1, F, H); // mullions
  for (let y = F + 4.5; y < H - 1; y += 4.5) box("frame", 1.2, 1.4, -W, W, y - .15, y + .15);            // and a floor every 4.5 m
  panel("gate", 1.3, -W*.4, W*.4, F, F + 3.4);                                                            // the doors
  box(club, 1.4, 5.5, -W*.7, W*.7, F + 4, F + 4.4); panel("soffit", 5.5, -W*.7, W*.7, F + 3.95, F + 4); // the canopy over them
  for (let k=0;k<2;k++) box("concrete", 0, 4 - k*1.6, -W*.8, W*.8, 0, F*(k + 1)/2);                      // wide steps up
  const ahead = out; out = Math.max(out, reach(W*1.3, H + 1.2, H + 5.7) - 1.3); const h = Math.max(2.2, Math.min(5, top*.13)), board = tint("fascia", shine(S.seat) < .62 ? S.seat : "#1b2329"), named = name && sign(name, 1.5, -W*1.3, W*1.3, H + 1.2, H + 1.2 + h); // the club's name above, its white letters
  if (named) box("frame", 0, 1.35, -named - .7, named + .7, H + .6, H + h + 1.8), panel(board, 1.42, -named - .5, named + .5, H + .8, H + h + 1.6); // on a solid board, in the club's colour or a dark one, so they show up on any wall
  if (twin) return Math.max(named || 0, W + .6); // (the entrance towers stand where the ticket office and shop would be)
  const beside = reach(W + 12.4, 0, 4.2); out = beside > .3 ? Math.max(beside, ahead) : 0;
  for (const sd of [-1, 1]){ const w0 = sd > 0 ? W + 2 : -W - 12, w1 = sd > 0 ? W + 12 : -W - 2; if (out) box(wallKey, 0, .05, w0 - .4, w1 + .4, 0, 4.2);         // ticket office and club shop, in the wall
    panel("window", .12, w0, w1, .3, 3); panel("frame", .16, w0, w1, 2.95, 3.1); panel(board, .14, w0, w1, 3.1, 4); sign(sd > 0 ? "CLUB SHOP" : "TICKETS", .2, w0 + .5, w1 - .5, 3.2, 3.9); }
  return named && Math.max(named, W + .6);
}
