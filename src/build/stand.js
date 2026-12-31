/* One stand, bowl or corner: the order it's built in, and working out its tiers before anything is drawn. */

/* The slice builder: draws one stand, bowl or corner. Its own working numbers live in STAND, which each step reads and adds to. */
function buildSliced(ALL, st){
  const STAND = {st};
  const {o, v, closed} = st.geo, m = o.length;
  if (m < 2) return null;
  Object.assign(STAND, {o, v, closed, m});
  standSetUp(ALL, STAND);
  planTiers(ALL, STAND);
  standOutline(ALL, STAND);
  planBlocks(STAND);
  standTools(ALL, STAND);
  for (let k=st.drawFrom;k<STAND.K;k++) for (const only of STAND.kindsAt(k))
    drawTier(ALL, STAND, k, only);

  joinSeating(ALL, STAND);

  drawRoof(ALL, STAND);
  deckTowers(ALL, STAND);
  drawEntrances(ALL, STAND);
  drawWalls(ALL, STAND);
  drawNames(ALL, STAND);
  recordStand(ALL, STAND);
  return st;
}

/* One tier of a stand, for one kind of seating found in it. Its working numbers live in TIER. */
function drawTier(ALL, STAND, k, only){
  const TIER = {k, only};

  const pk = i => { const p = STAND.profs[i][k]; return p && (!only || p.type === only) ? p : undefined; };
  let best = null, tierType = null;
  for (let i=0;i<STAND.m;i++){ const p = pk(i); if (p && !p.ghost && nRows(p) >= 1){ tierType = tierType || p.type; if (!best || nRows(p) > nRows(best)) best = p; } }
  if (!tierType) return;
  Object.assign(TIER, {pk, best, tierType});
  startTier(ALL, STAND, TIER);
  checkTier(ALL, STAND, TIER);
  checkOverhang(ALL, STAND, TIER);
  tierLook(ALL, STAND, TIER);
  tierCuts(STAND, TIER);
  tierWays(STAND, TIER);
  drawRows(ALL, STAND, TIER);
  drawTierBacks(ALL, STAND, TIER);
  drawBlocks(ALL, STAND, TIER);
  tierHandles(ALL, STAND, TIER);
  countTier(ALL, STAND, TIER);
  checkExits(ALL, STAND, TIER);
}

