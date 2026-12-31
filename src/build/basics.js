/* ================= build ================= */
let LAST = null, LAST_REGIONS = [], tab = "N";
/* Who gets a corner. Each stand says how far it wraps round into the corner at each end (0 to 1) and, with separate
   stands, how far its straight runs past the pitch there. Only one stand can push straight into a corner, and a stand can't
   run into another's wrap; two wraps that overlap meet in proportion. Whatever is left between them is the corner's gap:
   left open, or given a corner stand of its own. Or, set under Corners (cut), both stands run on past the pitch, the way
   Anfield's do, with their front corners clipped to pass each other: a narrow gap between them, or just a barrier (see clippedEnds). */
/* A side with no tiers of its own whose roof covers the lower bowl below it. That roof wraps into its corners too, over
   whatever its neighbours leave: it never takes seats, or a corner stand's place, from them. */
const roofOnly = s => { const st = S.stands[s]; return isHybrid() && !underGroundRoof(s) && !!st && !st.tiers.length && !!st.roof && st.roof.shape !== "none" && !bowlGone(s); };
const canRunOn = () => layoutOf() === "stands" || (layoutOf() === "hybrid" && (!S.outer || (S.outer.shape || "follow") === "follow")); // (not where upper tiers follow an oval: there they bend round to it)
function cornerPlan(c){
  const lay = layoutOf(), A = S.stands[c.a], B = S.stands[c.b], on = st => !!(st && st.tiers.length);
  const w = v => Math.max(0, Math.min(1, +v || 0));
  const cc = S.corners[c.key] || {};
  let wa = on(A) ? w(A.wrap1) : 0, wb = on(B) ? w(B.wrap0) : 0, ra = 0, rb = 0; const cut = canRunOn() && on(A) && on(B) && CUT_GAP[cc.cut] ? cc.cut : null;
  if (cut && lay !== "stands") wa = wb = 0;
  if (lay === "stands"){
    ra = on(A) && !wa ? +A.run1 || 0 : 0; rb = on(B) && !wb ? +B.run0 || 0 : 0;
    if (cut) wa = wb = ra = rb = 0;
    if (ra > 0){ wb = 0; rb = Math.min(rb, 0); }          // the first stand runs straight into the corner: the other stops at the pitch
    else if (wa > 0) rb = Math.min(rb, 0);                // it wraps in: the other can wrap to meet it, but not push straight in
    else if (rb > 0) ra = Math.min(ra, 0);
  }
  const la = roofOnly(c.a), lb = roofOnly(c.b);
  if ((la || lb) && !(cc.mode === "stand" && S.cornerCustom.length)){
    if (la) wa = Math.min(w(A.wrap1), lb ? 1 : 1 - wb); if (lb) wb = Math.min(w(B.wrap0), la ? 1 : 1 - wa); }
  let meet = false;
  if (la !== lb){} // (a roof on its own stops at its neighbour; only two stands, or two roofs, join up)
  else if (wa + wb > 1){ const t = wa + wb; wa /= t; wb /= t; meet = true; }
  else if (wa + wb > 0.97 && wa > 0 && wb > 0) meet = true;
  const lo = wa, hi = 1 - wb;
  const gap = !cut && !meet && hi - lo > 0.04 && ra <= 0 && rb <= 0 ? [lo, hi] : null;
  return {wa, wb, ra, rb, meet, gap, cut, stand: !!(gap && cc.mode === "stand" && S.cornerCustom.length)};
}
/* The shape of a stand that runs on past the pitch at an end where the next one does too (Anfield's stands, from above): its
   front corner is clipped on the diagonal so the two pass each other, then it has a square end, and a side stand's back
   corner is trimmed off. The rows and gangways stay straight, and are simply cut off at that outline.
   axis: the way the stand runs; lo, hi: its two ends, each {at: where the clip starts at the front row, run: how far past that
   the square end is, trim} or null for a plain end; front, back: the distances of its first and last rows.
   Returns the bend each slice is given (see slicePt): clip(d) is its point at distance d, off(d) whether it's been cut off there. */
const CUT_GAP = {gap:2.1, barrier:.12}, GAP_WAY = 2.3; // GAP_WAY: how wide the way out along the gap is
function clippedEnds(axis, n, lo, hi, front, back){
  if (!lo && !hi) return null;
  const lim = (e, d) => e ? Math.min(e.at + Math.min(d - front, e.run), e.at + e.run - Math.max(0, d - (back - e.trim))) : 1e9;
  const kinks = [front, back, ...[lo, hi].flatMap(e => e ? [front + e.run, back - e.trim] : [])].sort((a, b) => a - b);
  let i = 0;
  return (o, v) => { const u = o[0]*axis[0] + o[1]*axis[1], k = i++, L = d => -lim(lo, d) + k*.004, H = d => lim(hi, d) - (n - 1 - k)*.004; // (a hair apart, so cut slices keep their order)
    return {kinks, clip: d => { const s = Math.max(L(d), Math.min(H(d), u)) - u; return [o[0] + d*v[0] + s*axis[0], o[1] + d*v[1] + s*axis[1]]; }, off: d => u < L(d) + .75 || u > H(d) - .75}; };
}
/* One side made to run on dead straight: from its middle to each end asked for, its slices run square to the side instead
   of following the bowl round. s: the side; ends: for each end, how far from the middle of the pitch it reaches, or null to
   leave that end as it is; tagAt(u): the place on the bowl u along the side (or else taken from the slices replaced). */
