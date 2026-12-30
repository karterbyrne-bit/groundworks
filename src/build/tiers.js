/* One tier of a stand: its checks, its rows of seats, and what's cut into them. */

/* The tier's name, settings, sightline and steepness. */
function startTier(ALL, STAND, TIER){
  const {noteSteep} = ALL;
  const {st, m, above, realCount, kindsAt} = STAND;
  const {k, only, pk, best, tierType} = TIER;
  const T = S.types[tierType].row, eye = TYPES[tierType].eye;
  const kk = k - st.drawFrom, ref = st.tierRef ? st.tierRef(kk) : null, tc = ref || {}, where = {tab:st.key, k:kk};
  const first = !only || only === kindsAt(k)[0], idx = first ? STAND.kDrawn : STAND.kDrawn - 1;
  const name = cap1((st.name + " " + tierName(idx, realCount, above)).trim() + ((realCount > 1 || above) ? " tier" : ""));
  where.who = name; if (first) STAND.kDrawn++;
  ALL.curRef = {ref, name, ck: !ref && st.ck ? st.ck : null, kk};
  let tierC = Infinity, firstC = Infinity, steep = 0;
  for (let j=1;j<nRows(best);j++){ const N = best.hs[j]-best.hs[j-1], D = best.front + focusIn + (j-1)*T + 0.3, R0 = best.hs[j-1] + eye - focusY;
    const cv = D*(N+R0)/(D+T) - R0; if (j === 1) firstC = cv; tierC = Math.min(tierC, cv); }
  for (let i=0;i<m;i++){ const p = pk(i); if (p && !p.ghost && nRows(p) >= 2) steep = Math.max(steep, p.steep); }
  noteSteep(st.key, kk, steep);
  Object.assign(TIER, {T, eye, kk, ref, tc, where, name, tierC, firstC, steep});
}

/* Is it too steep, and can everyone see? Each problem comes with the ways to fix it. */
function checkTier(ALL, STAND, TIER){
  const {F, L, lay, issue, typeBad, rakeLimit} = ALL;
  const {st} = STAND;
  const {best, tierType, kk, ref, where, name, tierC, firstC, steep} = TIER;
  let bad = !!typeBad[tierType];
  const lim = rakeLimit(tierType);
  if (steep > lim + 0.05){ bad = true;
    issue(`${name} is ${Math.round(steep)}° steep. The limit for ${tierType === "terrace" ? "terraces" : "seating"} is ${lim}°.`, `steep:${st.name}:${kk}`, "rules",
      Object.assign({fix: ref ? {label:`Flatten it to ${lim}°`, run:() => { ref.rake = lim; return true; }} : null}, where)); }
  if (isFinite(tierC)){ ALL.minC = Math.min(ALL.minC, tierC);
    if (tierC*1000 < L.minC - 0.5){ bad = true;
      const key = `C:${st.name}:${kk}`, mm = Math.round(tierC*1000), front = firstC*1000 < L.minC + 3;
      const rowsDown = r => { const out = []; for (let x = Math.round(rowsOf(r)) - 1; x >= 2; x--) out.push(x); return out; };
      const setbacks = () => { const out = []; const base = st.key in S.stands && S.stands[st.key].dist != null ? S.stands[st.key].dist : S.setback;
        for (let x = base + 0.5; x <= base + 20; x += 0.5) out.push(x); for (let x = base + 21; x <= base + 40; x += 1) out.push(x); return out; };
      const setDist = v2 => { if (lay === "stands" && S.stands[st.key] && S.stands[st.key].dist != null) S.stands[st.key].dist = v2; else S.setback = v2; };
      let text, fix = null; const close = [], away = [];
      const maxIn = maxFocusIn(F), aims = []; for (let x = Math.ceil(focusIn*2)/2 + 0.5; x <= maxIn + 1e-6; x += 0.5) aims.push(x);
      const aim = () => aims.length ? searchFix(v2 => { S.focusIn = v2; }, aims, key) : false;
      const fld = tierType === "terrace" ? "terraceRake" : "seatRake", top = tierType === "terrace" ? 32 : 45, rakes = [];
      for (let x = Math.floor(L[fld]) + 1; x <= top; x++) rakes.push(x);
      const steeper = () => rakes.length ? searchFix(v2 => { S.standard = "custom"; S.limits[fld] = v2; }, rakes, key) : false;
      /* Fixes that keep the seats where they are come first; fixes that move seats away are offered as the alternative. */
      if (best.auto && rakes.length) close.push({label:`Allow steeper ${tierType === "terrace" ? "terraces" : "seating"} (changes your rules)`, run:steeper, keeps:true});
      if (best.auto && F.custom && aims.length) close.push({label:"Aim sightlines into the floor", run:aim, keeps:true});
      if (!best.auto){
        text = `${name}: fans can't see over the heads in front properly (${mm} mm; needs ${L.minC} mm). The tier is too shallow.`;
        if (ref) fix = {label:"Switch its steepness to Auto", run:() => { ref.auto = true; return !dryIssues().some(i => i.key === key); }};
      } else if (front){
        text = `${name}: the front rows sit so high and close that fans look down past the heads in front (${mm} mm; needs ${L.minC} mm). To keep it this close it has to be steeper than your ${L[fld]}° limit${F.custom ? ", or aim the view further into the floor" : ""}; otherwise it moves back.`;
        if (best.stacked && ref){
          const g0 = ref.gap == null ? 3 : ref.gap, gMin = (ref.over || 0) > 0.5 ? 3.7 : 2.6, gaps = []; for (let x = g0 - 0.25; x >= gMin - 1e-6; x -= 0.25) gaps.push(+x.toFixed(2));
          if (gaps.length) close.push({label:"Tuck it lower", run:() => searchFix(v2 => { ref.gap = v2; }, gaps, key), keeps:true});
          away.push({moves:true, label:"Pull it back", run:() => { const o0 = ref.over || 0; return searchFix(v2 => { ref.over = Math.max(-15, o0 - v2); }, [1,2,3,4,6,8,10,12,15], key) || searchFix(setDist, setbacks(), key); }});
        } else away.push({moves:true, label:"Move it back from the play", run:() => searchFix(setDist, setbacks(), key)});
      } else {
        text = `${name}: the back rows are too far up for the tier's maximum steepness to keep the view clear (${mm} mm; needs ${L.minC} mm). Make it steeper, or use fewer rows.`;
        if (ref) away.push({moves:true, label:"Use fewer rows", run:() => searchFix(v2 => setRows(ref, v2), rowsDown(ref), key)});
      }
      let alts = [];
      if (best.auto){
        const pri = l => l.startsWith("Tuck") ? 0 : l.startsWith("Aim") ? 1 : 2; close.sort((a,b) => pri(a.label) - pri(b.label));
        const order = S.keepClose === false ? away.concat(close) : close.concat(away);
        fix = order[0] || null; alts = order.slice(1);
      }
      // a corner stand can always be taken away, leaving the gap open
      const cornerFixes = st.ck ? [{moves:true, label:"Leave this corner open", run:() => { S.corners[st.ck].mode = "open"; return !dryIssues().some(i => i.key === key); }}] : [];
      /* Every way of fixing it, tried in turn when the chosen fix alone isn't enough: closer-keeping fixes first unless
         the designer prefers moving seats back. A fix only gives up (and undoes itself) when none of them work. */
      const keeps = [], moves = [];
      if (rakes.length) keeps.push(steeper);
      if (best.stacked && ref) moves.push(() => { const o0 = ref.over || 0; return searchFix(v2 => { ref.over = Math.max(-40, o0 - v2); }, [1,2,3,4,6,8,10,12,15,20,25,30,40], key); });
      const below = kk > 0 && st.tierRef ? st.tierRef(kk - 1) : null; // a tier perched on a very deep one: make the one below shallower
      if (best.stacked && below) moves.push(() => { const top = Math.round(rowsOf(below)), steps = []; for (let x = top - 2; x >= Math.max(4, Math.round(top*0.4)); x -= 2) steps.push(x); return searchFix(v2 => setRows(below, v2), steps, key); });
      if (!st.ck) moves.push(() => searchFix(setDist, setbacks(), key));
      if (ref) moves.push(() => searchFix(v2 => setRows(ref, v2), rowsDown(ref), key));
      for (const f of cornerFixes) moves.push(f.run);
      const rest = S.keepClose === false ? moves.concat(keeps) : keeps.concat(moves);
      const thorough = run => () => { const snap = JSON.stringify(S); if (run()) return true; for (const f of rest){ if (f()) return true; } putBack(snap); return false; };
      const all = (fix ? [fix] : []).concat(alts, cornerFixes).map(f => Object.assign({}, f, {run:thorough(f.run), loosens: f.run === steeper ? "will" : rakes.length ? "may" : ""})); // (loosens: whether it raises the steepness limit, for its button)
      issue(text, key, "view", Object.assign({fix:all[0] || null, alts:all.slice(1), card: best.auto && front ? "front" : "C"}, where)); } }
  Object.assign(TIER, {bad});
}