/* A stand's style, roof and walls, and how to find any point on it: slice i, d metres back. */
function standSetUp(ALL, STAND){
  const {CLEAR, overRoads} = ALL;
  const {st, o, v, closed, m} = STAND;
  const cfg = st.cfg, sty = STYLES[cfg.style] || STYLES.modern, rf = Object.assign(R("none"), cfg.roof || {});
  const fac = skinnedFacade(cfg.facade || sty.facade || {}), look = FACADE_LOOKS[fac.look] ? fac.look : sty.look || "plain"; // (under a skin round the ground, a stand's own walls are plain: see skinnedFacade)
  const cutOff = (i, d) => !!(bend[i] && bend[i].off && bend[i].off(d)), kinksOf = (i, d0, d1) => [d0, ...(bend[i] && bend[i].kinks || []).filter(d => d > d0 + .05 && d < d1 - .05), d1]; // (ends clipped at a corner: see clippedEnds)
  const setAt = i => st.setFor ? st.setFor(i) : st.set;
  const bend = o.map((o2, i) => st.geo.bends ? st.geo.bends[i] : st.bend ? st.bend(o2, v[i]) : null), pt = (i,d) => slicePt(o[i], v[i], bend[i], d); // (bent on an oval outline: see ovalBend)
  const V = (i,d,y) => { const p = pt(i,d); return [p[0], y, p[1]]; };
  // where each slice's line passes over a road the stand is built over, as [enter, leave] distances out from the play
  const overBands = overRoads.length ? o.map((_, i) => overRoads.map(R => { const ts = [];
    for (let e=0;e<R.length;e++){ const A = R[e], B = R[(e+1)%R.length], E = [B[0]-A[0], B[1]-A[1]], den = cross(v[i], E); if (Math.abs(den) < 1e-12) continue;
      const w = [A[0]-o[i][0], A[1]-o[i][1]], t = cross(w, E)/den, s = cross(w, v[i])/den; if (s >= -1e-9 && s <= 1 + 1e-9) ts.push(t); }
    return ts.length >= 2 ? [Math.min(...ts), Math.max(...ts)] : null; }).filter(Boolean)) : null;
  const overAt = (i, d0, d1) => !!overBands && overBands[i].some(([e0, e1]) => d1 > e0 && d0 < e1);
  const base = (i, d) => overAt(i, d - .3, d + .3) ? CLEAR : 0; // walls down to the ground stop at the opening's top
  const segs = closed ? m : m-1, nx = i => (i+1)%m;
  const roofOn = !underGroundRoof(st.ck || st.key) && rf.shape !== "none" && st.roofOn !== false;
  const margin = roofOn ? 1.6 : 0.3;
  STAND.overflow = 0;
  const s0 = setAt(Math.floor(m/2));
  // distances along the stand are measured a few rows back, where a stand wrapping round a corner still has some length
  const sc = st.full ? Math.max(st.full, s0 + 8) : closed ? s0 : s0 + 8;
  const cum = [0]; for (let i=1;i<m;i++){ const a = pt(i-1,sc), b = pt(i,sc); cum.push(cum[i-1] + Math.hypot(b[0]-a[0], b[1]-a[1])); }
  const lenTotal = cum[m-1] + (closed ? Math.hypot(pt(0,sc)[0]-pt(m-1,sc)[0], pt(0,sc)[1]-pt(m-1,sc)[1]) : 0);
  const endOpen = s => !closed && ((s === 0 && !(st.joined && st.joined[0])) || (s === m-1 && !(st.joined && st.joined[1]))); // an end that isn't joined to the next stand
  /* A tier can stop short of either end of an open stand (start is the left end, seen from the play). */
  const cut = (tiers, i) => closed || !tiers.some((tr,k) => k >= st.drawFrom && (tr.trim0 > 0 || tr.trim1 > 0)) ? tiers
    : tiers.map((tr,k) => k >= st.drawFrom && (cum[i] < (tr.trim0 || 0) - 1e-6 || cum[i] > lenTotal - (tr.trim1 || 0) + 1e-6) ? Object.assign({}, tr, {ghost:true}) : tr); // laid out but not built, so anything above it stays up
  Object.assign(STAND, {cfg, sty, rf, fac, look, cutOff, kinksOf, setAt, bend, pt, V, overBands, overAt, base, segs, nx, roofOn, margin, s0, cum, lenTotal, endOpen, cut});
}