function runOn(g, s, ends, tagAt){
  const n = SIDE_DIR[s], ax = SIDE_DIR[CORNERS.find(c => c.a === s).b], along = q => q[0]*ax[0] + q[1]*ax[1], out = q => q[0]*n[0] + q[1]*n[1];
  let m = -1; g.o.forEach((q, i) => { if (out(g.v[i]) > .9*Math.hypot(...g.v[i]) && (m < 0 || Math.abs(along(q)) < Math.abs(along(g.o[m])))) m = i; });
  if (m < 0) return g;
  if (!tagAt) tagAt = u => { const e = u < along(g.o[m]) ? -1 : 1; let i = m; while (g.o[i + e] && e*(along(g.o[i + e]) - u) <= 0 && out(g.v[i + e]) > 0) i += e; return g.tag[i]; };
  const u0 = along(g.o[m]), w = out(g.o[m]), row = far => { const k = Math.max(1, Math.ceil(Math.abs(far - u0)/4)); return Array.from({length:k}, (_, i) => u0 + (far - u0)*(i + 1)/k); };
  const us = [...(ends[0] == null ? [] : row(-ends[0]).reverse()), u0, ...(ends[1] == null ? [] : row(ends[1]))], a = ends[0] == null ? m : 0, b = ends[1] == null ? m + 1 : g.o.length;
  const pre = ends[0] == null ? [0, a] : [0, 0], post = ends[1] == null ? [b, g.o.length] : [0, 0], join = (k, mid) => [...g[k].slice(...pre), ...mid, ...g[k].slice(...post)];
  const o = join("o", us.map(u => [n[0]*w + ax[0]*u, n[1]*w + ax[1]*u]));
  return {o, v:join("v", us.map(() => n)), closed:false, tag:join("tag", us.map(tagAt)), frac:o.map((_, i) => i/Math.max(1, o.length - 1))};
}
/* How far round a rounded corner of the bowl (as a share of the corner) a stand on top must carry on for its front, d
   out from the play, to reach the end of the pitch: the corner's curve starts r short of the pitch's end, so without
   this the stands above stop short of the corner flags. */
const cornerReach = (r, d, shape) => shape === "square" || !(r > 0) ? 0 : Math.asin(Math.min(1, r/(r + Math.max(0, d))))/(Math.PI/2);
/* How far round a corner (0 to 1) a side of the bowl carries on: mine and theirs are the two sides' shares of it, back and
   nbBack at least how far each goes to reach the corner flags. A roof on its own stops where the next stand starts or, if
   that has a flat end and the roof gets as far, goes all the way and is trimmed to it (flat: see roofToWalls). */
function sideTurn(s, nb, mine, theirs, back, nbBack, flat){
  const far = Math.max(mine, back); if (!roofOnly(s) || !(mine > 0) || !S.stands[nb].tiers.length) return far;
  return flat && S.stands[nb].squareEnds && mine + theirs > .97 ? 1 : Math.min(far, 1 - Math.max(theirs, nbBack));
}
/* Trims a roof on its own (side s) to the flat end walls of the stands either side of it: whatever would run on into one is
   held at its wall. geoOf(k): the slices of side k. Returns the bend for each slice (see slicePt), or null if there are none. */
const SIDE_OUT = {N:[0,-1], S:[0,1], E:[1,0], W:[-1,0]};
function roofToWalls(s, geoOf, set){
  const n = SIDE_OUT[s], walls = SIDES.filter(k => k !== s && k !== OPPOSITE[s] && S.stands[k].tiers.length && S.stands[k].squareEnds)
    .map(k => { const m = SIDE_OUT[k], g = geoOf(k), dot = (p, q) => p[0]*q[0] + p[1]*q[1], up = profile(S.bowl.tiers.concat(S.stands[k].tiers), set)[S.bowl.tiers.length], f = up ? up.front : set;
      return {m, at: Math.max(...g.o.map(o => dot(o, n))) + .15, front: Math.max(...g.o.map((o, i) => dot(o, m) + f*dot(g.v[i], m)))}; }); // (its end wall, and its front row)
  return walls.length ? (o, v) => { const out = v[0]*n[0] + v[1]*n[1], w = walls.find(w => { const m = v[0]*w.m[0] + v[1]*w.m[1]; // (only the slices that would still be short of the wall's line where the stand begins)
      return m > .001 && (out < 1e-6 || o[0]*w.m[0] + o[1]*w.m[1] + m*(w.at - o[0]*n[0] - o[1]*n[1])/out > w.front); }); if (!w) return null;
    const short = d => w.at - (o[0] + d*v[0])*n[0] - (o[1] + d*v[1])*n[1]; // how far inside the wall it is, that far out
    return {kinks:[], clip: d => { const u = Math.max(0, short(d)); return [o[0] + d*v[0] + u*n[0], o[1] + d*v[1] + u*n[1]]; }, off: d => short(d) > 0}; } : null;
}
/* A tier's row count for fixes: on a bowl with its own rows per side, its deepest side. Setting it trims every side to it. */
const variesBySide = tr => !!(tr && tr.sideRows && S.bowl.varyRows && S.bowl.tiers.includes(tr));
const rowsOf = tr => variesBySide(tr) ? Math.max(tr.rows, ...Object.values(tr.sideRows)) : tr.rows;
function setRows(tr, v){ if (variesBySide(tr)){ for (const k in tr.sideRows) tr.sideRows[k] = Math.min(tr.sideRows[k], v); tr.rows = Math.min(tr.rows, v); } else tr.rows = v; }
/* A material in a colour picked in the editor: a copy of a shared one, kept for as long as a build uses it.
   Copies the last build didn't use are freed (see sweepMats), so dragging a colour picker doesn't fill up memory. */
