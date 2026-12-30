/* The outside of a stand: its roof, towers, entrances, walls and names. */

/* The stand's own roof. */
function drawRoof(ALL, STAND){
  const {alignTop, joinTop, matchTop, F, buf, handles, issue, grow, roofQuads, viewPosts} = ALL;
  const {st, o, v, closed, m, cfg, sty, rf, fac, look, cutOff, bend, pt, V, base, segs, nx, roofOn, cum, lenTotal, profs, info, marks, tangent, wallKey, midI} = STAND;
  /* ---------- roof: shape, reach, height, tilt, curve, material and visible structure ---------- */

  STAND.topAll = STAND.standTop; let RRout = null;
  if (roofOn && info.some(Boolean)){
    const rm = buf(ROOF_MAT_KEY[rf.mat] || "roof"), clad = buf(wallKey), gable = rf.shape === "gable";
    const tilt = Math.tan((rf.tilt || 0)*Math.PI/180);
    /* Level roofline (the default): every slice of the roof sits at the height the tallest part of the stand needs, so the edge runs dead straight. */
    const level = rf.level !== false, lift = Math.max(1.5, rf.lift);
    const spanOf = x => { const outer = x.back + 1.5; return outer - Math.min(outer - 2, x.front - rf.reach); };
    const live = info.filter(Boolean), needTop = Math.max(...live.map(x => x.top)) + lift, spanRef = Math.max(...live.map(spanOf));
    ALL.roofNeedMax = Math.max(ALL.roofNeedMax, needTop); ROOF_NEED[st.key] = Math.max(ROOF_NEED[st.key] || 0, needTop); ROOF_NEED[st.key + ":rise"] = gable ? 0 : tilt*spanRef; // (and how much higher its front edge is than its back)
    const levelBase = alignTop != null ? Math.max(alignTop, needTop) : rf.match && matchTop && matchTop[rf.match] ? Math.max(matchTop[rf.match], rf.chosen === false ? needTop : needTop - lift + 1.5) : joinTop && joinTop[st.key] != null ? Math.max(joinTop[st.key], needTop) : needTop;
    let front = null; if (rf.match && rf.chosen !== false && matchTop && matchTop[rf.match] < needTop - lift + 1.5){ // taller than the roof it's matched to: it angles down to it instead
      const other = SIDE_NAMES[rf.match].toLowerCase(), to = ((joinTop || {})[rf.match] || matchTop[rf.match]) + matchTop[rf.match + ":rise"], can = level && !gable && rf.shape !== "closed" && alignTop == null; if (can) front = roofDownTo(to, {o, v, bend, info, profs}, levelBase, levelBase + tilt*spanRef, rf.reach, (rf.curve || 0)*spanRef*.2, F);
      if (!can || front > to + 1) issue(can ? `${st.name}: its roof angles down towards the ${other}'s, but stops ${(front - to).toFixed(1)} m above it so that fans can still see a high ball. Take some rows off to line them up.` : `${st.name}: its top rows are higher than the ${other}'s roof, so its roof can't come down to match. Take some rows off to line them up.`, `match:${st.name}`, "geo", {fix:null, who:st.name}); }
    const RR = info.map((x, i) => { if (!x || !roofCovers(rf, cum[i], lenTotal, closed)) return null; const outer = x.back + 1.5, inner = Math.min(outer - 2, x.front - rf.reach);
      const span = level ? spanRef : outer - inner, base = level ? levelBase : x.top + lift;
      if (gable){ const ridge = base + Math.tan(24*Math.PI/180)*span/2; return {inner, outer, y:f => f < .5 ? lerp(base, ridge, f*2) : lerp(ridge, base, (f-.5)*2), yIn:base, yOut:base}; }
      const yIn = front != null ? front : base + tilt*span, amp = (rf.curve || 0)*span*0.2, rise = rf.support === "toptruss" || rf.topTruss ? trussRise(rf, closed, cum[i], lenTotal) : 0; // an arched truss lifts the roof's front edge with it
      return {inner, outer, y:f => lerp(yIn, base, f) + amp*Math.sin(Math.PI*f), yIn, yOut:base, rise}; }); // (the arch rises over the roof; the roof hangs from it at its own height)
    RRout = RR;
    const nS = gable ? 2 : (rf.curve > 0.01 ? 6 : 1);
    const at = (a, f) => lerp(a.inner, a.outer, f);
    /* A see-through strip along the front lets light onto the pitch (most modern metal roofs have one); the sheets
       underneath get a grey ceiling, and steel rafters, deepening towards the back, carry the roof. */
    const mkey = tint(ROOF_MAT_KEY[rf.mat] || "roof", rf.colour), opaque = ["roofSolid", "roofGreen", "roofConcrete"].includes(ROOF_MAT_KEY[rf.mat] || "roof"); // (in its own colour, if it has one)
    const edge = gable ? 0 : Math.max(0, Math.min(.6, rf.edge != null ? rf.edge : rf.mat === "metal" ? .2 : 0));
    const cuts = [...new Set([0, 1, ...Array.from({length:nS}, (_, s) => s/nS), ...(edge > 0 ? [edge] : [])])].sort((x, y) => x - y);
    for (let i=0;i<segs;i++){
      const j1 = nx(i), a = RR[i], b = RR[j1]; if (!a || !b) continue;
      const uA = cum[i], uB = j1 === 0 && closed ? lenTotal : cum[j1], span = Math.max(1, (a.outer - a.inner + b.outer - b.inner)/2);
      const cs = bend[i] && bend[i].clip && (cutOff(i, a.inner) || cutOff(j1, a.inner) || cutOff(i, a.outer) || cutOff(j1, a.outer)) ? [...new Set([...cuts, ...Array.from({length:49}, (_, q) => q/48)])].sort((x, y) => x - y) : cuts; // (finely, where the roof is clipped)
      for (let c=0;c<cs.length-1;c++){ const f0 = cs[c], f1 = cs[c+1], key = f1 <= edge + 1e-6 ? "roofGlass" : mkey;
        const P0 = V(i,at(a,f0),a.y(f0)), P1 = V(j1,at(b,f0),b.y(f0)), P2 = V(j1,at(b,f1),b.y(f1)), P3 = V(i,at(a,f1),a.y(f1));
        sheet(key, P0, P1, P2, P3, uA, uB, f0*span, f1*span);
        if (opaque && key === mkey) quad(buf("soffit"), [P0[0],P0[1]-.3,P0[2]], [P1[0],P1[1]-.3,P1[2]], [P2[0],P2[1]-.3,P2[2]], [P3[0],P3[1]-.3,P3[2]]); }
      // the front beam: a deep box girder with a lip underneath
      quad(buf("roofEdge"), V(i,a.inner,a.y(0)-1.6), V(j1,b.inner,b.y(0)-1.6), V(j1,b.inner,b.y(0)+.15), V(i,a.inner,a.y(0)+.15));
      quad(buf("roofEdge"), V(i,a.inner,a.y(0)-1.6), V(j1,b.inner,b.y(0)-1.6), V(j1,b.inner+.7,b.y(0)-1.6), V(i,a.inner+.7,a.y(0)-1.6));
      STAND.clads.push([clad, clad.length, i]); quad(clad, V(i,a.outer,base(i,a.outer)), V(j1,b.outer,base(j1,b.outer)), V(j1,b.outer,b.y(1)), V(i,a.outer,a.y(1)));
      if (look === "plain" && a.y(1) > 14 && b.y(1) > 14 && sty.wall !== "glassClad"){ const y0 = a.y(1)*0.42, y1 = b.y(1)*0.42; quad(buf("band"), V(i,a.outer+.08,y0), V(j1,b.outer+.08,y1), V(j1,b.outer+.08,y1+2.4), V(i,a.outer+.08,y0+2.4)); }
      if (rf.support === "truss" && !closed) latticeAlong(buf("steel"), i, j1, (k, off) => { const r = k === i ? a : b; return [V(k, r.inner + off, r.y(Math.max(0, off)/(r.outer - r.inner)))]; });
      roofQuads.push([pt(i,a.inner), pt(j1,b.inner), pt(j1,b.outer), pt(i,a.outer)]);
    }
    const ribAt = marks(12), colAt = marks(rf.colEvery || 14), mastAt = marks(32), rafterAt = !mkey.startsWith("roofConcrete") ? marks(7) : new Set(); if (!closed && rf.endScreens !== false) roofEndScreens(RR, info, V, buf, st.key);
    for (const i of rafterAt){ const a = RR[i]; if (!a || cutOff(i, a.inner)) continue; // steel rafters under the sheets, deeper towards the back
      const f0 = Math.max(.02, edge), steps = Math.max(2, nS*2);
      for (let q=0;q<steps;q++){ const fa = lerp(f0, .98, q/steps), fb = lerp(f0, .98, (q+1)/steps), da = .35 + 1.7*fa, db = .35 + 1.7*fb;
        quad(buf("column"), V(i,at(a,fa),a.y(fa)-.3), V(i,at(a,fb),a.y(fb)-.3), V(i,at(a,fb),a.y(fb)-.3-db), V(i,at(a,fa),a.y(fa)-.3-da)); } }
    /* A big steel girder along the top of the roof, the full length of the stand, like Old Trafford's: a box truss with
       four chords, bracing zigzagging along its front and back faces and across its top, carried down to the ground at
       the ends of an open stand. A roof support style of its own, or added to any roof on top of its usual support. */
    if (rf.support === "toptruss" || rf.topTruss){
      const sb = buf("steel"), fT = trussEndsOf(rf) === "arch" ? .04 : .38, D = 5.5, half = 1.7, live = []; for (let i=0;i<m;i++) if (RR[i]) live.push(i);
      const CH = trussEndsOf(rf) === "arch" && !closed && live.length > 1 ? trussChord(pt(live[0], at(RR[live[0]], fT)), pt(live[live.length-1], at(RR[live[live.length-1]], fT)), cum[live[0]], cum[live[live.length-1]]) : null, P3 = (i, up, side) => { const a = RR[i], q = CH ? CH.at(cum[i], side*half) : pt(i, at(a, fT) + side*half); return [q[0], a.y(fT) + (a.rise || 0) + .3 + up, q[1]]; }; // (an arch rises over the roof, and is straight in plan)
      for (let n=0;n<live.length;n++){ const i = live[n], j = live[n+1] != null ? live[n+1] : (closed ? live[0] : null); if (j == null || (!closed && j !== i + 1)) continue;
        for (const sd of [-1, 1]){ bar(sb, P3(i, 0, sd), P3(j, 0, sd), .5); bar(sb, P3(i, D, sd), P3(j, D, sd), .5); // the four chords
          bar(sb, n % 2 ? P3(i, 0, sd) : P3(i, D, sd), n % 2 ? P3(j, D, sd) : P3(j, 0, sd), .3); } // diagonals down each face
        bar(sb, P3(i, 0, -1), P3(i, D, -1), .25); bar(sb, P3(i, 0, 1), P3(i, D, 1), .25); if (CH && n % 2 === 0){ const r = pt(i, at(RR[i], fT)), h = P3(i, 0, 0); if (Math.hypot(r[0] - h[0], r[1] - h[2], RR[i].y(fT) - h[1]) > 1.5) bar(buf("cable"), h, [r[0], RR[i].y(fT), r[1]], .08); } // verticals (and hangers from the arch down to the roof's edge)
        bar(sb, P3(i, D, -1), P3(i, D, 1), .22); bar(sb, n % 2 ? P3(i, D, -1) : P3(i, D, 1), n % 2 ? P3(j, D, 1) : P3(j, D, -1), .18); bar(sb, P3(i, 0, -1), P3(i, 0, 1), .22); } // and across
      if (!closed) for (const i of [live[0], live[live.length-1]]) if (i != null){ const s2 = 1, tg = CH ? CH.out(i === live[0]) : trussOut(k => pt(k, at(RR[k], fT)), live, i, tangent(i).map(c => c*(i === live[0] ? -1 : 1))), q = P3(i, D, 0), b0 = pt(i, at(RR[i], fT)); if (trussEndsOf(rf) === "legs") TRUSS_RUNS.push({b0, dir:[tg[0]*s2, tg[1]*s2], P:[P3(i, 0, -1), P3(i, D, -1), P3(i, 0, 1), P3(i, D, 1)]}); // straight on out (see drawTrussRuns)
        else if (trussEndsOf(rf) === "arch") TRUSS_RUNS.push({b0, dir:[tg[0]*s2, tg[1]*s2], P:[P3(i, 0, -1), P3(i, D, -1), P3(i, 0, 1), P3(i, D, 1)], arch:Object.assign([P3(i, D/2, -1), P3(i, D/2, 1)], {run:Math.min(70, q[1]/.44)})}); else post(sb, b0[0] + tg[0]*s2*2.5, b0[1] + tg[1]*s2*2.5, 0, q[1] + .5, 1.8); } // end posts (or the arch's legs) carry it to the ground
      STAND.topAll = Math.max(STAND.topAll, ...live.map(i => P3(i, D, 0)[1] + .5)); if (trussEndsOf(rf) === "arch" && !closed) roofDiagrid(sb, V, RR, cum); // Stadium Australia's criss-cross of steel over the sheets
    }
    for (let i=0;i<m;i++){ const a = RR[i]; if (!a) continue;
      const peak = gable ? a.y(.5) : Math.max(a.y(0), a.y(1), a.y(.5));
      ALL.outerTop = Math.max(ALL.outerTop, a.y(0), a.y(1));
      STAND.topAll = Math.max(STAND.topAll, peak + (rf.support === "truss" ? 3.2 : rf.support === "ribs" ? 4 : .5));
      if (rf.support === "ribs" && ribAt.has(i) && !(rf.topTruss && trussEndsOf(rf) === "arch")) for (let s=0;s<nS;s++){ const f0 = s/nS, f1 = (s+1)/nS;
        quad(buf("steel"), V(i,at(a,f0),a.y(f0)), V(i,at(a,f1),a.y(f1)), V(i,at(a,f1),a.y(f1) + .4 + 3.6*f1), V(i,at(a,f0),a.y(f0) + .4 + 3.6*f0)); }
      if (rf.support === "columns" && colAt.has(i)){ const x = info[i], cd = roofPillarAt(rf, x, a), out = cd > a.outer, f = Math.min(1, (cd - a.inner)/(a.outer - a.inner)), q = pt(i, cd), y0 = out ? 0 : heightAt(x.prof, cd);
        post(buf("column"), q[0], q[1], y0, a.y(f) + (out ? 1 : 0), out ? .6 : .35); if (out) bar(buf("steel"), [q[0], a.y(1) + 1, q[1]], V(i, at(a, .6), a.y(.6)), .3); else viewPosts.push({x:q[0], z:q[1], r:.25, y0, y1:a.y(f), cause:"pillar"}); }
      if (rf.support === "masts" && mastAt.has(i)){ const q = pt(i, a.outer + 4), top = a.y(1) + 22, tip = pt(i, a.inner + 1), mid = pt(i, at(a, .45)), tg = tangent(i);
        post(buf("steel"), q[0], q[1], 0, top, .9);
        for (const [p2, y2] of [[tip, a.y(0)], [mid, a.y(.45)]]) quad(buf("cable"), [q[0]-tg[0]*.08, top, q[1]-tg[1]*.08], [q[0]+tg[0]*.08, top, q[1]+tg[1]*.08], [p2[0]+tg[0]*.08, y2, p2[1]+tg[1]*.08], [p2[0]-tg[0]*.08, y2, p2[1]-tg[1]*.08]);
        STAND.topAll = Math.max(STAND.topAll, top); }
      const g = pt(i, a.outer); grow(g[0], g[1]);
    }
    if (!closed){
      for (const i of [RR.findIndex(Boolean), RR.length - 1 - RR.slice().reverse().findIndex(Boolean)]){ const a = RR[i]; if (!a) continue;
        if (gable) tri(clad, V(i,a.inner,a.y(0)), V(i,at(a,.5),a.y(.5)), V(i,a.outer,a.y(1)));
        if (rf.support === "truss"){ const tg = tangent(i), s = i ? 1.6 : -1.6, q = pt(i, a.inner + .8); post(buf("steel"), q[0] + tg[0]*s, q[1] + tg[1]*s, 0, a.y(0) + 3.2, 1.6); viewPosts.push({x:q[0] + tg[0]*s, z:q[1] + tg[1]*s, r:.8, y0:0, y1:a.y(0) + 3.2, cause:"pillar"}); } }
      const leitchGable = fac.gable && sty.era === "Traditional" && RR[midI];
      if (gable && RR[midI] && !leitchGable){ // central pediment facing the play (the Leitch gable takes its place)
        const a = RR[midI], tg = tangent(midI), c = pt(midI, a.inner), hw = Math.min(14, lenTotal*0.18), apex = a.yIn + hw*0.55, cm = pt(midI, at(a,.5));
        const L1 = [c[0]-tg[0]*hw, a.yIn, c[1]-tg[1]*hw], R1 = [c[0]+tg[0]*hw, a.yIn, c[1]+tg[1]*hw], A1 = [c[0], apex, c[1]];
        tri(buf(cfg.style === "pavilion" ? "white" : "lattice"), L1, R1, A1);
        quad(rm, L1, A1, [cm[0], Math.max(apex, a.y(.5)), cm[1]], [cm[0]-tg[0]*hw, a.y(.5), cm[1]-tg[1]*hw]);
        quad(rm, R1, A1, [cm[0], Math.max(apex, a.y(.5)), cm[1]], [cm[0]+tg[0]*hw, a.y(.5), cm[1]+tg[1]*hw]);
        STAND.topAll = Math.max(STAND.topAll, apex); }
      /* A Leitch gable, like Craven Cottage's: a pitched gable standing up from the middle of the roof front, painted,
         with the club's name across it and its own little pitched roof running back. Older stands only. */
      if (leitchGable && !DRY){
        const a = RR[midI], tg = tangent(midI), c = pt(midI, a.inner + .2), hw = Math.min(11, lenTotal*0.14), y0 = a.y(0), apex = y0 + hw*0.55, back = pt(midI, a.inner + Math.min(9, (a.outer - a.inner)*.6));
        const L1 = [c[0]-tg[0]*hw, y0, c[1]-tg[1]*hw], R1 = [c[0]+tg[0]*hw, y0, c[1]+tg[1]*hw], A1 = [c[0], apex, c[1]];
        const Lb = [back[0]-tg[0]*hw, y0, back[1]-tg[1]*hw], Rb = [back[0]+tg[0]*hw, y0, back[1]+tg[1]*hw], Ab = [back[0], apex, back[1]];
        tri(buf("white"), L1, R1, A1); quad(buf("slate"), L1, A1, Ab, Lb); quad(buf("slate"), R1, A1, Ab, Rb);
        for (const [p, q] of [[L1, A1], [A1, R1]]) bar(buf(fac.accent ? tint("trim", fac.accent) : "trim"), p, q, .35); // a painted barge board
        const name = String(fac.sign || sponsorsOf().title || homeEndOf().name || "FOOTBALL CLUB").slice(0, 30).toUpperCase(), sm = signMaterial(name, S.seat);
        let lh = hw*0.2; if (lh*sm.aspect > hw*1.3) lh = hw*1.3/sm.aspect;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(lh*sm.aspect, lh), sm), toward = pt(midI, a.inner - 60);
        sign.position.set(c[0] - v[midI][0]*.08, y0 + hw*0.17, c[1] - v[midI][1]*.08); sign.lookAt(toward[0], y0 + hw*0.17, toward[1]); sign.userData.stadium = true; group.add(sign);
        STAND.topAll = Math.max(STAND.topAll, apex); }
      // a stand clock up on the roof, facing the pitch, as at Arsenal's old Clock End
      if (fac.clock === "roof" && RR[midI] && !DRY){ const a = RR[midI], r = Math.max(2, Math.min(4.5, lenTotal*0.03)), d = a.inner + Math.min(3, (a.outer - a.inner)*.3), p = pt(midI, d), tg = tangent(midI), y = a.y(.15) + r + 1;
        for (const s of [-1, 1]) post(buf("steel"), p[0] + tg[0]*r*.6*s, p[1] + tg[1]*r*.6*s, a.y(.15), y - r*.5, .2);
        addClock(p, y, pt(midI, d - 60), r); STAND.topAll = Math.max(STAND.topAll, y + r); }
    }
    if (rf.shape === "closed" && closed){ // roof over the whole floor, optionally with an opening in the middle
      const cy = Math.max(...RR.filter(Boolean).map(x => x.y(0))) + 9, op = Math.max(0, Math.min(0.9, rf.opening || 0)), b = buf("roofClosed");
      for (let i=0;i<m;i++){ const a = RR[i], c = RR[nx(i)]; if (!a || !c) continue;
        const pa = pt(i,a.inner), pc = pt(nx(i),c.inner);
        if (op < 0.02) tri(b, [0,cy,0], [pa[0],a.y(0),pa[1]], [pc[0],c.y(0),pc[1]]);
        else quad(b, [pa[0],a.y(0),pa[1]], [pc[0],c.y(0),pc[1]], [pc[0]*op, lerp(c.y(0),cy,1-op), pc[1]*op], [pa[0]*op, lerp(a.y(0),cy,1-op), pa[1]*op]); }
      STAND.topAll = Math.max(STAND.topAll, cy); if (op < 0.02) roofQuads.push("all"); st.closedAt = cy - 9;
    }
    if (st.sel){ const a = RR[midI]; if (a) handles.push({kind:"roof", x:pt(midI,a.inner)[0], y:a.y(0), z:pt(midI,a.inner)[1], o:o[midI], v:v[midI], cfg, front:info[midI].front, top:info[midI].top}); }
  } else {
    for (let i=0;i<m;i++){ const x = info[i]; if (x){ const g = pt(i, x.back); grow(g[0], g[1]); } }
  }
  Object.assign(STAND, {RRout});
}