/* Every slice's tiers, cut to fit the plot, then kept level along the stand. */
function planTiers(ALL, STAND){
  const {standSet, poly, obstacles, roomAt, noteCut} = ALL;
  const {st, o, v, closed, m, setAt, margin, cum, lenTotal, cut} = STAND;
  const profs = [], tierList = [];
  for (let i=0;i<m;i++){
    let tiers = levelledTiers(cut(rowsAlong(st.tiersFor(i), st.drawFrom, closed || st.key === "B" ? null : cum[i]/(lenTotal || 1)), i), st, standSet); const s0 = setAt(i);
    if (poly || obstacles.length){
      const dm = roomAt(o[i], v[i], s0); if (!isFinite(dm)){ if (S.plot.clip) noteCut(st.key, st.drawFrom, tiers, tiers); tierList.push(tiers); profs.push(profile(tiers, s0)); continue; }
      if (S.plot.clip){ const want = tiers; tiers = trimTiers(tiers, dm - margin, s0); noteCut(st.key, st.drawFrom, want, tiers); }
      else { const pr = profile(tiers, s0).filter(p => nRows(p) >= 1); if (pr.length) STAND.overflow = Math.max(STAND.overflow, Math.max(...pr.map(p => p.front + nRows(p)*p.T)) + margin - dm); }
    }
    tierList.push(tiers); profs.push(profile(tiers, s0));
  }
  /* Keep each tier above the first at one height along the stand. Where the tier below is cut short (by the plot, or a bowl
     side with fewer rows) the tier above would otherwise dip and arch with it; instead it is held level at the height its
     tallest point needs, and its rows are raked from there. Corners are left to blend between their stands. */
  /* A bowl's sides can legitimately differ in depth, so each side is levelled on its own and the corners blend between
     them; a separate stand is levelled along its whole length. */
  const gapped = new Set(); // stair gaps in a bowl's corners: the seating parts there, the building doesn't
  if (st.key !== "C" && st.levelPiece){
    /* Per-side bowl: each side sits level at its own height. Where two sides meet at different heights, each side's tier
       carries on level into the corner and they part at a stair gap halfway round, as two stands would; where they're
       (nearly) the same height the corner just eases from one to the other. */
    const pcs = profs.map((_, i) => st.levelPiece(i)), K0 = Math.max(0, ...profs.map(p => p.length));
    const live = p => p && p.stacked && !p.ghost && nRows(p) >= 1, ease = f => (1 - Math.cos(Math.PI*f))/2;
    const lifts = profs.map(() => []), mid = {};
    pcs.forEach((pc, i) => { if (pc && pc.corner && (mid[pc.key] == null || Math.abs(pc.f - 0.5) < Math.abs(pcs[mid[pc.key]].f - 0.5))) mid[pc.key] = i; });
    const gapFrom = (i, k) => { gapped.add(i); tierList[i] = tierList[i].map((tr, j) => j >= k ? Object.assign({}, tr, {ghost:true}) : tr); profs[i] = profile(tierList[i], setAt(i), lifts[i]); };
    const STEP = 0.3;
    for (let k=1;k<K0;k++){
      const L = {}, R = {};
      profs.forEach((pr, i) => { const pc = pcs[i], p = pr[k]; if (!pc || pc.corner || !live(p)) return; L[pc.key] = Math.max(L[pc.key] == null ? -Infinity : L[pc.key], p.hF); R[pc.key] = Math.max(R[pc.key] || 0, p.rows); });
      const split = pc => L[pc.before] != null && L[pc.after] != null && Math.abs(L[pc.before] - L[pc.after]) > STEP;
      const owner = pc => split(pc) ? [pc.f < 0.5 ? pc.before : pc.after] : [pc.before, pc.after];
      const target = pc => { const a = L[pc.before], b = L[pc.after]; return a == null ? b : b == null ? a : split(pc) ? (pc.f < 0.5 ? a : b) : lerp(a, b, ease(pc.f)); };
      for (let pass=0;pass<4;pass++){
        const up = {};
        profs.forEach((pr, i) => { const pc = pcs[i], p = pr[k]; if (!pc || !pc.corner || !live(p)) return;
          const t = target(pc);
          if (t == null) return; // a tier only in the corner: nothing to line up with
          const e = p.hF - t; if (e <= 0.01) return;
          /* where the tier is tailing away to nothing round the corner, it simply ends rather than pushing the sides up */
          if (p.rows < 0.5*Math.max(R[pc.before] || 0, R[pc.after] || 0)){ tierList[i] = tierList[i].map((tr, j) => j === k ? Object.assign({}, tr, {rows:0}) : tr); profs[i] = profile(tierList[i], setAt(i), lifts[i]); return; }
          for (const s of owner(pc)) if (L[s] != null) up[s] = Math.max(up[s] || 0, e); });
        if (!Object.keys(up).some(s => up[s] > 0.01)) break;
        for (const s in up) if (L[s] != null) L[s] += up[s];
      }
      for (const key in mid){ const i = mid[key]; if (split(pcs[i]) && live(profs[i][k])) gapFrom(i, k); }
      let any = false;
      profs.forEach((pr, i) => { const pc = pcs[i]; if (!pc || !live(pr[k])) return; const t = pc.corner ? target(pc) : L[pc.key];
        if (t != null && t > pr[k].hF + 0.01){ lifts[i][k] = t; any = true; } });
      if (any) for (let i=0;i<m;i++) if (lifts[i].length) profs[i] = profile(tierList[i], setAt(i), lifts[i]);
    }
  } else if (st.key !== "C"){
    const group = st.levelAt || (() => 0), lifts = {}, K0 = Math.max(0, ...profs.map(p => p.length));
    for (let k=1;k<K0;k++){
      const top = {}, uneven = {};
      profs.forEach((pr, i) => { const g = group(i), p = pr[k]; if (g == null || !p || !p.stacked || p.ghost || nRows(p) < 1) return;
        if (top[g] != null && Math.abs(p.hF - top[g]) > 0.01) uneven[g] = true; top[g] = Math.max(top[g] == null ? -Infinity : top[g], p.hF); });
      let any = false; for (const g in uneven){ (lifts[g] = lifts[g] || [])[k] = top[g]; any = true; }
      if (any) for (let i=0;i<m;i++){ const g = group(i); if (g != null && lifts[g]) profs[i] = profile(tierList[i], setAt(i), lifts[g]); }
    }
  }
  Object.assign(STAND, {profs, gapped});
}

