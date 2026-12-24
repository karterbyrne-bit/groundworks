/* Adding up: capacity, cover and views, and the checks on the ground as a whole. */

/* The totals: cover, the furthest view, wheelchair spaces, the away end, and the result everything else reads. Also where the screens go. */
function addUp(ALL){
  const {F, L, set, buf, issues, byType, issue, outline, bounds, roofQuads, allRecs, anchors} = ALL;
  { const seen = new Set(), uniq = issues.filter(x => !seen.has(x.key) && seen.add(x.key)); issues.length = 0; issues.push(...uniq); } // a bowl in several pieces raises each of its checks once
  let covered = 0;
  if (roofQuads.includes("all")) covered = allRecs.reduce((a,r) => a + r.seats, 0);
  else for (const r of allRecs){ if (roofQuads.some(q => q !== "all" && inPoly([r.x, r.z], q))) covered += r.seats; }
  const farName = F.flag ? "far corner" : "centre";
  if (ALL.far > L.maxView){
    const fr = ALL.farRef && ALL.farRef.ref, ck = ALL.farRef && ALL.farRef.ck, rowsDown = []; if (fr) for (let x = Math.round(rowsOf(fr)) - 1; x >= 2; x--) rowsDown.push(x);
    const fixes = [];
    if (fr) fixes.push({label:"Trim its back rows", run:() => searchFix(v2 => setRows(fr, v2), rowsDown, "far")});
    if (ck) fixes.push({label:"Leave that corner open", run:() => { S.corners[ck].mode = "open"; return !dryIssues().some(i => i.key === "far"); }});
    /* Taking one stand back can leave another as the furthest, so keep trimming whichever seats are now furthest until it clears. */
    const fixFar = () => { const snap = JSON.stringify(S);
      for (let n=0;n<30;n++){ const r = dryRun(); if (!r.issues.some(i => i.key === "far")) return true; const f2 = r.farRef; if (!f2) break;
        if (f2.ref){ const now = Math.round(rowsOf(f2.ref)); if (now <= 2) break; setRows(f2.ref, Math.max(2, now - Math.max(1, Math.round(now*0.12)))); }
        else if (f2.ck) S.corners[f2.ck].mode = "open";
        else break; }
      if (!dryIssues().some(i => i.key === "far")) return true; putBack(snap); return false; };
    const farFixes = (fixes.length ? fixes : [{label:"Trim the furthest seats", run:() => false}]).map(f => Object.assign({}, f, {run:() => { const snap = JSON.stringify(S); if (f.run() || fixFar()) return true; putBack(snap); return false; }}));
    issue(`The furthest fan${ALL.farRef ? " (back of the " + ALL.farRef.name.toLowerCase() + ")" : ""} is ${Math.round(ALL.far)} m from the ${farName}. The limit is ${L.maxView} m.`, "far", "view",
      {fix: farFixes[0], alts: farFixes.slice(1)});
  }
  drawTrussRuns(outline, buf, bounds, ALL.outerTop); const sext = [Math.max(-bounds[0], bounds[1]), Math.max(-bounds[2], bounds[3])];
  { const AC = accessOf(), need = wheelchairNeed(ALL.total); // enough wheelchair spaces for a ground this size
    if (AC.on && ALL.total > 500 && ALL.wheelchair < need) issue(`Wheelchair spaces: ${ALL.wheelchair}, but guidance asks for about ${need} at a ground holding ${fmt(ALL.total)}.`, "access:spaces", "rules",
      {fix:{label:"Add more wheelchair platforms", run:() => { const at0 = accessOf().at, sizes = [[2,9],[3,9],[4,9],[4,12],[6,12],[6,15],[8,12],[6,18],[8,15],[6,24],[10,15],[8,20],[8,24],[12,18],[12,24]];
        return searchFix(([per, length, at]) => { S.access = Object.assign(accessOf(), {per, length, at}); }, sizes.map(x => x.concat(at0)).concat(at0 === "spread" ? [] : sizes.map(x => x.concat("spread"))), "access:spaces"); }}}); }
  const awayAlloc = allocateAway(allRecs);
  { const A = awayOf(), HE = homeEndOf();
    if (A.on && !awayAlloc.seats && ALL.total) issue("The away end is set on a stand with no seats.", "away:none", "geo", {fix:{label:"Put the away fans in the west end", run:() => { S.away = Object.assign(awayOf(), {at:"W"}); return true; }}});
    if (A.on && HE.at && HE.at === A.at) issue("The away fans are in the home end. Move one of them.", "away:home", "geo"); }
  const result = {issues, total:ALL.total, wheelchair:ALL.wheelchair, awayAlloc, maxH:ALL.maxH, bounds, covered, minC:ALL.minC, slowest:ALL.slowest, slowestEm:ALL.slowestEm, far:ALL.far, farRef:ALL.farRef, restricted:0, obstructed:null, byType, roofNeedMax:ALL.roofNeedMax};
  result.bowlSides = isHybrid() ? bowlSeatsBySide(allRecs, F, set, result.bowlKinds = {}) : null; // the lower bowl's seats side by side, for the results
  const screenPlans = planScreens(F, anchors, ALL.closedAt, ALL.outerTop, set, issue);
  Object.assign(ALL, {farName, sext, result, screenPlans});
}