function deckTowers(ALL, STAND){
  const {buf, grow} = ALL;
  const {pt, profs, marks, tangent, towerReqs, RRout} = STAND;
  /* A deck held up by a tower at each end carrying a truss over the stand, as with Ibrox's Club Deck: no pillars in front of fans. */
  for (const tw of towerReqs){
    const at = s => profs[s][tw.k], mid = s => { const p = at(s); return p.front + nRows(p)*p.T*0.5; };
    let yT = Math.max(...tw.live.map(s => at(s).hs[nRows(at(s))-1])) + 5.5;
    if (RRout) for (const s of tw.live) if (RRout[s]) yT = Math.max(yT, RRout[s].y(0) + 1.5, RRout[s].y(1) + 1.5);
    const yB = yT - 4.5, a = tw.live[0], b = tw.live[tw.live.length-1], sb = buf("steel");
    const tower = (s, dir) => { const tg = tangent(s), q = pt(s, mid(s)); return [q[0] + tg[0]*dir*5, q[1] + tg[1]*dir*5]; };
    const ta = tower(a, -1), tb = tower(b, 1);
    for (const q of [ta, tb]){ post(buf("concrete"), q[0], q[1], 0, yT + 1.5, 3.4); grow(q[0], q[1]); }
    const line = [ta].concat(tw.live.map(s => pt(s, mid(s))), [tb]);
    for (let i=0;i<line.length-1;i++){ const p = line[i], q = line[i+1];
      bar(sb, [p[0],yT,p[1]], [q[0],yT,q[1]], .5); bar(sb, [p[0],yB,p[1]], [q[0],yB,q[1]], .5);
      bar(sb, i % 2 ? [p[0],yT,p[1]] : [p[0],yB,p[1]], i % 2 ? [q[0],yB,q[1]] : [q[0],yT,q[1]], .3); }
    const hang = marks(10); for (const s of tw.live) if (hang.has(s)){ const p = at(s), f = pt(s, p.front + .3), c = pt(s, mid(s)); bar(sb, [c[0],yB,c[1]], [f[0],p.hF,f[1]], .18); }
    STAND.topAll = Math.max(STAND.topAll, yT + 1.5);
  }
}

