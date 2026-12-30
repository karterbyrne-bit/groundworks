/* The end of build(): turning it all into 3D, with the floor, crowd, surroundings and lights. */

/* Turns everything gathered so far into 3D: boards, props, roof sheets and the stands themselves. */
function drawParts(ALL){
  const {F, Bf, buf, allRecs, boardGaps, result, FP, offX, offZ, bH, boardsOn} = ALL;
  if (S.showObstructed) drawObstructed(allRecs, buf);

  if (boardsOn){
    const hx = FP.W/2 + offX, hz = FP.H/2 + offZ, dp = .3; // the boards are boxes about 30 cm deep
    const Pb = [[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]], Po = [[-hx-dp,-hz-dp],[hx+dp,-hz-dp],[hx+dp,hz+dp],[-hx-dp,hz+dp]];
    // each side runs corner to corner, with a gap where the players' tunnel comes out
    const runs = (P) => P.flatMap((a, i) => { const b = P[(i+1)%4], dx = b[0]-a[0], dz = b[1]-a[1], L = Math.hypot(dx, dz), cut = [];
      for (const g of boardGaps){ const t = ((g.x - a[0])*dx + (g.z - a[1])*dz)/(L*L), off = Math.abs((g.x - a[0])*dz - (g.z - a[1])*dx)/L;
        if (t > 0 && t < 1 && off < 6) cut.push([t - g.hw/L, t + g.hw/L]); }
      cut.sort((u, w) => u[0] - w[0]); const out = []; let t0 = 0;
      for (const [u, w] of cut){ if (u > t0) out.push([t0, u]); t0 = Math.max(t0, w); } if (t0 < 1) out.push([t0, 1]);
      return out.map(([u, w]) => [[a[0] + dx*u, a[1] + dz*u], [a[0] + dx*w, a[1] + dz*w]]); });
    for (const [a, b] of runs(Po)){ // plain backs on a frame; the adverts face the play and the TV cameras across it
      quad(buf("dark"), [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], bH + .04, b[1]], [a[0], bH + .04, a[1]]);
      const ia = [a[0] - Math.sign(a[0])*dp, a[1] - Math.sign(a[1])*dp], ib = [b[0] - Math.sign(b[0])*dp, b[1] - Math.sign(b[1])*dp]; // the top of the box
      quad(buf("dark"), [ia[0], bH + .04, ia[1]], [ib[0], bH + .04, ib[1]], [b[0], bH + .04, b[1]], [a[0], bH + .04, a[1]]); }
    adStrip(runs(Pb).map(([a, b]) => ({a:[a[0], 0.04, a[1]], b:[b[0], 0.04, b[1]], h:bH - .04, view:[0, 0]})));
  }
  addProps(group, pitchOf(F), buf);
  drawSheets();
  for (const key in Bf) if (Bf[key].length){
    const mesh = meshFrom(Bf[key], M[key], !["roof","roofGlass","glass","roofClosed","aisle","void","glassClad","obsSlight","obsBad"].includes(key));
    if (TYPES[key.split("_")[0]] || key === "floorSeat"){ mesh.userData.seat = true; mesh.userData.kind = key.split("_")[0]; }
    mesh.userData.stadium = true;
    group.add(mesh);
  }
  if (window.__gwCheck){ let bad = 0, verts = 0; for (const k in Bf){ const arr = Bf[k]; verts += arr.length/3; for (let i=0;i<arr.length;i++) if (!isFinite(arr[i])) bad++; } result.nan = bad; result.verts = verts; result.nanKeys = Object.keys(Bf).filter(k => Bf[k].some(x => !isFinite(x))); }
}

/* The floor and its markings, the crowd, the players, and the plot's edge. */
function drawFloor(ALL){
  const {F, set, poly, allRecs, sext} = ALL;
  // set up for a second sport, the floor shows its markings, big enough to reach the stands either way
  const {tex, Wt, Ht} = floorTexture(F, set);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(Wt, Ht), new THREE.MeshStandardMaterial({map:tex, roughness:1}));
  floor.rotation.x = -Math.PI/2; floor.position.y = 0.02; floor.receiveShadow = true; group.add(floor);
  if (S.crowd !== false && !DRAFT) addCrowd(allRecs, F); else CROWD = null;
  if (!DRY){ if (S.flares && S.crowd !== false && !DRAFT) addFlares(allRecs); else SPECTACLE = null; }
  if (S.players) addPlayers(pitchOf(F), S.sport);
  addTrackGuide();
  let ext = sext.slice();
  if (poly){
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    const pl = []; for (let i=1;i<poly.length-1;i++) tri(pl, [poly[0][0],-0.03,poly[0][1]], [poly[i][0],-0.03,poly[i][1]], [poly[i+1][0],-0.03,poly[i+1][1]]);
    group.add(meshFrom(pl, plazaMat, false));
    const edge = []; // (its corners and sides are dragged by the dots over the view: see plotDots)
    for (let i=0;i<poly.length;i++){
      const a = poly[i], b = poly[(i+1)%poly.length], dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx,dz) || 1, nx2 = -dz/l*0.7, nz2 = dx/l*0.7;
      quad(edge, [a[0]-nx2,0.06,a[1]-nz2], [b[0]-nx2,0.06,b[1]-nz2], [b[0]+nx2,0.06,b[1]+nz2], [a[0]+nx2,0.06,a[1]+nz2]);
      for (let s=0;s<=l;s+=6) post(edge, a[0]+dx/l*s, a[1]+dz/l*s, 0, 1.4, 0.18);
    }
    group.add(meshFrom(edge, M.site, false));
    ext = [Math.max(ext[0], ...xs.map(Math.abs)), Math.max(ext[1], ...zs.map(Math.abs))];
  }
  Object.assign(ALL, {ext});
}