/* Where the pitchside boards go, if they fit. */
function planBoards(ALL){
  const {F, floorRows, set} = ALL;
  // pitchside advertising boards
  /* Any rectangular playing area gets them (football, rugby, wrestleball, a plain floor): by default 5 m behind the
     goal lines and 4 m back from the touchlines, as at most grounds, but never closer than a metre to the front of the
     stands. With seats on the floor they go just inside the front row. */
  const FP = pitchOf(F), boardsFit = S.sport === "football" || S.sport === "rugby" || (F.custom && !(FP.r > 0) && ["wrestleball","plain"].includes(S.custom.kind));
  const BS = boardSetOf(), roomX = set + (F.W - FP.W)/2 - 1, roomZ = set + (F.H - FP.H)/2 - 1 - (S.sport === "football" ? .5 : 0);
  const offX = floorRows ? .6 : Math.min(BS.end, roomX), offZ = floorRows ? .6 : Math.min(BS.side, roomZ), bH = BS.height;
  const boardsOn = S.boards && boardsFit && offX >= .5 && offZ >= .5;
  Object.assign(ALL, {FP, offX, offZ, bH, boardsOn});
}

/* Seats with something in the way of their view. */
function checkViews(ALL){
  const {F, set, standInfo, issue, outline, allRecs, anchors, viewPosts, viewWalls, sext, result, screenPlans, FP, offX, offZ, bH, boardsOn} = ALL;
  /* ---------- obstructed views ---------- */
  { const A = S.arch || {}, H = Math.max(8, ALL.outerTop), fm = floodMode();
    if (fm === "masts" || fm === "pylons"){
      for (const [x, z, , , mh] of floodMastSpots(F, sext, outline, ALL.outerTop, anchors)) viewPosts.push({x, z, r: fm === "pylons" ? 4 : 1, y0:0, y1:mh + 4, cause:"mast"}); }
    for (const sp of archSpans(A, F, set, sext, H, standInfo)) for (const u of [.02, .98]){ const c = sp.C(u), c2 = sp.C(u < .5 ? .07 : .93); viewPosts.push({x:c.x, z:c.z, r:sp.r0*1.5, y0:0, y1:c2.y, cause:"arch"}); }
    for (const p of screenPlans) if (p.kind === "board"){ const px = -p.n[1]*p.w/2, pz = p.n[0]*p.w/2; viewWalls.push({a:[p.x - px, p.z - pz], b:[p.x + px, p.z + pz], y0:p.y - p.h/2, y1:p.y + p.h/2, cause:"screen"}); }
    const OV = obstructedViews(allRecs, F, viewPosts, viewWalls, boardsOn ? {hx: FP.W/2 + offX, hz: FP.H/2 + offZ, h: bH} : null);
    result.restricted = OV.slight + OV.bad; result.obstructed = OV;
    for (const st of Object.values(OV.stands)){ const name = st.name, seats = (standInfo[st.key] || {}).seats || 0; if (!seats || st.seats < .05*seats) continue;
      const cause = Object.keys(st.causes).sort((a, b) => st.causes[b] - st.causes[a])[0], fix = viewFix(st.key, cause);
      issue(`${fmt(st.seats)} seats in the ${name.toLowerCase()} (${Math.round(100*st.seats/seats)}%) have a restricted view, mostly ${VIEW_CAUSES[cause]}${st.bad ? `; ${fmt(st.bad)} of them badly` : ""}.`, `obstructed:${st.key}`, "view", {tab:st.key, fix, card:cause, who:name, seats:st.seats, badly:st.bad}); } }
}
