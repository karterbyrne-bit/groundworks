/* ================= the neighbourhood =================
   With "real sky and fields" on, the ground sits in a believable bit of town rather than on an empty green, in one of
   four styles (S.town, under Look > Architecture; each preset picks its own): terraced streets (rows of houses back to
   back, side streets, a car park and a few blocks of flats further out), a city centre (office and flat blocks, towers
   behind), out of town (car parks all round, retail sheds, lines of trees) or open country (a lane, hedgerows, barns).
   It is laid out round where the stadium really reaches in every direction (floodlights and signature architecture
   too), and steps round anything added under Surroundings, so nothing is built into either. It is decoration only and
   plays no part in capacity or the checks. Each design gets its own layout (seeded from the design itself), always the
   same one for the same design. Everything is plain, low-detail boxes merged into the shared buffers, and the trees are
   one instanced set, so phones stay fast. */
function hashSeed(str){ let h = 2166136261; for (let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; }
const ringArea = P => { let a = 0; for (let i=0;i<P.length;i++){ const p = P[i], q = P[(i+1)%P.length]; a += p[0]*q[1] - q[0]*p[1]; } return a/2; };
const ccwRing = P => ringArea(P) > 0 ? P.slice() : P.slice().reverse();
const edgeOut = (a, b) => { const dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx, dz) || 1; return [dz/l, -dx/l]; }; // outward, for a ring going anticlockwise
/* Where the lines d metres outside the two edges meeting at corner i cross: a sharp corner (a wedge-shaped site) is cut
   short rather than shooting out. */
function miterAt(P, i, d){ const n = P.length, a = P[(i-1+n)%n], p = P[i], b = P[(i+1)%n], n1 = edgeOut(a, p), n2 = edgeOut(p, b);
  const mx = n1[0] + n2[0], mz = n1[1] + n2[1], ml = Math.hypot(mx, mz) || 1, cos = Math.max(.35, ml/2), k = d/cos;
  return [p[0] + mx/ml*k, p[1] + mz/ml*k]; }
/* A road just outside a plot edge: roads under Surroundings snap to the nearest edge when dragged near it, run along it,
   and follow it when the plot is reshaped. Dragging one well away sets it free. */
function snapRoad(f){
  if (f.kind !== "road" || !S.plot.on || !S.plot.pts){ delete f.snap; return; }
  const P = S.plot.pts, sg = ringArea(P) > 0 ? 1 : -1; let best = null;
  for (let i=0;i<P.length;i++){ const a = P[i], b = P[(i+1)%P.length], ex = b[0]-a[0], ez = b[1]-a[1], L2 = ex*ex + ez*ez || 1;
    const t = Math.max(0, Math.min(1, ((f.x - a[0])*ex + (f.z - a[1])*ez)/L2)), n = edgeOut(a, b), off = f.width/2 + 1.5;
    const tx = a[0] + ex*t + n[0]*sg*off, tz = a[1] + ez*t + n[1]*sg*off, d = Math.hypot(f.x - tx, f.z - tz);
    if (!best || d < best.d) best = {d, i, t}; }
  if (best && best.d < 10){ f.snap = {i: best.i, t: +best.t.toFixed(3)}; followEdge(f); } else delete f.snap;
}
function followEdge(f){
  const P = S.plot.pts; if (!S.plot.on || !P || !f.snap || f.snap.i >= P.length){ delete f.snap; return; }
  const sg = ringArea(P) > 0 ? 1 : -1, a = P[f.snap.i], b = P[(f.snap.i+1)%P.length], n = edgeOut(a, b), off = f.width/2 + 1.5;
  f.x = Math.round((a[0] + (b[0]-a[0])*f.snap.t + n[0]*sg*off)*10)/10; f.z = Math.round((a[1] + (b[1]-a[1])*f.snap.t + n[1]*sg*off)*10)/10;
  f.angle = Math.round(((Math.atan2(b[1]-a[1], b[0]-a[0])*180/Math.PI) + 360) % 180);
}
/* When a corner is added to the plot halfway along side i, or corner k is taken away, the sides after it are renumbered: a
   road along one of them stays with its own side. Taking a corner away joins the two sides it was between into one: a
   road along either carries on along that if it's the same line, or is left where it was, free of the edge. */