/* How deep and tall each slice is, where gangways and pillars fall, and the counts kept for the stand. */
function standOutline(ALL, STAND){
  const {obstacles, issue} = ALL;
  const {st, v, closed, m, cfg, sty, fac, look, pt, s0, cum, lenTotal, profs, gapped} = STAND;
  /* The stand's outline: the roof, outside walls and anything hung from them are sized from this. */
  const info = profs.map(pr => { const live = pr.filter(p => !p.ghost && nRows(p) >= 1); if (!live.length) return null;
    return {back: Math.max(...live.map(p => p.front + nRows(p)*p.T)), top: Math.max(...live.map(p => p.hs[nRows(p)-1])) + 1.2, front: Math.min(...live.map(p => p.front)), prof: pr}; });
  for (const i of gapped){ const a = info[(i - 1 + m) % m], b = info[(i + 1) % m]; if (!a || !b) continue;
    const own = info[i]; info[i] = {back: Math.max(a.back, b.back), top: Math.max(a.top, b.top), front: own ? own.front : Math.min(a.front, b.front), prof: own ? own.prof : a.prof}; }
  if (STAND.overflow > 0.05) issue(`The ${st.name.toLowerCase()} runs ${Math.round(STAND.overflow)} m past the plot boundary${obstacles.length ? " or into its surroundings" : ""}.`, "site:" + st.name, "geo",
    {tab:st.key, card:"over", who:st.name, fix:{label:"Cut it back to fit", run:() => { S.plot.clip = true; return true; }}});
  const marks = step => { const out = new Set(); if (lenTotal < step*0.6) return out; let next = step/2;
    for (let i=0;i<m;i++){ if (cum[i] >= next){ out.add(i); next += step; } } return out; };
  /* Gangways along a tier. Where a row ends at the end of the stand there's a gangway on one side of the end block only,
     so that block is kept to the end-block size; the gangways between are spaced evenly, no further apart than asked. */
  const gangMarks = (pk, step, endLen) => {
    if (closed) return marks(step);
    let iL = -1, iR = -1; for (let i=0;i<m;i++){ const p = pk(i); if (p && !p.ghost && nRows(p) >= 1){ if (iL < 0) iL = i; iR = i; } }
    const out = new Set(); if (iL < 0) return out;
    const a = cum[iL], len = cum[iR] - a, inner = len - 2*endLen, pos = []; if (len < step*0.6) return out;
    if (inner <= 0) pos.push(a + len/2);
    else { const n = Math.max(1, Math.ceil(inner/step)); for (let q=0;q<=n;q++) pos.push(a + endLen + inner*q/n); }
    pos.forEach((x, q) => { let at = -1; const gw = S.design.gangWidth/2 + .3; if (q > 0 && q < pos.length - 1) for (const b of STAND.blocks) if (b.kind === "access" && Math.abs(x - b.c) < b.hw + gw) x = b.c + (x < b.c ? -1 : 1)*(b.hw + gw); // a gangway steps round a wheelchair platform rather than running into it
      if (q === 0){ for (let i=iL;i<=iR;i++) if (cum[i] <= x + 1e-6) at = i; } // the end blocks round down, never over
      else if (q === pos.length - 1){ for (let i=iR;i>=iL;i--) if (cum[i] >= x - 1e-6) at = i; }
      else { let bd = Infinity; for (let i=iL;i<=iR;i++){ const d = Math.abs(cum[i] - x); if (d < bd){ bd = d; at = i; } } }
      if (at >= 0) out.add(at); });
    return out; };
  const tangent = (i, d = s0) => { let a, b;
    if (closed){ a = pt((i-1+m)%m,d); b = pt((i+1)%m,d); } else { a = pt(Math.max(0,i-1),d); b = pt(Math.min(m-1,i+1),d); }
    const tx = b[0]-a[0], tz = b[1]-a[1], l = Math.hypot(tx,tz) || 1; return [tx/l, tz/l]; };
  const above = st.drawFrom > 0 && !bowlGone(st.ck || st.key), K = Math.max(0, ...profs.map(p => p.length));
  const realCount = Math.max(0, ...profs.map(p => p.filter((x,k) => k >= st.drawFrom && !x.ghost).length));
  STAND.vehOut = null; STAND.standWc = 0; STAND.standSeats = 0; STAND.standEvac = 0; STAND.standTop = 0; STAND.standBack = 0; const kinds = new Set(), segRecs = [], tierRecs = [], towerReqs = [];
  const wallBase = sty.wall === "concrete" ? "concrete" : sty.wall === "glassClad" ? "glassClad" : "clad_" + cfg.style;
  const wallKey = LOOK_OWN[look] && !fac.colour && look !== sty.look ? textured(LOOK_OWN[look], look === "timber" && look) : textured(tint(wallBase, fac.colour), wallBase === "glassClad" ? null : LOOK_TEX[look]); // the wall's colour and real material
  // the middle: of a stand, halfway along it; round a whole bowl, the middle of the main side (where its name, entrance and clock go)
  const pillarAt = marks(12), midI = (() => { let best = Math.floor(m/2), bd = Infinity; for (let i=0;i<m;i++){ const d = closed ? Math.abs(pt(i, 0)[0]) + (v[i][1] < 0 ? 0 : 1e4) : Math.abs(cum[i] - lenTotal/2); if (d < bd && profs[i].some(p => nRows(p) >= 1 && !p.ghost)){ bd = d; best = i; } } return best; })();
  Object.assign(STAND, {clads:[], info, marks, gangMarks, tangent, above, K, realCount, kinds, segRecs, tierRecs, towerReqs, wallKey, pillarAt, midI});
}