const M_BASE = new Set(Object.keys(M)), M_USED = new Set();
function tint(base, hex){
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return base;
  const k = base + "_" + hex.slice(1).toLowerCase();
  if (!M[k]){ M[k] = M[base].clone(); M[k].color.set(hex); if (base === "seatBack") M[k].color.multiplyScalar(0.8); if (M[k].userData.weather) weather(M[k], M[k].userData.weather); }
  M_USED.add(k); return k;
}
function sweepMats(){
  for (const k in M) if (!M_BASE.has(k) && !M_USED.has(k)){ M[k].dispose(); delete M[k]; }
  M_USED.clear();
  for (const k in signTex) if (!SIGN_USED.has(k)){ const m = signTex[k]; m.map.dispose(); m.edge.dispose(); m.dispose(); delete signTex[k]; }
  SIGN_USED.clear();
  for (const k in faceMats) if (k !== clubOf()[0] + S.sport){ faceMats[k].dispose(); delete faceMats[k]; }
  for (const k in boardTex) if (k !== clubOf()[0] + S.sport){ boardTex[k].dispose(); delete boardTex[k]; }
  for (const k in adMats) if (!ADS_USED.has(k)){ adMats[k].map.dispose(); adMats[k].dispose(); delete adMats[k]; }
  ADS_USED.clear();
}
const fmt = n => Math.round(n).toLocaleString("en-GB");
/* Seats from the end of a row to its first gangway, where the row ends at the end of a stand (a gangway at one end only). */
const gangEndOf = () => S.design.gangEnd != null ? S.design.gangEnd : Math.min(14, Math.floor(S.design.gangEvery/2));
const lerp = (a,b,f) => a + (b-a)*f;

/* ---------- bowl pieces ----------
   Going round the ring, a bowl is eight pieces: the SE corner, the opposite side, the SW corner, the west end and so on.
   Any of them can be left out (a horseshoe, say), and each side can have its own number of rows, with the corners
   blending smoothly from one side's depth to the next. */
const BOWL_PIECES = ["SE","S","SW","W","NW","N","NE","E"];
const CORNER_AFTER = ["S","W","N","E"], CORNER_BEFORE = ["E","S","W","N"];
const bowlGone = k => !!(S.bowl.removed && S.bowl.removed[k]);
function bowlPiece(tag, nc){
  const tot = 4*(nc+1), tg = ((tag % tot) + tot) % tot, g = Math.min(3, Math.floor(tg/(nc+1))), loc = tg - g*(nc+1);
  return loc <= nc + 1e-6 ? {key:GROUP_KEY[g], corner:true, f: nc ? Math.min(1, loc/nc) : 0.5, before:CORNER_BEFORE[g], after:CORNER_AFTER[g]}
    : {key:CORNER_AFTER[g], corner:false, f: loc - nc}; // f: how far along the side, corner to corner
}
const sideRowsOf = (tr, s) => S.bowl.varyRows && tr.sideRows && tr.sideRows[s] != null ? Math.max(0, tr.sideRows[s]) : tr.rows;
const sideTypeOf = (tr, s) => S.bowl.varyRows && tr.sideType && TYPES[tr.sideType[s]] ? tr.sideType[s] : tr.type;
/* A stand's tier can have a different number of rows at its right-hand end (seen from the play) from its left, getting
   deeper or shallower steadily along the stand; and it can curve down towards both ends, like the upper
   tiers at the Emirates or Benfica: deepest in the middle, easing away to fewer rows (none at all, at 100%) at each end. u: how far along the stand
   this slice is, 0 to 1 (null on a closed ring). */
const rowsAlong = (tiers, from, u) => u == null || !tiers.some((tr,k) => k >= from && ((tr.rowsEnd != null && tr.rowsEnd !== tr.rows) || tr.taper > 0)) ? tiers
  : tiers.map((tr,k) => { if (k < from || !((tr.rowsEnd != null && tr.rowsEnd !== tr.rows) || tr.taper > 0)) return tr;
      const f = Math.min(1, Math.max(0, u)), e = (1 - Math.cos(Math.PI*Math.abs(2*f - 1)))/2, r = lerp(tr.rows, tr.rowsEnd == null ? tr.rows : tr.rowsEnd, f)*(1 - (tr.taper || 0)*e);
      return r < .5 ? Object.assign({}, tr, {rows: 1, ghost: true}) : Object.assign({}, tr, {rows: Math.max(1, r)}); }); // (where it runs out, laid out but not built, so anything above stays up)