/* Stair towers, entrance gates and exits on the back wall. */
function drawEntrances(ALL, STAND){
  const {buf, grow} = ALL;
  const {st, closed, m, fac, pt, base, roofOn, endOpen, info, marks, tangent, wallKey} = STAND;
  // façade extras: stair towers, entrance gates and window mullions on the back wall
  const backAt = i => info[i] ? info[i].back + (roofOn ? 1.5 : 0) : null; if (st.sel && !DRY) outlineStand(buf, m, info, pt, closed); // the stand being edited, picked out
  if (fac.towers){ const ts = closed ? [...marks(60)] : [0, m-1].filter(endOpen);
    for (const i of ts){ const b = backAt(i); if (b == null) continue; const tg = tangent(i), side = closed ? 0 : (i ? 4 : -4), q = pt(i, b + 3.5);
      post(buf("tower"), q[0] + tg[0]*side, q[1] + tg[1]*side, 0, info[i].top, 6); grow(q[0], q[1]); } } // level with the back of the stand, so it doesn't poke up behind the fans
  /* Entrances: turnstile blocks standing out from the back wall, each with a row of turnstile doors, an exit gate,
     a canopy and a band in the accent colour; plain gates in between. */
  if (fac.gates){ const blocks = marks(36), band = fac.accent ? tint("trim", fac.accent) : "trim";
    for (const i of marks(12)){ const b = backAt(i); if (b == null || base(i, b) > 0) continue; const tg = tangent(i); // (none where a road runs under)
      const at = (d, w, y) => { const q = pt(i, b + d); return [q[0] + tg[0]*w, y, q[1] + tg[1]*w]; };
      const face = (key, d, w0, w1, y0, y1) => quad(buf(key), at(d,w0,y0), at(d,w1,y0), at(d,w1,y1), at(d,w0,y1));
      if (!blocks.has(i)){ face("gate", .08, -1.6, 1.6, 0, 3.4); continue; }
      const W = 5.5, D = 3.2, H = 3.6; // the block itself
      face(wallKey, D, -W, W, 0, H);
      for (const sd of [-1, 1]) quad(buf(wallKey), at(0,sd*W,0), at(D,sd*W,0), at(D,sd*W,H), at(0,sd*W,H));
      quad(buf("roofSolid"), at(0,-W,H), at(0,W,H), at(D,W,H), at(D,-W,H));
      face(band, D + .03, -W, W, H - .6, H - .1);
      for (const w of [-3.6, -1.8, 0, 1.8]) face("gate", D + .04, w - .55, w + .55, 0, 2.3);   // turnstiles
      face("gate", D + .04, 3.1, 4.9, 0, 2.8);                                                 // exit gate
      quad(buf("steel"), at(D,-W-.4,2.7), at(D,W+.4,2.7), at(D+1.4,W+.4,2.9), at(D+1.4,-W-.4,2.9));  // canopy
      const g = pt(i, b + D + 1.4); grow(g[0], g[1]); } }
  Object.assign(STAND, {backAt});
}