/* Notes for a tier stacked over another: headroom, a long overhang, or nothing holding it up. */
function checkOverhang(ALL, STAND, TIER){
  const {issue} = ALL;
  const {st} = STAND;
  const {best, kk, ref, tc, where, name} = TIER;
  // creative geometry notes for stacked tiers
  if (best.stacked && !best.lowerGhost && best.over > 0.5){
    const head = best.hF - 1.5 + (best.hB - best.hF)*Math.min(1, best.over/Math.max(.1, best.back - best.front)) - best.lowerBackH; // (the underside climbs with the tier, so there's more room over the back row the further it overhangs)
    if (head < 2.2) issue(`${name} overhangs the tier below with only ${head.toFixed(1)} m of headroom over its back row.`, `head:${st.name}:${kk}`, "geo",
      Object.assign({fix: ref ? {label:"Raise it to give 2.4 m", run:() => { ref.gap = (ref.gap == null ? 3 : ref.gap) + (2.4 - head); return true; }} : null}, where));
    if (best.over > 12) issue(`${name} projects ${best.over.toFixed(0)} m over the tier below: a very long cantilever. Fine for a sandbox, ambitious in real life.`, `cant:${st.name}:${kk}`, "geo", Object.assign({fix:null}, where));
  }
  if (best.stacked && best.gap > 14 && !best.pillars && !best.lowerGhost && tc.hold !== "towers") issue(`${name} floats ${best.gap.toFixed(0)} m above the tier below with nothing visibly holding it up.`, `float:${st.name}:${kk}`, "geo",
    Object.assign({fix: ref ? {label:"Add pillars under it", run:() => { ref.pillars = true; return true; }} : null}, where));
}

/* The tier's own look: the style and colour of its front, and its own seat colour. */
function tierLook(ALL, STAND, TIER){
  const {buf} = ALL;
  const {st, sty} = STAND;
  const {k, tierType, tc, bad} = TIER;
  /* the tier's own look: the style and colour of its front, and its own seat colour */
  const front = tc.front && tc.front !== "auto" ? tc.front : (sty.lattice ? "lattice" : "plain");
  const frontKey = front === "concrete" ? tint("concrete", tc.frontColour) : front === "brick" ? tint("clad_historic", tc.frontColour) : tint("fascia", tc.frontColour);
  const fasc = buf(bad && S.trim ? "fasciaBad" : st.sel ? "fasciaSel" : frontKey);
  const seatKey = (tierType === "seated" || tierType === "rail") && tc.seatColour ? tint(tierType, tc.seatColour) : tierType;
  const backKey = seatKey !== tierType ? tint("seatBack", tc.seatColour) : "seatBack";
  Object.assign(TIER, {front, fasc, seatKey, backKey}); (STAND.fronts = STAND.fronts || {})[k] = fasc;
}

/* Where the tunnel, dugouts, vehicle access and wheelchair platforms cut into this tier. */
function tierCuts(STAND, TIER){
  const {st, closed, cum, lenTotal, profs, ST, letterAt, blocks, DG, cutAt} = STAND;
  const {k, pk, best, tierType, tc} = TIER;
  // the tunnel, dugouts and vehicle access cut into the lowest tier at ground level; wheelchair platforms go where asked
  const topK = Math.max(...profs.map(p => p.length)) - 1, lowest = k === st.drawFrom && !best.stacked;
  const CTl = blocks.filter(b => b.kind === "access" ? (b.tierTop ? k === topK && k > st.drawFrom : lowest) : lowest).map(b => Object.assign({}, b));
  const CT = CTl.length ? CTl : null;
  if (CT) for (const b of CT){ const P = pk(b.si) || best, n = nRows(P), low = h => P.hs.filter(y => y < h).length;
    b.R = b.kind === "tunnel" ? Math.max(3, Math.min(n - 2, low(2.6))) : b.kind === "vehicle" ? Math.max(4, Math.min(n - 1, low(4.7))) : b.kind === "dugout" ? Math.max(2, Math.min(3, low(1.6), n - 2)) : b.kind === "padded" ? Math.min(2, n) : 0;
    if (b.kind === "access" && n >= 4){ b.r0 = b.at === "front" || b.at === "upper" ? 0 : b.at === "back" || b.at === "upperBack" ? n - 2 : Math.max(1, Math.floor(n*(tc.entryAt || .42)) - 2); b.R = b.r0 + 2; }
    b.P = P; b.T = S.types[tierType].row; }
  // splits a run [fa, fb] of segment i into pieces outside, or inside, a block, about 25 cm at a time
  const piecesOf = (i, j1, j, fa0, fb0, len) => { if (!CT) return null;
    const segL = (closed && j1 === 0 ? lenTotal : cum[j1]) - cum[i], n = Math.max(1, Math.ceil((fb0 - fa0)*len/0.25)), out = [];
    for (let q=0;q<n;q++){ const fa = fa0 + (fb0 - fa0)*q/n, fb = fa0 + (fb0 - fa0)*(q+1)/n, md = cutAt(cum[i] + (fa + fb)/2*segL, j, CT), last = out[out.length-1];
      if (last && last[2] === md) last[1] = fb; else out.push([fa, fb, md]); }
    return out.length === 1 && out[0][2] == null ? null : out; };
  const padKey = tint(tierType === "seated" || tierType === "rail" ? "seated" : "concrete", DG.colour || "#1d2a3a");
  const LG = letterAt && k === letterAt.k && (tierType === "seated" || tierType === "rail") ? fitLetters(STAND, pk, String(ST.text).toUpperCase().slice(0, 24), nRows(best)) : null;
  Object.assign(TIER, {CT, piecesOf, padKey, LG});
}

/* Gangways, the ways in and the emergency exits along the tier. */
function tierWays(STAND, TIER){
  const {cutOff, marks, gangMarks} = STAND;
  const {pk, best, tierType, T, tc} = TIER;
  const aisleAt = tierType === "terrace" ? marks(24) : gangMarks(pk, S.design.gangEvery*S.types[tierType].width + S.design.gangWidth, gangEndOf()*S.types[tierType].width + S.design.gangWidth/2);
  const entry = ENTRY[tc.entry] && tc.entry !== "auto" ? tc.entry : !best.stacked && nRows(best) >= 10 ? "middle" : "back";
  const entryEvery = tc.entryEvery > 0 ? tc.entryEvery : S.design.exitEvery;
  const vomAt = entry === "middle" && nRows(best) >= 6 ? marks(entryEvery) : new Set(); for (const s2 of vomAt) if (cutOff(s2, best.front + Math.floor(nRows(best)*(tc.entryAt || .42))*T)) vomAt.delete(s2);
  /* Where fans come in, a level walkway runs the length of the tier (about 1.2 m wide): along the back, along the front,
     or across the tier just in front of the exit tunnels. The entrances sit at the heads (or feet) of the gangways, so
     everyone walks along the walkway to their gangway and on to their row. */
  // the exits, and the walkway in front of them, keep to one row all the way along, even where the stand gets lower: low enough to reach the ends if it can, or else it stops short of them
  const own = n => Math.max(1, Math.min(n - 5, Math.floor(n*(tc.entryAt || .42)))), nB = nRows(best); let low = nB; for (let i=0;i<STAND.m;i++){ const p = pk(i); if (p && !p.ghost && nRows(p) >= 6) low = Math.min(low, nRows(p)); }
  const exitRow = Math.max(Math.ceil(own(nB)*.6), Math.min(own(nB), low - 5)), level = n => n >= exitRow + 5, vomRows = n => { const j0 = level(n) ? exitRow : own(n); return [j0, Math.min(n, j0 + 4)]; };
  const walkRows = n => { const k = Math.max(1, Math.ceil(1.15/T)); if (n < k + 3) return null;
    if (entry === "back" && tc.entry === "back") return [n - k, n];
    if (entry === "front") return [0, k];
    if (entry === "middle" && vomAt.size && level(n)){ const ja = vomRows(n)[0]; return ja - k >= 1 ? [ja - k, ja] : null; }
    return null; };
  const atAisles = every => { const list = [...aisleAt].sort((a, b) => a - b); if (!list.length) return marks(every);
    const step = S.design.gangEvery*S.types[tierType].width + S.design.gangWidth, k = Math.max(1, Math.round(every/step)), out = new Set();
    list.forEach((s2, q) => { if (q % k === Math.floor((list.length - 1)/2) % k) out.add(s2); }); return out; };
  const backAt = entry === "back" && tc.entry === "back" ? atAisles(entryEvery) : new Set(), frontAt = entry === "front" ? atAisles(entryEvery) : new Set();
  const emergAt = S.design.emergEvery > 0 ? marks(S.design.emergEvery) : new Set();
  const rowLen = [], recs = [], rowCut = []; TIER.frontLen = 0;
  // each gangway and tunnel's straight line up the stand, where its slice leans (see gangways.js)
  const wayAt = new Map(), vomWay = new Map(), nOf = s2 => { const p = pk(s2); return p && !p.ghost ? nRows(p) : 0; };
  for (const s2 of aisleAt){ const w = squareWay(STAND, pk, T, s2, nOf(s2) - 1); if (w) wayAt.set(s2, w); }
  const gangCut = sl => aisleAt.has(sl) && !wayAt.has(sl) ? S.design.gangWidth/2 + .05 : 0;
  const vomCut = (sl, n, j) => { if (!vomAt.has(sl) || n < 6) return 0; const [ja, jb] = vomRows(n); return j >= ja && j < jb ? S.design.exitWidth/2 + .3 : 0; };
  for (const s2 of vomAt){ const n = nOf(s2), [ja, jb] = vomRows(n), w = n >= 6 ? squareWay(STAND, pk, T, s2, Math.floor((ja + jb)/2)) : null; if (w && !w.none && w.lo <= ja) vomWay.set(s2, w); }
  const gaps = wayGaps(STAND, pk, T, [...[...wayAt].map(([s2, way]) => ({way, r0:0, r1:nOf(s2), hw:S.design.gangWidth/2 + .05})), ...[...vomWay].map(([s2, way]) => { const [ja, jb] = vomRows(nOf(s2)); return {way, r0:ja, r1:jb, hw:S.design.exitWidth/2 + .3}; })]);
  Object.assign(TIER, {wayAt, vomWay, gaps, aisleAt, entry, entryEvery, vomAt, walkRows, backAt, frontAt, emergAt, rowLen, recs, rowCut, gangCut, vomRows, vomCut});
}

