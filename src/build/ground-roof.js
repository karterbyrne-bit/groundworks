/* ================= the one roof's structure =================
   What holds up the one roof over the whole ground, drawn round the ring of slices build() lays out for it: P(i, d) is
   a point d out along slice i, dIn/dOut its inner and outer edges, Y(i)(f) the roof's height a share f of the way out,
   cum how far round the ring each slice is. Every roof but a hidden one gets slim rafters under the sheeting; deep
   trusses hang under it front to back on columns behind the stands; a deep girder runs round the top of it on great corner
   towers, with trusses reaching in, as at San Siro; or four great corner masts hold it on cables, as at Cardiff. room(i):
   how far out slice i can go before the plot's edge or a road, so the towers and masts stand inside it. Returns the highest point it reaches. */
function groundRoofStructure(R){
  const {n, P, dIn, dOut, Y, buf, gr, cum, grow, room = () => Infinity, on = () => true} = R, sb = buf(gr.colour ? tint("steel", gr.colour) : "steel"), kind = gr.support; // the steel in its own colour, if it has one
  const at = (i, f, y) => { const q = P(i, lerp(dIn[i], dOut[i], f)); return [q[0], y, q[1]]; };
  const every = step => { const out = []; let next = step/2; for (let i=0;i<n;i++) if (cum[i] >= next){ if (on(i)) out.push(i); next += step; } return out; };
  let top = 0;
  const cornerSlices = all => [[1,1],[1,-1],[-1,1],[-1,-1]].map(([sx, sz]) => { let best = 0, bd = -2; // the slice pointing most nearly at each corner
    for (let i=0;i<n;i++){ const p0 = P(i, dIn[i]), p1 = P(i, dOut[i]), dx = p1[0]-p0[0], dz = p1[1]-p0[1], l = Math.hypot(dx, dz) || 1, d = (dx*sx + dz*sz)/(l*Math.SQRT2); if (d > bd){ bd = d; best = i; } } return best; }).filter(i => all || on(i));
  if (kind !== "none") for (const i of every(kind === "trusses" ? 6 : 8)){ const a = Y(i); // rafters under the sheeting
    for (let k=0;k<4;k++) bar(sb, at(i, k/4, a(k/4) - .25), at(i, (k+1)/4, a((k+1)/4) - .25), .22); }
  if (kind === "trusses") for (const i of every(12)){ const a = Y(i), K = 6, t = f => a(f) - .3, b = f => a(f) - 1.1 - 3.4*f; // deepest at the back, where it's held
    for (let k=0;k<K;k++){ const f0 = k/K, f1 = (k+1)/K;
      bar(sb, at(i, f0, t(f0)), at(i, f1, t(f1)), .32); bar(sb, at(i, f0, b(f0)), at(i, f1, b(f1)), .32);
      bar(sb, at(i, f1, t(f1)), at(i, f1, b(f1)), .18); bar(sb, k % 2 ? at(i, f0, t(f0)) : at(i, f0, b(f0)), k % 2 ? at(i, f1, b(f1)) : at(i, f1, t(f1)), .16); }
    bar(sb, at(i, 0, t(0)), at(i, 0, b(0)), .18);
    const c = P(i, dOut[i] - .6); post(buf("column"), c[0], c[1], 0, b(1), .7); }
  if (kind === "girders"){ // San Siro: four deep box girders, dead straight, from one great corner tower to the next, with trusses reaching in from them
    const D = 7.5, tw = cornerSlices(true).map(i => P(i, Math.min(dOut[i] + 5, room(i) - 4))), tops = [0, 0, 0, 0];
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]){ const p = tw[a], q = tw[b], d = [q[0]-p[0], q[1]-p[1]], hits = [];
      for (let i=0;i<n;i++){ const p0 = P(i, dIn[i]), p1 = P(i, dOut[i]), v = [p1[0]-p0[0], p1[1]-p0[1]], w = [p[0]-p0[0], p[1]-p0[1]], den = v[0]*d[1] - v[1]*d[0]; if (Math.abs(den) < 1e-6 || !on(i)) continue;
        const f = (w[0]*d[1] - w[1]*d[0])/den, u = (w[0]*v[1] - w[1]*v[0])/den; if (f > .1 && f < 3 && u > 0 && u < 1) hits.push({i, f, u}); } // where the girder crosses over each slice of the roof
      if (!hits.length || !hits.some(h => Math.abs(h.u - .5) < .2)) continue; // (nothing under it: that stand's left out)
      const y = Math.max(...hits.map(h => Math.max(Y(h.i)(0), Y(h.i)(1)))) + .5; boxTruss(sb, p, q, y, D, 1.9); tops[a] = Math.max(tops[a], y + D); tops[b] = Math.max(tops[b], y + D);
      let next = -1; for (const h of hits.sort((x, z) => x.u - z.u)){ const s = h.u*Math.hypot(d[0], d[1]); if (s < next) continue; next = s + 18; const Yi = Y(h.i), K = 6, t = k => at(h.i, h.f*k, lerp(Yi(0) + .35, y + D, k)); // down from the girder to the roof's inner edge
        for (let k=0;k<K;k++){ const a1 = t(k/K), b1 = t((k+1)/K), g = Math.min(1, h.f*(k+1)/K), r = at(h.i, g, Yi(g) + .35); bar(sb, a1, b1, .4); if (h.f*(k+1)/K <= 1.02){ bar(sb, b1, r, .2); bar(sb, a1, r, .16); } } } }
    tw.forEach((q, k) => { if (tops[k]){ post(buf("concrete"), q[0], q[1], 0, tops[k] + 1.5, 7); grow(q[0], q[1]); top = Math.max(top, tops[k] + 1.5); } }); }
  if (kind === "cornermasts"){ // Cardiff: four great masts just outside the corners, each holding the roof up on a fan of cables, with a backstay to the ground
    const cb = buf("cable"), k = Math.max(2, Math.round(n/14));
    for (const i of cornerSlices()){ const d = Math.min(dOut[i] + 8, room(i) - 2), q = P(i, d), mt = Y(i)(1) + 38, tip = [q[0], mt, q[1]];
      post(sb, q[0], q[1], 0, mt, 1.4); top = Math.max(top, mt); grow(q[0], q[1]);
      for (const j of [i - 2*k, i - k, i, i + k, i + 2*k]){ const s = (j + n) % n; if (!on(s)) continue; for (const f of [.15, .6]) bar(cb, tip, at(s, f, Y(s)(f)), .09); } // the fan, out along both sides
      const back = P(i, Math.min(d + 22, room(i) - 1)); bar(cb, [q[0], mt - 1, q[1]], [back[0], 0, back[1]], .12); } }
  return top;
}
/* How far below its highest the one roof comes down at each slice of its ring, so it can follow each stand's height
   rather than stay level all the way round: it stays the same height above whichever stand is nearest (eased round the
   corners, so it doesn't step), and comes down that much. All nothing when it's level, or closed over the floor. drop.near(x, z) is the
   drop at the slice nearest a point, for the stands' screens and floodlights hung from it. */