const withRows = (tiers, f) => tiers.map((tr,k) => Object.assign({}, tr, {rows:f(tr,k)}));
const onSide = (tr, s) => Object.assign({}, tr, {type:sideTypeOf(tr, s), rows:sideRowsOf(tr, s)}); // a bowl tier as built on one side
/* The bowl's tiers at one point round the ring: that side's seating and rows, a blend in a corner, or nothing where it's
   left out. A corner between two kinds of seating blends the depth and keeps the roomier kind (seats over terracing) all the way round. */
function bowlTiersAt(tag, nc){
  const T = bowlTiersFlat(tag, nc); if (!T.some(t => t.taper)) return T;
  /* A tier can slope down towards the corners, like the Emirates' upper tier: deepest at the middle of each side, then
     falling away smoothly so the corners have the fewest rows. */
  const pc = bowlPiece(tag, nc), d = pc.corner ? 1 : Math.abs(2*pc.f - 1);
  const k = (1 - Math.cos(Math.PI*d))/2; // eases in at the middle and out into the corner, so there's no kink at either
  return T.map(t => t.taper ? Object.assign({}, t, {rows: t.rows*(1 - t.taper*k)}) : t);
}
function bowlTiersFlat(tag, nc){
  const pc = bowlPiece(tag, nc), T = S.bowl.tiers;
  if (bowlGone(pc.key)) return withRows(T, () => 0);
  if (!S.bowl.varyRows) return T;
  if (!pc.corner) return T.map(tr => onSide(tr, pc.key));
  const a = !bowlGone(pc.before), b = !bowlGone(pc.after), f = (1 - Math.cos(Math.PI*pc.f))/2;
  return T.map(tr => { if (!(a && b)) return a ? onSide(tr, pc.before) : b ? onSide(tr, pc.after) : tr;
    // the corner keeps one kind of seating all the way round (the roomier kind, so seats rather than terracing), and the
    // two kinds meet at a stairway where the corner joins the straight side, not in the middle of the curve
    const ta = onSide(tr, pc.before), tb = onSide(tr, pc.after), type = !(ta.rows > 0) ? tb.type : !(tb.rows > 0) ? ta.type : S.types[ta.type].row >= S.types[tb.type].row ? ta.type : tb.type;
    const depth = lerp(ta.rows*S.types[ta.type].row, tb.rows*S.types[tb.type].row, f);
    return Object.assign({}, tr, {type, rows: depth/S.types[type].row}); });
}
const bowlSideTiers = s => bowlGone(s) ? withRows(S.bowl.tiers, () => 0) : S.bowl.tiers.map(tr => onSide(tr, s));
/* The unbroken stretches of a bowl with parts left out, as ranges round the ring; null when nothing is left out. */
function bowlRuns(nc){
  const on = BOWL_PIECES.map(k => !bowlGone(k));
  if (on.every(Boolean)) return null;
  const runs = [], start = on.indexOf(false); let cur = null;
  for (let s=1;s<=8;s++){ const p = (start + s) % 8;
    if (on[p]){ if (!cur) cur = {from:p}; cur.to = p; }
    else if (cur){ runs.push(cur); cur = null; } }
  const tot = 4*(nc+1), range = p => { const g = Math.floor(p/2); return p % 2 ? [g*(nc+1)+nc, (g+1)*(nc+1)] : [g*(nc+1), g*(nc+1)+nc]; };
  return runs.map(r => ({lo:range(r.from)[0], hi:range(r.to)[1] % tot}));
}
/* Where a stretch ends on the line between a side and a corner that's left out, its last slice counts as the side, not the
   (empty) corner, or the bowl would drop to nothing there under the stand on top. */
function sideEnds(geo, nc){
  const T = geo.tag.slice(), end = T.length - 1; if (geo.closed || end < 1) return geo;
  for (const [i, d] of [[0, 1], [end, -1]]){ const at = bowlPiece(T[i], nc), next = bowlPiece(T[i] + d*.5, nc); if (at.corner && bowlGone(at.key) && !next.corner && !bowlGone(next.key)) T[i] += d*.01; }
  return Object.assign({}, geo, {tag:T});
}
/* A horseshoe's arms: where a side's corner and the side beyond it are both left out, the side carries straight on in its
   own direction to the end of the play (the goal line, or the touchline), squared off there, instead of stopping where the
   corner would have started, or fanning out into it as an angled or square corner does. geo is one unbroken stretch of the
   bowl; F the playing area; free(corner, side beyond): with stands on the bowl, whether that corner is empty. */