/* The rows of seats or terracing, slice by slice, with their gangways and fronts. */
function drawRows(ALL, STAND, TIER){
  const {poly, CLEAR, obstacles, roomAt, buf, grow, roofQuads} = ALL;
  const {st, o, v, closed, sty, look, pt, V, overAt, base, segs, nx, roofOn, cum, lenTotal, profs, wallKey, letterAt, bannerRows, homeHere, cap} = STAND;
  const {k, pk, best, tierType, T, kk, tc, front, fasc, seatKey, backKey, piecesOf, padKey, LG, walkRows, rowLen, recs, rowCut, gangCut, vomCut, aisleAt, wayAt, vomWay, gaps} = TIER;
  const owed = [], gw2 = S.design.gangWidth/2 + .05; // owed: places in a scrap of row too narrow to draw, given to the next piece along
  for (let i=0;i<segs;i++){
    const j1 = nx(i), p0 = pk(i), p1 = pk(j1);
    const n0 = p0 && !p0.ghost ? nRows(p0) : 0, n1 = p1 && !p1.ghost ? nRows(p1) : 0, mr = Math.min(n0, n1);
    if (mr >= 1){
      for (let j=0;j<mr;j++){
        const a0 = p0.front + j*T, a1 = p1.front + j*T, h0 = p0.hs[j], h1 = p1.hs[j];
        if ((overAt(i, a0, a0 + T) && h0 - .6 < CLEAR) || (overAt(j1, a1, a1 + T) && h1 - .6 < CLEAR)){ // too low to clear the road under it
          rowCut[j] = (rowCut[j] || 0) + Math.hypot(pt(j1, a1+T/2)[0] - pt(i, a0+T/2)[0], pt(j1, a1+T/2)[1] - pt(i, a0+T/2)[1]); continue; }
        const alt = (tierType === "seated" || tierType === "rail") && altRow(i, j, kk);
        const m0 = pt(i, a0+T/2), m1 = pt(j1, a1+T/2), len = Math.hypot(m1[0]-m0[0], m1[1]-m0[1]) || 1e-6;
        // seats stop at the edge of a gangway or an exit tunnel rather than running through it
        const v0 = vomCut(i, n0, j), v1 = vomCut(j1, n1, j), f0 = Math.min(.49, Math.max(gangCut(i), vomWay.has(i) ? 0 : v0)/len), f1 = 1 - Math.min(.49, Math.max(gangCut(j1), vomWay.has(j1) ? 0 : v1)/len);
        const E = (d0, y0, d1, y1, f) => { const p = V(i, d0, y0), q = V(j1, d1, y1); return [lerp(p[0],q[0],f), lerp(p[1],q[1],f), lerp(p[2],q[2],f)]; };
        const strip = (key, d0, y0, d1, y1, e0, z0, e1, z1) => quad(buf(key), E(d0,y0,d1,y1,f0), E(d0,y0,d1,y1,f1), E(e0,z0,e1,z1,f1), E(e0,z0,e1,z1,f0));
        const b0 = a0+T-.1, b1 = a1+T-.1;
        const WR = walkRows(n0);
        if (WR && j >= WR[0] && j < WR[1]){ // the walkway: level, the full length of the tier, with a yellow line along its edge
          if (j === WR[0]){ const k = WR[1] - WR[0], Ea = (d0, y0, d1, y1, f) => E(d0, y0, d1, y1, f);
            quad(buf("aisle"), Ea(a0,h0,a1,h1,0), Ea(a0,h0,a1,h1,1), Ea(a0+k*T,h0,a1+k*T,h1,1), Ea(a0+k*T,h0,a1+k*T,h1,0));
            quad(buf("barrier"), Ea(a0,h0+.01,a1,h1+.01,0), Ea(a0,h0+.01,a1,h1+.01,1), Ea(a0+.1,h0+.01,a1+.1,h1+.01,1), Ea(a0+.1,h0+.01,a1+.1,h1+.01,0));
            if (j > 0) quad(buf("riser"), Ea(a0,p0.hs[j-1],a1,p1.hs[j-1],0), Ea(a0,p0.hs[j-1],a1,p1.hs[j-1],1), Ea(a0,h0,a1,h1,1), Ea(a0,h0,a1,h1,0));
            const top0 = p0.hs[Math.min(n0 - 1, WR[1] - 1)], top1 = p1.hs[Math.min(n1 - 1, WR[1] - 1)]; // up to the row behind it
            if (top0 > h0 + .02) quad(buf("riser"), Ea(a0+k*T,h0,a1+k*T,h1,0), Ea(a0+k*T,h0,a1+k*T,h1,1), Ea(a0+k*T,top1,a1+k*T,top1,1), Ea(a0+k*T,top0,a1+k*T,top0,0)); }
          if (j === 0) TIER.frontLen += len;
          continue; }
        let use = Math.max(0, len - Math.min(len*.49, v0) - Math.min(len*.49, v1)); // exit tunnels take seats out; gangways are already allowed for
        let PC = piecesOf(i, j1, j, f0, f1, len), scale = 1; const moved = gaps[j + "|" + i] || wayAt.has(i) || wayAt.has(j1) || vomWay.has(i) || vomWay.has(j1);
        if (moved){ // a straight gangway moves the gap in the seats, not how many fit: the count goes by the slices, as it always has
          const g0 = Math.min(.49, Math.max(aisleAt.has(i) ? gw2 : 0, v0)/len), g1 = 1 - Math.min(.49, Math.max(aisleAt.has(j1) ? gw2 : 0, v1)/len), sum = l => l.reduce((t, [a, b, md]) => t + (md === "cut" ? 0 : b - a), 0), was = piecesOf(i, j1, j, g0, g1, len), fits = was ? was.reduce((t, [a, b, md]) => md === "cut" ? t : t + use*((b - a)/Math.max(1e-6, g1 - g0)), 0) : use, due = fits + (owed[j] || 0);
          rowLen[j] = (rowLen[j] || 0) + fits; owed[j] = 0;
          PC = cutGaps(PC || [[f0, f1, null]], gaps[j + "|" + i] || []); const left = sum(PC); if (left > 0) scale = due/(use || 1e-6)*(f1 - f0)/left; else { owed[j] = due; if (j === 0) TIER.frontLen += len; continue; } }
        if (PC || LG){ // piece by piece: around the tunnel and dugouts, and seat by seat where letters are spelt out
          const segL = (closed && j1 === 0 ? lenTotal : cum[j1]) - cum[i], row = nRows(best) - 1 - j; let used = 0;
          for (const [fa, fb, md] of PC || [[f0, f1, null]]){
            if (md === "cut") continue;
            const bits = LG && md == null ? Math.max(1, Math.round((fb - fa)*len/0.5)) : 1, lt = []; // (lt: which of its seats are part of a letter (true), right beside one (false) or clear of them (null), for the fans sat in them)
            for (let q=0;q<bits;q++){ const ga = fa + (fb - fa)*q/bits, gb = fa + (fb - fa)*(q + 1)/bits;
              let on = false; if (LG && md == null){ let ds = cum[i] + (ga + gb)/2*segL - letterAt.s0; if (closed) ds -= Math.round(ds/lenTotal)*lenTotal; const col = Math.floor(letterAt.cols/2 + letterAt.dir*ds/0.5); on = LG(col, row); lt.push(on || (LG.near(col, row) ? false : null)); }
              const sq = (key, d0, y0, d1, y1, e0, z0, e1, z1) => quad(buf(key), E(d0,y0,d1,y1,ga), E(d0,y0,d1,y1,gb), E(e0,z0,e1,z1,gb), E(e0,z0,e1,z1,ga));
              sq(md === "padded" ? padKey : on || (alt && !LG) ? "seatAlt" : seatKey, a0,h0,a1,h1, a0+T,h0,a1+T,h1);
              if (j>0) sq("riser", a0,p0.hs[j-1],a1,p1.hs[j-1], a0,h0,a1,h1);
              if (tierType === "rail") sq("barrier", b0,h0+.95,b1,h1+.95, b0,h0+1.05,b1,h1+1.05);
              else if (tierType === "terrace"){ if (j>0 && j % S.design.barrierEvery === 0) sq("barrier", a0+.08,h0+.95,a1+.08,h1+.95, a0+.08,h0+1.12,a1+.08,h1+1.12); }
              else if (tierType !== "bench"){ const bh = md === "padded" ? .62 : tierType === "exec" ? .55 : .42;
                sq(md === "padded" ? padKey : tierType === "exec" ? "exec" : on || (alt && !LG) ? "seatAltBack" : backKey, b0,h0,b1,h1, b0,h0+bh,b1,h1+bh); } }
            const share = scale*(fb - fa)/Math.max(1e-6, f1 - f0), c0 = lerp2(m0, m1, fa), c1 = lerp2(m0, m1, fb); used += use*share;
            if (!st.full || use*share > .3) recs.push({j, len:use*share, d:(a0+a1)/2, x:(c0[0]+c1[0])/2, z:(c0[1]+c1[1])/2, i, m0:c0, m1:c1, h0:lerp(h0,h1,fa), h1:lerp(h0,h1,fb), type:tierType, lt: lt.length ? lt : null}); }
          if (!moved) rowLen[j] = (rowLen[j]||0) + used; if (j === 0) TIER.frontLen += len;
          continue; }
        strip(alt ? "seatAlt" : seatKey, a0,h0,a1,h1, a0+T,h0,a1+T,h1);
        if (j>0) strip("riser", a0,p0.hs[j-1],a1,p1.hs[j-1], a0,h0,a1,h1);
        if (tierType === "rail") strip("barrier", b0,h0+.95,b1,h1+.95, b0,h0+1.05,b1,h1+1.05);
        else if (tierType === "terrace"){ if (j>0 && j % S.design.barrierEvery === 0) strip("barrier", a0+.08,h0+.95,a1+.08,h1+.95, a0+.08,h0+1.12,a1+.08,h1+1.12); }
        else if (tierType !== "bench"){ const bh = tierType === "exec" ? .55 : .42; strip(tierType === "exec" ? "exec" : alt ? "seatAltBack" : backKey, b0,h0,b1,h1, b0,h0+bh,b1,h1+bh); }
        rowLen[j] = (rowLen[j]||0) + use; if (j === 0) TIER.frontLen += len;
        const c0 = lerp2(m0, m1, f0), c1 = lerp2(m0, m1, f1);
        if (!st.full || use > .3) recs.push({j, len:use, d:(a0+a1)/2, x:(m0[0]+m1[0])/2, z:(m0[1]+m1[1])/2, i, m0:c0, m1:c1, h0:lerp(h0,h1,f0), h1:lerp(h0,h1,f1), type:tierType});
      }
      const y00 = p0.stacked ? p0.hF-1.5 : 0, y10 = p1.stacked ? p1.hF-1.5 : 0;
      const FP = piecesOf(i, j1, 0, 0, 1, Math.hypot(pt(j1,p1.front)[0]-pt(i,p0.front)[0], pt(j1,p1.front)[1]-pt(i,p0.front)[1]) || 1);
      if (FP){ const Ef = (d0, y0, d1, y1, f) => { const p = V(i, d0, y0), q = V(j1, d1, y1); return [lerp(p[0],q[0],f), lerp(p[1],q[1],f), lerp(p[2],q[2],f)]; };
        for (const [fa, fb, md] of FP) if (md !== "cut") quad(fasc, Ef(p0.front,y00,p1.front,y10,fa), Ef(p0.front,y00,p1.front,y10,fb), Ef(p0.front,p0.hF,p1.front,p1.hF,fb), Ef(p0.front,p0.hF,p1.front,p1.hF,fa)); }
      else quad(fasc, V(i,p0.front,y00), V(j1,p1.front,y10), V(j1,p1.front,p1.hF), V(i,p0.front,p0.hF));
      if (tierType === "exec") execBoxes(buf, V, i, j1, p0, p1, n0, n1, cum[i], closed && j1 === 0 ? lenTotal : cum[j1]); else if (front === "glass") quad(buf("glass"), V(i,p0.front,p0.hF), V(j1,p1.front,p1.hF), V(j1,p1.front,p1.hF+1.1), V(i,p0.front,p0.hF+1.1));
      if (front === "concrete" || front === "brick") quad(fasc, V(i,p0.front,p0.hF), V(j1,p1.front,p1.hF), V(j1,p1.front,p1.hF+1), V(i,p0.front,p0.hF+1)); // a solid parapet
      if (homeHere(i) && homeHere(j1)){ // the home end's banners, hung over the front of every tier
        const t0 = p0.hF + (p0.stacked ? 1.05 : .75), t1 = p1.hF + (p1.stacked ? 1.05 : .75), dh = Math.min(1.5, Math.max(.8, Math.min(t0, t1) - .2));
        (bannerRows[k] = bannerRows[k] || []).push({a:V(i, p0.front - .08, t0 - dh), b:V(j1, p1.front - .08, t1 - dh), h:dh, view:[0, 0]}); }
      if ((front === "plain" || front === "lattice") && tierType !== "exec"){ // a front wall a little under a metre above the front row (more on a balcony), with a coping
        const up0 = p0.stacked ? 1.05 : .75, up1 = p1.stacked ? 1.05 : .75, Eq = (d0, y0, d1, y1, f) => { const p = V(i, d0, y0), q = V(j1, d1, y1); return [lerp(p[0],q[0],f), lerp(p[1],q[1],f), lerp(p[2],q[2],f)]; };
        for (const [fa, fb, md] of FP || [[0, 1, null]]) if (md !== "cut"){
          quad(fasc, Eq(p0.front,p0.hF,p1.front,p1.hF,fa), Eq(p0.front,p0.hF,p1.front,p1.hF,fb), Eq(p0.front,p0.hF+up0,p1.front,p1.hF+up1,fb), Eq(p0.front,p0.hF+up0,p1.front,p1.hF+up1,fa));
          quad(buf("concrete"), Eq(p0.front,p0.hF+up0,p1.front,p1.hF+up1,fa), Eq(p0.front,p0.hF+up0,p1.front,p1.hF+up1,fb), Eq(p0.front+.25,p0.hF+up0,p1.front+.25,p1.hF+up1,fb), Eq(p0.front+.25,p0.hF+up0,p1.front+.25,p1.hF+up1,fa)); } }
      if (p0.stacked && front === "lattice"){ // criss-cross balcony truss
        const lb = buf(tint("lattice", tc.frontColour)), yA = p0.hF-1.45, yB = p0.hF-0.05, f0 = p0.front-.06, f1 = p1.front-.06;
        quad(lb, V(i,f0,yA), V(i,f0,yA+.14), V(j1,f1,yB), V(j1,f1,yB-.14));
        quad(lb, V(i,f0,yB), V(i,f0,yB-.14), V(j1,f1,yA), V(j1,f1,yA+.14));
      }
      const bk0 = p0.front + mr*T, bk1 = p1.front + mr*T, t0 = p0.hs[mr-1], t1 = p1.hs[mr-1];
      if (p0.stacked){
        quad(buf("tierUnder"), V(i,p0.front,y00), V(j1,p1.front,y10), V(j1,bk1,t1-1.5), V(i,bk0,t0-1.5));
        // a tier set back behind the one below (as on an oval outline) gets a concourse deck across the gap
        const walled = p0.frontWall && p1.frontWall && bk0 > p0.lowerBack - .3 && bk1 > p1.lowerBack - .3;
        if (!p0.lowerGhost && !p1.lowerGhost && p0.front > p0.lowerBack + 0.5 && p1.front > p1.lowerBack + 0.5){
          const yd0 = p0.lowerBackH + 1.2, yd1 = p1.lowerBackH + 1.2;
          quad(buf("concrete"), V(i,p0.lowerBack,yd0), V(j1,p1.lowerBack,yd1), V(j1,p1.front,yd1), V(i,p0.front,yd0));
          if (y00 > yd0 + .05 || y10 > yd1 + .05) quad(buf(wallKey), V(i,p0.front,yd0), V(j1,p1.front,yd1), V(j1,p1.front,Math.max(yd1, y10)), V(i,p0.front,Math.max(yd0, y00)));
        } else if (walled){ // right behind a lower tier that runs short of it: its front wall, down to the back row (behind the last row, where it hangs over any)
          const at = p => Math.max(p.front, p.lowerBack), up = (p, y, b, t) => lerp(y, t - 1.5, (at(p) - p.front)/Math.max(.1, b - p.front)), u0 = up(p0, y00, bk0, t0), u1 = up(p1, y10, bk1, t1);
          quad(buf(wallKey), V(i,at(p0),Math.min(p0.lowerBackH, u0)), V(j1,at(p1),Math.min(p1.lowerBackH, u1)), V(j1,at(p1),u1), V(i,at(p0),u0));
        }
        if (p0.over > 0.3 && !p0.lowerGhost) roofQuads.push([pt(i,p0.front), pt(j1,p1.front), pt(j1,Math.min(p1.lowerBack, bk1)), pt(i,Math.min(p0.lowerBack, bk0))]); if (p0.over > 0.3 && p1.over > 0.3 && !p0.lowerGhost && !p1.lowerGhost && !walled) overhangBackWall(buf, V, i, j1, p0, p1, bk0, bk1, t0, t1); // (and a shaded concourse wall behind the back row it covers)
      }
      if (sty.under && !(sty.under === "bank" && p0.stacked)) standUnder(buf, V, i, j1, p0, p1, bk0, bk1, t0, t1, base, sty.under, cum[i], closed && j1 === 0 ? lenTotal : cum[j1], grow, (poly || obstacles.length ? roomAt(o[i], v[i], 0) - .5 : Infinity), (poly || obstacles.length ? roomAt(o[j1], v[j1], 0) - .5 : Infinity), profs[i], profs[j1]); else { const b0 = sty.under === "bank" ? Math.max(base(i,bk0), bankHeight(profs[i], bk0, (poly || obstacles.length ? roomAt(o[i], v[i], 0) - .5 : Infinity))) : base(i,bk0), b1 = sty.under === "bank" ? Math.max(base(j1,bk1), bankHeight(profs[j1], bk1, (poly || obstacles.length ? roomAt(o[j1], v[j1], 0) - .5 : Infinity))) : base(j1,bk1); const air = (p, bk, t, b) => p.stacked && !p.lowerGhost && bk < p.lowerBack - .3 ? Math.max(b, t - 1.5) : b; quad(buf(wallKey), V(i,bk0,air(p0, bk0, t0, b0)), V(j1,bk1,air(p1, bk1, t1, b1)), V(j1,bk1,t1+1.2), V(i,bk0,t0+1.2)); } // a stand above a bank stands on the earth (air: a tier that ends out over the seats below stops at its own underside, and doesn't wall them off)
      // where the depth changes from one slice to the next (an oval or blended outline), a smooth outer wall hides the steps
      if (n0 !== n1 && !sty.under && !profs[i].slice(k+1).some(q => q && !q.ghost && nRows(q) >= 1)){
        const e0 = p0.front + n0*T, e1 = p1.front + n1*T; STAND.clads.push([buf(wallKey), buf(wallKey).length, i]); quad(buf(wallKey), V(i,e0,base(i,e0)), V(j1,e1,base(j1,e1)), V(j1,e1,p1.hs[n1-1]+1.2), V(i,e0,p0.hs[n0-1]+1.2)); }
      if (look === "plain" && !roofOn && !sty.under && t0 > 12 && t1 > 12 && sty.wall !== "glassClad"){ const y0 = t0*0.46, y1 = t1*0.46; quad(buf("band"), V(i,bk0+.08,y0), V(j1,bk1+.08,y1), V(j1,bk1+.08,y1+2.4), V(i,bk0+.08,y0+2.4)); }
    }
    if (n0 > mr) cap(i, p0, mr, n0);
    if (n1 > mr) cap(j1, p1, mr, n1);
  }
  owed.forEach((l, j) => { const last = l > 0 && recs.findLast(q => q.j === j); if (last) last.len += l; });
}

