/* ================= big roof trusses =================
   The trusses that carry a stand's own roof: the goalpost truss along its front edge, and the big one along the top of it,
   as at Old Trafford, which can stand on posts at its ends, run on past the back of the ground to legs there, or be a great
   arch, as at Stadium Australia. Real ones are dead straight from above, whatever the stand under them does, so each is laid
   out along a straight line through the middle of its stand, and carries on over any curve until it's clear of the seats. A
   whole bowl gets one along each side, crossing over at the corners. Each stand notes what it wants as it's built (TRUSSES);
   they're drawn once the whole ground is up, so they clear every other stand too. They're plain steel, with no effect on capacity. */
const TRUSSES = [];
const trussEndsOf = rf => rf.trussEnds || (rf.trussArch ? "arch" : "posts"); // designs saved before the choice had just the arch switch
/* A straight box truss from p to q (on the plan) with its underside at y (or, bowed, at y(s), s along it): four chords, uprights, and zigzag bracing on every face. */
function boxTruss(sb, p, q, y0, D, half){
  const bow = typeof y0 === "function", y = bow ? y0 : () => y0;
  const dx = q[0]-p[0], dz = q[1]-p[1], L = Math.hypot(dx, dz); if (L < 1) return; const t = [dx/L, dz/L], n = Math.max(1, Math.round(L/(D*1.05)));
  const at = (s, up, side) => [p[0] + t[0]*s - t[1]*side*half, y(s) + up, p[1] + t[1]*s + t[0]*side*half];
  for (const up of [0, D]) for (const sd of [-1, 1]) for (let k=0, N=bow ? n : 1;k<N;k++) bar(sb, at(L*k/N, up, sd), at(L*(k+1)/N, up, sd), D*.11);
  for (let k=0;k<=n;k++){ const s = L*k/n, e = L*(k+1)/n; for (const sd of [-1, 1]) bar(sb, at(s, 0, sd), at(s, D, sd), D*.05); for (const up of [0, D]) bar(sb, at(s, up, -1), at(s, up, 1), D*.05);
    if (k < n){ for (const sd of [-1, 1]) bar(sb, at(s, k % 2 ? D : 0, sd), at(e, k % 2 ? 0 : D, sd), D*.06); for (const up of [0, D]) bar(sb, at(s, up, k % 2 ? 1 : -1), at(e, up, k % 2 ? -1 : 1), D*.035); } }
}
/* What a truss stands on: a pair of steel legs braced together, one under each face, from the ground up to y. */
function trussLegs(buf, c, t, half, y, w){
  const sb = buf("steel"), q = s => [c[0] - t[1]*half*s, c[1] + t[0]*half*s], n = Math.max(1, Math.round(y/(half*2.6)));
  for (const s of [-1, 1]){ const g = q(s); post(sb, g[0], g[1], 0, y, w); post(buf("concrete"), g[0], g[1], 0, .8, w*2); }
  for (let k=0;k<n;k++) for (const s of [-1, 1]){ const a = q(s), b = q(-s); bar(sb, [a[0], y*k/n + .8, a[1]], [b[0], y*(k+1)/n, b[1]], w*.22); }
}
/* A great arch: one smooth curve from foot to foot (S either side of the middle c, along t), h high: a lattice of four tubes,
   deep at the crown and drawing in to a point at concrete feet, with hangers down to the roof under it (roofAt). */
