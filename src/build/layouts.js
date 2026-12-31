/* Laying out the whole ground: a bowl, a ring, four stands or a mix, and the one roof over it all. */

/* Rows of seats on the floor itself, beside the play. */
function courtsideSeats(ALL){
  const {F, floorRows, floorStart, floorT, buf, byType, parts, allRecs} = ALL;
  /* ---------- courtside seats on the floor ---------- */
  if (floorRows){
    let fs = 0;
    for (let j=0;j<floorRows;j++){
      const d1 = floorStart + j*floorT, A = closedPathS(F, F.r, d1, "curved"), Bp = closedPathS(F, F.r, d1+floorT, "curved"), Q = closedPathS(F, F.r, d1+floorT-.1, "curved");
      ribbon(buf("floorSeat"), A, Bp, 0.05, 0.05, true); ribbon(buf("seatBack"), Q, Q, 0.05, 0.5, true);
      const mid = closedPathS(F, F.r, d1+floorT/2, "curved"), rowSeats = capRow(polyLen(mid, true), "seated"), rl = polyLen(mid, true);
      fs += rowSeats;
      for (let q=0;q<mid.length;q++){ const a = mid[q], b = mid[(q+1)%mid.length], len = Math.hypot(b[0]-a[0], b[1]-a[1]); if (len < .01) continue;
        allRecs.push({j, len, d:d1, x:(a[0]+b[0])/2, z:(a[1]+b[1])/2, m0:a, m1:b, h0:0.05, h1:0.05, type:"seated", seats:rowSeats*len/rl, floor:true}); }
    }
    ALL.total += fs; byType.seated += fs;
    parts.push({label:"Floor seats", key:"F", seats:fs, kinds:`${floorRows} rows on the arena floor · flat, so no sightline check`, tiers:[{name:"Ringside floor", type:"seated", rows:floorRows, seats:fs, steep:0, c:null, evac:0, front:floorStart, height:0}]});
  }
}

/* The smallest oval or circle (half-sizes A by B) that clears the back of the lower tier all the way round, made bigger or
   smaller as asked. However small it's set, the whole outline stays clear of the front row (a tier above starts at least
   1 m behind it, see profile), or its corners would be pushed out of the curve: held says when that stops it. */
function clearOutline(F, OUT, ring, lows, set){
  const over = (at, a, b) => Math.max(1, ...ring.o.map((o, i) => { const x = o[0] + at(i)*ring.v[i][0], z = o[1] + at(i)*ring.v[i][1]; return Math.hypot(x/a, z/b); }));
  const lowB = Math.max(...lows), round = OUT.shape === "circle", a0 = round ? 1 : F.W/2 + lowB, b0 = round ? 1 : F.H/2 + lowB, k = over(i => lows[i], a0, b0);
  const A = a0*k + (OUT.size || 0), B = b0*k + (OUT.size || 0), h = over(() => set + 1.05, A, B);
  return {A:A*h, B:B*h, held:h > 1};
}
/* Would an oval fit? Its size, and how many rows of the lower tier it has room for in front of it at the corners (the
   tightest spot), along the sides and at the ends; also how far its upper tiers would run past the plot, and how many metres bigger
   all round it would have to be to hold a 400 m running track with a metre to spare (0: it would fit). Shown under Upper tiers whether or not an outline is in use (an oval is tried when it isn't). */
function ovalFit(ALL, OUT, nLow){
  const {F, set, lay, nc, ringGeo, lastBack, roomAt} = ALL, ring = ringGeo(), lows = ring.o.map((_, i) => lastBack(profile(bowlTiersAt(ring.tag[i], nc).slice(0, nLow), set)) || set), O = OUT.shape === "follow" ? {shape:"oval", size:0} : OUT, {A, B, held} = clearOutline(F, O, ring, lows, set);
  const T = S.types[S.bowl.tiers[0].type].row, rows = {corner:Infinity, N:0, E:0}; let past = 0;
  ring.o.forEach((o, i) => { const v = ring.v[i], d = ellipseHit(o, v, A, B); if (d == null) return;
    const n = Math.max(0, Math.floor((d - set)/T + 1e-6)), s = Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? "E" : "W") : v[1] > 0 ? "S" : "N";
    rows.corner = Math.min(rows.corner, n); const k = s === "N" || s === "S" ? "N" : "E"; rows[k] = Math.max(rows[k], n);
    const low = bowlTiersAt(ring.tag[i], nc), all = lay === "bowl" ? low : low.concat(S.stands[s].tiers);
    past = Math.max(past, d + Math.max(0, (lastBack(profile(all, set)) || 0) - (lastBack(profile(all.slice(0, nLow), set)) || set)) - roomAt(o, v, set)); });
  const {W, H} = SPORTS.athletics, R = H/2 + 1, L = (W - H)/2; let track = 0;
  const holds = m => { for (let q=0;q<=30;q++){ const t = q*Math.PI/60; if (Math.hypot((L + R*Math.cos(t))/(A + m), R*Math.sin(t)/(B + m)) > 1) return false; } return true; };
  while (track < 200 && !holds(track)) track++;
  return {track, round:O.shape === "circle", tried:OUT.shape === "follow", W:2*A, H:2*B, held, rows, past};
}