/* The tier's back, underside, pillars and ends. */
function drawTierBacks(ALL, STAND, TIER){
  const {poly, obstacles, roomAt, buf, farFrom, viewPosts} = ALL;
  const {st, o, v, closed, m, sty, fac, look, cutOff, kinksOf, bend, pt, V, base, s0, cum, endOpen, profs, marks, tangent, wallKey, pillarAt, cutAt, inCut, cap} = STAND;
  const {k, pk, tierType, T, eye, tc, CT, aisleAt, wayAt, vomWay, entry, entryEvery, vomAt, walkRows, backAt, frontAt, emergAt, vomRows} = TIER;
  for (let s=0;s<m;s++){
    const p = pk(s), n = p && !p.ghost ? nRows(p) : 0; if (n < 1) continue;
    // open stand ends: close the tier, and wall in the space under a stacked tier
    if ((!closed && (s === 0 || s === m-1)) || (st.geo.half && tc.split/2 === st.geo.half[s])){ // (or the edge of a gap at a corner: see cornerGaps)
      cap(s, p, 0, n, endOpen(s)); if (sty.under === "bank" && !p.stacked && endOpen(s)){ const tg0 = tangent(s), o = s === 0 ? [-tg0[0], -tg0[1]] : tg0; bankEnd(buf, (d, y, w) => { const q = pt(s, d); return [q[0] + o[0]*w, y, q[1] + o[1]*w]; }, p, !profs[s].slice(k+1).some(q => q && !q.ghost && nRows(q) >= 1), (bankCrest(profs[s]) || {}).crest); } // the bank slopes off at an open end
      if (p.stacked){ const bk = p.front + n*T, top = p.hs[n-1], lb = Math.min(p.lowerBack, bk);
        const soff = d => lerp(p.hF - 1.5, top - 1.5, (d - p.front)/Math.max(.1, bk - p.front));
        if (bk > lb + .1) kinksOf(s, lb, bk).forEach((d1, q, D) => { if (!q) return; const d0 = D[q-1]; const e0 = pt(s,d0), e1 = pt(s,d1); quad(buf(wallKey), V(s,d0,base(s,d0)), V(s,d1,base(s,d1)), V(s,d1,soff(d1)), V(s,d0,soff(d0)));
          // the end of the stand under the tier is part of the building, so it wears the same façade as the back
          const tg0 = tangent(s), sg = s === 0 ? -1 : 1, nx0 = e1[1] - e0[1], nz0 = e0[0] - e1[0], nl0 = (Math.hypot(nx0, nz0) || 1)*Math.sign((nx0*tg0[0] + nz0*tg0[1])*sg || 1), out = [nx0/nl0, nz0/nl0];
          if (look !== "plain" && !DRY && endOpen(s)) dressWall(buf, look, wallKey, pt(s,d0), pt(s,d1), soff(d0), soff(d1), out, {end:true, windows:fac.windows, winSize:fac.winSize, accent:fac.accent}); });
        if (!p.lowerGhost && lb > p.front + .1){ const low = heightAt(profs[s].slice(0,k), p.front);
          quad(buf(wallKey), V(s,p.front,low + 1), V(s,lb,p.lowerBackH + 1.2), V(s,lb,soff(lb)), V(s,p.front,p.hF - 1.5)); }
      }
    }
    const tg = tangent(s, bend[s] && p.front > bend[s].b - .01 ? p.front + 1 : s0); // square across the gangway, which runs out from the oval on a tier above it
    const straight = way => way && !way.none ? (w, d, y, side) => { const q = way.at(d, w*side); return [q[0], y, q[1]]; } : across, gangway = wayAt.get(s), cumOf = j => gangway && gangway.rows[j] ? gangway.rows[j].cum : cum[s], foot = gangway ? gangway.lo : 0;
    const across = (w, d, y, side) => { const q = pt(s, d); return [q[0] + tg[0]*w*side, y, q[1] + tg[1]*w*side]; };
    const walked = aisleAt.has(s) && !(gangway && gangway.none);
    if (walked && !(CT && inCut(cumOf(foot), CT.filter(b => b.kind !== "access")))){ // a stepped gangway: two steps to each row where the rake is steep, yellow nosings, a handrail
      const gw = S.design.gangWidth/2, go = straight(gangway), at = (d, y, side) => go(gw, d, y, side), seats = tierType !== "terrace";
      const tread = (d0, d1, y) => { quad(buf("aisle"), at(d0,y,-1), at(d0,y,1), at(d1,y,1), at(d1,y,-1)); quad(buf("barrier"), at(d0,y+.01,-1), at(d0,y+.01,1), at(d0+.07,y+.01,1), at(d0+.07,y+.01,-1)); };
      const riser = (d, y0, y1) => { if (y1 > y0 + .01) quad(buf("riser"), at(d,y0,-1), at(d,y0,1), at(d,y1,1), at(d,y1,-1)); };
      for (let j=foot;j<n;j++){ if ((CT && cutAt(cumOf(j), j, CT)) || cutOff(s, p.front + j*T)) continue; const a = p.front + j*T, h = p.hs[j] + .02, prev = j > foot ? p.hs[j-1] + .02 : h, rise = h - prev; // only the rows a platform sits on are left to it
        if (seats && rise > .3){ const mid = h - rise/2; riser(a, prev, mid); tread(a, a + T/2, mid); riser(a + T/2, mid, h); tread(a + T/2, a + T, h); }
        else { riser(a, prev, h); tread(a, a + T, h); } }
      if (seats && n >= 4 && p.steep > 25 && !(CT && inCut(cumOf(foot), CT))) for (let j=foot;j<n-1;j++){ if (cutOff(s, p.front + j*T)) continue; const q0 = d => go(0, p.front + (j+.5)*T, d, 1);
        bar(buf("steel"), q0(p.hs[j]+.95), go(0, p.front + (j+1.5)*T, p.hs[j+1]+.95, 1), .06);
        if (j % 3 === 0) bar(buf("steel"), q0(p.hs[j]), q0(p.hs[j]+.95), .05); }
    }
    if (walked && !foot && !cutOff(s, p.front) && !p.stacked && S.design.pitchGates !== false && !(CT && inCut(cumOf(0), CT)) && p.hF > .5){ // an emergency gate in the front wall below the gangway
      const gw = S.design.gangWidth/2 + .1, go = straight(gangway), at = (d, y, side) => go(gw, d, y, side), gh = Math.min(p.hF, 1.25), df = p.front - .03;
      quad(buf("dark"), at(df, 0, -1), at(df, 0, 1), at(df, gh, 1), at(df, gh, -1));
      for (const side of [-1, 1]) bar(buf("emerg"), at(df - .02, 0, side), at(df - .02, gh, side), .07);
      bar(buf("emerg"), at(df - .02, gh, -1), at(df - .02, gh, 1), .07); }
    if (emergAt.has(s) && n >= 3 && !cutOff(s, p.front + n*T)){ // an emergency-only exit at the back of the tier: a door through the back wall, a lit sign over it
      const ew = S.design.exitWidth/2, at = (d, y, side) => across(ew, d, y, side), bk = p.front + n*T - .02, y0 = p.hs[n-1] + .02;
      quad(buf("void"), at(bk, y0, -1), at(bk, y0, 1), at(bk, y0 + 1.15, 1), at(bk, y0 + 1.15, -1));
      const c = pt(s, bk - .08); post(buf("emerg"), c[0], c[1], y0 + 1.25, y0 + 1.55, .55); }
    if (sty.under === "bank" && !p.stacked && entry === "back" && marks(entryEvery).has(s)) bankWay(buf, across, p.front + n*T, p.hs[n-1], "steps", (poly || obstacles.length ? roomAt(o[s], v[s], 0) - .5 : Infinity), profs[s]); if (backAt.has(s) && n >= 2 && !cutOff(s, p.front + n*T)){ // an entrance at the back, at the head of a gangway: a doorway from the concourse onto the walkway
      const ew = S.design.exitWidth/2, WR = walkRows(n), y0 = (WR ? p.hs[WR[0]] : p.hs[n-1]) + .02, bk = p.front + n*T - .02, cb = buf("concrete");
      const go = straight(gangway), at = (d, y, side, w) => go(w, d, y, side);
      quad(buf("void"), at(bk, y0, -1, ew), at(bk, y0, 1, ew), at(bk, y0 + 2.1, 1, ew), at(bk, y0 + 2.1, -1, ew));
      for (const side of [-1, 1]) quad(cb, at(bk - .05, y0, side, ew), at(bk - .05, y0, side, ew + .35), at(bk - .05, y0 + 2.5, side, ew + .35), at(bk - .05, y0 + 2.5, side, ew));
      quad(cb, at(bk - .05, y0 + 2.1, -1, ew), at(bk - .05, y0 + 2.1, 1, ew), at(bk - .05, y0 + 2.5, 1, ew), at(bk - .05, y0 + 2.5, -1, ew));
      const c = pt(s, bk - .12); post(buf("access"), c[0], c[1], y0 + 2.15, y0 + 2.4, .5); } // a sign with the entrance number
    if (frontAt.has(s) && !p.stacked && !cutOff(s, p.front)){ // an entrance at the front: a gap in the front wall from a walkway along the play
      const ew = S.design.exitWidth/2 + .1, at = (d, y, side) => across(ew, d, y, side), df = p.front - .03, gh = Math.min(p.hF, 2.1);
      quad(buf("void"), at(df, 0, -1), at(df, 0, 1), at(df, gh, 1), at(df, gh, -1)); }
    if (vomAt.has(s) && n >= 6){ // an exit tunnel: a pit in the tier with walls, a railing, and the dark tunnel mouth at its back
      const ew = S.design.exitWidth/2, [ja, jb] = vomRows(n), go = straight(vomWay.get(s)), at = (d, y, side) => go(ew, d, y, side);
      const fl = p.hs[ja], dF = p.front + ja*T, dB = p.front + jb*T, topB = p.hs[Math.min(n-1, jb)];
      { const c = go(0, dB - .05, 0, 1); post(buf("emerg"), c[0], c[2], topB - .5, topB - .2, .5); } // the green exit sign over the way out
      quad(buf("riser"), at(dF,fl,-1), at(dF,fl,1), at(dB,fl,1), at(dB,fl,-1));
      quad(buf("void"), at(dB,fl,-1), at(dB,fl,1), at(dB,topB,1), at(dB,topB,-1));
      for (const side of [-1, 1]){
        for (let j=ja;j<jb;j++){ const d0 = p.front + j*T; quad(buf("concrete"), at(d0,fl,side), at(d0+T,fl,side), at(d0+T,p.hs[j]+.45,side), at(d0,p.hs[j]+.45,side)); }
        bar(buf("steel"), at(dF, fl + 1, side), at(dB, p.hs[jb-1] + 1.4, side), .06); }
      bar(buf("steel"), at(dF, fl + 1, -1), at(dF, fl + 1, 1), .06); if (sty.under === "bank" && !p.stacked) bankWay(buf, across, p.front + n*T, p.hs[n-1], "tunnel", (poly || obstacles.length ? roomAt(o[s], v[s], 0) - .5 : Infinity), profs[s]); // on through a bank to a portal at its foot
    }
    // pillars under a stacked tier's front (always when the tier below is left open)
    if (p.stacked && (p.pillars || p.lowerGhost) && tc.hold !== "towers" && pillarAt.has(s)){
      const cd = p.front + 0.4, q = pt(s, cd), base = p.lowerGhost ? 0 : heightAt(profs[s].slice(0,k), cd);
      post(buf("column"), q[0], q[1], base, p.hF - 1.5, 0.45); viewPosts.push({x:q[0], z:q[1], r:.3, y0:base, y1:p.hF - 1.5, cause:"pillar"});
    }
    const bp = pt(s, p.front + n*T - T/2); farFrom(bp[0], bp[1], p.hs[n-1] + eye);
    STAND.standTop = Math.max(STAND.standTop, p.hs[n-1] + 1.2); STAND.standBack = Math.max(STAND.standBack, p.front + n*T);
  }
}

