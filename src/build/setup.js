/* The start of build(): measuring up, clearing the scene and the checks that come before any stand is drawn. */

/* The ground's own measurements, what it has to keep clear of, a cleared scene, and the running totals and lists every later stage adds to. */
function startBuild(ALL){
  let alignTop = null; ALL.roofNeedMax = 0; let joinTop = null, matchTop = null; if (!PRE) ROOF_NEED = {}; // (joinTop: the roof heights of stands that wrap round and meet, so their roofs meet flush)
  if ((S.roofAlign || joinedRoofGroups() || roofMatched()) && !PRE){ PRE = true; ROOF_NEED = {}; const d0 = DRY; DRY = true; try { const r = build().roofNeedMax; if (S.roofAlign) alignTop = r; else joinTop = joinedRoofTops(ROOF_NEED); matchTop = Object.assign({}, ROOF_NEED); } finally { DRY = d0; PRE = false; } }
  const F = field(), L = S.limits, lay = layoutOf(), shape = F.pitch ? "curved" : S.cornerShape || "curved", groundRoof = !!(S.groundRoof && S.groundRoof.on);
  focusY = F.focusY || 0;
  focusIn = S.focusIn != null ? Math.max(0, Math.min(S.focusIn, maxFocusIn(F))) : defaultFocusIn(F);
  const floorRows = F.custom ? Math.max(0, Math.round(S.custom.floor || 0)) : 0;
  const floorStart = 1.2, floorT = 0.85;
  const floorNeed = floorRows ? floorStart + floorRows*floorT + 0.9 : 1;
  const hard = hardStop(), set = Math.max(S.setback, floorNeed, hard);
  const standSet = cfg => Math.max(floorNeed, hard, cfg && cfg.dist != null ? cfg.dist : S.setback);
  const radius = F.pitch ? F.r : (F.custom || F.noStands) ? (F.r > 0 ? F.r : S.corner) : S.corner; // a shaped field sets its own curve
  const own = k => (F.pitch || lay === "bowl" || lay === "ring" ? null : S.corners[k]) || {}, shapeOf = k => own(k).shape || shape, radOf = k => F.pitch || ((F.custom || F.noStands) && F.r > 0) || !(own(k).r >= 0) ? radius : own(k).r, shapes = GROUP_KEY.map(shapeOf); // each corner can have its own shape and curve, or follow the rest (always, in a layout with no Corners tab to set them in)
  const poly = S.plot.on && S.plot.pts ? S.plot.pts : null;
  const site = (Array.isArray(S.site) ? S.site : []).filter(f => SITE_KINDS[f.kind] && f.length > 0 && f.width > 0);
  /* Stands keep a metre clear of roads, water and buildings, except a road a stand is built over (like Villa Park's
     Trinity Road): that one runs under the stand through an opening at least 5 m high. */
  const overRoad = f => f.kind === "road" && f.over, CLEAR = 5;
  const obstacles = site.filter(f => !overRoad(f)).map(f => ({f, poly:featurePoly(f, 1)})), overRoads = site.filter(overRoad).map(f => featurePoly(f, .5));
  const roadCut = {}; // seats each stand gives up to keep the opening clear
  const roomAt = (o2, v2, d0) => { let dm = poly ? exitDist(poly, o2, v2, d0) : Infinity; for (const ob of obstacles) dm = Math.min(dm, enterDist(ob.poly, o2, v2, d0)); return dm; };
  SHEETS = {};
  if (!DRY){
    scene.remove(group);
    const shared = new Set(Object.values(M)); // free what this build made, but keep the shared materials and cached textures
    group.traverse(o => { if (o.geometry && !o.geometry.keep) o.geometry.dispose(); for (const m of [].concat(o.material || [])){ if (m.map && m.map.dispose && !m.map.keep) m.map.dispose(); if (!m.keep && !shared.has(m)) m.dispose(); } });
    sweepMats(); CLOCK_FACES.length = 0;
    group = new THREE.Group(); scene.add(group);
  }
  const Bf = {}; const buf = k => (Bf[k] = Bf[k] || []); TRUSS_RUNS.length = 0;
  const issues = [], byType = {seated:0,exec:0,rail:0,bench:0,terrace:0}, parts = [], standInfo = {}, handles = [];
  /* Every check result has a category (geometry note, viewing issue, rule break), a key so a fix can test it worked, and an optional fix. */
  const issue = (text, key, cat, extra) => issues.push(Object.assign({text, key, cat}, extra || {}));
  const outline = []; ALL.outerTop = 0;
  ALL.wheelchair = 0; ALL.total=0; ALL.minC=Infinity; ALL.maxH=0; ALL.far=0; ALL.farRef=null; ALL.slowest=0; ALL.slowestEm=0; ALL.curRef = null;
  const bounds = [-(F.W/2+set), F.W/2+set, -(F.H/2+set), F.H/2+set];
  const focus = [0,0];
  const farFrom = (x,z,y) => {
    let tx = focus[0], tz = focus[1];
    if (F.flag){ tx = -Math.sign(x||1)*F.flag[0]; tz = -Math.sign(z||1)*F.flag[1]; }
    const dd = Math.hypot(x-tx, z-tz, y - focusY);
    if (dd > ALL.far){ ALL.far = dd; ALL.farRef = ALL.curRef; }
  };
  const grow = (x,z) => { outline.push([x,z]); bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.max(bounds[1], x); bounds[2] = Math.min(bounds[2], z); bounds[3] = Math.max(bounds[3], z); };
  const regions = [], roofQuads = [], allRecs = [], anchors = [], boardGaps = [], viewPosts = [], viewWalls = []; // viewPosts and viewWalls: what can get in a fan's way
  Object.assign(ALL, {alignTop, joinTop, matchTop, F, L, lay, shape, groundRoof, floorRows, floorStart, floorT, set, standSet, shapeOf, radOf, shapes, poly, site, CLEAR, obstacles, overRoads, roadCut, roomAt, Bf,
    buf, issues, byType, parts, standInfo, handles, issue, outline, bounds, farFrom, grow, regions, roofQuads, allRecs, anchors, boardGaps, viewPosts, viewWalls});
}