/* What's set into the stand: seat lettering, the tunnel, dugouts, vehicle access and wheelchair platforms. */
function planBlocks(STAND){
  const {st, o, v, closed, m, cfg, pt, nx, cum, lenTotal, profs, midI} = STAND;
  /* Seat lettering on this stand: where the text is centred along the stand, and which way the reader's right is. */
  const ST = S.seatText || {}, lettered = !!(ST.text && ST.at === st.key);
  let letterAt = null;
  if (lettered){ let si = midI;
    if (closed){ let bd = Infinity; for (let i=0;i<m;i++){ const d = -v[i][1]/(Math.hypot(v[i][0], v[i][1]) || 1), x = Math.abs(pt(i, 0)[0]); if (d > 0.9 && x < bd){ bd = x; si = i; } } } // the middle of the main side
    const a = pt(si, 0), b = pt(nx(si) === 0 && !closed ? si : nx(si), 0), tx = b[0] - a[0], tz = b[1] - a[1], dx = -a[0], dz = -a[1];
    const deck = profs[si].map((p, k) => k >= st.drawFrom && p && !p.ghost && ["seated", "rail"].includes(p.type) ? [k, nRows(p)] : null).filter(Boolean), at = deck.find(d => d[1] >= 12) || deck.sort((p, q) => q[1] - p[1])[0]; // on the lowest deck of seats deep enough to read them (not on the boxes), or else the deepest
    letterAt = {k: at ? at[0] : -1, s0: cum[si], dir: tx*dz - tz*dx >= 0 ? 1 : -1, cols: Math.ceil(Math.min(lenTotal, 150)/0.5)}; }
  /* The tunnel and dugouts on this stand, as blocks along it (in metres, as cum measures) whose front rows are cut out
     (or given padded seats). sideHere finds this stand's middle on the asked-for side: its own middle, or for a bowl
     the slice facing that way. */
  const HEb = homeEndOf(), heDir = SIDE_DIR[HEb.at], bannerRows = {};
  const homeHere = i => !!HEb.at && HEb.banners !== false && (HEb.at === st.key || inCorner(HEb.at, o[i][0] + 5*v[i][0], o[i][1] + 5*v[i][1]) || (st.key === "B" && heDir && (v[i][0]*heDir[0] + v[i][1]*heDir[1]) > .55*Math.hypot(v[i][0], v[i][1])));
  const sideHere = at => { if (at === st.key && !st.drawFrom) return midI;
    const dir = {N:[0,-1], S:[0,1], E:[1,0], W:[-1,0]}[at]; if (st.key !== "B" || !dir) return -1;
    let bi = -1, bd = Infinity; for (let i=0;i<m;i++){ const vl = Math.hypot(v[i][0], v[i][1]) || 1, q = pt(i, 0), lat = Math.abs(dir[0] ? q[1] : q[0]);
      if ((v[i][0]*dir[0] + v[i][1]*dir[1])/vl > 0.9 && lat < bd){ bd = lat; bi = i; } } return bi; };
  const rightAt = si => { const last = !closed && si >= m - 1, a = pt(last ? si - 1 : si, 0), b = pt(last ? si : nx(si), 0);
    return (b[0] - a[0])*(-a[1]) - (b[1] - a[1])*(-a[0]) >= 0 ? 1 : -1; }; // +1 when going along the stand is to the right, seen from the play
  const wrapS = d => closed ? d - Math.round(d/lenTotal)*lenTotal : d;
  const blocks = [], TN = tunnelOf(), DG = dugoutsOf(), pitchy = hasDugouts();
  if (pitchy && TN.on){ const si = sideHere(standFor(TN.at)); if (si >= 0) blocks.push({kind:"tunnel", si, c: cum[si] + rightAt(si)*TN.pos, hw: TN.width/2}); }
  if (pitchy && DG.on){ const si = sideHere(standFor(DG.at)); if (si >= 0)
    for (const e2 of [-1, 1]) blocks.push({kind: DG.style === "seats" ? "padded" : DG.style === "sunk" ? "dugout" : "bubble", si, c: cum[si] + e2*(DG.gap + DG.length/2), hw: DG.length/2}); }
  const VH = vehicleOf(); if (VH.on){ const si = sideHere(standFor(VH.at)); if (si >= 0) blocks.push({kind:"vehicle", si, c: cum[si] + rightAt(si)*VH.pos, hw: VH.width/2 + .3}); }
  const AC = standAccessOf(cfg), acPer = AC.per;
  if (AC.on && acPer > 0){ // along the stand's seated length (each side of a closed bowl in turn), spread out or grouped as asked
    let iL = -1, iR = -1; for (let i=0;i<m;i++) if (profs[i].some((p, k) => k >= st.drawFrom && p && !p.ghost && nRows(p) >= 1)){ if (iL < 0) iL = i; iR = i; }
    if (iL >= 0){
      const runs = closed ? ["N", "E", "S", "W"].map(d => { const si = sideHere(d); return si < 0 ? null : {a: cum[si] - lenTotal/8, L: lenTotal/4, si}; }).filter(Boolean)
        : [{a: cum[iL], L: cum[iR] - cum[iL], si: midI}];
      for (const run of runs){ const {a, L} = run, n = acPer, gap = 1.5, len = Math.max(3.2, Math.min(AC.length, (L - 4)/n - (AC.arrange === "spread" ? 1 : gap)));
        if (L < len + 4) continue;
        const group = n*len + (n - 1)*gap, side = rightAt(run.si), cs = [];
        for (let q=0;q<n;q++){
          if (AC.arrange === "middle") cs.push(a + L/2 - group/2 + q*(len + gap) + len/2);
          else if (AC.arrange === "ends"){ const half = Math.ceil(n/2), k = q < half ? q : q - half, fromLo = q < half; cs.push(fromLo ? a + 2 + k*(len + gap) + len/2 : a + L - 2 - k*(len + gap) - len/2); }
          else if (AC.arrange === "left" || AC.arrange === "right"){ const lo = (AC.arrange === "right") === (side > 0); cs.push(lo ? a + L - 2 - q*(len + gap) - len/2 : a + 2 + q*(len + gap) + len/2); }
          else cs.push(a + L*(q + .5)/n); }
        for (const lv of AC.at === "spread" ? ["back", "front", "upper"] : [AC.at])
          for (const c of cs) blocks.push({kind:"access", at:lv, si:run.si, c, hw: len/2, tierTop: lv === "upper" || lv === "upperBack"}); } } }
  Object.assign(STAND, {ST, letterAt, bannerRows, homeHere, rightAt, wrapS, blocks, TN, DG});
}

