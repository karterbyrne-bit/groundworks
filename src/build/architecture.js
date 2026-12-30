/* ================= signature architecture =================
   Big gestures drawn round the finished ground: an outer skin that wraps every stand into one building, an arch,
   spiral ramp towers, a raised plaza, twin entrance towers and lattice floodlight pylons. They don't change capacity. */
function hull2(pts){
  const P = pts.slice().sort((a,b) => a[0]-b[0] || a[1]-b[1]); if (P.length < 3) return P;
  const cr = (o,a,b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]), lo = [], up = [];
  for (const p of P){ while (lo.length >= 2 && cr(lo[lo.length-2], lo[lo.length-1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i=P.length-1;i>=0;i--){ const p = P[i]; while (up.length >= 2 && cr(up[up.length-2], up[up.length-1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}
function offsetPoly(P, d){ const n = P.length;
  return P.map((p,i) => { const a = P[(i-1+n)%n], b = P[(i+1)%n]; let nx = b[1]-a[1], nz = -(b[0]-a[0]); const l = Math.hypot(nx,nz) || 1; return [p[0] + nx/l*d, p[1] + nz/l*d]; }); }
function chaikin(P, it){ for (let k=0;k<it;k++){ const Q = []; for (let i=0;i<P.length;i++){ const a = P[i], b = P[(i+1)%P.length]; Q.push(lerp2(a,b,.25), lerp2(a,b,.75)); } P = Q; } return P; }
/* A loop of points evenly spaced, about step apart, keeping its sharp corners: however finely the curve was drawn, what's
   set out along it (fins, columns, glazing) comes at a regular spacing. */
function evenly(P, step){ const n = P.length, L = i => Math.hypot(P[(i+1)%n][0]-P[i%n][0], P[(i+1)%n][1]-P[i%n][1]), out = [];
  let C = P.map((_, i) => i).filter(i => { const a = P[(i-1+n)%n], b = P[i], c = P[(i+1)%n], u = Math.atan2(b[1]-a[1], b[0]-a[0]), v = Math.atan2(c[1]-b[1], c[0]-b[0]); return Math.cos(v - u) < .9; }); if (!C.length) C = [0];
  C.forEach((i0, q) => { const i1 = C[(q+1)%C.length] + (q === C.length - 1 ? n : 0); let len = 0; for (let i=i0;i<i1;i++) len += L(i); const k = Math.max(1, Math.round(len/step)); let i = i0, done = 0;
    for (let t=0;t<k;t++){ const s = len*t/k; while (i < i1 - 1 && done + L(i) < s) done += L(i++); out.push(lerp2(P[i%n], P[(i+1)%n], L(i) ? Math.min(1, (s - done)/L(i)) : 0)); } });
  return out; }
function normals(P){ const n = P.length; return P.map((p,i) => { const a = P[(i-1+n)%n], b = P[(i+1)%n]; const nx = b[1]-a[1], nz = -(b[0]-a[0]), l = Math.hypot(nx,nz) || 1; return [nx/l, nz/l]; }); }
/* A thin square bar between two points (for lattice work). */
function bar(buf, p, q, w){
  const d = [q[0]-p[0], q[1]-p[1], q[2]-p[2]], L = Math.hypot(...d); if (!(L > 1e-6)) return; d[0]/=L; d[1]/=L; d[2]/=L; // nothing to draw between two points that coincide
  let u = Math.abs(d[1]) < .9 ? [d[2], 0, -d[0]] : [1, 0, 0]; const ul = Math.hypot(...u); u = u.map(x => x/ul*w/2);
  const v = [d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2], d[0]*u[1]-d[1]*u[0]];
  const c = [[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b]) => [u[0]*a+v[0]*b, u[1]*a+v[1]*b, u[2]*a+v[2]*b]);
  for (let i=0;i<4;i++){ const a = c[i], b = c[(i+1)%4];
    quad(buf, [p[0]+a[0],p[1]+a[1],p[2]+a[2]], [p[0]+b[0],p[1]+b[1],p[2]+b[2]], [q[0]+b[0],q[1]+b[1],q[2]+b[2]], [q[0]+a[0],q[1]+a[1],q[2]+a[2]]); }
}
function pylon(bf, x, z, h){ // classic tapering lattice floodlight tower: a broad base, X-braced in panels that get shorter as it narrows
  const b = bf("steel"), w0 = Math.max(3.5, h*.08), w1 = 1.5, corners = [[1,1],[-1,1],[-1,-1],[1,-1]], wAt = y => lerp(w0, w1, y/h);
  const at = (k, y) => { const w = wAt(y); return [x + corners[k][0]*w, y, z + corners[k][1]*w]; };
  for (let k=0;k<4;k++) bar(b, at(k,0), at(k,h), .5);
  for (let y=0;y<h-0.1;){ const y2 = Math.min(h, y + Math.max(2.4, 1.7*wAt(y)));
    for (let k=0;k<4;k++){ const k2 = (k+1)%4; bar(b, at(k,y2), at(k2,y2), .26); bar(b, at(k,y), at(k2,y2), .18); bar(b, at(k2,y), at(k,y2), .18); }
    y = y2; }
}
const SKINS = {none:"Each stand has its own walls", cushion:"One skin all round: glowing cushions", fins:"One skin all round: vertical fins", mesh:"One skin all round: perforated metal", brick:"One skin all round: brick with arches", glass:"One skin all round: glass curtain wall"}; // (each stand's own walls are set in the stand editor)
const skinTex = {};
function skinTexture(kind){
  if (skinTex[kind]) return skinTex[kind];
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  if (kind === "cushion"){ const im = g.createImageData(256, 256); // inflated diamond cushions, edge to edge: each one domes up from its seam (the same picture gives them their puffed-up shape)
    for (let y=0;y<256;y++) for (let x=0;x<256;x++){ const u = Math.abs(Math.sin(Math.PI*(x + y)/256)), v = Math.abs(Math.sin(Math.PI*(x - y)/256)), seam = Math.min(u, v) < .035, q = 4*(y*256 + x), h = seam ? 96 : 176 + 79*Math.pow(u*v, .4); im.data[q] = h; im.data[q+1] = h; im.data[q+2] = Math.min(255, h + 4); im.data[q+3] = 255; }
    g.putImageData(im, 0, 0); }
  // the others are drawn at 512 px, a tile covering 6 m each way
  else if (kind === "fins"){ c.width = c.height = 512; // dark glazing behind the steel fins (which are real, see below), with a floor slab every 3 m
    const gr = g.createLinearGradient(0,0,0,256); gr.addColorStop(0,"#5d6a72"); gr.addColorStop(1,"#38424a"); g.fillStyle = gr; g.fillRect(0,0,512,256); g.fillRect(0,256,512,256);
    g.fillStyle = gr; g.save(); g.translate(0,256); g.fillRect(0,0,512,256); g.restore(); g.fillStyle = "#9aa3a8"; g.fillRect(0,0,512,14); g.fillRect(0,256,512,14);
    g.fillStyle = "rgba(255,255,255,.08)"; for (let x=0;x<512;x+=64) g.fillRect(x,0,3,512); }
  else if (kind === "mesh"){ c.width = c.height = 512; g.fillStyle = "#b3babe"; g.fillRect(0,0,512,512); g.fillStyle = "#2c3236"; // perforations that swell and shrink in a slow wave, on 3 m panels
    for (let y=6;y<512;y+=12) for (let x=(y/12%2)*6+6;x<512;x+=12){ const r = 2.4 + .9*Math.sin(x/512*Math.PI*2)*Math.cos(y/512*Math.PI*2); g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    g.fillStyle = "#6d767b"; for (const q of [0, 256]){ g.fillRect(q,0,4,512); g.fillRect(0,q,512,4); } }
  else { c.width = c.height = 512; for (const q of [0, 256]){ const gr = g.createLinearGradient(0,q,0,q+256); gr.addColorStop(0,"#d3e4ec"); gr.addColorStop(.6,"#8fb0c1"); gr.addColorStop(1,"#5f7f90"); g.fillStyle = gr; g.fillRect(0,q,512,256); // glass: the sky reflected, darker lower down each floor
      g.fillStyle = "#56656d"; g.fillRect(0,q+236,512,20); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0,q+236,512,2); } // and a slim band at each floor slab
    g.fillStyle = "#cfd8dc"; for (let x=0;x<512;x+=128) g.fillRect(x,0,5,512); g.fillStyle = "rgba(207,216,220,.6)"; for (let x=64;x<512;x+=128) g.fillRect(x,0,2,512); }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.keep = true; return (skinTex[kind] = t); // (sharp even when seen at a slant)
}
/* Where the arch (or arches) goes: each span with its line across the ground, its lean and rise, the centre line C(u) from
   one foot (u = 0) to the other (u = 1), and its thickness. Shared by the drawing and the check on obstructed views. */
function archSpans(A, F, set, sext, H, standInfo){
  if (!A || !A.arch) return [];
  const at = A.archAt || "main", dN = standInfo.N ? standInfo.N.depth : 20, spans = [];
  if (at === "main"){ const span = Math.max(60, 2*sext[0] + 20); spans.push({a:[-span/2, -(F.H/2 + set + dN*0.55)], span, lean:18*Math.PI/180, out:[0, -1], rise:Math.max(H*2.2, span*0.36)}); }
  else { const ex = sext[0] + 12, ez = sext[1] + 12, span = 2*Math.hypot(ex, ez), rise = Math.max(H*2, span*0.3);
    spans.push({a:[-ex, -ez], b:[ex, ez], span, lean:0, rise});
    if (at === "cross") spans.push({a:[-ex, ez], b:[ex, -ez], span, lean:0, rise:rise*1.07}); } // the second a little higher, so they pass
  for (const sp of spans){ const b = sp.b || [sp.a[0] + sp.span, sp.a[1]], out = sp.out || [0, 0]; sp.dx = (b[0] - sp.a[0])/sp.span; sp.dz = (b[1] - sp.a[1])/sp.span; sp.r0 = Math.max(2.4, sp.span*0.011);
    sp.C = u => { const y = sp.rise*Math.pow(Math.max(0, 1 - Math.pow(2*u - 1, 2)), 0.85);
      return new THREE.Vector3(sp.a[0] + sp.dx*sp.span*u + out[0]*y*Math.sin(sp.lean), y*Math.cos(sp.lean), sp.a[1] + sp.dz*sp.span*u + out[1]*y*Math.sin(sp.lean)); }; }
  return spans;
}
/* Statues outside the main entrance: up to four generic bronze figures on stone plinths, each in its own pose (arms raised
   in triumph, pointing, striding onto a ball, hands on hips). Nobody in particular. All of them one merged mesh. */
function addStatues(n, bounds, poly, bf){
  const s = 1.25, ph = 2.2;
  for (let k=0;k<n;k++){
    let x = (k - (n - 1)/2)*9, z = bounds[2] - 7;
    if (poly && !inPoly([x, z], poly)){ z = bounds[2] - 3; if (!inPoly([x, z], poly)) continue; } // kept on the plot
    post(bf("stone"), x, z, 0, ph, 2.2); post(bf("stone"), x, z, ph, ph + .25, 2.6); // the plinth and its cap
    const y0 = ph + .25, P = (dx, dy, dz) => [x + dx*s, y0 + dy*s, z - dz*s], b = bf("bronze"); // facing out, away from the ground
    const sh = P(0, 1.47, 0), shL = P(-.25, 1.44, 0), shR = P(.25, 1.44, 0), hipL = P(-.12, .95, 0), hipR = P(.12, .95, 0), pose = k % 4;
    const [fL, fR, hL, hR] = pose === 0 ? [P(-.24, 0, 0), P(.24, 0, 0), P(-.6, 2.05, .1), P(.6, 2.05, .1)]   // arms up
      : pose === 1 ? [P(-.15, 0, -.05), P(.17, 0, .1), P(-.3, .85, 0), P(.35, 1.55, .75)]                     // pointing
      : pose === 2 ? [P(-.12, 0, -.35), P(.16, .1, .45), P(-.45, 1.05, .25), P(.45, 1.05, -.3)]               // striding onto a ball
      : [P(-.2, 0, 0), P(.2, 0, 0), P(-.38, 1.0, -.05), P(.38, 1.0, -.05)];                                    // hands on hips
    bar(b, P(0, .9, 0), sh, .46); bar(b, P(0, 1.56, 0), P(0, 1.9, 0), .27); // body and head
    bar(b, hipL, fL, .19); bar(b, hipR, fR, .19); bar(b, shL, hL, .14); bar(b, shR, hR, .14);
    if (pose === 3){ bar(b, hL, P(-.12, .95, 0), .13); bar(b, hR, P(.12, .95, 0), .13); } // elbows out, hands on hips
    if (pose === 2){ const f = P(.2, .1, .62); post(b, f[0], f[2], y0, y0 + .28*s, .28*s); } // the ball
  }
}
/* Many round members (lattice steel, cables) as one smooth-shaded mesh: each [from, to, radius] becomes a short tube. */
function tubesMesh(list, sides, mat){
  const pos = [], nor = [], idx = [], up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), nrm = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  for (const [a, b, r] of list){
    d.subVectors(b, a); if (d.lengthSq() < 1e-8) continue; d.normalize();
    side.crossVectors(d, Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : up).normalize(); nrm.crossVectors(side, d);
    const base = pos.length/3;
    for (let k=0;k<sides;k++){ const t = k/sides*Math.PI*2; q.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(nrm, Math.sin(t));
      pos.push(a.x + q.x*r, a.y + q.y*r, a.z + q.z*r, b.x + q.x*r, b.y + q.y*r, b.z + q.z*r); nor.push(q.x, q.y, q.z, q.x, q.y, q.z); }
    for (let k=0;k<sides;k++){ const i0 = base + 2*k, j0 = base + 2*((k + 1)%sides); idx.push(i0, j0, i0 + 1, i0 + 1, j0, j0 + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
/* The nearest point on any stand's roof front edge to [x, z] (within reach metres), as [x, y, z]: where an arch's cables land. */
function roofFrontNear(anchors, x, z, reach){
  let best = null, bd = reach*reach;
  for (const g of anchors || []) for (let i=0;i<g.m;i++){ const R = g.RR && g.RR[i]; if (!R) continue;
    const [px, pz] = g.pt(i, R.inner), d = (px - x)*(px - x) + (pz - z)*(pz - z);
    if (d < bd){ bd = d; best = [px, R.y(0), pz]; } }
  return best;
}
/* For a spiral ramp at corner point p: the nearest stand's tiers there, lowest first, as {y, at:[x, z]}: the height of
   each tier's back row and the point at its back, where a bridge from the ramp goes in. */
function rampLevels(anchors, p){
  let best = null, bd = Infinity;
  for (const g of anchors || []) for (let k=0;k<g.m;k++){ const live = (g.profs[k] || []).filter(t => t && !t.ghost && nRows(t) >= 1); if (!live.length) continue;
    const back = Math.max(...live.map(t => t.front + nRows(t)*t.T)), q = g.pt(k, back), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd){ bd = d; best = {g, k, live}; } }
  if (!best) return [];
  const {g, k, live} = best;
  return live.map(t => { const n = nRows(t), d = t.front + (n - .5)*t.T; return {y: t.hs[n - 1], at: g.pt(k, d)}; })
    .filter(l => l.y > 2).sort((u, w) => u.y - w.y).filter((l, j, all) => !j || l.y - all[j - 1].y > 3); // one bridge per level
}
/* What's behind a glass curtain wall: the concourses, a couple of metres in, with a floor slab every 5 m and columns
   between the glass and the rooms, so it reads as a building rather than a window onto the backs of the stands. At
   night the rooms are lit, so the wall glows warm floor by floor. */
/* Under a skin lifted onto columns: a column every 9 m or so on its line, a ceiling from its foot back to a glazed concourse
   wall 3.5 m inside, and that glass, lit warm at night. P: the skin's line, G: the glazing's, y0: the underside's height. */
function skinUnderside(bf, P, G, n, y0){
  for (let i=0;i<n;i++){ const j = (i+1)%n;
    quad(bf("soffit"), [P[i][0],y0,P[i][1]], [P[j][0],y0,P[j][1]], [G[j][0],y0,G[j][1]], [G[i][0],y0,G[i][1]]);
    quad(bf("glassClad"), [G[i][0],0,G[i][1]], [G[j][0],0,G[j][1]], [G[j][0],y0,G[j][1]], [G[i][0],y0,G[i][1]]);
    if (i % 3 === 0) post(bf("column"), P[i][0], P[i][1], 0, y0, .8); }
}
function glassInside(bf, P, N, n, H){
  const In = offsetPoly(P, -2.2), floors = Math.max(1, Math.round(H/5)), fh = H/floors, pos = [];
  for (let i=0;i<n;i++){ const j = (i+1)%n, a = In[i], b = In[j]; pos.push(a[0],0,a[1], b[0],0,b[1], b[0],H,b[1], a[0],0,a[1], b[0],H,b[1], a[0],H,a[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({color: S.night ? 0x3a3126 : 0xb9bdb8, roughness:.9, side:THREE.DoubleSide, emissive: new THREE.Color(S.night ? 0xffcf8a : 0), emissiveIntensity: S.night ? .55 : 0});
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.stadium = true; group.add(mesh);
  for (let f=1; f<=floors; f++){ const y = f*fh - .5; // the slab's edge, seen through the glass
    for (let i=0;i<n;i++){ const j = (i+1)%n, a = In[i], b = In[j], c = [lerp(a[0], P[i][0], .85), lerp(a[1], P[i][1], .85)], d = [lerp(b[0], P[j][0], .85), lerp(b[1], P[j][1], .85)];
      quad(bf("concrete"), [a[0],y,a[1]], [b[0],y,b[1]], [d[0],y,d[1]], [c[0],y,c[1]]); quad(bf("concrete"), [c[0],y-.6,c[1]], [d[0],y-.6,d[1]], [d[0],y,d[1]], [c[0],y,c[1]]); } }
  for (let i=0;i<n;i+=3){ const q = [lerp(In[i][0], P[i][0], .5), lerp(In[i][1], P[i][1], .5)]; post(bf("column"), q[0], q[1], 0, H, .45); } // columns every 9 m, inside the glass
}
/* The ground's name in big letters high on the skin, on the main side where the main stand is, following the skin round
   its curve and reading left to right from the street (as at the Etihad or the Emirates). */
function skinName(bf, P, N, cum, H, y0, off, kind){
  const SP = sponsorsOf(), main = S.stands && S.stands.N && S.stands.N.facade, text = (SP.onStand !== false && SP.title) || (main && main.sign) || "";
  if (!text || H - y0 < 6) return;
  const n = P.length, perim = cum[n]; let si = -1, bx = Infinity;
  for (let i=0;i<n;i++) if (N[i][1] < -.95 && Math.abs(P[i][0]) < bx){ bx = Math.abs(P[i][0]); si = i; }
  if (si < 0) return;
  const colour = SP.titleColour || "#ffffff", mat = signMaterial(String(text).slice(0, 30), colour);
  let h = Math.max(2, Math.min(6, (H - y0)*.16)); if (h*mat.aspect > perim*.3) h = perim*.3/mat.aspect;
  const yc = H - .8 - h*.6, f = (yc - y0)/(H - y0), out = Math.max(off(f), off(.5)) + (kind === "fins" ? 1.9 : kind === "brick" ? 2.6 : kind === "glass" ? .35 : .7), c0 = cum[si];
  const at = (s, d) => { s = ((s % perim) + perim) % perim; let i = 0; while (i < n - 1 && cum[i+1] <= s) i++; const j = (i+1)%n, t = (s - cum[i])/((cum[i+1] - cum[i]) || 1);
    return [lerp(P[i][0], P[j][0], t) + lerp(N[i][0], N[j][0], t)*d, lerp(P[i][1], P[j][1], t) + lerp(N[i][1], N[j][1], t)*d]; };
  const tg = [P[(si+1)%n][0] - P[si][0], P[(si+1)%n][1] - P[si][1]], flip = tg[0]*N[si][1] - tg[1]*N[si][0] < 0;
  raisedName(bf, mat, colour, (s, d) => at(c0 + (flip ? -s : s), out + d), () => yc, h, kind !== "glass");
}
function addArchitecture(F, A, outline, outerTop, poly, standInfo, set, sext, bf, ext, anchors){
  if (outline.length < 3) return 0;
  let top = 0;
  const H = Math.max(8, outerTop), inPlot = (p) => !poly || inPoly(p, poly);
  let P = hull2(outline);
  const hull = P; // rounding the corners cuts across them a little, so grow the skin out until every part of every stand is inside it
  const tight = Q => Q.flatMap((a, i) => { const b = Q[(i+1)%Q.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); return l > 60 ? [a, lerp2(a, b, 28/l), lerp2(a, b, 1 - 28/l)] : [a]; }); // rounds just the last 28 m or so either side of a corner
  for (const near of [false, true]){ let fits = false; for (let grow = 0; grow < (near ? 40 : 8) && !fits; grow += 2){ const Q = offsetPoly(hull, (A.skinShape === "round" ? poly ? 1 : 5 : poly ? .6 : 1.5) + grow); P = A.skinShape === "round" ? chaikin(near ? tight(Q) : Q, 4) : Q; fits = outline.every(q => inPoly(q, P)); } if (fits) break; } // (a big square ground's corners would need the skin pushed a long way out all round, so it's squarer there instead)
  if (poly) P = P.map(p => inPlot(p) ? p : lerp2(p, [0,0], 0.04));
  P = evenly(P, 3); const N = normals(P), n = P.length;
  const cum = [0]; for (let i=1;i<=n;i++) cum.push(cum[i-1] + Math.hypot(P[i%n][0]-P[i-1][0], P[i%n][1]-P[i-1][1]));
  const perim = cum[n];
  /* The back edge of the roof (or the top of the stand) nearest each point of the outline, as [x, y, z, how far away]. */
  const own = !(S.groundRoof && S.groundRoof.on), tops = (anchors || []).flatMap(g => g.info.flatMap((q, i) => { if (!q) return []; const R = g.RR && g.RR[i], p = g.pt(i, R ? R.outer : q.back); return [[p[0], R ? R.y(1) : q.top, p[1]]]; }));
  const edge = P.map(p => tops.reduce((b, t) => { const d = Math.hypot(t[0]-p[0], t[2]-p[1]); return d < b[3] ? [t[0], t[1], t[2], d] : b; }, [0, 0, 0, 1e9]));
  // outer skin
  if (A.skin && A.skin !== "none"){
    const kind = A.skin, H = own && tops.length ? Math.max(8, ...tops.map(t => t[1])) + .8 : Math.max(8, outerTop); // (as high as the back of the roofs: no higher, or it stands up round them like a bucket)
    const bulge = kind === "cushion" ? H*0.06 : kind === "glass" ? H*0.03 : 0, panel = kind === "cushion" ? 9 : 6;
    const U = Math.max(1, Math.round(perim/panel))/(perim/panel), rowsV = kind === "cushion" ? Math.max(2, Math.round(H/8)) : Math.max(1, Math.round(H/6));
    /* Fins and perforated metal stand a storey up on columns, over a glazed concourse set back behind them with the ways
       in; the cushions, the glass and the brick come down to the ground. y0: where the skin starts. */
    const lifted = ["fins", "mesh"].includes(kind) && H > 14, y0 = lifted ? Math.min(6, H*.22) : 0, Y = f => y0 + (H - y0)*f;
    const levels = [0, .12, .25, .4, .55, .7, .85, 1], off = f => bulge*Math.sin(Math.PI*Math.min(1, f*1.05));
    // smooth normals for the bulge, so it shades as one curved face rather than four flat bands (facing the way the
    // triangles do, which is inwards: it's two-sided, and seen from outside it's lit as facing out)
    const dOff = f => f*1.05 < 1 ? bulge*Math.PI*1.05*Math.cos(Math.PI*f*1.05) : 0, nrm = (i, f) => { const d = dOff(f)/H, l = Math.hypot(1, d); return [-N[i][0]/l, d/l, -N[i][1]/l]; };
    if (kind === "brick"){ // real brickwork, like a stand's own outside wall: piers, great arches, cornices and a gable over the main side
      const L = P.map((_, i) => { const j = (i+1)%n, l = Math.hypot(N[i][0]+N[j][0], N[i][1]+N[j][1]) || 1; return {a:P[i], b:P[j], na:N[i], nb:N[j], n:[(N[i][0]+N[j][0])/l, (N[i][1]+N[j][1])/l], w:cum[i+1] - cum[i], y0:H, y1:H, lift:0}; });
      let m = 0; L.forEach((p, i) => { if (p.n[1] < -.9 && (L[m].n[1] >= -.9 || Math.abs(p.a[0]) < Math.abs(L[m].a[0]))) m = i; }); // (laid out from the far side, so its middle is the middle of the main side)
      const W = L.map((_, i) => L[(i + m + (n >> 1) + 1) % n]), key = textured("clad_historic", "brick"); let at = 0; for (const p of W){ p.at = at; at += p.w; }
      const opt = {pieces:W, curved:true, total:at, hi:H, gaps:[]}; for (const p of W){ quad(bf(key), [p.a[0],0,p.a[1]], [p.b[0],0,p.b[1]], [p.b[0],H,p.b[1]], [p.a[0],H,p.a[1]]); dressWall(bf, "brick", key, p.a, p.b, H, H, p.n, Object.assign({na:p.na, nb:p.nb, along:p.at, span:p.w}, opt)); }
    }
    const pos = [], uv = [], nor = [];
    if (kind !== "brick") for (let i=0;i<n;i++){ const j = (i+1)%n, u0 = cum[i]/panel, u1 = cum[i+1]/panel;
      for (let k=0;k<levels.length-1;k++){ const f0 = levels[k], f1 = levels[k+1];
        const A0 = [P[i][0] + N[i][0]*off(f0), Y(f0), P[i][1] + N[i][1]*off(f0)], B0 = [P[j][0] + N[j][0]*off(f0), Y(f0), P[j][1] + N[j][1]*off(f0)];
        const A1 = [P[i][0] + N[i][0]*off(f1), Y(f1), P[i][1] + N[i][1]*off(f1)], B1 = [P[j][0] + N[j][0]*off(f1), Y(f1), P[j][1] + N[j][1]*off(f1)];
        pos.push(...A0, ...B0, ...B1, ...A0, ...B1, ...A1);
        uv.push(u0*U, f0*rowsV, u1*U, f0*rowsV, u1*U, f1*rowsV, u0*U, f0*rowsV, u1*U, f1*rowsV, u0*U, f1*rowsV);
        nor.push(...nrm(i, f0), ...nrm(j, f0), ...nrm(j, f1), ...nrm(i, f0), ...nrm(j, f1), ...nrm(i, f1)); } }
    /* Over the top: the skin rolls in to meet the roofs' back edge, in the cushions themselves on that skin, so there's no gap
       behind it. Where there's no roof close by, it ends in a coping 3 m deep. */
    const roll = i => { const e = edge[i], near = own && e[3] < 16 && H - e[1] < 5; return near ? [e[0], e[1] + .15, e[2], e[3]] : [P[i][0] - N[i][0]*3, H + .3, P[i][1] - N[i][1]*3, 3]; };
    const R = P.map((_, i) => roll(i)), over = (i, g) => [lerp(P[i][0], R[i][0], g), lerp(H, R[i][1], g) + Math.sin(Math.PI*g)*Math.min(1.3, R[i][3]*.15), lerp(P[i][1], R[i][2], g)];
    for (let i=0;i<n;i++){ const j = (i+1)%n; for (let k=0;k<4;k++){ const q = [over(i, k/4), over(j, k/4), over(j, (k+1)/4), over(i, (k+1)/4)];
      if (kind !== "cushion"){ quad(bf("roofEdge"), ...q); continue; }
      pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); const u = [cum[i]/panel*U, cum[i+1]/panel*U], v = [k/4, (k+1)/4].map(g => rowsV + g*R[i][3]/8), up = [0, -1, 0], lean = o => k ? up : [-N[o][0]*.7, -.7, -N[o][1]*.7];
      uv.push(u[0], v[0], u[1], v[0], u[1], v[1], u[0], v[0], u[1], v[1], u[0], v[1]); nor.push(...lean(i), ...lean(j), ...up, ...lean(i), ...up, ...up); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    const tex = skinTexture(kind), glow = S.night && (kind === "cushion" || kind === "glass" || kind === "mesh");
    const mat = new THREE.MeshStandardMaterial({map:tex, side:THREE.DoubleSide, roughness: kind === "glass" ? .15 : .7, metalness: kind === "glass" || kind === "mesh" ? .3 : .05,
      emissive: glow ? new THREE.Color(kind === "cushion" ? S.seat : 0xffd9a0) : new THREE.Color(0), emissiveMap: glow ? tex : null, emissiveIntensity: glow ? (kind === "cushion" ? 1.1 : kind === "glass" ? .15 : .5) : 0,
      transparent: kind === "glass", opacity: kind === "glass" ? .6 : 1});
    if (kind === "cushion"){ mat.bumpMap = tex; mat.bumpScale = 7; mat.roughness = .5; }
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.stadium = true; if (pos.length) group.add(mesh);
    skinName(bf, P, N, cum, H, y0, off, kind);
    if (kind === "fins"){ // real steel fins every 1.5 m, slim and 1.4 m deep, between a rail at the foot and one at the top
      for (let i=0;i<n;i++) for (const f of [0, .5]){ const j = (i+1)%n, p = lerp2(P[i], P[j], f), m = [lerp(N[i][0], N[j][0], f), lerp(N[i][1], N[j][1], f)], t = [-m[1]*.12, m[0]*.12];
        const o = [p[0]+m[0]*1.4, p[1]+m[1]*1.4], fin = (a, b) => quad(bf("steel"), [a[0],y0,a[1]], [b[0],y0,b[1]], [b[0],H,b[1]], [a[0],H,a[1]]);
        fin([p[0]-t[0],p[1]-t[1]], [o[0]-t[0],o[1]-t[1]]); fin([p[0]+t[0],p[1]+t[1]], [o[0]+t[0],o[1]+t[1]]); fin([o[0]-t[0],o[1]-t[1]], [o[0]+t[0],o[1]+t[1]]); }
      const O = offsetPoly(P, 1.7); for (const [y, h] of [[y0 - .3, .6], [H - .5, .7]]) for (let i=0;i<n;i++){ const j = (i+1)%n, q = (p, y) => [p[0], y, p[1]]; quad(bf("roofEdge"), q(O[i], y), q(O[j], y), q(O[j], y+h), q(O[i], y+h)); for (const z of [y, y+h]) quad(bf("roofEdge"), q(P[i], z), q(P[j], z), q(O[j], z), q(O[i], z)); } }
    if (kind === "glass") glassInside(bf, P, N, n, H);
    const gates = Math.max(4, Math.round(perim/45)), G = lifted ? offsetPoly(P, -3.5) : P; // (under a lifted skin, the ways in are in the glazing behind the columns)
    if (lifted) skinUnderside(bf, P, G, n, y0);
    for (let g2=0; g2<(kind === "brick" ? 0 : gates); g2++){ const i = Math.floor(g2*n/gates), j = (i+1)%n, a = G[i], b = G[(i+2)%n], o = .15;
      quad(bf("gate"), [a[0]+N[i][0]*o,0,a[1]+N[i][1]*o], [b[0]+N[i][0]*o,0,b[1]+N[i][1]*o], [b[0]+N[i][0]*o,4.2,b[1]+N[i][1]*o], [a[0]+N[i][0]*o,4.2,a[1]+N[i][1]*o]); }
    top = Math.max(top, H + .3);
  }
  // raised plaza with steps
  if (A.plaza){
    const fx = F.W/2 + 2, fz = F.H/2 + 2, outerD = P.map((p,i) => { let d = 14; for (let s=0;s<=16;s++) if (Math.abs(p[0] + N[i][0]*s) < fx && Math.abs(p[1] + N[i][1]*s) < fz){ d = 0; break; } /* it stops short of the pitch */ if (poly){ const e = exitDist(poly, p, N[i], 0); d = Math.max(0, Math.min(d, e - 0.5)); } return d; });
    const ring = (d0f, y) => P.map((p,i) => [p[0] + N[i][0]*d0f(i), y, p[1] + N[i][1]*d0f(i)]);
    for (let k=0;k<2*n;k++) for (const j of [1, n - 1]){ const i = j === 1 ? k%n : (2*n - k)%n; outerD[i] = Math.min(outerD[i], outerD[(i + j)%n] + 4); } // (narrowing to nothing, rather than cut off)
    const steps = 3, hP = .45, on = i => outerD[i] > 0 || outerD[(i+1)%n] > 0;
    const topIn = ring(() => 0, hP), topOut = ring(i => Math.max(0, outerD[i] - steps*0.9), hP);
    for (let i=0;i<n;i++) if (on(i)){ const j = (i+1)%n, a = edge[i], b = edge[j]; quad(bf("concrete"), topIn[i], topIn[j], topOut[j], topOut[i]);
      if ((!A.skin || A.skin === "none") && a[3] < 30 && b[3] < 30) quad(bf("concrete"), [a[0], hP, a[2]], [b[0], hP, b[2]], topIn[j], topIn[i]); } // paved right up to the walls
    for (let s=0;s<steps;s++){ const y0 = hP*(1 - s/steps), y1 = hP*(1 - (s+1)/steps);
      const a = ring(i => Math.max(0, outerD[i] - (steps - s)*0.9), y0), b = ring(i => Math.max(0, outerD[i] - (steps - s - 1)*0.9), y1), a2 = ring(i => Math.max(0, outerD[i] - (steps - s)*0.9), y1);
      for (let i=0;i<n;i++) if (on(i)){ const j = (i+1)%n; quad(bf("riser"), a[i], a[j], a2[j], a2[i]); quad(bf("concrete"), a2[i], a2[j], b[j], b[i]); } }
    for (let i=0;i<n;i+=Math.max(1, Math.round(n/40))){ const p = topOut[i]; if (outerD[i] > 5) post(bf("column"), p[0] - N[i][0]*1.2, p[2] - N[i][1]*1.2, hP, hP + 4.5, .2); }
    P.forEach((p,i) => { const q = [p[0] + N[i][0]*outerD[i], p[1] + N[i][1]*outerD[i]]; ext[0] = Math.max(ext[0], Math.abs(q[0])); ext[1] = Math.max(ext[1], Math.abs(q[1])); });
  }
  /* Spiral ramps, San Siro style: an open helix of concrete deck round an empty middle, held up on slim columns, with a
     parapet and a steel rail on each edge, and a short bridge across to the stand at every level. One at each corner of
     the ground: the point of the outline furthest out that way. */
  if (A.ramps){
    const R0 = 4.5, R1 = 10.5, gap = 3.5, per = 32;
    const corners = [[1,1],[1,-1],[-1,-1],[-1,1]].map(([sx, sz]) => { let bi = 0, bv = -Infinity;
      for (let i=0;i<n;i++){ const v = P[i][0]*sx/(sext[0] || 1) + P[i][1]*sz/(sext[1] || 1); if (v > bv){ bv = v; bi = i; } } return bi; });
    for (const i of corners){
      const off = poly && inPoly(P[i], poly) ? Math.min(R1 + gap, exitDist(poly, P[i], N[i], 0) - R1 - 1) : R1 + gap, c = [P[i][0] + N[i][0]*off, P[i][1] + N[i][1]*off]; if (off < 0) continue; // inside the plot, if it's a tight one (and none where there's no room for it)
      // the stand nearest this corner: its tiers' back rows are where the ramp's bridges go in, and its top tier is how high it climbs
      const lv = rampLevels(anchors, P[i]), h = lv.length ? lv[lv.length - 1].y : H*0.92;
      const ys = []; let y0 = 0; for (const L of (lv.length ? lv.map(l => l.y) : [h])){ const k = Math.max(1, Math.ceil((L - y0)/9)); for (let t=1;t<=k;t++) ys.push(y0 + (L - y0)*t/k); y0 = L; } // a full turn (or a few) per tier
      const segs = ys.length*per, ph = Math.atan2(-N[i][1], -N[i][0]), yAt = s2 => { const t = Math.floor(s2/per), f = (s2 % per)/per; return t >= ys.length ? h : (t ? ys[t-1] : 0) + (ys[t] - (t ? ys[t-1] : 0))*f; };
      const at = (q, r, y) => [c[0] + Math.cos(q)*r, y, c[1] + Math.sin(q)*r];
      for (let s=0;s<segs;s++){ const q0 = ph + s/per*Math.PI*2, q1 = ph + (s+1)/per*Math.PI*2, y0 = yAt(s), y1 = yAt(s + 1);
        quad(bf("concrete"), at(q0,R0,y0), at(q1,R0,y1), at(q1,R1,y1), at(q0,R1,y0)); // the deck
        quad(bf("soffit"), at(q0,R0,y0-.45), at(q0,R1,y0-.45), at(q1,R1,y1-.45), at(q1,R0,y1-.45));
        for (const [r, hp, wall] of [[R1, 1.1, true], [R0, .95, true]]){ // parapets, outside and in, with a rail along the top
          quad(bf("concrete"), at(q0,r,y0-.45), at(q1,r,y1-.45), at(q1,r,y1+hp), at(q0,r,y0+hp));
          quad(bf("concrete"), at(q0,r,y0+hp), at(q1,r,y1+hp), at(q1,r - Math.sign(r - (R0+R1)/2)*.22,y1+hp), at(q0,r - Math.sign(r - (R0+R1)/2)*.22,y0+hp));
          if (wall) quad(bf("steel"), at(q0,r,y0+hp+.25), at(q1,r,y1+hp+.25), at(q1,r,y1+hp+.31), at(q0,r,y0+hp+.31));
          if (s % 4 === 0){ const p = at(q0, r, y0); post(bf("steel"), p[0], p[2], y0+hp, y0+hp+.31, .05); } } }
      for (let k=0;k<12;k++){ const q = ph + k/12*Math.PI*2; // slim columns round both edges instead of a solid drum
        for (const r of [R0 + .4, R1 - .4]){ const p = at(q, r, 0); post(bf("concrete"), p[0], p[2], 0, h, .5); } }
      // a bridge into the back of each tier, at that tier's height, where the ramp comes round to face the stand
      for (const L of (lv.length ? lv : [{y: h, at: [P[i][0] + N[i][0]*.2, P[i][1] + N[i][1]*.2]}])){ const y = L.y, a = at(ph, R1, y), b = [L.at[0], y, L.at[1]];
        const dl = Math.hypot(b[0]-a[0], b[2]-a[2]) || 1, sd = [-(b[2]-a[2])/dl*1.6, (b[0]-a[0])/dl*1.6];
        quad(bf("concrete"), [a[0]-sd[0],y,a[2]-sd[1]], [a[0]+sd[0],y,a[2]+sd[1]], [b[0]+sd[0],y,b[2]+sd[1]], [b[0]-sd[0],y,b[2]-sd[1]]);
        quad(bf("soffit"), [a[0]-sd[0],y-.45,a[2]-sd[1]], [b[0]-sd[0],y-.45,b[2]-sd[1]], [b[0]+sd[0],y-.45,b[2]+sd[1]], [a[0]+sd[0],y-.45,a[2]+sd[1]]);
        for (const sg of [-1, 1]){ const e = [sd[0]*sg, sd[1]*sg];
          quad(bf("concrete"), [a[0]+e[0],y-.45,a[2]+e[1]], [b[0]+e[0],y-.45,b[2]+e[1]], [b[0]+e[0],y+1.05,b[2]+e[1]], [a[0]+e[0],y+1.05,a[2]+e[1]]); } }
      ext[0] = Math.max(ext[0], Math.abs(c[0]) + R1); ext[1] = Math.max(ext[1], Math.abs(c[1]) + R1); }
    top = Math.max(top, H + 2);
  }
  /* Twin entrance towers on the main (north) side: pale stone shafts that taper as they climb, with a tall strip of glass up
     each face, stepping in at the top to a glass lantern and a mast. Each stands square to the wall behind it, however that
     curves, joined to the stand by a glazed link. */
  if (A.towers){
    const hT = Math.max(24, H + 13), skin = A.skin && A.skin !== "none";
    const door = anchors && anchors.door; // either side of the main entrance, if there is one
    for (const sx of [-1, 1]){ const x = door ? door.x + sx*(door.half + 7) : sx*Math.max(14, (F.W/2)*.35);
      let i = -1; for (let k=0;k<n;k++) if (N[k][1] < -.3 && (i < 0 || Math.abs(P[k][0] - x) < Math.abs(P[i][0] - x))) i = k; if (i < 0) continue;
      const m = N[i], t = [-m[1], m[0]], c = [P[i][0] + m[0]*5.5, P[i][1] + m[1]*5.5], at = (u, d, y) => [c[0] + t[0]*u + m[0]*d, y, c[1] + t[1]*u + m[1]*d];
      if (poly && ![[-6,-6],[6,-6],[6,6],[-6,6]].every(([u, d]) => inPoly([at(u, d, 0)[0], at(u, d, 0)[2]], poly))) continue;
      const wAt = y => 4.6 - 1.1*y/hT, faces = [[1,0],[0,1],[-1,0],[0,-1]], T = bf(textured("marble", "concrete"));
      // a strip w either side of the middle of face f (or offset along it by u0), from y0 to y1, on a shaft a wide at its foot and b at its top
      const strip = (B, f, w0, w1, a, b, y0, y1) => { const q = (w, r, y) => at(f[0]*r - f[1]*w, f[1]*r + f[0]*w, y); quad(B, q(w0, a, y0), q(w1, a, y0), q(w1, b, y1), q(w0, b, y1)); };
      const shaft = (B, a, b, y0, y1) => { for (const f of faces){ const q = (s, r, y) => at(f[0]*r - f[1]*r*s, f[1]*r + f[0]*r*s, y); quad(B, q(-1, a, y0), q(1, a, y0), q(1, b, y1), q(-1, b, y1)); } quad(B, at(-b,-b,y1), at(b,-b,y1), at(b,b,y1), at(-b,b,y1)); };
      shaft(T, wAt(0), wAt(hT), 0, hT); shaft(bf("trim"), 5.2, 5.2, 0, 1.2);
      for (const f of faces){ const y0 = 5, y1 = hT - 3; strip(bf("glaze"), f, -1.1, 1.1, wAt(y0) + .06, wAt(y1) + .06, y0, y1);
        for (const s of [-1, 1]) for (const [a, b] of [[1.1, 1.6], [2.7, 3]]) strip(bf("trim"), f, s*a, s*b, wAt(y0) + .3, wAt(y1) + .3, y0 - 1, y1 + 1.2); // ribs either side of the glass, and out towards the corners
        for (let y = y0 + 4.5; y < y1 - 1; y += 4.5) strip(bf("trim"), f, -1.1, 1.1, wAt(y) + .16, wAt(y) + .16, y, y + .5); }
      let y = hT; for (const [w, h, key] of [[4, .8, "trim"], [3, 2.6, "marble"], [3.3, .5, "trim"], [2.2, 3.4, "concourse"], [2.6, .5, "trim"], [1.4, 1.4, "marble"]]){ shaft(bf(key), w, w, y, y + h); if (key === "concourse") for (const u of [-2.2, 0, 2.2]) for (const f of faces) strip(bf("trim"), f, u - .14, u + .14, w + .08, w + .08, y, y + h); y += h; }
      post(bf("steel"), c[0], c[1], y, y + 7, .22);
      const deep = 5.5 + (skin ? 0 : Math.min(14, edge[i][3])), lh = Math.min(hT*.5, H - 2); // the link back to the stand
      for (const s of [-1, 1]){ quad(bf("glaze"), at(s*2, 0, 0), at(s*2, -deep, 0), at(s*2, -deep, lh), at(s*2, 0, lh)); for (let y = 4.5; y < lh; y += 4.5) quad(bf("trim"), at(s*2.06, 0, y), at(s*2.06, -deep, y), at(s*2.06, -deep, y + .5), at(s*2.06, 0, y + .5)); }
      quad(bf("roofEdge"), at(-2.2, 0, lh), at(2.2, 0, lh), at(2.2, -deep, lh), at(-2.2, -deep, lh));
      ext[0] = Math.max(ext[0], Math.abs(c[0]) + 7); ext[1] = Math.max(ext[1], Math.abs(c[1]) + 7); top = Math.max(top, y + 7); }
  }
  /* The arch: a steel lattice tube like Wembley's, tapering a little towards the crown, standing on sculpted concrete feet
     that flare into the ground, with round cables fanning down to the roofs' front edges. Over the main stand (leaning
     back, as Wembley's does), diagonally across the whole ground, or two arches crossing. A soft glow runs along it at
     night. Every member of every arch goes into one merged mesh, so it's a single draw for a phone however much steel. */
  if (A.arch){
    const at = A.archAt || "main", spans = archSpans(A, F, set, sext, H, standInfo);
    const steel = [], cables = [], glow = [], fx = F.W/2 + set, fz = F.H/2 + set;
    for (const sp of spans){
      const {dx, dz, C} = sp, r0 = sp.r0; radius = u => r0*(1 - 0.32*C(u).y/sp.rise), K = 6, Mseg = 64, rings = [];
      for (let m=0;m<=Mseg;m++){ const u = .02 + .96*m/Mseg, p = C(u), tng = C(Math.min(1, u + .004)).sub(C(Math.max(0, u - .004))).normalize();
        const side = new THREE.Vector3().crossVectors(tng, new THREE.Vector3(0, 1, 0)).normalize(), nrm = new THREE.Vector3().crossVectors(side, tng).normalize(), r = radius(u);
        rings.push({p, tng, pts: Array.from({length: K}, (_, k) => p.clone().addScaledVector(side, Math.cos(k/K*Math.PI*2)*r).addScaledVector(nrm, Math.sin(k/K*Math.PI*2)*r))}); }
      const mw = Math.max(.16, r0*.07);
      rings.forEach((R, m) => { for (let k=0;k<K;k++){ const q = R.pts[k], q2 = R.pts[(k+1)%K];
        steel.push([q, q2, mw*.6]); // the ring
        if (m < Mseg){ const nx = rings[m+1].pts; steel.push([q, nx[k], mw]); steel.push([q, nx[(k + (m%2 ? 1 : K-1))%K], mw*.55]); } } }); // chords and zigzag bracing
      if (S.night) for (let m=0;m<Mseg;m++) glow.push([rings[m].p, rings[m+1].p, r0*.18]);
      // feet: a flared concrete pedestal where each end meets the ground
      for (const u of [.02, .98]){ const p = C(u), foot = new THREE.Mesh(new THREE.LatheGeometry(Array.from({length: 9}, (_, k) => { const f = k/8;
          return new THREE.Vector2(r0*1.15 + r0*1.1*Math.pow(1 - f, 3), f*Math.max(5, p.y + 5)); }), 24), M.concrete);
        foot.position.set(p.x, 0, p.z); foot.castShadow = foot.receiveShadow = true; foot.userData.stadium = true; group.add(foot); }
      // cables from the arch down to the roof fronts: straight down the line for the main stand, out to both sides across the ground
      for (let m=6;m<=Mseg-6;m+=3){ const p = rings[m].p;
        const land = (x, z) => { const q = roofFrontNear(anchors, x, z, 30); return q ? new THREE.Vector3(q[0], q[1], q[2]) : new THREE.Vector3(x, Math.max(4, H*0.92), z); }; // onto the roof's front edge
        if (at === "main"){ cables.push([p, land(p.x*0.96, -fz - 1.5), .11]); continue; }
        if (Math.abs(p.x) >= fx || Math.abs(p.z) >= fz) continue; // over the stands themselves
        const pr = [-dz, dx]; for (const sg of [-1, 1]){ const tx = pr[0]*sg, tz = pr[1]*sg;
          const t = Math.min(tx ? (Math.sign(tx)*fx - p.x)/tx : Infinity, tz ? (Math.sign(tz)*fz - p.z)/tz : Infinity);
          cables.push([p, land(p.x + tx*t, p.z + tz*t), .11]); } }
      top = Math.max(top, sp.rise*Math.cos(sp.lean) + r0); }
    for (const [list, mat, sides] of [[steel, M.steel, 6], [cables, M.cable, 8], [glow, M.archGlow, 8]]) if (list.length){
      const mesh = tubesMesh(list, sides, mat); mesh.castShadow = mat !== M.archGlow; mesh.userData.stadium = true; group.add(mesh); }
  }
  return top;
}