/* The shape the stands follow: corners, upper tiers on their own outline, and how a bowl's sides join up. */
function planLayout(ALL){
  const {F, lay, shape, set, radOf, shapes} = ALL;
  /* ---------- assemble the layout ---------- */
  ALL.closedAt = null;
  const nc = shapes.includes("curved") ? NC("curved") : NC(shape);
  const ringGeo = () => densify(linearize(d => closedPathS(F, GROUP_KEY.map(radOf), d, shapes, nc), true), 4, set + 6);
  const cornerCfg = (sa, sb, cc) => { const src = [sa, sb].find(x => x.tiers.length && x.roof.shape !== "none");
    return {style:(sa.tiers.length ? sa : sb).style, roof: cc.roof && src ? Object.assign({}, src.roof, {lift: cc.lift > 0 ? cc.lift : src.roof.lift, match: cc.match != null ? cc.match : SIDES.find(k => S.stands[k] === src), chosen: cc.match != null, tilt: +cc.tilt || 0, reach: cc.reach != null ? +cc.reach : src.roof.reach, shape: src.roof.shape === "closed" ? "slope" : src.roof.shape, support: src.roof.support === "truss" || src.roof.support === "toptruss" ? "none" : src.roof.support}) : R("none"),
      facade:Object.assign({}, (sa.tiers.length ? sa : sb).facade, {towers:false, gates:false, sign:""})}; }; // corners wear their stand's walls
  /* Upper tiers on their own outline, like La Cartuja or the Monumental: the lower tier keeps hugging the play while every
     tier above it is bent, slice by slice, onto an oval or a circle. "ring" puts the front of the upper tiers on the outline;
     "fill" grows the top tier back to it, so the outer wall and roof trace the shape; "low" grows the lower tier out to it. */
  const OUT = Object.assign({shape:"follow", fit:"ring", size:0}, S.outer || {});
  const nLow = lay === "bowl" ? 1 : S.bowl.tiers.length;
  let shapeT = tiers => tiers, bendAt = null; // bendAt: where slices bend to run square to an oval outline (see ovalBend)
  const lastBack = pr => { let b = null; for (const p of pr) if (p.rows > 0.5) b = p.back; return b; };
  if (OUT.shape !== "follow" && lay !== "stands"){
    const ring0 = ringGeo(), lows = ring0.o.map((_, i) => lastBack(profile(bowlTiersAt(ring0.tag[i], nc).slice(0, nLow), set)) || set), lowB = Math.max(...lows);
    let A, B;
    if (OUT.fit === "fill"){ // the smallest outline that takes in the back of every stand as built
      const backOf = list => lastBack(profile(list, set)) || lowB;
      const full = s2 => lay === "bowl" ? bowlSideTiers(s2) : bowlSideTiers(s2).concat(S.stands[s2].tiers);
      const bk = {}; for (const s2 of SIDES) bk[s2] = backOf(full(s2));
      const sideOf = v2 => Math.abs(v2[0]) > Math.abs(v2[1]) ? (v2[0] > 0 ? "E" : "W") : (v2[1] > 0 ? "S" : "N");
      const pts = ring0.o.map((o2, i) => { const d = bk[sideOf(ring0.v[i])]; return [o2[0] + d*ring0.v[i][0], o2[1] + d*ring0.v[i][1]]; });
      const a0 = F.W/2 + Math.max(bk.E, bk.W), b0 = F.H/2 + Math.max(bk.N, bk.S);
      if (OUT.shape === "circle") A = B = Math.max(...pts.map(q => Math.hypot(q[0], q[1])));
      else { const k = Math.max(1, ...pts.map(q => Math.hypot(q[0]/a0, q[1]/b0))); A = a0*k; B = b0*k; }
      A += OUT.size || 0; B += OUT.size || 0;
    } else ({A, B} = clearOutline(F, OUT, ring0, lows, set));
    const hit = (o2, v2) => ellipseHit(o2, v2, A, B); let lev = null; if (OUT.fit !== "fill") bendAt = (o2, v2) => ovalBend(o2, v2, hit(o2, v2), A, B, shapes.some(s => s !== "curved")); // distance along a slice to the outline; for "low", see levelLow
    shapeT = (tiers, o2, v2) => {
      if (tiers.length <= nLow) return tiers;
      const d = hit(o2, v2); if (!(d > 0)) return tiers;
      const tt = tiers.map(x => Object.assign({}, x));
      if (OUT.fit === "fill"){
        const pr = profile(tt, set); let k = pr.length - 1; while (k >= nLow && !(pr[k].rows > 0.5)) k--; if (k < nLow) return tiers;
        tt[k].rows = Math.max(1, Math.min(120, Math.round(tt[k].rows + (d - pr[k].back)/pr[k].T)));
      } else {
        const lp = OUT.fit === "low" ? growLow(tt, nLow, d, set) : profile(tt.slice(0, nLow), set), lb = lp && lastBack(lp); if (lb == null) return tiers; // "low": the lower tier grows back over the gap, like the Monumental's over its old track
        tt[nLow].over = Math.max(-60, Math.min(30, lb - d)); if (lev) return levelTiers(tt, nLow, set, lev); // and the tiers stay level all the way round
      }
      return tt;
    }; if (OUT.fit === "low") lev = levelLow(ring0.o.map((o2, i) => shapeT(bowlTiersAt(ring0.tag[i], nc), o2, ring0.v[i])), nLow, set);
  }
  const total4 = 4*(nc+1), runs = lay === "stands" ? null : bowlRuns(nc);
  /* The bowl as one closed ring, or one open strip per unbroken stretch when parts of it are left out. */
  const bowlGeos = ring => runs ? runs.map(r => subGeo(ring, r.lo, r.hi, total4)) : [ring];
  const sideAt = geo => i => { const pc = bowlPiece(geo.tag[i], nc); return pc.corner ? null : pc.key; };
  const levelBySide = geo => S.bowl.varyRows ? i => bowlPiece(geo.tag[i], nc) : null; // only matters when the bowl's sides differ
  Object.assign(ALL, {nc, ringGeo, cornerCfg, shapeT, bendAt, lastBack, total4, runs, bowlGeos, sideAt, levelBySide});
  if (!DRY && (lay === "bowl" || lay === "hybrid") && S.bowl.tiers.length && (OUT.shape === "follow" || OUT.fit !== "fill")) ALL.ovalFit = ovalFit(ALL, OUT, nLow);
}