/* Everything around the stands: the site, signature architecture, screens, floodlights and the streets. */
function drawAround(ALL){
  const {F, set, poly, site, standInfo, outline, bounds, anchors, sext, result, screenPlans, ext} = ALL;
  const A = S.arch || {}, B2 = {}, buf2 = k => (B2[k] = B2[k] || []);
  drawSite(site, ext);
  if (!DRY && S.halo) addHalo(anchors, buf2);
  if (!DRY && S.statues > 0) addStatues(Math.min(4, S.statues | 0), bounds, poly, buf2);
  const archTop = addArchitecture(F, A, outline, ALL.outerTop, poly, standInfo, set, sext, buf2, ext, anchors);
  result.maxH = Math.max(result.maxH, archTop);
  if (window.__gwCheck){ let bad = 0; for (const k in B2) for (const v of B2[k]) if (!isFinite(v)) bad++; group.traverse(o => { const a = o.geometry && o.geometry.attributes && o.geometry.attributes.position; if (a && a.array) for (const v of a.array) if (!isFinite(v)) bad++; }); result.archNan = bad; }
  const fm = floodMode();
  drawScreens(screenPlans, buf2, anchors);
  if (fm === "roof") roofLights(anchors, buf2, F);
  if (fm === "masts" || fm === "pylons"){
    const spots = floodMastSpots(F, sext, outline, ALL.outerTop, anchors), mh = spots[0][4];
    for (const [x, z, sx, sz] of spots){ // in the open corners, or just behind the stands (see floodMastSpots)
      if (fm === "pylons") pylon(buf2, x, z, mh);
      else { const mm = new THREE.Mesh(new THREE.CylinderGeometry(.6,1.1,mh,10), M.mast); mm.position.set(x,mh/2,z); mm.castShadow = true; group.add(mm); }
      group.add(lampHead(x, mh + 3, z));
      if (S.night){ const sp = new THREE.SpotLight(0xfff4dc, LUX.flood, 0, 0.75, 0.6, 0); sp.position.set(x, mh+2, z); sp.target.position.set(-sx*F.W*0.15, 0, -sz*F.H*0.15); group.add(sp); group.add(sp.target); }
    }
  }
  for (const key in B2) if (B2[key].length){ const mesh = meshFrom(B2[key], M[key], !["glass","roofGlass"].includes(key)); mesh.userData.stadium = true; group.add(mesh); }
  // the streets round the ground: laid out last, round everything built (signature architecture and floodlights too), with no shadows to keep it quick
  if (!DRY){ const B3 = {};
    drawNeighbourhood(poly, site, k => (B3[k] = B3[k] || []));
    for (const key in B3) if (B3[key].length){ const mesh = meshFrom(B3[key], M[key], false); mesh.receiveShadow = false; mesh.userData.stadium = true; group.add(mesh); } }
  Object.assign(ALL, {fm});
}

/* Drag handles, lights and shadows, then hands the result to the readout. */
function finishBuild(ALL){
  const {F, lay, set, poly, parts, standInfo, handles, regions, anchors, steepInfo, cutInfo, farName, sext, result, screenPlans, ext, fm} = ALL;
  // drag handles for the selected stand
  if (handles.length){ const r = Math.max(0.9, Math.max(...sext)*0.012);
    for (const h of handles){ const s2 = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M.hball); s2.position.set(h.x, h.y, h.z); s2.userData.handle = h; s2.renderOrder = 5; group.add(s2); } }
  if (S.night && (fm === "none" || ALL.closedAt)){ // arena rig or roof-mounted lights over the play
    const pl = new THREE.PointLight(0xfff4dc, LUX.arena, 0, 0); pl.position.set(0, Math.max(18, (ALL.closedAt || ALL.maxH) - 2), 0); group.add(pl);
    const pl2 = new THREE.PointLight(0xfff0d8, LUX.arenaHigh, 0, 0); pl2.position.set(0, Math.max(30, ALL.maxH + 10), 0); group.add(pl2); }
  applyMood();
  const sc = sun.shadow.camera, half = Math.max(ext[0],ext[1]) + 30;
  sc.left=-half; sc.right=half; sc.top=half; sc.bottom=-half; sc.near=10; sc.far=1400; sc.updateProjectionMatrix();
  const screenSpots = []; for (const p of screenPlans) screenSpots[p.idx] = [p.x, p.y, p.z];
  LAST = Object.assign(result, {ovalFit:ALL.ovalFit, closedAt:ALL.closedAt, focusIn, F, farName, ext, sext, parts, set, steepInfo, cutInfo, poly, lay, standInfo, handles, screenSpots,
    screenCtx:{F, anchors, closedAt:ALL.closedAt, outerTop:ALL.outerTop, set}}); // lets a new screen try its mountings without rebuilding the stadium
  LAST_REGIONS = regions;
  renderStats(); refreshOutputs(); invalidate();
}