function bowlArms(geo, nc, F, free){
  if (geo.closed || geo.o.length < 2) return geo;
  for (const first of [true, false]){
    const last = geo.o.length - 1, e = first ? 0 : last, pc = bowlPiece(geo.tag[e] + (first ? .5 : -.5), nc); if (pc.corner) continue;
    const i = BOWL_PIECES.indexOf(pc.key), c = BOWL_PIECES[(i + (first ? 7 : 1)) % 8], end = BOWL_PIECES[(i + (first ? 6 : 2)) % 8];
    if (!bowlGone(c) || !bowlGone(end) || (free && !free(CORNERS.find(x => x.key === c), end))) continue;
    const n = SIDE_DIR[pc.key], ax = Math.abs(n[0]) > .5 ? 1 : 0, half = (ax ? F.H : F.W)/2, v = geo.v[e], l = Math.hypot(v[0], v[1]) || 1, at = geo.o[e];
    if ((v[0]*n[0] + v[1]*n[1])/l < .9999){ geo = runOn(geo, pc.key, first ? [half, null] : [null, half]); continue; } // it fans at its end: straightened from its middle
    const dir = Math.sign(at[ax] - geo.o[first ? 1 : e - 1][ax]) || (first ? -1 : 1)*Math.sign(SIDE_DIR[CORNERS.find(x => x.a === pc.key).b][ax]), gap = half - dir*at[ax]; if (gap < .5) continue;
    const O = geo.o.slice(), V = geo.v.slice(), T = geo.tag.slice(), k = Math.max(1, Math.round(gap/4)), add = [], put = first ? "unshift" : "push"; T[e] += first ? .01 : -.01; // (the old end now counts as the side too, not the corner)
    for (let q=1;q<=k;q++){ const p = at.slice(); p[ax] += dir*gap*q/k; add.push(p); } if (first) add.reverse();
    const t = T[e]; O[put](...add); V[put](...add.map(() => v)); T[put](...add.map(() => t)); // (tagged just inside the side, so they count as that side, not the corner)
    geo = {o:O, v:V, closed:false, tag:T, frac:O.map((_, i) => i/Math.max(1, O.length - 1))};
  }
  return geo;
}
/* Distance along a line from o (in steps of v) to where it meets an ellipse round the centre, on the far side. */
function ellipseHit(o, v, A, B){
  const a = (v[0]/A)**2 + (v[1]/B)**2, b = 2*(o[0]*v[0]/(A*A) + o[1]*v[1]/(B*B)), c = (o[0]/A)**2 + (o[1]/B)**2 - 1, disc = b*b - 4*a*c;
  return a > 0 && disc >= 0 ? (-b + Math.sqrt(disc))/(2*a) : null;
}
/* An upper tier on an oval (or round) outline rises from the outline, and runs on out square to it rather than along its
   slice from the play (slices fan out from the corners, so the tier would come out lumpy and its gangways splayed). So a
   slice bends where it meets the outline, b along it (from o, in steps of v), and runs on out along the outline's own
   outward direction w, kept to v's length so a distance along the slice means the same either side of the bend; but a metre
   at a time where any corner is square or angled (even), as v is a good deal longer than that there and the tier would bulge. */
function ovalBend(o, v, b, A, B, even){
  if (!(b > 0)) return null;
  const x = o[0] + b*v[0], z = o[1] + b*v[1], nx = x/(A*A), nz = z/(B*B), k = (even ? 1 : Math.hypot(v[0], v[1]))/(Math.hypot(nx, nz) || 1);
  return {b, P:[x, z], w:[nx*k, nz*k]};
}
// a point d along a slice, bent or not; the slice's direction there; how far along a slice a point sits; where a slice meets a line (hit(o, v))
const slicePt = (o, v, bd, d) => bd && bd.clip ? bd.clip(d) : bd && d > bd.b ? [bd.P[0] + (d - bd.b)*bd.w[0], bd.P[1] + (d - bd.b)*bd.w[1]] : [o[0] + d*v[0], o[1] + d*v[1]];
const sliceDir = (v, bd, d) => bd && d > bd.b ? bd.w : v;
const sliceQ = (o, v, bd, x, z) => { const q = ((x - o[0])*v[0] + (z - o[1])*v[1])/(v[0]*v[0] + v[1]*v[1] || 1);
  return bd && q > bd.b ? bd.b + ((x - bd.P[0])*bd.w[0] + (z - bd.P[1])*bd.w[1])/(bd.w[0]*bd.w[0] + bd.w[1]*bd.w[1] || 1) : q; };
const sliceHit = (hit, o, v, bd) => { const t = hit(o, v); if (!bd || !(t > bd.b)) return t; const u = hit(bd.P, bd.w); return u == null ? t : bd.b + u; };
/* Extra slices round a bowl, for two things narrower than its own slices. A tier can be split at each corner by a gap (its
   split, metres wide from front to back), with the tiers round it carrying on unbroken: the middle slice of the corner gets one at
   each edge of the gap, and one a whisker inside it where the tier isn't built. And where a side's seating differs from its
   corner's, a stairway as wide as asked parts the two (see joinSeating): where the corner starts, or moved round into the corner
   or along the side (joinAt, -100 to 100), with the seats and terracing either side of it carrying on up to it.
   Slices caught in between move to the edge. All slide along the rows as they were, so the tiers keep their shape.
   half: how far each slice is from the middle of its gap (see splitTiers); bends: how each slice bends (see slicePt); types: the
   kinds of seating of a slice the stairway has moved past (see retype). */