/* One bowl, whole or in the stretches left when parts of it are taken out. */
function layoutBowl(ALL){
  const {F, groundRoof, set, issue, nc, ringGeo, shapeT, bendAt, runs, bowlGeos, sideAt, levelBySide} = ALL;
  const ring0 = ringGeo();
  for (const geo of bowlGeos(ring0).map(g => cornerGaps(bowlArms(sideEnds(g, nc), nc, F), nc, set, bendAt))){
    const st = buildSliced(ALL, {name:"Bowl", key:"B", geo, cfg:S.bowl, set, tiersFor:i => splitTiers(geo, i, shapeT(retype(geo, i, bowlTiersAt(geo.tag[i], nc)), geo.o[i], geo.v[i])), bend:bendAt, tierRef:k => S.bowl.tiers[k], drawFrom:0, sel: tab === "B", sideAt:sideAt(geo), levelPiece:levelBySide(geo)});
    if (st && st.closedAt) ALL.closedAt = st.closedAt;
  }
  if (runs && S.bowl.roof.shape === "closed" && !groundRoof) issue("A roof closed over the floor needs the whole bowl, so with parts left out it's built open. One roof over the whole ground can still close over it.", "bowl:closed", "geo",
    {tab:"B", fix:{label:"Use one roof over the whole ground", run:() => { S.groundRoof = Object.assign({}, GROUND_ROOF, S.groundRoof, {on:true, cover:"closed", opening:0}); return true; }}});
}