/* The tunnel, dugouts, vehicle access and wheelchair platforms themselves. */
function drawBlocks(ALL, STAND, TIER){
  const {F, buf, issues, issue, boardGaps, viewWalls} = ALL;
  const {st, TN, DG, ptS} = STAND;
  const {CT} = TIER;
  if (CT) for (const b of CT){ // the tunnel and dugouts themselves
    const P = b.P, T2 = b.T, n = nRows(P), s0 = b.c - b.hw, s1 = b.c + b.hw, dF = P.front, Q = (s2, d, y) => { const q = ptS(s2, d); return [q[0], y, q[1]]; };
    const colour = b.kind === "tunnel" ? TN.colour || S.seat : DG.colour || "#1d2a3a";
    if (b.kind === "tunnel" || b.kind === "vehicle"){ const q = ptS(b.c, 0); boardGaps.push({x:q[0], z:q[1], hw:b.hw + .8}); } // the boards stop either side of it
    if (b.kind === "vehicle"){ // a tall opening for an ambulance or fire engine, with hazard-striped edges and a painted route out to the pitch
      const R = b.R, dB = dF + R*T2, top = Math.max(4.6, P.hs[Math.min(n - 1, R)]);
      quad(buf("road"), Q(s0,0,.03), Q(s1,0,.03), Q(s1,dB,.03), Q(s0,dB,.03));
      quad(buf("void"), Q(s0,dB,.03), Q(s1,dB,.03), Q(s1,dB,top), Q(s0,dB,top));
      for (const e2 of [s0, s1]){ for (let j=0;j<R;j++){ const d0 = dF + j*T2; quad(buf("concrete"), Q(e2,d0,0), Q(e2,d0+T2,0), Q(e2,d0+T2,Math.max(P.hs[j]+.45, 0)), Q(e2,d0,Math.max(P.hs[j]+.45, 0))); }
        for (let y=0;y<4.4;y+=.8) quad(buf("barrier"), Q(e2,dF-.02,y), Q(e2,dF+.25,y), Q(e2,dF+.25,y+.4), Q(e2,dF-.02,y+.4)); }
      const c = Q(b.c, dB - .05, 4.75); post(buf("emerg"), c[0], c[2], 4.6, 4.95, .7); STAND.vehOut = {Q, s0, s1, c:b.c, top}; continue; }
    if (b.kind === "access" && b.R){ // a level platform with a low rail in front and the blue sign at each end
      const r0 = b.r0, y = P.hs[Math.min(n - 1, r0)] + .02, d0 = dF + r0*T2, d1 = dF + b.R*T2, yb = P.hs[Math.min(n - 1, b.R)];
      quad(buf("concrete"), Q(s0,d0,y), Q(s1,d0,y), Q(s1,d1,y), Q(s0,d1,y));
      if (r0 > 0) quad(buf("riser"), Q(s0,d0,P.hs[r0-1]), Q(s1,d0,P.hs[r0-1]), Q(s1,d0,y), Q(s0,d0,y));
      if (b.R < n) quad(buf("riser"), Q(s0,d1,y), Q(s1,d1,y), Q(s1,d1,yb), Q(s0,d1,yb));
      for (const e2 of [s0, s1]) quad(buf("concrete"), Q(e2,d0,y), Q(e2,d1,y), Q(e2,d1,Math.max(y, yb) + .3), Q(e2,d0,y + .3));
      bar(buf("steel"), Q(s0,d0+.1,y+.85), Q(s1,d0+.1,y+.85), .05);
      for (const e2 of [s0 + .4, s1 - .4]){ const c = Q(e2, d0 + .1, y + 1.05); post(buf("access"), c[0], c[2], y + .95, y + 1.3, .35); }
      continue; }
    if (b.kind === "tunnel" || b.kind === "dugout"){ // a walled pit where the front rows were, with the dark way in at the back
      const R = b.R, dB = dF + R*T2, yF = .03, top = P.hs[Math.min(n - 1, R)];
      quad(buf("concrete"), Q(s0,dF,yF), Q(s1,dF,yF), Q(s1,dB,yF), Q(s0,dB,yF));
      quad(buf("void"), Q(s0,dB,yF), Q(s1,dB,yF), Q(s1,dB,top), Q(s0,dB,top));
      for (const e2 of [s0, s1]) for (let j=0;j<R;j++){ const d0 = dF + j*T2; quad(buf("concrete"), Q(e2,d0,yF), Q(e2,d0+T2,yF), Q(e2,d0+T2,P.hs[j]+.45), Q(e2,d0,P.hs[j]+.45)); }
      if (b.kind === "dugout"){ // a bench along the back for the staff and substitutes, and a low perspex screen at the front
        const db = dB - .55, seat = tint("seated", colour); quad(buf(seat), Q(s0+.2,db,.48), Q(s1-.2,db,.48), Q(s1-.2,db+.5,.48), Q(s0+.2,db+.5,.48));
        quad(buf(seat), Q(s0+.2,db+.5,.48), Q(s1-.2,db+.5,.48), Q(s1-.2,db+.5,1.1), Q(s0+.2,db+.5,1.1));
        quad(buf("glass"), Q(s0,dF,yF), Q(s1,dF,yF), Q(s1,dF,1.05), Q(s0,dF,1.05)); }
      else { // a green exit sign over the tunnel mouth, and the extending tunnel out towards the pitch
        const c = Q(b.c, dB - .05, top - .35); post(buf("emerg"), c[0], c[2], top - .55, top - .2, .5);
        if (TN.extend){ const reach = Math.min(8, dF - .6, Math.max(1.5, Math.min(F.W, F.H)*.12)), d1 = dF - reach, w = b.hw + .15, key = tint("fascia", colour);
          if (reach > 1){ const r0 = b.c - w, r1 = b.c + w, h = 2.5, wa = Q(r0, (d1 + dF)/2, 0), wb = Q(r1, (d1 + dF)/2, 0); viewWalls.push({a:[wa[0], wa[2]], b:[wb[0], wb[2]], y0:0, y1:h, cause:"dugout"});
             arc = [[0, h - .5], [.25, h - .15], [.5, h], [.75, h - .15], [1, h - .5]];
            for (const e2 of [r0, r1]) quad(buf(key), Q(e2,d1,0), Q(e2,dF,0), Q(e2,dF,h - .5), Q(e2,d1,h - .5));
            for (let q=0;q<arc.length-1;q++){ const [fa, ya] = arc[q], [fb, yb] = arc[q+1], sa = lerp(r0, r1, fa), sb = lerp(r0, r1, fb);
              quad(buf(key), Q(sa,d1,ya), Q(sb,d1,yb), Q(sb,dF,yb), Q(sa,dF,ya)); }
            quad(buf("void"), Q(r0+.15,d1+.02,0), Q(r1-.15,d1+.02,0), Q(r1-.15,d1+.02,h - .6), Q(r0+.15,d1+.02,h - .6)); } } } }
    else if (b.kind === "bubble"){ // a perspex shelter on the apron, set back from the touchline
      const D = 2.3, dBk = dF - .4, dFr = dBk - D;
      if (dFr < 1){ if (!issues.some(x => x.key === "dugouts:fit")){ issue(`The dugouts don't fit between the touchline and the ${st.name.toLowerCase()} (they need about ${(D + 1.4).toFixed(1)} m).`, "dugouts:fit", "geo",
        {tab:st.key, fix:{label:"Sink them into the stand", run:() => { S.dugouts = Object.assign(dugoutsOf(), {style:"sunk"}); return true; }}}); } continue; }
      const seat = tint("seated", colour), H = 2.2, wa = Q(s0, (dBk + dFr)/2, 0), wb = Q(s1, (dBk + dFr)/2, 0); viewWalls.push({a:[wa[0], wa[2]], b:[wb[0], wb[2]], y0:0, y1:H - .3, cause:"dugout"});
      quad(buf("dark"), Q(s0,dBk,0), Q(s1,dBk,0), Q(s1,dBk,H), Q(s0,dBk,H));
      const arc = [[0, H], [.35, H - .15], [.7, H - .55], [1, 1.1]];
      for (let q=0;q<arc.length-1;q++){ const da = lerp(dBk, dFr, arc[q][0]), db = lerp(dBk, dFr, arc[q+1][0]);
        quad(buf("roofGlass"), Q(s0,da,arc[q][1]), Q(s1,da,arc[q][1]), Q(s1,db,arc[q+1][1]), Q(s0,db,arc[q+1][1])); }
      for (const e2 of [s0, s1]) quad(buf("glass"), Q(e2,dBk,0), Q(e2,dFr,0), Q(e2,dFr,1.1), Q(e2,dBk,H));
      quad(buf("dark"), Q(s0,dBk,.02), Q(s1,dBk,.02), Q(s1,dFr,.02), Q(s0,dFr,.02));
      quad(buf(seat), Q(s0+.2,dBk-.6,.48), Q(s1-.2,dBk-.6,.48), Q(s1-.2,dBk-.1,.48), Q(s0+.2,dBk-.1,.48));
      quad(buf(seat), Q(s0+.2,dBk-.12,.48), Q(s1-.2,dBk-.12,.48), Q(s1-.2,dBk-.12,1.15), Q(s0+.2,dBk-.12,1.15));
      if (S.sport === "football"){ // the technical area: dashed white lines a metre round the dugout, out to a metre from the touchline
        const line = (sa, da, sb, db) => { const A = Q(sa, da, .045), B = Q(sb, db, .045), L = Math.hypot(B[0]-A[0], B[2]-A[2]) || 1, nx2 = -(B[2]-A[2])/L*.06, nz2 = (B[0]-A[0])/L*.06;
          for (let t = 0; t < L; t += 1.2){ const u0 = t/L, u1 = Math.min(1, (t + .7)/L), p0 = [lerp(A[0],B[0],u0), lerp(A[2],B[2],u0)], p1 = [lerp(A[0],B[0],u1), lerp(A[2],B[2],u1)];
            quad(buf("white"), [p0[0]-nx2,.045,p0[1]-nz2], [p1[0]-nx2,.045,p1[1]-nz2], [p1[0]+nx2,.045,p1[1]+nz2], [p0[0]+nx2,.045,p0[1]+nz2]); } };
        line(s0 - 1, dFr, s0 - 1, 1); line(s1 + 1, dFr, s1 + 1, 1); line(s0 - 1, 1, s1 + 1, 1); } } }
}