function drawWalls(ALL, STAND){
  const {buf} = ALL;
  const {v, closed, fac, look, bend, pt, base, segs, nx, roofOn, info, wallKey, RRout} = STAND;
  /* The outside wall, dressed in the stand's look: windows, pilasters, bands, fins or glass. It runs along the roof's back
     edge where there is a roof, otherwise along the back of the top tier. */
  const wallOpt = {windows:fac.windows, winSize:fac.winSize, street:fac.street != null ? fac.street : fac.concourse ? "glass" : "", accent:fac.accent, colour:fac.colour, hi:Math.max(...info.map((q, i) => q ? RRout && RRout[i] ? RRout[i].y(1) : q.top : 0))}, wAt = DRY ? [] : wallRun(info.map((q, i) => q && pt(i, roofOn && RRout && RRout[i] ? RRout[i].outer : q.back)), closed);
  const wallAt = (i, probe) => { // one piece of it, drawn (or, with a probe, measured: see dressWall)
    const j1 = nx(i), x0 = info[i], x1 = info[j1]; if (!x0 || !x1) return null;
    const ra = RRout && RRout[i], rb = RRout && RRout[j1], roofed = roofOn && ra && rb;
    const d0 = roofed ? ra.outer : x0.back, d1 = roofed ? rb.outer : x1.back, y0 = roofed ? ra.y(1) : x0.top, y1 = roofed ? rb.y(1) : x1.top;
    const va = sliceDir(v[i], bend[i], d0), vb = sliceDir(v[j1], bend[j1], d1), nv = [va[0] + vb[0], va[1] + vb[1]], nl = Math.hypot(nv[0], nv[1]) || 1;
    const lift = Math.max(base(i, d0), base(j1, d1)); if (probe === "piece") return {at:wAt[i], w:wAt[i+1] - wAt[i], y0, y1, lift, a:pt(i, d0), b:pt(j1, d1), n:[nv[0]/nl, nv[1]/nl], na:va, nb:vb};
    dressWall(buf, look, wallKey, pt(i, d0), pt(j1, d1), y0, y1, [nv[0]/nl, nv[1]/nl], Object.assign({na:va, nb:vb, along: wAt[i], span: wAt[i+1] - wAt[i], total: wAt[wAt.length-1], lift, probe}, wallOpt));
  }, wallOut = (s, half, y0, y1) => { const z = {d0:s - half, d1:s + half, y0, y1, out:0}; for (let i=0;i<segs;i++) wallAt(i, z); return z.out; }; // how far the wall's dressing stands out over a patch of it
  if (!DRY){ wallOpt.pieces = Array.from({length:segs}, (_, i) => wallAt(i, "piece")).filter(Boolean); wallOpt.gaps = roadGaps(wallOpt.pieces); wallOpt.curved = wallOpt.pieces.some(p => p.n[0]*wallOpt.pieces[0].n[0] + p.n[1]*wallOpt.pieces[0].n[1] < .9999);
    if (wallOpt.curved) for (const [A, at, i] of STAND.clads){ const p = wallAt(i, "piece"); if (p) (A.curve = A.curve || []).push([at, [p.na, p.nb, p.nb, p.na, p.nb, p.na].flatMap(q => { const l = Math.hypot(...q) || 1; return [q[0]/l, 0, q[1]/l]; }), [0, 1, 1, 0, 1, 0].map(f => p.at + f*p.w)]); } // the plain wall behind the dressing curves too
    if (closed){ let b = null; for (const p of wallOpt.pieces) if (p.n[1] < -.95 && (!b || Math.abs(p.a[0] + p.b[0]) < Math.abs(b.a[0] + b.b[0]))) b = p; if (b) wallOpt.mid = b.at + b.w/2; } // round a whole bowl, the grand entrance is in the middle of the main side
    for (let i=0;i<segs;i++) wallAt(i); } // (the behind-the-scenes rebuilds for fixes only need the numbers)
  Object.assign(STAND, {wallOpt, wAt, wallOut});
}