const JOIN_WAY = 1.2;
function cornerGaps(geo, nc, set, bendAt){
  const W = [...new Set(S.bowl.tiers.map(t => t.split/2).filter(w => w > 0))].sort((a, b) => a - b), {o, v, tag, closed} = geo, n = o.length;
  const base = o.map((p, i) => bendAt && bendAt(p, v[i])), at = (i, d) => slicePt(o[i], v[i], base[i], d), next = i => closed ? (i + n) % n : i >= 0 && i < n ? i : null;
  const away = (c, i, d) => { const p = at(i, d), q = at(c, d), w = sliceDir(v[c], base[c], d); return Math.abs((p[0] - q[0])*w[1] - (p[1] - q[1])*w[0])/Math.hypot(w[0], w[1]); }; // how far slice i is to the side of slice c
  const spot = (c, e, h, d) => { let a = c, was = 0; for (let q=1;q<n;q++){ const i = next(c + e*q); if (i == null) break; const now = away(c, i, d); if (now >= h) return [a, i, (h - was)/(now - was)]; a = i; was = now; } return [a, a, 0]; }; // the two slices h along from c is between, and how far from one to the other
  const slide = (c, e, h) => d => { const [a, i, f] = spot(c, e, h, d); return lerp2(at(a, d), at(i, d), f); };
  const out = {o:[], v:[], tag:[], bends:[], half:[], types:[], closed}, moved = {}, extra = {}, types = {}, mids = tag.map((t, c) => c).filter(c => { const p = bowlPiece(tag[c], nc); return p.corner && Math.abs(p.f - .5) < 1e-6; }), wide = W[W.length-1] || 0, way = S.bowl.joinW || JOIN_WAY, move = (S.bowl.joinAt || 0)/100;
  const add = (c, e, wide, list) => { (extra[c] = extra[c] || {})[e] = list; // list: [how far from slice c, its half]
    for (let q=1;q<n/8;q++){ const i = next(c + e*q); if (i == null || away(c, i, set) >= wide) break; const h = wide + q*.002, to = slide(c, e, h), off = d => away(c, i, d) < h;
      moved[i] = Object.assign({}, base[i], {off, clip: d => off(d) ? to(d) : at(i, d)}); } };
  tag.forEach((t, c) => { const pc = bowlPiece(t, nc), is = f => pc.corner && Math.abs(pc.f - f) < 1e-6;
    if (W.length && is(.5)) for (const e of [-1, 1]) add(c, e, wide, W.flatMap(w => [[w - .04, w - .04], [w, w]]));
    for (const e of [-1, 1]) if (is((1 + e)/2) && next(c + e) != null){ const s = e < 0 ? pc.before : pc.after, T = bowlTiersAt(t, nc);
      if (S.bowl.tiers.some((tr, k) => T[k].rows > 0 && sideRowsOf(tr, s) > 0 && T[k].type !== sideTypeOf(tr, s))){ // the stairway: from slice a towards the side
        const own = S.bowl.tiers.map(tr => sideTypeOf(tr, s)), dir = move > 0 ? -e : e; let a = c;
        for (let i=next(c + dir);move && i!=null && i!==c;i=next(i + dir)){ const p = bowlPiece(tag[i], nc), past = p.corner ? Math.abs(p.f - pc.f)*2 : (e > 0 ? p.f : 1 - p.f)*4;
          if (p.corner !== move > 0 || past > Math.min(.99, Math.abs(move)) || (move > 0 && mids.some(m => away(m, i, set) < wide + .1 && bowlPiece(tag[m], nc).key === p.key))) break;
          if (move > 0) types[a] = own; else types[i] = T.map(x => x.type); a = i; }
        add(a, e, way, [[way, Infinity, own]]); } } });
  if (!Object.keys(extra).length) return geo;
  const put = (i, t, bd, half, [a, b, f] = [i, i, 0], kinds = types[i]) => { out.types.push(kinds); out.o.push(lerp2(o[a], o[b], f)); out.v.push(lerp2(v[a], v[b], f)); out.tag.push(t); out.bends.push(bd); out.half.push(half); };
  for (let i=0;i<n;i++){ const x = extra[i] || {}, side = e => ([h, half, kinds]) => put(i, tag[i] + e*h*1e-4, Object.assign({}, base[i], {clip:slide(i, e, h)}), half, spot(i, e, h, set + 20), kinds || types[i]);
    (x[-1] || []).slice().reverse().forEach(side(-1));
    put(i, tag[i], moved[i] || base[i], x[1] && x[1].length > 1 || x[-1] && x[-1].length > 1 ? 0 : Infinity);
    (x[1] || []).forEach(side(1)); }
  return out;
}
const retype = (geo, i, tiers) => geo.types && geo.types[i] ? tiers.map((t, k) => { const type = geo.types[i][k]; return type === t.type ? t : Object.assign({}, t, {type, rows:t.rows*S.types[t.type].row/S.types[type].row}); }) : tiers; // the same depth of another kind
const splitTiers = (geo, i, tiers) => geo.half ? tiers.map(t => t.split/2 > geo.half[i] ? Object.assign({}, t, {ghost:true}) : t) : tiers; // laid out but not built, so anything above it stays up
/* The same for a rectangle with softly rounded corners, half-sizes A by B (a squarish superellipse), for a roof like San
   Siro's: how far along v from o (inside it) to its edge. */