/* How high the back of the stands reaches under each point of the roof's outer edge (the nearest stand's back wall). */
function standTopsUnder(n, P, dOut, anchors){
  const pts = []; for (const g of anchors) for (let i=0;i<g.m;i++){ const x = g.info[i]; if (x) pts.push([...g.pt(i, x.back), Math.max(4, x.top)]); }
  if (!pts.length) return null;
  const h = []; for (let i=0;i<n;i++){ const q = P(i, dOut[i]); let best = Infinity, y = 4; for (const p of pts){ const d = (p[0]-q[0])**2 + (p[1]-q[1])**2; if (d < best){ best = d; y = p[2]; } } h.push(y); }
  return h;
}
function groundRoofDrop(gr, n, P, dOut, anchors){
  const zero = Object.assign(new Array(n).fill(0), {near:() => 0}); if (gr.height !== "stands" || gr.cover === "closed") return zero;
  const h = standTopsUnder(n, P, dOut, anchors); if (!h) return zero;
  const k = Math.max(1, Math.round(n/30)), sm = h.map((_, i) => { let t = 0; for (let j=-k;j<=k;j++) t += h[(i + j + n) % n]; return t/(2*k + 1); }), hi = Math.max(...sm);
  const drop = sm.map(y => hi - y);
  drop.near = (x, z) => { let best = Infinity, b = 0; for (let i=0;i<n;i++){ const q = P(i, dOut[i]), d = (q[0]-x)**2 + (q[1]-z)**2; if (d < best){ best = d; b = drop[i]; } } return b; };
  return drop;
}
/* Stand by stand: each stand can be left out from under the one roof (keeping a roof of its own, or none), or have the roof
   over it reach further, sit higher or lower, or tilt more than the rest. A corner is under it only if both its stands are,
   and a roof closed over the floor covers everything. grSide(s): that stand's settings; underGroundRoof(key): whether a
   stand (a side, a corner's key, or the bowl) is under it. */
const grSide = s => (S.stands && S.stands[s] && S.stands[s].groof) || {};
function underGroundRoof(key){
  if (!(S.groundRoof && S.groundRoof.on)) return false; if (S.groundRoof.cover === "closed") return true;
  const c = CORNERS.find(c2 => c2.key === key); if (c) return grSide(c.a).under !== false && grSide(c.b).under !== false;
  return !(key in S.stands) || grSide(key).under !== false;
}
/* For each slice of the roof's ring: whether it's there (on), and how much further it reaches, how much higher it sits and
   how much more it tilts (as a slope). Each slice goes by the outermost stand straight out along it (a corner stand by both
   its stands), with the reach, height and tilt eased along so the roof doesn't step from one stand to the next. Where
   there's only the lower bowl, it goes by the side with no tiers of its own that the slice is on: left out, it takes the
   corners beside it out too, as a roof of its own can wrap round them. */