/* What goes on the outside wall and roof front: the main entrance, the vehicle way out, names and the clock. */
function drawNames(ALL, STAND){
  const {lay, buf} = ALL;
  const {st, v, closed, m, sty, fac, look, pt, base, nx, roofOn, cum, lenTotal, profs, info, tangent, wallKey, midI, rightAt, RRout, backAt, wallOpt, wAt, wallOut} = STAND;
  let nameAt = wAt[midI], nameHalf = 0; // the name on the outside wall, if there is one: how far along, and half its width (a clock there goes beside it)
  if (fac.mainEntrance && info[midI] && !DRY && !(base(midI, backAt(midI)) > 0)) nameHalf = mainEntrance(buf, (d, w, y) => { const q = pt(midI, backAt(midI) + d), tg = tangent(midI); return [q[0] + tg[0]*w, y, q[1] + tg[1]*w]; }, wallKey, roofOn && RRout && RRout[midI] ? RRout[midI].y(1) : info[midI].top, Math.min(20, lenTotal*.16), fac.sign || sponsorsOf().title || "", (w, y0, y1) => wallOut(wAt[midI], w, y0, y1)) || 0;
  if (STAND.vehOut && !DRY) vehicleWayOut(buf, STAND.vehOut, info, RRout, roofOn, profs, sty.under, cum); // and on out through the back of the stand
  // the stadium's name (naming rights) goes along the main stand's roof front, unless that stand has lettering of its own
  const SP = sponsorsOf(), named = !fac.sign && SP.title && SP.onStand !== false && st.key === (lay === "bowl" ? "B" : lay === "ring" ? "R0" : "N");
  const HEn = homeEndOf(), homeNamed = !fac.sign && !named && HEn.name && (HEn.at === st.key || HEn.at === st.ck); // the home end's name, like the Kop's
  const signText = fac.sign || (named ? SP.title : homeNamed ? HEn.name : ""), signAts = signSpots(fac, named, homeNamed, look);
  for (const signAt of signAts) if (signText && !DRY){ // lettering on the outside wall, or along the roof front facing the play (or both, for the ground's name)
    let si = midI;
    if (closed){ let bd = Infinity; si = -1; for (let i=0;i<m;i++){ if (!info[i]) continue; const d = -v[i][1]/(Math.hypot(v[i][0], v[i][1]) || 1), xx = Math.abs(pt(i, 0)[0]); if (d > .95 && xx < bd){ bd = xx; si = i; } } } // the middle of the main side
    const x = si >= 0 ? info[si] : null, R2 = x && RRout ? RRout[si] : null;
    if (x){
      const mat = signMaterial(String(signText).slice(0, 30), (named ? SP.titleColour : homeNamed ? S.seat : fac.signColour) || "#ffffff"), onRoof = signAt === "roof" && roofOn && R2;
      mat.emissiveIntensity = S.night ? .9 : .35; // a little light keeps it legible in shadow
      const vl = Math.hypot(v[si][0], v[si][1]) || 1, nOut = [v[si][0]/vl, v[si][1]/vl], tg = tangent(si);
      const top = onRoof ? R2.y(0) : roofOn && R2 ? R2.y(1) : x.top;
      // big raised letters, as clubs mount their names: about a sixth of the wall's height, never wider than most of the stand
      let h = onRoof ? Math.max(1.4, Math.min(5, top*0.11)) : Math.max(2, Math.min(7, top*0.17)); const most = lenTotal*0.7, wMax = !onRoof && fac.clock === "wall" ? Math.max(lenTotal*.3, Math.min(most, lenTotal - 4*clockSize(top)*1.13 - 6)) : most; if (h*mat.aspect > wMax) h = wMax/mat.aspect; // (leaving room for a clock beside it)
      /* The lettering follows the line of the roof front (or the wall) round the stand, so on a curved bowl the ends of a
         name don't disappear into the roof or the wall. It reads left to right for whoever's looking at it. */
      const w = h*mat.aspect, ycWall = look === "sheet" && top > 10 ? top - 4.1 - h*.55 : top - h*1.05, wallOff = onRoof ? 0 : Math.max(.7, wallOut(wAt[si], w/2, ycWall - h/2, ycWall + h/2) + .4); // on the wall, just in front of whatever stands out furthest behind it
      if (!onRoof){ nameAt = wAt[si]; nameHalf = w/2; }
      const dOf = (i, extra) => onRoof ? (RRout[i] || R2).inner - .3 - extra : ((roofOn && RRout[i] ? RRout[i].outer : (info[i] || x).back) + wallOff - extra);
      const seg = s2 => { let xx = closed ? ((s2 % lenTotal) + lenTotal) % lenTotal : Math.max(0, Math.min(cum[m-1], s2)), i = 0;
        while (i < m - 1 && cum[i+1] <= xx) i++; if (!closed && i >= m - 1) i = m - 2; const j = nx(i), sl = (j === 0 ? lenTotal : cum[j]) - cum[i];
        return [i, j, sl > 0 ? (xx - cum[i])/sl : 0]; };
      const P = (s2, extra) => { const [i, j, f] = seg(s2), a = pt(i, dOf(i, extra)), b = pt(j, dOf(j, extra)); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; };
      const yRoof = s2 => { const [i, j, f] = seg(s2); return lerp((RRout[i] || R2).y(0), (RRout[j] || R2).y(0), f); };
      const c0 = cum[si], q0 = P(c0 - 1, 0), q1 = P(c0 + 1, 0), stretch = Math.max(.3, Math.hypot(q1[0]-q0[0], q1[1]-q0[1])/2), span = w/stretch; // metres along the stand's own line
      const right = rightAt(si)*(onRoof ? 1 : -1), N = Math.max(8, Math.ceil(w/0.6));
      const yc = s2 => onRoof ? yRoof(s2) - .3 - h/2 : ycWall;
      const strip = (material, extra) => { const pos = [], uv = [];
        for (let q=0;q<N;q++){ const sa = c0 - span/2 + span*q/N, sb = c0 - span/2 + span*(q+1)/N, A = P(sa, extra), B = P(sb, extra), ua = right > 0 ? q/N : 1 - q/N, ub = right > 0 ? (q+1)/N : 1 - (q+1)/N;
          const ya = yc(sa), yb = yc(sb);
          pos.push(A[0],ya-h/2,A[1], B[0],yb-h/2,B[1], B[0],yb+h/2,B[1], A[0],ya-h/2,A[1], B[0],yb+h/2,B[1], A[0],ya+h/2,A[1]); uv.push(ua,0, ub,0, ub,1, ua,0, ub,1, ua,1); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
        material.side = THREE.DoubleSide; const ms = new THREE.Mesh(geo, material); ms.userData.stadium = true; group.add(ms); return ms; };
      if (onRoof){ // a backing plate the length of the name, following the roof front
        const pad = 1.5/stretch;
        for (let q=0;q<N;q++){ const sa = c0 - span/2 - pad + (span + 2*pad)*q/N, sb = c0 - span/2 - pad + (span + 2*pad)*(q+1)/N, A = P(sa, -.2), B = P(sb, -.2);
          quad(buf("fascia"), [A[0], yc(sa) - h/2 - .4, A[1]], [B[0], yc(sb) - h/2 - .4, B[1]], [B[0], yRoof(sb), B[1]], [A[0], yRoof(sa), A[1]]); } }
      const mesh = strip(mat, 0);
      if (!onRoof) for (let l=1;l<=6;l++) strip(mat.edge, l*0.06); // stacked behind the face, so the letters stand off the wall
    }
  }
  if (fac.clock === "wall" && info[midI] && !DRY) wallClock(wallOpt.pieces, wAt[midI], closed, nameAt, nameHalf, wallOut); // beside the name, if there is one
}