/* Four separate stands, and whatever fills their corners. */
function layoutStands(ALL){
  const {F, set, standSet, shapeOf, buf, cornerCfg, lastBack} = ALL;
  /* Each stand is one building: it can wrap round into the corner at its start, run straight along its side (past the
     pitch if it likes), and wrap round into the corner at its end. Corners are what's left between stands. */
  const plans = {}; for (const c of CORNERS) plans[c.key] = cornerPlan(c);
  const CK = k => CORNERS.find(c => c.key === k), setOf = k => standSet(S.stands[k]), backOf = k => lastBack(profile(S.stands[k].tiers, setOf(k))) || setOf(k);
  /* A corner turns about the point where its two stands' fronts cross, wherever each stands, so their rows meet on one line
     with none folded over another. (r: the front row's own curve, where both stand further back than the ground's usual distance.) */
  const turnOf = c => { const on = k => S.stands[k].tiers.length > 0, sa = setOf(on(c.a) ? c.a : c.b), sb = setOf(on(c.b) ? c.b : c.a); return {sa, sb, r:Math.max(0, Math.min(sa, sb) - set)}; };
  const fanOf = (c, f0, f1, own) => { const uA = SIDE_DIR[c.a], uB = SIDE_DIR[c.b], {sa, sb, r} = turnOf(c), [sx, sz] = uA[0] ? [sa, sb] : [sb, sa];
    const g = fanGeo([(uA[0]||uB[0])*(F.W/2 + sx - r), (uA[1]||uB[1])*(F.H/2 + sz - r)], uA, uB, shapeOf(c.key), 0, f0, f1);
    g.o = g.o.map((q, i) => { const d = own(g.frac[i]) - r; return [q[0] - d*g.v[i][0], q[1] - d*g.v[i][1]]; }); return g; };
  /* How far one end of a stand ("a" or "b" in its corner) reaches past the corner of the pitch's stand line. Two that both run on
     (cut) go on as far as each says, past a clip that starts just short of where their fronts cross; one with the other running in stops at that one's front. */
  const pastOf = (k, e) => Math.max(0, +S.stands[k]["run" + e] || 0), endCut = (k, e, c, P, base) => P.cut ? {at:base + reach(c, P, e ? "a" : "b") - pastOf(k, e), run:pastOf(k, e), trim:"NS".includes(k) ? Math.min(9, pastOf(k, e)*.6) : 0} : null;
  const reach = (c, P, me) => { const [mine, it, them] = me === "a" ? [P.ra, c.b, P.rb] : [P.rb, c.a, P.ra];
    return P.cut ? setOf(it) - set - CUT_GAP[P.cut] + pastOf(me === "a" ? c.a : c.b, me === "a" ? 1 : 0) : them > 0 ? setOf(it) - set + Math.min(0, mine) : P.wa || P.wb || P.stand ? (t => (me === "a" ? t.sb : t.sa) - t.r - set)(turnOf(c)) + Math.min(0, mine) : mine; };
  const tucked = (c, P, me) => (me === "a" ? P.rb : P.ra) > 0 && reach(c, P, me === "a" ? "b" : "a") + set >= backOf(me === "a" ? c.a : c.b) - 1; // the other covers this end: no end wall inside its seats
  for (const s of SIDES){
    const cfg = S.stands[s]; if (!cfg.tiers.length) continue;
    const [k0, k1] = SIDE_ENDS[s], P0 = plans[k0], P1 = plans[k1], base = (s === "N" || s === "S") ? F.W/2 + set : F.H/2 + set;
    const straight = densify(linearize(d => sidePath(F, s, d, Math.max(2, base + reach(CK(k0), P0, "b")), Math.max(2, base + reach(CK(k1), P1, "a"))), false), 4, standSet(cfg) + 6);
    const clip = clippedEnds(SIDE_DIR[CK(k1).b], straight.o.length, endCut(s, 0, CK(k0), P0, base), endCut(s, 1, CK(k1), P1, base), standSet(cfg), backOf(s) + 1.5);
    const O = [], Vs = [], own = () => standSet(cfg);
    if (P0.wb > 0.005){ const g = fanOf(CK(k0), 1 - P0.wb, 1, own); O.push(...g.o.slice(0, -1)); Vs.push(...g.v.slice(0, -1)); } // this stand is the second at its start corner
    O.push(...straight.o); Vs.push(...straight.v);
    if (P1.wa > 0.005){ const g = fanOf(CK(k1), 0, P1.wa, own); O.push(...g.o.slice(1)); Vs.push(...g.v.slice(1)); } // and the first at its end corner
    buildSliced(ALL, {name:SIDE_NAMES[s], key:s, cfg, set:standSet(cfg), tiersFor:() => cfg.tiers, tierRef:k => cfg.tiers[k], drawFrom:0, sel: tab === s, gapOut:[P0, P1].filter(P => P.cut === "gap").length*GAP_WAY/2, bend:clip, full: clip && standSet(cfg) + Math.max(pastOf(s, 0), pastOf(s, 1)),
      geo:{o:O, v:Vs, closed:false, tag:O.map((_, i) => i)}, joined:[P0.meet || tucked(CK(k0), P0, "b"), P1.meet || tucked(CK(k1), P1, "a")]});
  }
  for (const c of CORNERS){
    const P = plans[c.key]; if (P.cut === "gap" && !DRY) gapRoute(buf, [(SIDE_DIR[c.a][0] || SIDE_DIR[c.b][0])*(F.W/2 + setOf("NS".includes(c.a) ? c.b : c.a)), (SIDE_DIR[c.a][1] || SIDE_DIR[c.b][1])*(F.H/2 + setOf("NS".includes(c.a) ? c.a : c.b))], Math.min(pastOf(c.a, 1), pastOf(c.b, 0))); if (!P.stand) continue;
    const sa = S.stands[c.a], sb = S.stands[c.b], sA = turnOf(c).sa, sB = turnOf(c).sb, geo = fanOf(c, P.gap[0], P.gap[1], f => lerp(sA, sB, f)), lv = (r => ({hf:r.map(q => q.hF), hb:r.map(q => q.hB)}))(profile(S.cornerCustom, Math.min(sA, sB))); // one height all round (see levelTiers)
    buildSliced(ALL, {name:c.name, key:"C", ck:c.key, geo, cfg:cornerCfg(sa, sb, S.corners[c.key]), setFor:i => lerp(sA, sB, geo.frac[i]), set,
      tiersFor:i => levelTiers(S.cornerCustom, 0, lerp(sA, sB, geo.frac[i]), lv), tierRef:k => S.cornerCustom[k], drawFrom:0, sel: tab === "C", styleLabel:false});
  }
}