/* A tier held up by towers, and the handles for dragging a tier's depth. */
function tierHandles(ALL, STAND, TIER){
  const {handles} = ALL;
  const {st, o, v, closed, m, pt, towerReqs, midI, sideMids} = STAND;
  const {k, pk, best, T, ref, tc} = TIER;
  if (tc.hold === "towers" && !closed && best.stacked){ const live = []; for (let s=0;s<m;s++){ const p = pk(s); if (p && !p.ghost && nRows(p) >= 1) live.push(s); }
    if (live.length >= 2) towerReqs.push({k, live}); }
  if (st.sel && ref){ // one depth handle in the middle, or one per side when a bowl's sides have their own rows
    const spots = st.sideAt && S.bowl.varyRows ? sideMids : [[midI, null]];
    spots.forEach(([hi, side], si) => { const p = pk(hi); if (!p || p.ghost || nRows(p) < 1) return;
      const n = nRows(p), bk = p.front + n*T;
      handles.push({kind:"depth", x:pt(hi,bk)[0], y:p.hs[n-1] + 1.2, z:pt(hi,bk)[1], o:o[hi], v:v[hi], ref, front:p.front, T, side});
      if (p.stacked && si === 0) handles.push({kind:"over", x:pt(hi,p.front)[0], y:p.hF, z:pt(hi,p.front)[1], o:o[hi], v:v[hi], ref, lowerBack:p.lowerBack, lowerBackH:p.lowerBackH}); }); }
}