function groundRoofPer(gr, n, o, v, anchors, tags, nc){
  const val = key => { const c = CORNERS.find(c2 => c2.key === key), sides = c ? [c.a, c.b] : key in S.stands ? [key] : [];
    const on = gr.cover === "closed" || sides.every(s => grSide(s).under !== false), avg = k => sides.length ? sides.reduce((t, s) => t + (+grSide(s)[k] || 0), 0)/sides.length : 0;
    return {on, reach: avg("reach"), lift: avg("lift"), tk: Math.tan(avg("tilt")*Math.PI/180)}; };
  const bare = s => S.stands[s] && !S.stands[s].tiers.length;
  const overBowl = i => { const pc = bowlPiece(tags[i], nc), sides = pc.corner ? [pc.before, pc.after] : [pc.key], own = sides.filter(bare), out = s => grSide(s).under === false, avg = k => own.reduce((t, s) => t + (+grSide(s)[k] || 0), 0)/sides.length;
    return {on: gr.cover === "closed" || !(own.some(out) || sides.every(out)), reach: avg("reach"), lift: avg("lift"), tk: Math.tan(avg("tilt")*Math.PI/180)}; };
  const pts = []; for (const g of anchors) for (let i=0;i<g.m;i++){ const x = g.info[i]; if (x) pts.push([...g.pt(i, (x.front + x.back)/2), g.key]); }
  const raw = o.map((p, i) => { const l = Math.hypot(v[i][0], v[i][1]) || 1, u = [v[i][0]/l, v[i][1]/l]; let far = -Infinity, near = Infinity, kFar = "", kNear = "";
    for (const t of pts){ const r = [t[0]-p[0], t[1]-p[1]], along = r[0]*u[0] + r[1]*u[1], side = Math.abs(r[0]*u[1] - r[1]*u[0]); if (along <= 0) continue;
      if (side < 4){ if (along > far){ far = along; kFar = t[2]; } } else if (side < near){ near = side; kNear = t[2]; } }
    return (kFar || kNear) === "B" && isHybrid() ? overBowl(i) : val(kFar || kNear); }); // (the outermost stand straight out along the slice: a stand on top of a bowl, not the bowl under it)
  const k = Math.max(1, Math.round(n/30)), ease = f => raw.map((_, i) => { let t = 0; for (let j=-k;j<=k;j++) t += raw[(i + j + n) % n][f]; return t/(2*k + 1); });
  const reach = ease("reach"), lift = ease("lift"), tk = ease("tk");
  return raw.map((r, i) => ({on: r.on, reach: reach[i], lift: lift[i], tk: tk[i]}));
}
/* Folds each slice's extra height into how far the roof comes down there (so everything hung from it follows), and finds
   the extra tilt nearest a point, for the screens and floodlights hung from it. */
function groundRoofLift(drop, per, n, P, dOut){
  for (let i=0;i<n;i++) drop[i] -= per[i].lift;
  const nearest = (x, z) => { let best = Infinity, b = 0; for (let i=0;i<n;i++){ const q = P(i, dOut[i]), d = (q[0]-x)**2 + (q[1]-z)**2; if (d < best){ best = d; b = i; } } return b; };
  drop.near = (x, z) => drop[nearest(x, z)]; drop.tk = (x, z) => per[nearest(x, z)].tk; drop.on = (x, z) => per[nearest(x, z)].on;
  return drop;
}
/* Famous roofs to start the one roof from: its own settings, plus the signature architecture that goes with it. */
const FAMOUS_ROOFS = {
  wembley:{label:"Wembley: a ring under an arch", roof:{shape:"oval", cover:"ring", mat:"translucent", support:"none", reach:6, back:2, lift:6, tilt:6, curve:.2, wall:false}, arch:{arch:true}},
  allianz:{label:"Allianz Arena: glowing cushions all round", roof:{shape:"oval", cover:"ring", mat:"cushion", support:"none", reach:4, back:1.5, lift:3, tilt:2, curve:.35, wall:true}, arch:{skin:"cushion", skinShape:"round"}},
  etihad:{label:"Etihad: masts and cables", roof:{shape:"follow", cover:"ring", mat:"metal", support:"masts", reach:3, back:1.5, lift:5, tilt:4, curve:0, wall:false}},
  sansiro:{label:"San Siro: red girders on towers", roof:{shape:"follow", cover:"ring", mat:"translucent", support:"girders", colour:"#c8102e", reach:2, back:3, lift:6, tilt:0, curve:0, wall:false}, arch:{ramps:true}},
  stadefrance:{label:"Stade de France: a floating ellipse on needle masts", roof:{shape:"oval", cover:"ring", mat:"translucent", support:"masts", reach:12, back:2, lift:10, tilt:2, curve:0, wall:false}},
  cardiff:{label:"Cardiff: a roof that closes, on four corner masts", roof:{shape:"follow", cover:"closed", opening:.55, mat:"metal", support:"cornermasts", reach:3, back:1.5, lift:5, tilt:3, curve:0, wall:false}},
  trussed:{label:"Old-school: deep trusses on columns", roof:{shape:"follow", cover:"ring", mat:"metal", support:"trusses", reach:2, back:1.5, lift:4, tilt:4, curve:0, wall:false}},
};