function rectHit(o, v, A, B){
  const f = t => Math.abs((o[0] + v[0]*t)/A)**8 + Math.abs((o[1] + v[1]*t)/B)**8; if (f(0) >= 1) return null;
  let lo = 0, hi = 2*Math.max(A, B) + Math.hypot(o[0], o[1]); for (let k=0;k<40;k++){ const m = (lo + hi)/2; if (f(m) < 1) lo = m; else hi = m; }
  return lo;
}
/* Stands on a lower bowl: how many of the bowl's seats lie on each side (N, S, E, W), so each side's stand can count the
   bowl in front of it in the results. The corners split along the line from the bowl's front corner to its back corner,
   which is where the stands above meet, whatever the shape of the play (a long, thin pitch included). */
function bowlSeatsBySide(recs, F, set, kinds){ // kinds, if given, is filled with each side's places by kind of seating
  const out = {N:0, S:0, E:0, W:0}, mine = recs.filter(r => r.stand === "B" && r.seats > 0);
  const fx = F.W/2 + set, fz = F.H/2 + set; let bx = fx, bz = fz;
  for (const r of mine){ bx = Math.max(bx, Math.abs(r.x)); bz = Math.max(bz, Math.abs(r.z)); }
  const dx = bx - fx, dz = bz - fz;
  for (const r of mine){ const end = dx*(Math.abs(r.z) - fz) - dz*(Math.abs(r.x) - fx) < 0;
    const sd = end ? (r.x > 0 ? "E" : "W") : (r.z < 0 ? "N" : "S"); out[sd] += r.seats; if (kinds){ const q = kinds[sd] || (kinds[sd] = {}); q[r.type] = (q[r.type] || 0) + r.seats; } }
  return out;
}
/* How much of a stand's length its roof covers: all of it by default, or from one point along it to another (as a
   share of the length, from its left-hand end looking at it from the pitch), so a roof can cover just the middle, or stop short. */
const roofCovers = (rf, u, len, closed) => closed || ((rf.coverFrom || 0) <= u/len + .001 && u/len <= (rf.coverTo == null ? 1 : rf.coverTo) + .001);
/* Where a stand's roof pillars stand, as a distance out from the front of the stand: at the front of the seats (the old
   way, right in the view), partway back, along the back row, or outside behind the stand, holding the roof up from
   beyond it so no seat looks past one. */
function roofPillarAt(rf, x, a){ const w = rf.colAt || "front";
  return w === "outside" ? a.outer + 3 : w === "back" ? Math.max(x.front + .6, x.back - .4) : w === "mid" ? lerp(x.front, x.back, .5) : Math.max(a.inner + .6, x.front + .6); }
/* Stadium Australia's roof: a criss-cross of white steel over the sheets, from front to back, every 12 m along. RR holds
   each slice's roof (its inner and outer edge, and its height y(f) a share f of the way back). */
function roofDiagrid(sb, V, RR, cum){
  const live = []; for (let i=0;i<RR.length;i++) if (RR[i]) live.push(i);
  const at = (i, f) => V(i, lerp(RR[i].inner, RR[i].outer, f), RR[i].y(f) + .35), pick = []; let next = cum[live[0]];
  for (const i of live) if (cum[i] >= next){ pick.push(i); next = cum[i] + 12; }
  for (let k=0;k+1<pick.length;k++){ const i = pick[k], j = pick[k+1]; if (j - i !== live.indexOf(j) - live.indexOf(i)) continue; // not across a gap in the roof
    bar(sb, at(i, 0), at(j, 1), .45); bar(sb, at(i, 1), at(j, 0), .45); bar(sb, at(i, .5), at(j, .5), .3); }
}
/* A stand on top of the bowl, squared off: where its slices fan round into a corner, they're replaced by slices that carry
   straight on in the stand's own direction, out to about as far as the fan reached, so its ends are square to it. Each new
   slice stands on the bowl's seats as they are at the end of the straight part. front: how far out the stand's front row is;
   where the stand round the corner reaches into the same corner, it carries on no further than that past the corner, so its
   front corner stops on the corner's diagonal and it never runs into that stand, squared off or not. */