/* A lower bowl with stands on top of it. */
function layoutHybrid(ALL){
  const {F, set, shapeOf, radOf, nc, ringGeo, cornerCfg, shapeT, bendAt, lastBack, total4, bowlGeos, sideAt, levelBySide} = ALL;
  const ring = ringGeo(), rc = S.bowl.tiers.length, lowCfg = Object.assign({}, S.bowl, {roof:R("none")});
  const plans = {}; for (const c of CORNERS) plans[c.key] = cornerPlan(c);
  // a horseshoe's arms run on to the end of the play, bowl and stand alike, unless a stand fills that corner
  const armed = g => bowlArms(sideEnds(g, nc), nc, F, (c, end) => { const P = plans[c.key]; return !P.stand && (S.stands[end].squareEnds || !((end === c.a ? P.wa : P.wb) > 0)); });
  for (const geo of bowlGeos(ring).map(g => cornerGaps(armed(g), nc, set)))
    buildSliced(ALL, {name:"Lower bowl", key:"B", geo, cfg:lowCfg, set, tiersFor:i => splitTiers(geo, i, retype(geo, i, bowlTiersAt(geo.tag[i], nc))), tierRef:k => S.bowl.tiers[k], drawFrom:0, sel: tab === "B", sideAt:sideAt(geo), levelPiece:levelBySide(geo)});
  /* The stands on top of the bowl follow its shape, each wrapping as far round into its corners as it says. */
  const past = (s, k, P) => P.stand || bowlGone(s) || bowlGone(k) ? 0 : cornerReach(radOf(k), lastBack(profile(S.bowl.tiers, set)) || set, shapeOf(k)); // at least as far as the corner flags (where the bowl is left out on a side, its stand keeps to its own side and starts at ground level; where only the corner is, its stand ends with the bowl under it)
  const geoOf = s => { const [gb, ga] = SIDE_GROUPS[s], kb = GROUP_KEY[gb], ka = GROUP_KEY[ga], P0 = plans[kb], P1 = plans[ka], na = CORNERS.find(c => c.key === kb).a, nb = CORNERS.find(c => c.key === ka).b;
    const lo = gb*(nc+1) + nc*(1 - sideTurn(s, na, P0.wb, P0.wa, past(s, kb, P0), past(na, kb, P0), !bendAt)), hi = ga*(nc+1) + nc*sideTurn(s, nb, P1.wa, P1.wb, past(s, ka, P1), past(nb, ka, P1), !bendAt), g = armed(subGeo(ring, lo, hi, total4));
    // at an open right-angle corner the rows would fan out until the two stands met: instead each stops at the end of the pitch, squared off
    const half = ("NS".includes(s) ? F.W : F.H)/2, open = (k, P) => shapeOf(k) === "square" && !bowlGone(k) && !P.cut && !P.stand && !P.wa && !P.wb ? half : null, sq = [open(kb, P0), open(ka, P1)];
    if (!S.stands[s].squareEnds && (sq[0] || sq[1])) return runOn(g, s, sq, tagOf(s));
    return S.stands[s].squareEnds ? squareEnds(g, lastBack(profile(S.bowl.tiers, set)) || set, s) : g; }; // (squared off: its rows run straight on to its ends instead of fanning round)
  /* Where two stands both run on past the pitch at a corner (as separate stands can), their upper tiers go straight on over the
     bowl, front corners clipped to pass each other, with a gap or a barrier between them. e: which end of the stand. */
  const tagOf = s => { const [gb, ga] = SIDE_GROUPS[s], half = ("NS".includes(s) ? F.W : F.H)/2, a = Math.min(half - 1, radOf(GROUP_KEY[gb])) - half, b = half - Math.min(half - 1, radOf(GROUP_KEY[ga])), lo = gb*(nc+1) + nc; return u => lo + .01 + .98*Math.min(1, Math.max(0, (u - a)/(b - a))); };
  const under = (s, tag) => bowlGone(s) ? bowlSideTiers(s) : bowlTiersAt(tag, nc), frontOf = (s, e) => profile(under(s, tagOf(s)(e ? 1e4 : -1e4)).concat(S.stands[s].tiers), set)[rc].front;
  const endOf = (s, e, P) => { if (!P.cut) return null; const c = CORNERS.find(c => c.key === SIDE_ENDS[s][e]), run = Math.max(0, +S.stands[s]["run" + e] || 0), ns = "NS".includes(s);
    return {at:(ns ? F.W : F.H)/2 + frontOf(e ? c.b : c.a, e ? 0 : 1) - CUT_GAP[P.cut], run, trim: ns ? Math.min(9, run*.6) : 0}; };
  // how much higher those tiers must start to pass over the bowl's corner, where it's deeper there than along their own side
  const clearOf = (s, ends) => { const n = SIDE_DIR[s], ax = SIDE_DIR[CORNERS.find(c => c.a === s).b], half = ("NS".includes(s) ? F.H : F.W)/2; let up = 0;
    ends.forEach((e, q) => { if (!e) return; const own = profile(under(s, tagOf(s)(q ? 1e4 : -1e4)).concat(S.stands[s].tiers), set).slice(rc).filter(p => nRows(p) >= 1), f = own[0].front;
      ring.o.forEach((o, i) => { const pc = bowlPiece(ring.tag[i], nc), v = ring.v[i]; if (!pc.corner || pc.key !== SIDE_ENDS[s][q]) return;
        for (const p of profile(bowlTiersAt(ring.tag[i], nc), set)) for (let j=0;j<nRows(p);j++){ const d = p.front + (j + 1)*p.T, x = o[0] + d*v[0], z = o[1] + d*v[1], back = x*n[0] + z*n[1] - half, side = Math.abs(x*ax[0] + z*ax[1]);
          const over = own.find(t => back > t.front + .1 && back < t.back); if (over && side < e.at + Math.min(back - f, e.run)) up = Math.max(up, p.hs[j] + 3.9 - over.hs[Math.min(nRows(over) - 1, Math.floor((back - over.front)/over.T))]); } }); });
    return up; };
  for (const s of SIDES){
    const cfg = S.stands[s]; if (!cfg.tiers.length && cfg.roof.shape === "none") continue;
    const [P0, P1] = SIDE_GROUPS[s].map(g => plans[GROUP_KEY[g]]), ends = [endOf(s, 0, P0), endOf(s, 1, P1)], runs = ends[0] || ends[1], geo = runs ? runOn(geoOf(s), s, ends.map(e => e && e.at + e.run), tagOf(s)) : geoOf(s), trim = !bendAt && roofOnly(s) && roofToWalls(s, geoOf, set);
    const front = runs && Math.min(frontOf(s, 0), frontOf(s, 1)), clip = runs && clippedEnds(SIDE_DIR[CORNERS.find(c => c.a === s).b], geo.o.length, ...ends, front, lastBack(profile(bowlSideTiers(s).concat(cfg.tiers), set)) + 1.5), up = runs ? clearOf(s, ends) : 0;
    const lift = up > 0 ? tiers => tiers.map((tr, k) => k === rc ? Object.assign({}, tr, {gap:(tr.gap == null ? 3 : tr.gap) + up}) : tr) : tiers => tiers;
    buildSliced(ALL, {name:SIDE_NAMES[s], key:s, geo, cfg, set, tiersFor:i => shapeT(lift((bowlGone(s) ? bowlSideTiers(s) : bowlTiersAt(geo.tag[i], nc)).concat(cfg.tiers)), geo.o[i], geo.v[i]), bend:clip || trim || bendAt, full: runs && front + Math.max(...ends.map(e => e ? e.run : 0)), tierRef:k => cfg.tiers[k], drawFrom:rc, sel: tab === s, levelPiece:levelBySide(geo), joined:[P0.meet, P1.meet]});
  }
  for (const c of CORNERS){
    const P = plans[c.key]; if (!P.stand || shapeOf(c.key) === "square") continue;
    const sa = S.stands[c.a], sb = S.stands[c.b], geo = subGeo(ring, c.g*(nc+1) + nc*P.gap[0], c.g*(nc+1) + nc*P.gap[1], total4);
    buildSliced(ALL, {name:c.name, key:"C", ck:c.key, geo, cfg:cornerCfg(sa, sb, S.corners[c.key]), set, tiersFor:i => shapeT(bowlTiersAt(geo.tag[i], nc).concat(S.cornerCustom), geo.o[i], geo.v[i]), bend:bendAt,
      tierRef:k => S.cornerCustom[k], drawFrom:rc, sel: tab === "C", styleLabel:false});
  }
}