/* Cutting rows round those blocks, closing off the end of a tier, and which kinds of seating each tier has. */
function standTools(ALL, STAND){
  const {buf} = ALL;
  const {st, closed, m, sty, kinksOf, pt, V, nx, cum, lenTotal, profs, wrapS} = STAND;
  const cutAt = (s2, j, list) => { for (const b of list) if (b.R && j >= (b.r0 || 0) && j < b.R && Math.abs(wrapS(s2 - b.c)) < b.hw) return b.kind === "padded" ? "padded" : "cut"; return null; };
  const inCut = (s2, list) => list.some(b => b.R && b.kind !== "padded" && Math.abs(wrapS(s2 - b.c)) < b.hw + 0.6);
  const ptS = (s2, d) => { let x = closed ? ((s2 % lenTotal) + lenTotal) % lenTotal : Math.max(0, Math.min(cum[m-1], s2)), i = 0;
    while (i < m - 1 && cum[i+1] <= x) i++; if (!closed && i >= m - 1) i = m - 2;
    const j = nx(i), segL = (j === 0 ? lenTotal : cum[j]) - cum[i], f = segL > 0 ? (x - cum[i])/segL : 0, a = pt(i, d), b = pt(j, d);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; };
  const sideMids = (() => { if (!st.sideAt) return []; const by = {}; for (let i=0;i<m;i++){ const s = st.sideAt(i); if (s) (by[s] = by[s] || []).push(i); }
    return Object.entries(by).map(([s, l]) => [l[Math.floor(l.length/2)], s]); })();
  const cap = (s, p, from, to, rail) => {
    const T = p.T, d1 = p.front + from*T, d2 = p.front + to*T;
    const y1 = p.stacked ? (from === 0 ? p.hF - 1.5 : p.hs[from] - 1.5) : 0, y2 = p.stacked ? p.hs[to-1] - 1.5 : 0;
    /* the end of a tier: a solid side wall stepping up with the rows to a little over a metre above them, so nobody stands
       at an open edge, with a concrete coping and a handrail along the top */
    const yb = d => lerp(y1, y2, (d - d1)/Math.max(1e-6, d2 - d1)), cb = buf(sty.under === "scaffold" ? "steel" : "concrete"), up = rail === false ? .15 : 1.1;
    for (let j=from;j<to;j++){ const a = p.front + j*T, b = a + T, h = p.hs[j] + up; quad(cb, V(s,a,yb(a)), V(s,b,yb(b)), V(s,b,h), V(s,a,h));
      if (j > from && p.hs[j] > p.hs[j-1]) quad(cb, V(s,a,p.hs[j-1] + up), V(s,a,p.hs[j] + up), V(s,a,p.hs[j] + up), V(s,a,p.hs[j-1] + up)); }
    if (rail === false) return; // where it meets the next stand, the wall only closes any step between them
    const hr = d => lerp(p.hs[from], p.hs[to-1], (d - d1 - .1)/Math.max(.1, d2 - d1 - .2)) + up + .05; kinksOf(s, d1 + .1, d2 - .1).forEach((d, q, D) => { if (q) bar(buf("steel"), V(s, D[q-1], hr(D[q-1])), V(s, d, hr(d)), .06); });
  };
  STAND.kDrawn = 0;
  /* Each tier position is drawn once per kind of seating found there: a corner can have boxes coming in from one stand
     and seats from the other at the same level, and each needs its own row depth, sightline and capacity. */
  const kindsAt = k => { const t = new Set(); for (let i=0;i<m;i++){ const p = profs[i][k]; if (p && !p.ghost && nRows(p) >= 1) t.add(p.type); } return t.size > 1 ? [...t] : [null]; };
  Object.assign(STAND, {cutAt, inCut, ptS, sideMids, cap, kindsAt});
}