function squareEnds(geo, front, side){ // side: which side of the ground it's on, so it's squared to that, however little straight it has
  const {o, v, tag} = geo, n = o.length; if (n < 3) return geo;
  const unit = q => { const l = Math.hypot(q[0], q[1]) || 1; return [q[0]/l, q[1]/l]; }, vm = {N:[0,-1], S:[0,1], E:[1,0], W:[-1,0]}[side] || unit(v[Math.floor(n/2)]), tg = [-vm[1], vm[0]];
  const dot = i => { const u = unit(v[i]); return u[0]*vm[0] + u[1]*vm[1]; }, straight = i => dot(i) > .999;
  let m = 0; for (let i=1;i<n;i++) if (dot(i) > dot(m) + 1e-9 || (Math.abs(dot(i) - dot(m)) < 1e-9 && Math.abs(i - n/2) < Math.abs(m - n/2))) m = i; // the slice that faces most nearly straight out (the middle one, if several do)
  let a = m, b = m; while (a > 0 && straight(a - 1)) a--; while (b < n - 1 && straight(b + 1)) b++;
  const along = (i, k, D = 20) => { const p = [o[i][0] + v[i][0]*D, o[i][1] + v[i][1]*D], q = [o[k][0] + v[k][0]*D, o[k][1] + v[k][1]*D]; return (p[0] - q[0])*tg[0] + (p[1] - q[1])*tg[1]; }; // how far along the stand, 20 m back (or D m back)
  const step = n > 1 ? Math.max(1, Math.abs(along(m + 1 < n ? m + 1 : m - 1, m))) : 3, O = [], V = [], T = [];
  const run = (k, sgn, far) => { const out = []; for (let d = step; d <= far + 1e-6; d += step) out.push([o[k][0] + tg[0]*d*sgn, o[k][1] + tg[1]*d*sgn]); return out; };
  const farA = a > 0 ? Math.max(...Array.from({length:a}, (_, i) => -along(i, a))) : 0, farB = b < n - 1 ? Math.max(...Array.from({length:n - 1 - b}, (_, i) => along(b + 1 + i, b))) : 0;
  const sA = Math.sign(along(m, a)) || 1, lim = Math.max(0, front || 0); // (no further than the front row is from the pitch)
  /* ...unless the corner is all its own: the stand round the corner has no wrap into it, isn't squared off itself and there's
     no corner stand. Then it carries straight on as far as its wrap reaches at its back row, so it is as wide as it would be
     fanned round, like a main stand running the full width of the ground. */
  const own = c => { if (!c) return false; const P = cornerPlan(c), nb = S.stands[c.a === side ? c.b : c.a], nw = nb && nb.tiers.length && (c.a === side ? P.wb : P.wa); return !P.stand && !nw && !(nb && nb.tiers.length && nb.squareEnds); };
  const deep = Math.max(20, profile(S.stands[side] ? S.stands[side].tiers : [], lim).reduce((d, p) => p.rows > 0.5 ? Math.max(d, p.back - lim) : d, 0)); // how deep the stand is, front row to back
  const endA = own(CORNERS.find(c => c.b === side)) && a > 0 ? Math.max(...Array.from({length:a}, (_, i) => -along(i, a, deep))) : Math.min(farA, lim);
  const endB = own(CORNERS.find(c => c.a === side)) && b < n - 1 ? Math.max(...Array.from({length:n - 1 - b}, (_, i) => along(b + 1 + i, b, deep))) : Math.min(farB, lim);
  /* ...and where it meets the stand round the corner, it isn't squared off at all: it curves round to join it, as it would anyway. */
  const meets = c => !!(c && cornerPlan(c).meet), curveA = meets(CORNERS.find(c => c.b === side)), curveB = meets(CORNERS.find(c => c.a === side));
  if (curveA) for (let i=0;i<a;i++){ O.push(o[i]); V.push(v[i]); T.push(tag[i]); }
  else for (const p of run(a, -sA, endA).reverse()){ O.push(p); V.push(vm); T.push(tag[a]); }
  for (let i=a;i<=b;i++){ O.push(o[i]); V.push(straight(i) ? v[i] : vm); T.push(tag[i]); }
  if (curveB) for (let i=b+1;i<n;i++){ O.push(o[i]); V.push(v[i]); T.push(tag[i]); }
  else for (const p of run(b, sA, endB)){ O.push(p); V.push(vm); T.push(tag[b]); }
  return {o:O, v:V, closed:false, tag:T, frac:O.map((_, i) => i/Math.max(1, O.length - 1))};
}
/* Roofs of stands that wrap round and meet in a corner meet flush: each such run of joined stands (on the sides, each with
   a roof of its own and the corner between them closed by the meeting) takes the height the tallest of them needs.
   joinedRoofGroups(): those runs, as lists of sides, or null if there are none; joinedRoofTops(need): each side's shared height. */
var ROOF_NEED = {};
/* A quick draft: while a slider or a handle is being dragged, each rebuild leaves the crowd out (about a quarter of the
   work), and the full stadium is built the moment the finger lifts. Capacity and the checks are the same either way. */
let DRAFT = false;
function joinedRoofGroups(){
  const lay = layoutOf(); if ((lay !== "stands" && lay !== "hybrid") || (S.groundRoof && S.groundRoof.on)) return null;
  const roofed = s => S.stands[s] && (S.stands[s].tiers.length || roofOnly(s)) && S.stands[s].roof && S.stands[s].roof.shape !== "none" && S.stands[s].roof.level !== false;
  const up = {}, find = s => up[s] === s ? s : (up[s] = find(up[s])); for (const s of SIDES) up[s] = s; let any = false;
  for (const c of CORNERS) if (roofed(c.a) && roofed(c.b) && cornerPlan(c).meet){ up[find(c.a)] = find(c.b); any = true; }
  if (!any) return null; const g = {}; for (const s of SIDES) if (roofed(s)) (g[find(s)] = g[find(s)] || []).push(s);
  return Object.values(g).filter(x => x.length > 1);
}
/* A stand or corner stand set to take another stand's roof height (a corner meeting its neighbour's roof, say). */
const roofMatched = () => SIDES.some(s => S.stands[s].roof && S.stands[s].roof.match) || CORNERS.some(c => S.corners[c.key].match !== "" && S.corners[c.key].roof && cornerPlan(c).stand);
function joinedRoofTops(need){
  const out = {}, groups = joinedRoofGroups() || [];
  for (const g of groups){ const top = Math.max(...g.map(s => need[s] || 0)); for (const s of g) out[s] = top; }
  return out;
}