/* How many people the tier holds. */
function countTier(ALL, STAND, TIER){
  const {roadCut, byType} = ALL;
  const {st, above, realCount, kinds, segRecs, tierRecs, ptS} = STAND;
  const {k, best, tierType, tierC, steep, bad, CT, rowLen, recs, rowCut} = TIER;
  TIER.seats = 0; rowLen.forEach(l => { if (l) TIER.seats += capRow(l, tierType); });
  rowCut.forEach((l, j) => { if (l) roadCut[st.name] = (roadCut[st.name] || 0) + capRow((rowLen[j] || 0) + l, tierType) - capRow(rowLen[j] || 0, tierType); }); // what the road cost
  for (const r of recs){ r.seats = rowLen[r.j] ? capRow(rowLen[r.j], tierType) * r.len / rowLen[r.j] : 0; r.k = k; segRecs.push(r); }
  if (CT) for (const b of CT) if (b.kind === "access" && b.R){ // each space 0.9 m for the wheelchair, 0.7 m for a companion seat
    const sp = Math.floor(2*b.hw/1.6), P = b.P, y = P.hs[Math.min(nRows(P)-1, b.r0)], m0 = ptS(b.c - b.hw, P.front + (b.r0 + 1)*b.T), m1 = ptS(b.c + b.hw, P.front + (b.r0 + 1)*b.T);
    ALL.wheelchair += sp; STAND.standWc += sp; TIER.seats += sp*2; segRecs.push({j:b.r0, len:2*b.hw, d:P.front + (b.r0 + 1)*b.T, x:(m0[0]+m1[0])/2, z:(m0[1]+m1[1])/2, m0, m1, h0:y, h1:y, type:"seated", seats:sp*2, k, i:b.si}); }
  byType[tierType] += TIER.seats; STAND.standSeats += TIER.seats; ALL.total += TIER.seats; kinds.add(TYPES[tierType].short);
  const tr0 = {name: cap1(tierName(STAND.kDrawn-1, realCount, above) || "single") + " tier", type:tierType, rows:nRows(best), seats:Math.round(TIER.seats), steep, c: isFinite(tierC) ? Math.round(tierC*1000) : null, evac:0, front:best.front, height:best.hB, bad};
  tierRecs.push(tr0);
  Object.assign(TIER, {tr0});
}