/* Checks that don't depend on any one stand: the floor fits the plot, and each kind of seating in use meets the rules. Also the notes kept on steep tiers and rows left off. */
function checkRules(ALL){
  const {F, L, lay, floorRows, set, poly, issue} = ALL;
  if (poly){
    const hx = F.W/2+set, hz = F.H/2+set;
    if (![[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]].every(p => inPoly(p, poly)))
      issue("The playing area doesn't fit inside the plot.", "site:floor", "geo", {fix:{label:"Fit the plot round it", run:() => { plotShape("snug", true); return true; }}});
  }

  // seating types in use, then type-wide checks
  const used = new Set();
  const addUsed = arr => arr.forEach(x => used.add(x.type));
  if (lay !== "stands"){ addUsed(S.bowl.tiers); if (S.bowl.varyRows) for (const s2 of SIDES) if (!bowlGone(s2)) addUsed(bowlSideTiers(s2)); }
  if (lay === "ring") ringOf().stands.forEach(r => addUsed(r.tiers));
  else if (lay !== "bowl"){ SIDES.forEach(s => addUsed(S.stands[s].tiers)); if (CORNERS.some(c => cornerPlan(c).stand)) addUsed(S.cornerCustom); }
  if (floorRows) used.add("seated");
  const typeBad = {};
  for (const ty of used){
    const z = S.types[ty], nm = TYPES[ty].label;
    if (TYPES[ty].seat){
      if (z.row < L.minRow - 1e-9){ typeBad[ty]=1; issue(`${nm}: rows are ${z.row.toFixed(2)} m deep, under the ${L.minRow.toFixed(2)} m minimum.`, `type:${ty}:row`, "rules",
        {fix:{label:`Make rows ${L.minRow.toFixed(2)} m deep`, run:() => { S.types[ty].row = L.minRow; return true; }}}); }
      if (z.width < L.minWidth - 1e-9){ typeBad[ty]=1; issue(`${nm}: ${z.width.toFixed(2)} m per person is narrower than the ${L.minWidth.toFixed(2)} m minimum.`, `type:${ty}:width`, "rules",
        {fix:{label:`Widen to ${L.minWidth.toFixed(2)} m`, run:() => { S.types[ty].width = L.minWidth; return true; }}}); }
    } else {
      if (z.density > L.maxDensity + 1e-9){ typeBad[ty]=1; issue(`Terraces: ${z.density.toFixed(1)} people per m² is above the ${L.maxDensity.toFixed(1)} limit.`, "type:terrace:density", "rules",
        {fix:{label:`Cap at ${L.maxDensity.toFixed(1)} per m²`, run:() => { S.types.terrace.density = L.maxDensity; return true; }}}); }
      const gap = S.design.barrierEvery * z.row;
      if (gap > L.barrierGap + 1e-9){ typeBad[ty]=1; const every = Math.max(2, Math.floor(L.barrierGap / z.row + 1e-9));
        issue(`Terraces: crush barriers are ${gap.toFixed(1)} m apart, more than the ${L.barrierGap.toFixed(1)} m allowed.`, "type:terrace:barrier", "rules",
        {fix:{label:`Put a barrier every ${every} steps`, run:() => { S.design.barrierEvery = every; return true; }}}); }
    }
  }
  if ([...used].some(ty => TYPES[ty].seat)){
    if (S.design.gangEvery > L.maxBetween) issue(`Gangways: ${S.design.gangEvery} seats between gangways is more than the ${L.maxBetween} allowed.`, "gang:every", "rules",
      {fix:{label:`Add gangways every ${L.maxBetween} seats`, run:() => { S.design.gangEvery = L.maxBetween; return true; }}});
    const oneEnd = L.maxOneEnd == null ? 14 : L.maxOneEnd;
    if (gangEndOf() > oneEnd) issue(`Gangways: rows with a gangway at one end only run to ${gangEndOf()} seats. With a gangway at only one end, a row should stop at ${oneEnd}.`, "gang:end", "rules",
      {fix:{label:`Keep end blocks to ${oneEnd} seats`, run:() => { S.design.gangEnd = oneEnd; return true; }}});
    if (S.design.gangWidth < L.minGang - 1e-9) issue(`Gangways: ${S.design.gangWidth.toFixed(2)} m wide is under the ${L.minGang.toFixed(2)} m minimum.`, "gang:width", "rules",
      {fix:{label:`Widen gangways to ${L.minGang.toFixed(2)} m`, run:() => { S.design.gangWidth = L.minGang; return true; }}});
  }
  const rakeLimit = ty => ty === "terrace" ? L.terraceRake : L.seatRake;
  const steepInfo = {};
  /* Rows a hard plot boundary (or the surroundings) leaves off, by stand and tier: the most rows that fit anywhere along it
     against the most asked for, so the editor can say why adding rows isn't adding seats. */
  const cutInfo = {};
  const noteCut = (key, from, want, got) => { for (let k = from; k < want.length; k++){ if (want[k].ghost) continue;
    const list = cutInfo[key] = cutInfo[key] || [], c = list[k - from] = list[k - from] || {fit:0, want:0};
    c.fit = Math.max(c.fit, Math.floor(got[k].rows + 1e-6)); c.want = Math.max(c.want, Math.floor(want[k].rows + 1e-6)); } };
  const noteSteep = (key, k, v) => { steepInfo[key] = steepInfo[key] || []; steepInfo[key][k] = Math.max(steepInfo[key][k] || 0, v); };
  Object.assign(ALL, {typeBad, rakeLimit, steepInfo, cutInfo, noteCut, noteSteep});
}