/* One roof over the whole ground. */
function coverGround(ALL){
  const {F, groundRoof, set, shapeOf, radOf, poly, obstacles, roomAt, buf, issue, grow, roofQuads, anchors, ringGeo, nc} = ALL;
  /* ---------- one roof over the whole ground ----------
     Designed on its own rather than stand by stand: a ring between an inner and an outer outline, level all the way round,
     spanning whatever lies underneath, gaps and open corners included. Its outer edge clears the back of every stand. */
  if (groundRoof){
    const gr = Object.assign({}, GROUND_ROOF, S.groundRoof);
    const ring = ringGeo(), n = ring.o.length, per = groundRoofPer(gr, ring.o.length, ring.o, ring.v, anchors, ring.tag, nc), P = (i, d) => [ring.o[i][0] + d*ring.v[i][0], ring.o[i][1] + d*ring.v[i][1]];
    const hx = F.W/2 + set, hz = F.H/2 + set, backs = [[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
    for (const g of anchors) for (let i=0;i<g.m;i++){ const x = g.info[i]; if (x) backs.push(g.pt(i, x.back)); }
    const hull = hull2(backs), back = Math.max(0, gr.back || 0), reach = gr.reach || 0;
    // how far into the play the inner edge may come before the ring's own slices cross over each other
    const inMin = Math.max(...GROUP_KEY.map(k => shapeOf(k) === "square" ? -0.45*Math.min(F.W, F.H) : -0.9*Math.min(radOf(k), F.W/2, F.H/2)));
    let dIn, dOut;
    if (gr.shape === "follow"){
      dOut = ring.o.map((o2, i) => exitDist(hull, o2, ring.v[i], 0) + back);
      dIn = ring.o.map(() => set - reach);
    } else { // the smallest oval or circle round every stand, and a ring of even depth inside it
      const a0 = hx, b0 = hz; let A, B;
      if (gr.shape === "circle") A = B = Math.max(...hull.map(q => Math.hypot(q[0], q[1]))) + back;
      else if (gr.shape === "rect"){ A = Math.max(...hull.map(q => Math.abs(q[0]))) + back; B = Math.max(...hull.map(q => Math.abs(q[1]))) + back; } else { const k = Math.max(1, ...hull.map(q => Math.hypot(q[0]/a0, q[1]/b0))); A = a0*k + back; B = b0*k + back; } // a rectangle just takes in every stand
      const depth = Math.min(A, B) - (Math.min(F.W, F.H)/2 + set - reach); // so the inner edge is `reach` past the front row halfway along the long sides
      const hit = gr.shape === "rect" ? rectHit : ellipseHit; dOut = ring.o.map((o2, i) => hit(o2, ring.v[i], A, B));
      dIn = ring.o.map((o2, i) => hit(o2, ring.v[i], Math.max(1, A - depth), Math.max(1, B - depth)));
    }
    for (let i=0;i<n;i++){
      dIn[i] = Math.max(inMin, (dIn[i] == null ? inMin : dIn[i]) - per[i].reach);
      if (dOut[i] == null) dOut[i] = exitDist(hull, ring.o[i], ring.v[i], 0) + back;
      if (S.plot.clip && (!poly || inPoly(ring.o[i], poly))){ const room = roomAt(ring.o[i], ring.v[i], 0); if (isFinite(room)) dOut[i] = Math.min(dOut[i], room - 0.3); }
      dOut[i] = Math.max(dOut[i], dIn[i] + 2);
    }
    if (poly && !S.plot.clip && ring.o.some((_, i) => per[i].on && !inPoly(P(i, dOut[i]), poly))) issue("The roof over the ground runs past the plot boundary.", "site:roof", "geo",
      {fix:{label:"Cut it back to fit the plot", run:() => { S.plot.clip = true; return true; }}});
    const base = Math.max(ALL.outerTop, 4) + Math.max(1.5, gr.lift), tilt = Math.tan((gr.tilt || 0)*Math.PI/180);
    const yIn = base + tilt*Math.max(...dOut.map((d, i) => d - dIn[i])), curve = gr.curve || 0, drop = groundRoofLift(groundRoofDrop(gr, n, P, dOut, anchors), per, n, P, dOut), sill = gr.wall && standTopsUnder(n, P, dOut, anchors); // (drop: how far it comes down to follow a lower stand; sill: where a close-in wall stops, at the top of the stand behind)
    const yAt = (span, f) => lerp(yIn, base, f) + curve*span*0.2*Math.sin(Math.PI*f);
    const Y = i => f => yAt(dOut[i] - dIn[i], f) - drop[i] + (1 - f)*(dOut[i] - dIn[i])*per[i].tk, at = (i, f) => lerp(dIn[i], dOut[i], f), V3 = (i, d, y) => { const p = P(i, d); return [p[0], y, p[1]]; };
    const rm = buf(ROOF_MAT_KEY[gr.mat] || "roof"), nS = curve > 0.01 ? 6 : 1, edgeH = gr.support === "none" ? 2.4 : 1.2;
    const wallKey = {translucent:"glassClad", glass:"glassClad", concrete:"concrete", green:"roofGreen"}[gr.mat] || "roofSolid";
    let top = Math.max(yIn, base);
    for (let i=0;i<n;i++){ const j = (i+1)%n, a = Y(i), b = Y(j); if (!per[i].on || !per[j].on){ if (per[i].on !== per[j].on){ const k = per[i].on ? i : j, c = Y(k); quad(buf("roofEdge"), V3(k,dIn[k],c(0)-edgeH), V3(k,dOut[k],c(1)-.8), V3(k,dOut[k],c(1)), V3(k,dIn[k],c(0))); } continue; } // (where it stops short of a stand left out, its end is closed off)
      for (let s=0;s<nS;s++){ const f0 = s/nS, f1 = (s+1)/nS, sp = Math.max(1, dOut[i] - dIn[i]), u0 = i*3, u1 = (i + 1)*3;
        sheet(tint(ROOF_MAT_KEY[gr.mat] || "roof", gr.sheet), V3(i,at(i,f0),a(f0)), V3(j,at(j,f0),b(f0)), V3(j,at(j,f1),b(f1)), V3(i,at(i,f1),a(f1)), u0, u1, f0*sp, f1*sp); }
      quad(buf("roofEdge"), V3(i,dIn[i],a(0)-edgeH), V3(j,dIn[j],b(0)-edgeH), V3(j,dIn[j],b(0)), V3(i,dIn[i],a(0)));
      const low = gr.wall ? (sill ? [Math.min(a(1) - .8, sill[i] - 1), Math.min(b(1) - .8, sill[j] - 1)] : [0, 0]) : [a(1) - .8, b(1) - .8];
      quad(buf(gr.wall ? wallKey : "roofEdge"), V3(i,dOut[i],low[0]), V3(j,dOut[j],low[1]), V3(j,dOut[j],b(1)), V3(i,dOut[i],a(1))); if (sill) for (const [u, w] of [[i, j], [j, i]]) quad(buf(wallKey), V3(u,dOut[u],low[u === i ? 0 : 1]), V3(w,dOut[w],low[w === i ? 0 : 1]), V3(w,dOut[w] - back - 1,low[w === i ? 0 : 1]), V3(u,dOut[u] - back - 1,low[u === i ? 0 : 1])); // and a soffit back under it to the stand
      if (gr.support === "truss") latticeAlong(buf("steel"), i, j, (k, off) => { const ys = k === i ? a : b, sp = dOut[k] - dIn[k]; return [V3(k, dIn[k] + off, ys(Math.max(0, off)/sp))]; });
      roofQuads.push([P(i,dIn[i]), P(j,dIn[j]), P(j,dOut[j]), P(i,dOut[i])]);
    }
    const cum = [0]; for (let i=1;i<n;i++){ const p = P(i-1,dOut[i-1]), q = P(i,dOut[i]); cum.push(cum[i-1] + Math.hypot(q[0]-p[0], q[1]-p[1])); }
    const every = step => { const out = new Set(); let next = step/2; for (let i=0;i<n;i++) if (cum[i] >= next){ out.add(i); next += step; } return out; };
    const ribAt = every(12), colAt = every(16), mastAt = every(36);
    for (let i=0;i<n;i++){ const a = Y(i); if (!per[i].on) continue;
      top = Math.max(top, a(0), a(1), a(.5) + (gr.support === "ribs" ? 4 : gr.support === "truss" ? 3.2 : .5));
      if (gr.support === "ribs" && ribAt.has(i)) for (let s=0;s<nS;s++){ const f0 = s/nS, f1 = (s+1)/nS;
        quad(buf("steel"), V3(i,at(i,f0),a(f0)), V3(i,at(i,f1),a(f1)), V3(i,at(i,f1),a(f1) + .4 + 3.6*f1), V3(i,at(i,f0),a(f0) + .4 + 3.6*f0)); }
      if ((gr.support === "columns" || (["none", "ribs", "truss"].includes(gr.support) && !gr.wall)) && colAt.has(i)){ const d = dOut[i] - .5, q = P(i, d); post(buf("column"), q[0], q[1], 0, a((d - dIn[i])/(dOut[i] - dIn[i])), .6); } // (a roof with no legs of its own stands on columns round the outside, unless walled down to the ground)
      if (gr.support === "masts" && mastAt.has(i)){ const q = P(i, dOut[i] + 4), mt = a(1) + 22, p0 = P((i-1+n)%n, dOut[i]), p1 = P((i+1)%n, dOut[i]);
        const tl = Math.hypot(p1[0]-p0[0], p1[1]-p0[1]) || 1, tg = [(p1[0]-p0[0])/tl, (p1[1]-p0[1])/tl];
        post(buf("steel"), q[0], q[1], 0, mt, .9);
        for (const [p2, y2] of [[P(i, dIn[i] + 1), a(0)], [P(i, at(i, .45)), a(.45)]]) quad(buf("cable"), [q[0]-tg[0]*.08, mt, q[1]-tg[1]*.08], [q[0]+tg[0]*.08, mt, q[1]+tg[1]*.08], [p2[0]+tg[0]*.08, y2, p2[1]+tg[1]*.08], [p2[0]-tg[0]*.08, y2, p2[1]-tg[1]*.08]);
        top = Math.max(top, mt); grow(q[0], q[1]); }
      const g = P(i, dOut[i]); grow(g[0], g[1]);
    } top = Math.max(top, groundRoofStructure({n, P, dIn, dOut, Y, buf, gr, cum, grow, on: i => per[i].on, room: i => poly || obstacles.length ? roomAt(ring.o[i], ring.v[i], 0) : Infinity})); // rafters, trusses or girders (see ground-roof.js)
    if (gr.cover === "closed"){ // closed over the floor, optionally with an opening in the middle
      const cy = yIn + 9, op = Math.max(0, Math.min(0.9, gr.opening || 0)), b = buf("roofClosed");
      for (let i=0;i<n;i++){ const j = (i+1)%n, pa = P(i,dIn[i]), pc = P(j,dIn[j]);
        if (op < 0.02) tri(b, [0,cy,0], [pa[0],yIn,pa[1]], [pc[0],yIn,pc[1]]);
        else quad(b, [pa[0],yIn,pa[1]], [pc[0],yIn,pc[1]], [pc[0]*op, lerp(yIn,cy,1-op), pc[1]*op], [pa[0]*op, lerp(yIn,cy,1-op), pa[1]*op]); }
      top = Math.max(top, cy); if (op < 0.02) roofQuads.push("all"); ALL.closedAt = yIn;
    }
    ALL.maxH = Math.max(ALL.maxH, top); ALL.outerTop = Math.max(ALL.outerTop, base);
    // let each stand know where the roof is above it, for screens and roof-edge floodlights
    const inner = ring.o.map((_, i) => P(i, dIn[i])), outer = ring.o.map((_, i) => P(i, dOut[i]));
    const lastHit = (pl, o2, v2) => { let best = null;
      for (let k=0;k<pl.length;k++){ const A2 = pl[k], B2 = pl[(k+1)%pl.length], E = [B2[0]-A2[0], B2[1]-A2[1]], den = cross(v2, E); if (Math.abs(den) < 1e-12) continue;
        const w = [A2[0]-o2[0], A2[1]-o2[1]], d = cross(w, E)/den, s = cross(w, v2)/den; if (s >= -1e-9 && s <= 1+1e-9 && (best == null || d > best)) best = d; }
      return best; };
    for (const g of anchors) if (underGroundRoof(g.key)) g.RR = g.info.map((x, i) => { if (!x) return null;
      const a = sliceHit((o2, v2) => lastHit(inner, o2, v2), g.o[i], g.v[i], g.bend[i]), b = sliceHit((o2, v2) => lastHit(outer, o2, v2), g.o[i], g.v[i], g.bend[i]); if (a == null || b == null || b < a + 0.5) return null;
      if (!drop.on(...g.pt(i, b))) return null; const q = g.pt(i, a), dd = drop.near(...q), tk = drop.tk(...q); return {inner:a, outer:b, lip:edgeH, y:f => yAt(b - a, f) - dd + (1 - f)*(b - a)*tk, yIn: yIn - dd + (b - a)*tk, yOut: base - dd}; });
  }
}