/* Adds the finished stand to the ground's totals and lists. */
function recordStand(ALL, STAND){
  const {lay, CLEAR, roadCut, buf, parts, standInfo, handles, issue, regions, allRecs, anchors} = ALL;
  const {st, o, v, closed, m, cfg, sty, bend, pt, overBands, s0, lenTotal, profs, info, kinds, segRecs, tierRecs, midI, bannerRows, RRout} = STAND;
  if (st.sel && st.key in S.stands && lay === "stands" && info[midI]){ const q = pt(midI, info[midI].front);
    handles.push({kind:"dist", x:q[0], y:0.6, z:q[1], o:o[midI], v:v[midI], cfg}); }
  for (const r of segRecs){ r.stand = st.key; allRecs.push(r); }
  // over a road: columns along both kerbs carry the stand, the full height up to its underside
  if (overBands && !DRY) for (let s=0;s<m;s+=2) for (const [e0, e1] of overBands[s]){
    const live = profs[s].filter(p => p && !p.ghost && nRows(p) >= 1); if (!live.length) continue;
    const fr = Math.min(...live.map(p => p.front)), bk = Math.max(...live.map(p => p.front + nRows(p)*p.T));
    for (const d of [e0 - .5, e1 + .5]){ if (d < fr || d > bk) continue; const top = heightAt(live, d) - .6, q = pt(s, d); if (top > 1) post(buf("column"), q[0], q[1], 0, top, .6); } }
  if (roadCut[st.name] > 0 && !st.roadNoted){ st.roadNoted = true;
    issue(`The ${st.name.toLowerCase()} is built over a road: about ${fmt(Math.max(10, Math.round(roadCut[st.name]/10)*10))} seats at the back or bottom of it are left out to keep a ${CLEAR} m opening for the traffic underneath.`, "road:" + st.key, "geo", {tab:st.key, who:st.name}); }
  if (!DRY) for (const k in bannerRows) adStrip(bannerRows[k], bannerMaterial());
  ALL.maxH = Math.max(ALL.maxH, STAND.topAll); ALL.outerTop = Math.max(ALL.outerTop, STAND.standTop);
  const si = standInfo[st.key] = standInfo[st.key] || {width:0, depth:0, height:0, seats:0};
  si.width += lenTotal; si.depth = Math.max(si.depth, STAND.standBack - s0); si.height = Math.max(si.height, STAND.topAll); si.seats += STAND.standSeats;
  if (STAND.standSeats) parts.push({label:st.name, key:st.key, seats:Math.round(STAND.standSeats), kinds:(st.styleLabel === false ? "" : sty.label + " · ") + [...kinds].join(" + ") + ` · empties in ${STAND.standEvac.toFixed(1)} min` + (STAND.standWc ? ` · ${STAND.standWc} wheelchair spaces` : ""), tiers:tierRecs, wheel:STAND.standWc});
  regions.push({key:st.key, o, v, closed, profs: profs.map(p => p.slice(st.drawFrom).filter(x => !x.ghost))});
  anchors.push({key: st.ck || st.key, name: st.name, o, v, bend, pt, info, RR: RRout, m, closed, profs, drawFrom: st.drawFrom, half: st.geo.half});
  for (const r of segRecs) r.an = anchors[anchors.length - 1];
}