const snappedRoads = () => (Array.isArray(S.site) ? S.site : []).filter(f => f.snap);
function cornerAdded(i){
  for (const f of snappedRoads()){ const {i: at, t} = f.snap; if (at > i) f.snap.i++; else if (at === i) f.snap = t < .5 ? {i, t: t*2} : {i: i + 1, t: t*2 - 1}; }
}
function cornerRemoved(k){
  const n = S.plot.pts.length + 1; // how many there were
  for (const f of snappedRoads()){ const at = f.snap.i;
    if (at !== k && at !== (k + n - 1) % n){ if (at > k) f.snap.i--; continue; }
    const {x, z, angle} = f, turned = () => { const d = Math.abs(f.angle - angle) % 180; return Math.min(d, 180 - d); }; snapRoad(f);
    if (!f.snap || Math.hypot(f.x - x, f.z - z) > 2 || turned() > 2){ Object.assign(f, {x, z, angle}); delete f.snap; } }
}
const followSnappedRoads = () => { for (const f of (Array.isArray(S.site) ? S.site : [])) if (f.snap) followEdge(f); };

/* The town round the ground, picked under Look > Architecture (each preset has its own). */
const TOWNS = {terraces:"Terraced streets", city:"City centre", retail:"Out of town: car parks and sheds", fields:"Open country"};
const HOUSE_WALLS = ["clad_historic", "white", "clad_brickmain", "clad_historic", "trim"], CAR_COLS = ["white", "dark", "site", "canvas", "steel", "white", "dark"];
let TREE_GEO = null;
function drawNeighbourhood(poly, site, bf){
  const style = TOWNS[S.town] ? S.town : "terraces"; if (S.scenery === "model") return;
  let seed = hashSeed(JSON.stringify([S.plot.on && S.plot.pts, S.sport, S.layout, S.seat, (S.sponsors || {}).title || "", style]));
  const rnd = () => { seed = (seed*16807) % 2147483647; return seed/2147483647; }, pick = a => a[Math.floor(rnd()*a.length)];
  /* How far the stadium really reaches in each direction, from everything built (floodlights and signature architecture
     too, but not the surroundings), so no street or house is built into it. */
  const NB = 72, far = new Float32Array(NB), bin = (x, z) => Math.floor((Math.atan2(z, x)/Math.PI + 1)*NB/2) % NB; let fx = 30, fz = 30;
  group.traverse(o => { const a = o.isMesh && !o.isInstancedMesh && !o.userData.site && o.geometry.attributes.position; if (!a) return;
    o.updateMatrixWorld(); const e = o.matrixWorld.elements, A = a.array, st = A.length > 3e4 ? 18 : 3;
    for (let i=0;i<A.length;i+=st){ const x = e[0]*A[i] + e[4]*A[i+1] + e[8]*A[i+2] + e[12], z = e[2]*A[i] + e[6]*A[i+1] + e[10]*A[i+2] + e[14], b = bin(x, z), r = Math.hypot(x, z);
      if (r > far[b]) far[b] = r; fx = Math.max(fx, Math.abs(x)); fz = Math.max(fz, Math.abs(z)); } });
  const B = ccwRing(poly || [[-fx-4,-fz-4],[fx+4,-fz-4],[fx+4,fz+4],[-fx-4,fz+4]]), n = B.length, blocked = site.map(f => featurePoly(f, 3));
  const free = p => { const b = bin(p[0], p[1]), r = Math.hypot(p[0], p[1]) - 4;
    return !inPoly(p, B) && !blocked.some(q => inPoly(p, q)) && r > far[b] && r > far[(b+1)%NB] && r > far[(b+NB-1)%NB]; };
  const at = (p, y) => [p[0], y, p[1]];
  // the point d metres out from the boundary, a fraction s of the way along edge i (between the corner mitres)
  const along = (i, s, d) => { const a = miterAt(B, i, d), b = miterAt(B, (i+1)%n, d); return [a[0] + (b[0]-a[0])*s, a[1] + (b[1]-a[1])*s]; };
  const len = (i, d) => { const a = along(i, 0, d), b = along(i, 1, d); return Math.hypot(b[0]-a[0], b[1]-a[1]); };
  const corners = (i, s0, s1, d0, d1) => [along(i,s0,d0), along(i,s1,d0), along(i,s1,d1), along(i,s0,d1)];
  const clear = (i, s0, s1, d0, d1) => corners(i, s0, s1, d0, d1).concat([along(i, (s0+s1)/2, (d0+d1)/2)]).every(free);
  const band = (key, i, d0, d1, y, s0 = 0, s1 = 1) => { const c = corners(i, s0, s1, d0, d1); quad(bf(key), at(c[0],y), at(c[1],y), at(c[2],y), at(c[3],y)); };
  const trees = [], tree = (p, k) => { if (free(p)) trees.push([p[0], p[1], k]); };
  // a street d0 to d1 out, in short lengths so it stops short of anything in its way
  const street = (i, d0, d1, lines, side = 2.5) => { const L = len(i, (d0+d1)/2), k = Math.max(1, Math.round(L/8)), m = (d0+d1)/2;
    for (let j=0;j<k;j++){ const s0 = j/k, s1 = (j+1)/k; if (!clear(i, s0, s1, d0, d1)) continue;
      if (side){ band("pavement", i, d0, d0 + side, .03, s0, s1); band("pavement", i, d1 - side, d1, .03, s0, s1); }
      band("road", i, d0 + side, d1 - side, .04, s0, s1); if (lines) band("white", i, m - .07, m + .07, .05, s0, s0 + (s1-s0)*.45); } };
  // a box of a building with walls, a flat roof and a band of windows on each floor, front and back
  const box = (i, s0, s1, d0, d1, h, key, roof, win = 3.5) => { const c = corners(i, s0, s1, d0, d1);
    for (let e=0;e<4;e++){ const p = c[e], q = c[(e+1)%4]; quad(bf(key), at(p,0), at(q,0), at(q,h), at(p,h)); }
    if (roof) quad(bf(roof), at(c[0],h), at(c[1],h), at(c[2],h), at(c[3],h));
    if (win) for (let y = 1.2; y < h - 1.5; y += win) for (const d of [d0 - .05, d1 + .05]) quad(bf("window"), at(along(i, s0 + .02*(s1-s0), d), y), at(along(i, s1 - .02*(s1-s0), d), y), at(along(i, s1 - .02*(s1-s0), d), y + 1.4), at(along(i, s0 + .02*(s1-s0), d), y + 1.4)); };
  // a terrace of houses: brick, a pitched slate roof, a chimney stack between every other pair
  const terrace = (i, s0, s1, d0, d1) => { const wall = pick(HOUSE_WALLS), eaves = 5.6 + rnd()*1.2, ridge = eaves + 2.6, m = (d0+d1)/2, c = corners(i, s0, s1, d0, d1), r0 = along(i, s0, m), r1 = along(i, s1, m);
    box(i, s0, s1, d0, d1, eaves, wall, null, 3.3);
    quad(bf("slate"), at(c[0],eaves), at(c[1],eaves), at(r1,ridge), at(r0,ridge)); quad(bf("slate"), at(c[2],eaves), at(c[3],eaves), at(r0,ridge), at(r1,ridge));
    tri(bf(wall), at(c[3],eaves), at(c[0],eaves), at(r0,ridge)); tri(bf(wall), at(c[1],eaves), at(c[2],eaves), at(r1,ridge));
    const nH = Math.max(1, Math.round((s1-s0)*len(i, d0)/5)); for (let k=2;k<nH;k+=2){ const p = along(i, s0 + (s1-s0)*k/nH, m); post(bf(wall), p[0], p[1], ridge - .6, ridge + 1.1, .8); } };
  // a car park: white bays and some parked cars, in rows d0 to d0 + 5
  const cars = (i, s0, s1, d0, fill) => { const L = len(i, d0 + 2.5);
    for (let k = s0*L + 1.25; k < s1*L - 1; k += 2.5){ const p = along(i, (k + 1.25)/L, d0 + 2.5); if (!free(p)) continue; band("white", i, d0, d0 + 5, .05, k/L, (k + .1)/L);
      if (rnd() < fill){ const q = along(i, (k + 1.25)/L + .001, d0 + 2.5), ang = Math.atan2(q[1]-p[1], q[0]-p[0]), c = Math.cos(ang), sn = Math.sin(ang), car = (lx, lz) => [p[0] + c*lx - sn*lz, p[1] + sn*lx + c*lz], key = pick(CAR_COLS);
        const cb = (y0, y1, w, l) => { const A = car(-w,-l), B2 = car(w,-l), C = car(w,l), D = car(-w,l);
          quad(bf(key), at(A,y1), at(B2,y1), at(C,y1), at(D,y1)); for (const [u, v] of [[A,B2],[B2,C],[C,D],[D,A]]) quad(bf(key), at(u,y0), at(v,y0), at(v,y1), at(u,y1)); };
        cb(.3, 1.0, .85, 2.1); cb(1.0, 1.45, .75, 1.2); } } };
  // blocks along each edge, d0 to d1 out, kept out of the corners (where the next edge's blocks are)
  const blocks = (i, d0, d1, lo, hi, gap, fn) => { const L = len(i, d0); let s = d1*.4 + 4;
    while (true){ const run = lo + rnd()*(hi - lo); if (s + run > L - d1*.4 - 4) break; const s0 = s/L, s1 = (s + run)/L; s += run + gap*(.6 + rnd()*.8); if (clear(i, s0, s1, d0, d1)) fn(s0, s1, L); } };
  let longest = 0; for (let i=1;i<n;i++) if (len(i, 15) > len(longest, 15)) longest = i;
  for (let i=0;i<n;i++){
    for (const d of {terraces:[20, 28, 54, 66], city:[22, 38, 64], retail:[50, 62, 74], fields:[14, 30, 50]}[style]) tree(miterAt(B, i, d), .8 + rnd()*.5); // a few trees in each corner, off the streets
    if (style === "terraces"){
      street(i, 1, 13, true); street(i, 39, 49, true);
      for (let s = 6; s < len(i, 12) - 6; s += 11) tree(along(i, s/len(i, 12), 11.8), .8 + rnd()*.4);
      const park = i === longest ? [.3, .6] : null;
      blocks(i, 15, 61, 20, 50, 9, (s0, s1, L) => { // three rows of houses, the first two back to back, with a side street after each block
        band("road", i, 13, 61, .035, s1 + 1/L, Math.min(1, s1 + 7/L));
        if (park && s1 > park[0] && s0 < park[1]){ band("road", i, 13, 37, .035, s0, s1); cars(i, s0, s1, 16, .4); cars(i, s0, s1, 25, .3); }
        else terrace(i, s0, s1, 15, 23);
        if (rnd() < .85) terrace(i, s0, s1, 29, 37); if (rnd() < .85) terrace(i, s0, s1, 51, 59);
        for (const d of [26, 64]) if (rnd() < .6) tree(along(i, (s0 + s1)/2 + (rnd() - .5)*(s1 - s0), d), .7 + rnd()*.4); });
      blocks(i, 75, 95, 20, 45, 70, (s0, s1) => box(i, s0, s1, 75, 75 + 12 + rnd()*10, 12 + rnd()*20, pick(["concrete", "clad_brutalist", "white", "clad_regular"]), "roofSolid")); }
    else if (style === "city"){
      street(i, 1, 17, true, 4); street(i, 47, 57, true);
      for (let s = 5; s < len(i, 3) - 5; s += 9) tree(along(i, s/len(i, 3), 3), .9);
      blocks(i, 19, 45, 22, 48, 10, (s0, s1, L) => { band("road", i, 17, 47, .035, s1 + 1/L, Math.min(1, s1 + 9/L));
        box(i, s0, s1, 19, 32 + rnd()*13, 12 + rnd()*20, pick(["clad_historic", "concrete", "white", "clad_regular", "clad_brickmain", "stone"]), "roofSolid"); });
      blocks(i, 59, 80, 16, 30, 30, (s0, s1) => box(i, s0, s1, 59, 75 + rnd()*5, 26 + rnd()*48, pick(["concrete", "white", "clad_modern", "clad_brutalist"]), "roofSolid")); }
    else if (style === "retail"){
      street(i, 1, 11, true, 1.5); street(i, 13, 45, false, 0);
      for (const d of [14, 20, 30, 36]) cars(i, 0, 1, d, .45);
      blocks(i, 52, 90, 40, 90, 30, (s0, s1) => { const h = 8 + rnd()*4, d1 = 80 + rnd()*10;
        box(i, s0, s1, 52, d1, h, pick(["clad_regular", "white", "clad_modern", "steel"]), "roofSolid", 0);
        quad(bf("dark"), at(along(i, s0, 51.9), h - 2), at(along(i, s1, 51.9), h - 2), at(along(i, s1, 51.9), h), at(along(i, s0, 51.9), h));
        quad(bf("window"), at(along(i, s0 + .3*(s1-s0), 51.9), 0), at(along(i, s1 - .3*(s1-s0), 51.9), 0), at(along(i, s1 - .3*(s1-s0), 51.9), 4), at(along(i, s0 + .3*(s1-s0), 51.9), 4)); });
      for (let s = 4; s < len(i, 48) - 4; s += 9) tree(along(i, s/len(i, 48), 48), 1 + rnd()*.3); }
    else {
      street(i, 1, 7, false, 0);
      for (let s = 3; s < len(i, 10) - 3; s += 7 + rnd()*5) tree(along(i, s/len(i, 10), 10 + rnd()*2), .9 + rnd()*.4); // a hedgerow of trees along the lane
      blocks(i, 70, 92, 18, 30, 150, (s0, s1) => { const c = corners(i, s0, s1, 70, 82), r0 = along(i, s0, 76), r1 = along(i, s1, 76); box(i, s0, s1, 70, 82, 5, "clad_historic", null, 0); // a barn
        quad(bf("roofGreen"), at(c[0],5), at(c[1],5), at(r1,8), at(r0,8)); quad(bf("roofGreen"), at(c[2],5), at(c[3],5), at(r0,8), at(r1,8)); });
      for (let k=0;k<14;k++){ const d = 20 + rnd()*150; tree(along(i, rnd(), d), 1 + rnd()*.6); } }
  }
  // the trees, as one instanced set: a trunk and a rounded crown in a few shades of green
  const cap = LIGHT ? 120 : 260; if (trees.length > cap) trees.length = cap;
  if (trees.length){
    TREE_GEO = TREE_GEO || {trunk: new THREE.CylinderGeometry(.18, .26, 3, 5), crown: new THREE.IcosahedronGeometry(2.6, 0), mat: new THREE.MeshStandardMaterial({roughness:.95})};
    TREE_GEO.trunk.keep = TREE_GEO.crown.keep = TREE_GEO.mat.keep = true;
    const tm = new THREE.InstancedMesh(TREE_GEO.trunk, M.dark, trees.length), cm = new THREE.InstancedMesh(TREE_GEO.crown, TREE_GEO.mat, trees.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), greens = [0x3f6b34, 0x4d7a3a, 0x355f2e, 0x5a7f3e, 0x2f5530];
    trees.forEach(([x, z, k], j) => { s.set(k, k, k); m4.compose(v.set(x, 1.5*k, z), q, s); tm.setMatrixAt(j, m4);
      q.setFromAxisAngle(v.set(0, 1, 0), rnd()*6.3); s.set(k*(.9 + rnd()*.3), k*(.9 + rnd()*.5), k*(.9 + rnd()*.3)); m4.compose(v.set(x, 3*k + 1.8*k, z), q, s); cm.setMatrixAt(j, m4);
      cm.setColorAt(j, col.setHex(greens[Math.floor(rnd()*greens.length)])); q.identity(); });
    for (const m of [tm, cm]){ m.userData.stadium = true; group.add(m); } } // no shadows: it's only scenery
}