/* How far fans walk, and how long it takes to empty the tier. */
function checkExits(ALL, STAND, TIER){
  const {L, issue} = ALL;
  const {st, cfg, cutOff} = STAND;
  const {pk, best, T, kk, ref, tc, where, name, wayAt, aisleAt, entry, entryEvery, vomRows, tr0} = TIER;
  // how far the furthest fan walks along the rows and up or down the gangway to the way in
  const nT = nRows(best), rise = nT > 1 ? best.hs[nT-1] - best.hs[0] : 0, along = nT*T, maxWalk = L.maxTravel == null ? 30 : L.maxTravel;
  const walk = entry === "middle" ? Math.max(vomRows(nT)[0], nT - vomRows(nT)[1])/nT*Math.hypot(along, rise) + 8 : Math.hypot(along, rise) + 8;
  if (TIER.seats && tc.entry && tc.entry !== "auto" && walk > maxWalk) issue(`${name}: the furthest fans walk about ${Math.round(walk)} m to get in or out, more than the ${maxWalk} m guidance allows. Bring them in from the middle, or add entrances.`, `walk:${st.name}:${kk}`, "rules",
    Object.assign({fix:{label:"Bring them in from the middle", run:() => { if (ref){ ref.entry = "middle"; ref.entryAt = .45; } return true; }}}, where));
  if (TIER.seats){ const exits = Math.max(1, Math.round(TIER.frontLen / entryEvery)), mins = TIER.seats / (exits * S.design.exitWidth * L.flow);
    if (mins > L.maxEvac + 1e-9){ const key = `evac:${st.name}:${kk}`;
      const spacing = []; for (let x = S.design.exitEvery - 1; x >= 8; x--) spacing.push(x);
      const widths = []; for (let x = S.design.exitWidth + 0.2; x <= 5.001; x += 0.2) widths.push(+x.toFixed(1));
      issue(`${name}: takes ${mins.toFixed(1)} minutes to empty through ${exits} exit${exits>1?"s":""}. The limit is ${L.maxEvac} minutes.`, key, "rules",
        Object.assign({fix:{label:"Add more exits", run:() => searchFix(v2 => { S.design.exitEvery = v2; }, spacing, key) || searchFix(v2 => { S.design.exitWidth = v2; }, widths, key)}}, where)); }
    ALL.slowest = Math.max(ALL.slowest, mins); STAND.standEvac = Math.max(STAND.standEvac, mins); tr0.evac = mins;
    /* Emergency evacuation, judged separately: the time allowed depends on the stand's fire risk. A tier at the
       front can also go forward, down its gangways and out onto the play. */
    const risk = fireRiskOf(cfg), lim = L["evac" + cap1(risk)] != null ? L["evac" + cap1(risk)] : {low:8, medium:6, high:2.5}[risk];
    /* Emergency-only exits add to the normal ones: gates in the pitch-side wall (the front tier goes down its gangways and
       out onto the play), if asked for, extra doors along the back of every tier, and for the front tier the way out along the
       gap at a corner where both stands run on, half its width each (st.gapOut). */
    const gates = S.design.pitchGates !== false && !best.stacked, forward = gates ? (aisleAt.size ? [...aisleAt].filter(s => !cutOff(s, (pk(s) || best).front) && !(wayAt.get(s) || {}).lo && !(wayAt.get(s) || {}).none).length : 1)*S.design.gangWidth : 0; // (only the gangways that reach the front: a clipped corner cuts some short)
    const extra = S.design.emergEvery > 0 ? Math.max(1, Math.round(TIER.frontLen / S.design.emergEvery))*S.design.exitWidth : 0;
    const em = TIER.seats / ((exits*S.design.exitWidth + forward + extra + (best.stacked ? 0 : st.gapOut || 0)) * L.flow);
    tr0.emerg = em; tr0.risk = risk; ALL.slowestEm = Math.max(ALL.slowestEm, em);
    if (em > lim + 1e-9 && mins <= L.maxEvac + 1e-9){ const key = `emerg:${st.name}:${kk}`;
      const spacing = []; for (let x = S.design.exitEvery - 1; x >= 8; x--) spacing.push(x);
      const fixes = [{label:"Add emergency exits at the back of the tiers", run:() => searchFix(v2 => { S.design.emergEvery = v2; }, [40, 32, 26, 20, 16, 12, 10, 8], key)},
        {label:"Add more exits", run:() => searchFix(v2 => { S.design.exitEvery = v2; }, spacing, key)}];
      if (!gates && !best.stacked) fixes.unshift({label:"Put emergency gates in the pitch-side wall", run:() => { S.design.pitchGates = true; return true; }});
      if (risk !== "low") fixes.push({label:"Build it from concrete and steel (low fire risk)", run:() => { cfg.fire = "low"; return true; }});
      issue(`${name}: in an emergency it takes ${em.toFixed(1)} minutes to get everyone out. With a ${risk} fire risk it should clear in ${lim} minute${lim === 1 ? "" : "s"}.`, key, "rules",
        Object.assign({fix:fixes[0], alts:fixes.slice(1)}, where)); } }
}

function joinSeating(ALL, STAND){
  const {buf} = ALL;
  const {st, V, segs, nx, profs, K, cap, fronts, wallKey} = STAND;
  /* Where seats meet terracing in the same tier (a corner between a seated side and a terrace end), the two kinds can't
     share a row, so the join between them is a concrete stairway from the front of the tier to the back, with a wall and
     handrail along the seats' side. The front of the tier carries on across it, and so do the wall and deck below. */
  const along = (p, t) => { const n = nRows(p), x = t*(n - 1), j = Math.min(n - 2, Math.floor(x)); return [p.front + t*n*p.T, n < 2 ? p.hF : lerp(p.hs[j], p.hs[j+1], x - j)]; };
  for (let k=st.drawFrom;k<K;k++) for (let i=0;i<segs;i++){
    const j1 = nx(i), a = profs[i][k], b = profs[j1][k];
    if (!a || !b || a.ghost || b.ghost || nRows(a) < 2 || nRows(b) < 2 || a.type === b.type) continue;
    const N = Math.min(60, Math.max(nRows(a), nRows(b))), both = (key, A, B, C, D) => { quad(buf(key), A, B, C, D); quad(buf(key), A, D, C, B); };
    const lo = p => p.stacked ? p.hF - 1.5 : 0, hi = p => p.hF + (p.stacked ? 1.05 : .75), back = p => Math.max(p.front, p.lowerBack), under = p => Math.max(p.lowerBackH, heightAt([p], back(p)) - 1.5);
    quad(fronts[k], V(i,a.front,lo(a)), V(j1,b.front,lo(b)), V(j1,b.front,hi(b)), V(i,a.front,hi(a)));
    if (a.stacked && b.stacked && !a.lowerGhost && !b.lowerGhost){ quad(buf(wallKey), V(i,back(a),a.lowerBackH), V(j1,back(b),b.lowerBackH), V(j1,back(b),under(b)), V(i,back(a),under(a)));
      quad(buf("concrete"), V(i,a.lowerBack,a.lowerBackH + 1.2), V(j1,b.lowerBack,b.lowerBackH + 1.2), V(j1,back(b),b.lowerBackH + 1.2), V(i,back(a),a.lowerBackH + 1.2)); }
    const [s, p] = a.type === "terrace" ? [j1, b] : [i, a]; cap(s, p, 0, nRows(p));
    for (let q=0;q<N;q++){ const [da0, ha0] = along(a, q/N), [da1, ha1] = along(a, (q+1)/N), [db0, hb0] = along(b, q/N), [db1, hb1] = along(b, (q+1)/N);
      both("aisle", V(i,da0,ha0), V(j1,db0,hb0), V(j1,db1,hb0), V(i,da1,ha0)); // tread
      both("riser", V(i,da1,ha0), V(j1,db1,hb0), V(j1,db1,hb1), V(i,da1,ha1)); }
  }
}