function trussArch(buf, c, t, S, h, roofAt){
  const sb = buf("steel"), N = Math.max(16, Math.round(S/3.2)), nm = [-t[1], t[0]], Y = u => h*(1 - u*u), R = [];
  for (let k=0;k<=N;k++){ const u = -1 + 2*k/N, dy = -2*h*u/S, l = Math.hypot(1, dy), g = Math.sqrt(Math.max(0, 1 - u*u)), half = .35 + 1.9*g, D = .6 + 4.6*g, x = u*S, y = Y(u) + .8;
    R.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([sd, up]) => { const off = up*D/2, s = x - dy/l*off; return [c[0] + t[0]*s + nm[0]*sd*half, Math.max(.2, y + off/l), c[1] + t[1]*s + nm[1]*sd*half]; })); }
  for (let k=0;k<=N;k++) for (let j=0;j<4;j++){ if (k > 1 && k < N - 1) bar(sb, R[k][j], R[k][(j+1)%4], .22); if (k === N) continue; bar(sb, R[k][j], R[k+1][j], .5); if (k > 0 && k < N - 1) bar(sb, R[k][(j + k) % 2 ? j : (j+1)%4], R[k+1][(j + k) % 2 ? (j+1)%4 : j], .24); }
  for (let k=2;k<N-1;k++){ const u = -1 + 2*k/N, p = [c[0] + t[0]*u*S, c[1] + t[1]*u*S], r = roofAt(p); if (r != null) for (const j of [0, 1]) if (R[k][j][1] - r > 1) bar(sb, R[k][j], [R[k][j][0], r, R[k][j][2]], .1); }
  for (const s of [-1, 1]) post(buf("concrete"), c[0] + t[0]*s*S, c[1] + t[1]*s*S, 0, 2.6, 5);
}
/* Draws every truss noted. anchors: every stand built, to know where their roofs and seats are; returns the highest point reached. */
function drawTrusses(ALL){
  const {outline, buf, bounds, anchors, viewPosts} = ALL, runs = TRUSSES.splice(0); if (!runs.length) return 0;
  const hull = hull2(outline), A = S.arch || {}, skin = A.skin && A.skin !== "none", H = Math.max(8, ALL.outerTop), clear = skin ? (A.skinShape === "round" ? 5 : 1.5) + H*.06 + 3 : 4; // past the outer skin, if there is one
  const grow = (x, z) => { bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.max(bounds[1], x); bounds[2] = Math.min(bounds[2], z); bounds[3] = Math.max(bounds[3], z); };
  // the ground's stands and roofs, slice by slice, as flat shapes with how high they are, to look up what's under any point
  const cells = []; for (const g of anchors) for (let i=0;i<g.m;i++){ const j = g.closed ? (i+1)%g.m : i+1, x = g.info[i], x2 = j < g.m && g.info[j]; if (!x || !x2) continue; const R = g.RR && g.RR[i], R2 = g.RR && g.RR[j];
    const quadOf = (a, b, c, d) => { const P = [g.pt(i, a), g.pt(j, b), g.pt(j, d), g.pt(i, c)], xs = P.map(p => p[0]), zs = P.map(p => p[1]); return {P, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)}; };
    cells.push(Object.assign(quadOf(x.front - 1, x2.front - 1, x.back + 1.5, x2.back + 1.5), {g, y:() => x.top})); if (R && R2) cells.push(Object.assign(quadOf(R.inner, R2.inner, R.outer, R2.outer), {g, roof:true, y:q => { const a = g.pt(i, R.inner), b = g.pt(i, R.outer), d = [b[0]-a[0], b[1]-a[1]]; return R.y(Math.max(0, Math.min(1, ((q[0]-a[0])*d[0] + (q[1]-a[1])*d[1])/(d[0]*d[0] + d[1]*d[1] || 1)))); }})); }
  const under = (q, want) => cells.filter(c => q[0] >= c.x0 && q[0] <= c.x1 && q[1] >= c.z0 && q[1] <= c.z1 && want(c) && inPoly(q, c.P));
  let top = 0;
  for (const {RR, pt, v, closed, midI, kind, key} of runs){
    const m = RR.length, U = v.map(w => { const l = Math.hypot(w[0], w[1]) || 1; return [w[0]/l, w[1]/l]; }), front = kind === "front", D = front ? 3.2 : 5.5, half = front ? .9 : 1.7;
    const live = RR.map((r, i) => r ? i : -1).filter(i => i >= 0); if (!live.length) continue;
    // the middle of each side it runs along: just the stand's own, or a bowl's four (two, for arches)
    const mids = closed ? (kind === "arch" ? ["N", "S"] : SIDES).map(s => { const o = SIDE_OUT[s]; return live.reduce((b, i) => { const p = pt(i, RR[i].inner), k = Math.round((U[i][0]*o[0] + U[i][1]*o[1])*200) - Math.abs(p[0]*o[1] - p[1]*o[0])/1e3; return k > b[1] ? [i, k] : b; }, [live[0], -1e9])[0]; }) : [RR[midI] ? midI : live[live.length >> 1]];
    for (const i of mids){ const R = RR[i], n = U[i], t = [-n[1], n[0]], c = pt(i, front ? R.inner + .8 : lerp(R.inner, R.outer, kind === "arch" ? .15 : .38)), P = s => [c[0] + t[0]*s, c[1] + t[1]*s];
      const mine = q => under(q, x => x.roof && x.g.RR === RR), roofAt = q => { const y = mine(q).map(x => x.y(q)); return y.length ? Math.max(...y) : null; };
      // how far its own roof runs along that line each way, then on until its ends are clear of every stand
      const reach = d => { let far = 0; for (let s=0;s<260;s+=2) if (mine(P(d*s)).length) far = s; for (let s=far+2; s>far; s-=.2) if (mine(P(d*s)).length) return s; return far; };
      const free = (d, s) => { const end = s + 200; while (s < end && (under(P(d*s), x => !x.roof).length || under([P(d*s)[0] - t[1]*half*1.5, P(d*s)[1] + t[0]*half*1.5], x => !x.roof).length || under([P(d*s)[0] + t[1]*half*1.5, P(d*s)[1] - t[0]*half*1.5], x => !x.roof).length)) s += 1.5; return s; };
      const past = (d, s) => { const q = P(d*s); return s + (inPoly(q, hull) ? Math.max(0, exitDist(hull, q, [t[0]*d, t[1]*d], 0)) : 0) + clear; };
      const own = [-1, 1].map(d => reach(d)), ends = own.map((s, k) => { const d = k*2 - 1; return front ? s + 1.6 : kind === "legs" || skin ? past(d, s) : free(d, s + 2.5); }); // (a goalpost truss stops at the ends of its own roof)
      const over = s => Math.max(0, ...under(P(s), () => true).map(x => x.y(P(s))));
      if (kind === "arch"){ const mid = (own[1] - own[0])/2, w = (own[0] + own[1])/2, cc = P(mid), far = Math.max(past(1, own[1]) - mid, past(-1, own[0]) + mid), tops = []; for (let s=-far;s<=far;s+=4) tops.push([s, Math.max(over(mid + s), skin && Math.abs(s) < far - 3 && Math.abs(s) > w ? H : 0)]);
        let h = Math.max(...tops.map(q => q[1])) + Math.max(13, Math.min(32, w*.36)), Sf = far; while (tops.some(([s, y]) => y && h*(1 - s*s/(Sf*Sf)) < y + 3.4) && Sf < far + 90) Sf += 2;
        trussArch(buf, cc, t, Sf, h, roofAt); for (const s of [-1, 1]) grow(cc[0] + t[0]*s*Sf, cc[1] + t[1]*s*Sf); top = Math.max(top, h + 3.4); continue; }
      let y = 0; for (let s=-ends[0];s<=ends[1];s+=2.5) y = Math.max(y, front ? roofAt(P(s)) || 0 : over(s)); y += front ? 0 : .35; const sb = buf("steel");
      /* Along the front of a roof that dips towards its ends, a level truss would hang in the air over them, so it's bowed: one smooth curve that just clears the roof. */
      const mid = (ends[1] - ends[0])/2, S2 = (ends[0] + ends[1])/2, low = []; if (front) for (let s=-own[0];s<=own[1];s+=2){ const r = roofAt(P(s)); if (r != null) low.push([(s - mid)/S2, r]); }
      let e = low.length ? Math.min(...low.map(q => q[1])) : y; const crown = y + Math.min(3, (y - e)*.3); while (e < y && low.some(([u, r]) => crown - (crown - e)*u*u < r)) e += .25; const bow = y - e > 1.5, Y = s => bow ? crown - (crown - e)*((s - mid)/S2)**2 : y;
      boxTruss(sb, P(-ends[0]), P(ends[1]), bow ? s => Y(s - ends[0]) : y, D, half); top = Math.max(top, Y(mid) + D + .5);
      for (let s = -own[0] + 3; s < own[1]; s += 6){ const q = P(s), r = roofAt(q), y = Y(s); if (r != null && y - r > .5 && y - r < 9) for (const z of [-half, half]) bar(sb, [q[0] - t[1]*z, y, q[1] + t[0]*z], [q[0] - t[1]*z, r - .2, q[1] + t[0]*z], .2); } // struts down to the roof it holds up
      ends.forEach((s, k) => { const q = P(s*(k*2 - 1)), y = Y(s*(k*2 - 1)); trussLegs(buf, q, t, half, y + D, front ? .8 : 1.3); grow(q[0], q[1]); if (front) for (const z of [-half, half]) viewPosts.push({x:q[0] - t[1]*z, z:q[1] + t[0]*z, r:.4, y0:0, y1:y + D, cause:"pillar"}); }); } }
  return top;
}
