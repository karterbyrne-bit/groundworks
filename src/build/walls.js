/* Façade looks. Each draws onto one stretch of outside wall from a to b (points on the ground), whose top runs from ya to
   yb, facing out along n. Everything stands slightly proud of the wall so it reads from the street and from the air. */
const STREET_LEVELS = {"":"The same as the wall above", glass:"A glazed concourse under a canopy", brick:"Red brick, with arched ways in", stone:"Pale stone, under a cornice"};
const FACADE_LOOKS = {brick:"Brick, with rows of windows", timber:"Timber", deco:"Art deco ribs", decotower:"Art deco, with a stepped tower", temple:"Greek temple: columns and a pediment", arcade:"Roman arcade: rows of arches", concrete:"Concrete, with ramp towers (like the San Siro) on a big stand",
  sheet:"Metal cladding with a club-colour stripe", fins:"Metal fins over a glazed concourse", glass:"Glass and steel (like Anfield's, on a big stand)", veil:"Perforated metal over glass (like Tottenham's)", grid:"Windows all over (big diamonds on a tall stand)", pixels:"Panels fading into the club colour", boca:"Stacked blue and gold concrete, with murals (like La Bombonera)", seventies:"1970s steel frame and cladding (like Villa Park's old North Stand)",
  cookie:"Cookie cutter: slim concrete columns all the way round, like American bowls of the 1960s", exposed:"Exposed structure: raking beams, stair cores and open concourse bays", plain:"Plain wall"};
/* Real-looking wall materials: brick courses, board-marked concrete, profiled metal sheet and timber boarding, drawn as
   light patterns that the wall's own colour tints. They repeat every few metres along the wall. */
const wallTex = {};
function wallTexture(kind){
  if (wallTex[kind]) return wallTex[kind];
  const c = document.createElement("canvas"), N = 512; c.width = c.height = N; const g = c.getContext("2d");
  let seed = 7; const rnd = () => { seed = (seed*16807) % 2147483647; return seed/2147483647; };
  const shade = v => { const x = Math.round(255*Math.max(0, Math.min(1, v))); return `rgb(${x},${x},${x})`; };
  let metres = 4;
  if (kind === "brick"){ // 4 m square: 0.075 m courses of 0.225 m bricks in stretcher bond, lighter mortar
    g.fillStyle = shade(1); g.fillRect(0,0,N,N); const ch = N/53.3, bw = N/17.8;
    for (let r=0, y=0; y<N; r++, y+=ch) for (let x = (r%2) ? -bw/2 : 0; x<N; x+=bw){ g.fillStyle = shade(0.74 + rnd()*0.16); g.fillRect(x + 1, y + 1, bw - 2, ch - 2); } }
  else if (kind === "concrete"){ // 4.8 m: board-marked panels with tie holes and a little staining
    metres = 4.8; g.fillStyle = shade(0.92); g.fillRect(0,0,N,N);
    for (let i=0;i<5000;i++){ g.fillStyle = shade(0.84 + rnd()*0.14); g.fillRect(rnd()*N, rnd()*N, 2, 2); }
    g.fillStyle = shade(0.78); for (const y of [0, N/2]) g.fillRect(0, y, N, 3); for (const x of [0, N/2]) g.fillRect(x, 0, 3, N);
    g.fillStyle = shade(0.7); for (const x of [N/8, 3*N/8, 5*N/8, 7*N/8]) for (const y of [N/8, 3*N/8, 5*N/8, 7*N/8]){ g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }
  else if (kind === "cladding"){ // 2 m: profiled metal sheet with a rib every 0.25 m
    metres = 2; for (let x=0;x<N;x++){ const f = (x % (N/8))/(N/8), v = f < .15 ? 0.7 + f*1.5 : f < .3 ? 1 : 0.88 + 0.04*Math.sin(f*6); g.fillStyle = shade(v); g.fillRect(x, 0, 1, N); }
    g.fillStyle = shade(0.8); g.fillRect(0, N - 3, N, 3); }
  else if (kind === "roofMetal"){ // 4 m: profiled sheet, a rib every half metre running front to back, a lap joint at the end of each sheet
    for (let x=0;x<N;x++){ const f = (x % (N/8))/(N/8), v = f < .12 ? 0.74 + f*2 : f < .22 ? 1 : 0.9 + 0.05*Math.cos(f*6.3); g.fillStyle = shade(v); g.fillRect(x, 0, 1, N); }
    g.fillStyle = shade(0.8); g.fillRect(0, 0, N, 3); }
  else if (kind === "roofCushion"){ // 8 m: inflated diamond cushions (ETFE), as on the Allianz Arena, bright in the middle and seamed at the edges
    metres = 8; g.fillStyle = shade(0.8); g.fillRect(0,0,N,N); const r = g.createRadialGradient(N/2,N/2,N/30,N/2,N/2,N*.6); r.addColorStop(0, shade(1)); r.addColorStop(1, shade(0.84));
    g.fillStyle = r; g.beginPath(); g.moveTo(N/2,10); g.lineTo(N-10,N/2); g.lineTo(N/2,N-10); g.lineTo(10,N/2); g.closePath(); g.fill(); g.strokeStyle = shade(0.6); g.lineWidth = 8; g.stroke(); }
  else if (kind === "roofPoly"){ // 4 m: twin-wall polycarbonate, faint ribs every 25 cm and a glazing bar every 2 m
    g.fillStyle = shade(1); g.fillRect(0,0,N,N); g.fillStyle = shade(0.8); for (let x=0;x<N;x+=N/16) g.fillRect(x, 0, 3, N);
    g.fillStyle = shade(0.45); for (const x of [0, N/2]) g.fillRect(x, 0, 8, N); g.fillRect(0, 0, N, 5); }
  else if (kind === "roofGlass"){ // 4 m: glass panes 2 m by 1.33 m in a dark frame
    g.fillStyle = shade(1); g.fillRect(0,0,N,N); g.fillStyle = shade(0.35); for (const x of [0, N/2]) g.fillRect(x, 0, 5, N); for (const y of [0, N/3, 2*N/3]) g.fillRect(0, y, N, 4); }
  else if (kind === "roofTin"){ // 2 m: corrugated sheet, a ripple every 7.5 cm
    metres = 2; for (let x=0;x<N;x++){ g.fillStyle = shade(0.86 + 0.12*Math.sin(x/N*2*Math.PI*26)); g.fillRect(x, 0, 1, N); } }
  else if (kind === "panes"){ // 12 m: a wall of glass, its panes each catching the sky a little differently
    metres = 12; const q = N/8; for (let x=0;x<8;x++) for (let y=0;y<4;y++){ const v = .8 + rnd()*.2, h = 2*q, f = g.createLinearGradient(0, y*h, 0, y*h + h); f.addColorStop(0, shade(v)); f.addColorStop(1, shade(v*.8)); g.fillStyle = f; g.fillRect(x*q, y*h, q, h); }
    g.fillStyle = shade(.35); for (let x=0;x<8;x++) g.fillRect(x*q, 0, 5, N); for (let y=0;y<4;y++) g.fillRect(0, y*2*q, N, 6); }
  else if (kind === "perf"){ // 2 m: perforated metal, rows of small round holes
    metres = 2; g.fillStyle = shade(1); g.fillRect(0,0,N,N); g.fillStyle = shade(.42); for (let y=0;y<32;y++) for (let x=0;x<32;x++){ g.beginPath(); g.arc((x + (y%2)/2 + .25)*16, (y + .5)*16, 4.4, 0, 7); g.fill(); } }
  else { // timber boarding, 0.16 m boards
    metres = 3; for (let y=0, i=0; y<N; y+=N/18.75, i++){ g.fillStyle = shade(0.82 + rnd()*0.14); g.fillRect(0, y, N, N/18.75); g.fillStyle = shade(0.6); g.fillRect(0, y, N, 2); } }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1/metres, 1/metres);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.keep = true; return (wallTex[kind] = t);
}
M.glaze.map = wallTexture("panes");
const LOOK_OWN = {boca:"bocaBlue", cookie:"concrete", temple:"stone", arcade:"stone", timber:"glulam"}; // looks that bring their own colour until another is chosen
const LOOK_TEX = {veil:"perf", brick:"brick", timber:"timber", sheet:"cladding", fins:"cladding", deco:"concrete", concrete:"concrete", cookie:"concrete", grid:"concrete", exposed:"concrete", plain:"concrete"};
/* The same pattern gives the surface a little relief, so mortar joints, board marks and sheet ribs catch the light. */
const RELIEF = {brick:2.2, concrete:1.2, cladding:2.6, timber:1.6, roofMetal:1.8, roofTin:2.2, roofPoly:.6, roofGlass:.3};
function textured(key, kind){
  if (!kind) return key; const k = key + "~" + kind;
  if (!M[k]){ M[k] = M[key].clone(); M[k].map = wallTexture(kind); if (RELIEF[kind]){ M[k].bumpMap = M[k].map; M[k].bumpScale = RELIEF[kind]; }
    if (M[k].userData.weather) weather(M[k], M[k].userData.weather); }
  M_USED.add(k); return k;
}
/* Lettering for an outside wall or a roof front, in the club's own words. */
const signTex = {}, SIGN_USED = new Set();
function signMaterial(text, colour){
  const k = text + "|" + colour; SIGN_USED.add(k); if (signTex[k]) return signTex[k];
  const font = "700 150px 'Inter Display', 'Arial', sans-serif", c = document.createElement("canvas"), g = c.getContext("2d");
  g.font = font; c.width = Math.min(4096, Math.ceil(g.measureText(text).width) + 60); c.height = 180;
  g.font = font; g.fillStyle = colour; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width/2, 97);
  // kept between builds once the lettering font has loaded; until then made afresh and freed with the build
  const cache = !document.fonts || document.fonts.check(font), t = canvasTex(c); t.keep = cache;
  const m = new THREE.MeshStandardMaterial({map:t, transparent:true, alphaTest:.25, roughness:.5, emissive:new THREE.Color(colour), emissiveMap:t, emissiveIntensity:0});
  m.keep = cache; m.aspect = c.width/c.height;
  m.edge = new THREE.MeshStandardMaterial({map:t, transparent:true, alphaTest:.25, roughness:.6, color:new THREE.Color(0.45, 0.45, 0.45)}); m.edge.keep = cache; // the letters' thickness
  if (cache) signTex[k] = m;
  return m;
}
/* A name in raised letters on whatever line it's given, so it follows a curved wall or roof: P(s, d) is the point s metres along from its middle
   (towards the reader's right) and d metres out towards the reader, y(s) the height of its middle, h its height. The letters have a real thickness. With a
   board, they stand on a solid signboard with a trim round it, in the club's colour, or a dark or pale one if the letters wouldn't show on that. */
const shine = c => { const k = new THREE.Color(c), f = v => Math.pow(v, 1/2.2); return .3*f(k.r) + .59*f(k.g) + .11*f(k.b); };
function raisedName(buf, mat, colour, P, y, h, board){
  const w = h*mat.aspect, N = Math.max(8, Math.ceil(w/.6)), thick = Math.max(.12, Math.min(.45, h*.1)), at = (s, d, up) => { const p = P(s, d); return [p[0], y(s) + up, p[1]]; };
  mat.emissiveIntensity = S.night ? .9 : .3; // a little light keeps it legible in shadow
  if (board){ const l = shine(colour), club = Math.abs(shine(S.seat) - l) > .38 ? S.seat : l > .5 ? "#1b2329" : "#f1efe8", face = buf(tint("fascia", club)), trim = buf(tint("roofEdge", l > .5 ? "#e8e6df" : "#30373c")), W = w/2 + h*.25, H = h*.62, e = h*.05, D = .35;
    const slab = (b, W, H0, H1, d1) => { const n = Math.ceil(2*W/1.2); for (let q=0;q<n;q++){ const a = -W + 2*W*q/n, c = -W + 2*W*(q+1)/n; quad(b, at(a, d1, H0), at(c, d1, H0), at(c, d1, H1), at(a, d1, H1)); for (const u of [H0, H1]) quad(b, at(a, -D, u), at(c, -D, u), at(c, d1, u), at(a, d1, u)); }
      for (const s of [-W, W]) quad(b, at(s, -D, H0), at(s, d1, H0), at(s, d1, H1), at(s, -D, H1)); };
    slab(face, W, -H, H, 0); slab(trim, W + e, -H - e, -H, .08); slab(trim, W + e, H, H + e, .08); }
  const strip = (m, d) => { const pos = [], uv = []; for (let q=0;q<N;q++){ const a = at(-w/2 + w*q/N, d, 0), b = at(-w/2 + w*(q+1)/N, d, 0), u0 = q/N, u1 = (q+1)/N;
      for (const [p, u, z] of [[a,u0,0],[b,u1,0],[b,u1,1],[a,u0,0],[b,u1,1],[a,u0,1]]){ pos.push(p[0], p[1] + (z - .5)*h, p[2]); uv.push(u, z); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    m.side = THREE.DoubleSide; const ms = new THREE.Mesh(geo, m); ms.userData.stadium = true; group.add(ms); };
  strip(mat, thick + .03); for (let l=0;l<6;l++) strip(mat.edge, .03 + thick*l/6);
}
/* A stand clock's face, showing the time of day used for the lighting (3pm for a day match with no time set, quarter to
   eight for a night match). One picture per quarter of an hour, kept, and the faces in the stadium are updated when the
   time of day changes. */
const clockTex = {}, CLOCK_FACES = [];
const clockTime = () => S.night ? 19.75 : (S.hour == null ? 15 : S.hour);
function clockTexture(t){
  const k = Math.round(t*4)/4; if (clockTex[k]) return clockTex[k];
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), R = N/2;
  g.fillStyle = "#f4f1e6"; g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.fill();
  g.strokeStyle = "#1d2124"; g.lineCap = "round";
  for (let i=0;i<60;i++){ const a = i/60*Math.PI*2, big = i % 5 === 0, r0 = R*(big ? .78 : .86); g.lineWidth = big ? 7 : 2.5;
    g.beginPath(); g.moveTo(R + Math.sin(a)*r0, R - Math.cos(a)*r0); g.lineTo(R + Math.sin(a)*R*.93, R - Math.cos(a)*R*.93); g.stroke(); }
  const hand = (a, len, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(R - Math.sin(a)*len*.15, R + Math.cos(a)*len*.15); g.lineTo(R + Math.sin(a)*len, R - Math.cos(a)*len); g.stroke(); };
  hand(((k % 12) + 0)/12*Math.PI*2, R*.5, 11); hand((k % 1)*Math.PI*2, R*.75, 7);
  g.fillStyle = "#1d2124"; g.beginPath(); g.arc(R, R, 9, 0, 7); g.fill();
  const tx = canvasTex(c); tx.keep = true; return (clockTex[k] = tx);
}
function updateClocks(){ for (const m of CLOCK_FACES){ m.map = m.emissiveMap = clockTexture(clockTime()); m.emissiveIntensity = S.night ? .9 : .08; m.needsUpdate = true; } }
/* A clock face of radius r at p (on the ground plan, at height y), facing the point it looks at, on a dark surround. */
function addClock(p, y, look, r){
  const m = new THREE.MeshStandardMaterial({roughness:.5, emissive:0xffffff}); CLOCK_FACES.push(m);
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), m), back = new THREE.Mesh(new THREE.CircleGeometry(r*1.13, 40), M.dark);
  const dir = new THREE.Vector3(look[0] - p[0], 0, look[1] - p[1]).normalize();
  for (const [o, off] of [[back, 0], [face, .06]]){ o.position.set(p[0] + dir.x*off, y, p[1] + dir.z*off); o.lookAt(p[0] + dir.x*50, y, p[1] + dir.z*50); o.castShadow = true; o.userData.stadium = true; group.add(o); }
  updateClocks();
}
/* A stand clock high on the back wall, facing the street, just in front of whatever stands out from the wall there. It
   goes in the middle (mid, in metres along the wall), or beside the stand's name if there's one there: name is how far
   along the middle of the name is, and half is half its width (0 for no name). It goes on the side where the wall is
   taller. pieces: the wall piece by piece (see roadGaps); reach: how far its dressing stands out (see dressWall). */
const clockSize = top => Math.max(1.8, Math.min(4, top*0.12));
function wallClock(pieces, mid, closed, name, half, reach){
  if (!pieces.length) return; const end = pieces[pieces.length-1], lo = pieces[0].at, hi = end.at + end.w;
  const on = s => { if (closed) s = lo + (((s - lo) % (hi - lo)) + hi - lo) % (hi - lo); const p = pieces.find(q => s >= q.at - .01 && s <= q.at + q.w + .01); return p && {s, p, f:Math.max(0, Math.min(1, (s - p.at)/(p.w || 1)))}; };
  const topAt = s => { const q = on(s); return q ? lerp(q.p.y0, q.p.y1, q.f) : 0; }, r = clockSize(topAt(mid)), R = r*1.13, gap = half + R + 1.5, room = s => closed ? s : Math.max(lo + R + .5, Math.min(hi - R - .5, s));
  const away = closed ? Math.min(Math.abs(mid - name), hi - lo - Math.abs(mid - name)) : Math.abs(mid - name), low = s => Math.min(topAt(s - R*.8), topAt(s), topAt(s + R*.8));
  let s = mid; if (half && away < gap){ const [a, b] = [room(name + gap), room(name - gap)]; s = low(b) > low(a) + .3 ? b : a; }
  const q = on(s), top = s === mid ? topAt(mid) : low(s), y = top - r - 1.5; if (!q || top <= 2*r + 4) return;
  const at = d => [0, 1].map(k => lerp(q.p.a[k], q.p.b[k], q.f) + q.p.n[k]*d), d = Math.max(.4, reach(q.s, R, y - R, y + R) + .1); addClock(at(d), y, at(d + 60), r);
}
const TALL_LOOKS = new Set(["deco", "sheet", "fins", "brick", "timber", "concrete", "glass", "veil", "grid", "exposed"]), ANY_HEIGHT = new Set(["boca", "cookie", "seventies", "temple", "arcade", "decotower", "pixels"]);
/* A wall's own material a shade darker or lighter, so big panels can vary. */
function toned(key, v){
  const k = key + "^" + v; if (v === 1) return key;
  if (!M[k]){ M[k] = M[key].clone(); M[k].color.multiplyScalar(v); if (M[k].userData.weather) weather(M[k], M[k].userData.weather); }
  M_USED.add(k); return k;
}
const ACCENTS = new Set(["trim", "band", "lattice"]); // the club colour goes on dressings and stripes, never on glazing frames or steel
/* One piece of outside wall, in its look. It's laid out flat first, as metres along the wall, up, and out from it, then bent
   onto the wall's real line (see curveTo), so an arch or a cornice follows a curve however many pieces of wall it crosses.
   Where the stand gets higher or lower along its length, a tall look rises and falls with it: it's laid out as if the wall
   were its full height all along, then everything above the street level is eased down to the wall's real top. And where a road runs under
   the stand (opt.gaps), nothing hangs down across the opening, even from the piece of wall next to it. With opt.probe (a
   patch of the wall: d0 to d1 metres along the stand, y0 to y1 up) nothing is drawn: it notes in probe.out how far the
   furthest thing over that patch stands out. */
function dressWall(buf, look, wallKey, a, b, ya, yb, n, opt){
  const len = Math.hypot(b[0]-a[0], b[1]-a[1]); if (len < 0.5) return; opt = opt || {};
  const s0 = opt.along || 0, span = opt.span || len, pr = opt.probe, tall = opt.hi && (ANY_HEIGHT.has(look) || TALL_LOOKS.has(look) && opt.hi > 14 && !opt.lift);
  const apart = (d0, d1) => { const c = (d0 + d1)/2 - s0 - span/2, T = opt.total || 1e9; return Math.abs(c - Math.round(c/T)*T) - (d1 - d0 + span)/2; }; // how far this piece is from a stretch of the stand
  if (pr && apart(pr.d0, pr.d1) > 45) return; // (the widest thing one piece of wall draws reaches this far)
  const gaps = pr ? [] : (opt.gaps || []).filter(g => apart(g.d0, g.d1) < 45), Ht = opt.hi, line = curveTo(a, b, n, s0, len, opt, ya, yb), eased = tall && opt.pieces && opt.pieces.some(o => Math.min(o.y0, o.y1) < Ht - .05);
  const bits = {}; drawWall(k => bits[k] || (bits[k] = []), look, wallKey, [0, 0], [len, 0], tall ? Ht : ya, tall ? Ht : yb, [0, 1], Object.assign({}, opt, {na:null, nb:null}));
  const street = Math.max(Math.min(4.8, Ht*.4), Math.min(8, Ht*.17)), ease = (x, y) => { const T = line.top(x), B = Math.min(street, T*.4); return y <= B ? y : y >= Ht ? T + y - Ht : B + (y - B)*(T - B)/(Ht - B); };
  if (eased) for (const k in bits) for (let i=0, A=bits[k];i<A.length;i+=3) A[i+1] = ease(k[0] === "!" ? len/2 : A[i], A[i+1]);
  const near = (s, c) => { const T = opt.total || 1e9; return s - Math.round((s - c)/T)*T; }, mid = pr ? (pr.d0 + pr.d1)/2 : 0, along = p => s0 + p[0]/len*span;
  const cut = (poly, side) => { const out = []; poly.forEach((p, i) => { const q = poly[(i+1) % poly.length], u = side(p), v = side(q); if (u >= 0) out.push(p); if (u*v < 0) out.push(p.map((x, k) => lerp(x, q[k], u/(u - v)))); }); return out; }; // the part of a flat shape where side() isn't negative
  for (const k in bits){ const stiff = k[0] === "!", to = pr ? null : buf(stiff ? k.slice(1) : k), start = pr ? 0 : to.length, tris = [];
    for (let i=0, A=bits[k];i<A.length;i+=9){ if (!pr && !gaps.length){ for (let j=0;j<9;j++) tris.push(A[i+j]); continue; } let polys = [[A.slice(i, i+3), A.slice(i+3, i+6), A.slice(i+6, i+9)]];
    if (pr){ const s = p => near(along(p), mid); const sides = [p => s(p) - pr.d0, p => pr.d1 - s(p), p => p[1] - pr.y0, p => pr.y1 - p[1]];
      for (const q of polys) for (const p of sides.reduce(cut, q)) pr.out = Math.max(pr.out, stiff ? line.out(p) : p[2]); continue; }
    for (const g of gaps){ const s = p => near(along(p), (g.d0 + g.d1)/2); polys = polys.flatMap(q => { const over = cut(cut(q, p => s(p) - g.d0), p => g.d1 - s(p)); return [cut(q, p => g.d0 - s(p)), cut(q, p => s(p) - g.d1), cut(over, p => p[1] - g.y)]; }); }
    for (const q of polys) for (let j=1;j<q.length-1;j++) tris.push(...q[0], ...q[j], ...q[j+1]); }
    if (!pr) line.lay(tris, to, start, stiff); }
}
/* The wall's real line, for one piece of it (a to b, facing n). Something reaching past the piece's end carries on round the
   pieces next to it, as long as they turn gently (it goes straight on past a sharp corner, or the end of the stand).
   lay: puts flat triangles onto it, or, if stiff, straight out from this piece (a tower or a portico stands square);
   out: how far a point on something stiff stands out from the wall behind it; top: how high the wall is at a point along it. */
function curveTo(a, b, n, s0, len, opt, ya, yb){
  const L = opt.pieces || [], me = L.findIndex(p => Math.abs(p.at - s0) < 1e-6), own = {a, b, n, na:opt.na || n, nb:opt.nb || n, w:len, y0:ya, y1:yb}, touch = (p, q) => Math.hypot(p[0]-q[0], p[1]-q[1]) < .02;
  const next = (i, d) => { const j = (i + d + L.length) % L.length, p = L[i], q = L[j]; return j !== i && touch(d > 0 ? p.b : p.a, d > 0 ? q.a : q.b) && p.n[0]*q.n[0] + p.n[1]*q.n[1] > .9 ? j : -1; };
  const place = x => { let p = own; if (me >= 0){ let i = me, k = 0, j; while (x > p.w + .01 && k++ < 60 && (j = next(i, 1)) >= 0){ x -= p.w; p = L[i = j]; } while (x < -.01 && k++ < 60 && (j = next(i, -1)) >= 0){ p = L[i = j]; x += p.w; } }
    const f = x/(p.w || 1), g = Math.max(0, Math.min(1, f)); return [lerp(p.a[0], p.b[0], f), lerp(p.a[1], p.b[1], f), lerp(p.na[0], p.nb[0], g), lerp(p.na[1], p.nb[1], g), lerp(p.y0, p.y1, g)]; };
  const tx = (b[0]-a[0])/len, tz = (b[1]-a[1])/len, stiffly = p => [a[0] + tx*p[0] + n[0]*p[2], a[1] + tz*p[0] + n[1]*p[2]], hand = tx*n[1] - tz*n[0] < 0 ? -1 : 1;
  return {top: x => place(x)[4], out: p => { const q = place(p[0]), w = stiffly(p); return ((w[0]-q[0])*q[2] + (w[1]-q[1])*q[3])/(Math.hypot(q[2], q[3]) || 1); },
    lay: (T, to, start, stiff) => { const N = [], U = [];
      for (let i=0;i<T.length;i+=9){ let nx, ny, nz; if (opt.curved && !stiff){ const u = [0, 1, 2].map(k => T[i+3+k] - T[i+k]), v = [0, 1, 2].map(k => T[i+6+k] - T[i+k]); nx = u[1]*v[2] - u[2]*v[1]; ny = u[2]*v[0] - u[0]*v[2]; nz = u[0]*v[1] - u[1]*v[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        for (let k=0;k<9;k+=3){ const x = T[i+k], y = T[i+k+1], o = T[i+k+2]; if (stiff){ const w = stiffly([x, y, o]); to.push(w[0], y, w[1]); continue; }
          const q = place(x); to.push(q[0] + q[2]*o, y, q[1] + q[3]*o); if (!opt.curved) continue;
          const l = Math.hypot(q[2], q[3]) || 1, ox = q[2]/l, oz = q[3]/l; N.push(oz*hand*nx + ox*nz, ny, -ox*hand*nx + oz*nz); U.push(s0 + x + o); } }
      if (N.length) (to.curve = to.curve || []).push([start, N, U]); }};
}
/* The stretches of a stand's outside wall with a road running under them, and how high each opening is. pieces: the wall
   piece by piece, each {at: how far along it starts, w: its width, y0, y1: its height at each end, lift: how high up it starts,
   a, b: where its ends are on the ground, n: the way it faces}. */
function roadGaps(pieces){
  const out = []; for (const p of pieces){ if (!(p.lift > 0)) continue; const last = out[out.length-1]; if (last && Math.abs(last.d1 - p.at) < .01){ last.d1 = p.at + p.w; last.y = Math.max(last.y, p.lift); } else out.push({d0:p.at, d1:p.at + p.w, y:p.lift}); } return out;
}
function drawWall(buf, look, wallKey, a, b, ya, yb, n, opt){
  const len = Math.hypot(b[0]-a[0], b[1]-a[1]); if (len < 0.5) return;
  opt = opt || {}; let stiff = ""; /* "!": what's drawn next stands square, instead of following a curved wall (see curveTo) */ if (opt.end && (ANY_HEIGHT.has(look) || TALL_LOOKS.has(look) && Math.max(ya, yb) > 14)) return; // (a big stand's end walls stay plain: these looks are laid out along its back)
  const dens = opt.windows == null ? 1 : opt.windows, wsz = opt.winSize || 1, buf0 = buf;
  buf = k => buf0(stiff + (opt.accent && ACCENTS.has(k) ? tint(k, opt.accent) : k)); // trims, bands and fins in the accent colour
  const tg = [(b[0]-a[0])/len, (b[1]-a[1])/len], lo = Math.min(ya, yb);
  // over a road, nothing comes below the opening's top; and with its own street level chosen, the look starts above that
  const street = opt.street, bareBase = lo > 6 && !["fins", "glass", "exposed", "veil"].includes(look) && !ANY_HEIGHT.has(look), streetTop = bareBase && street ? (street === "glass" ? 4.75 : 5.1) : 0;
  let yl = Math.max(opt.lift || 0, streetTop);
  // (outwards is shared with the next piece of wall at each end, so ledges carry on round a curve without gaps)
  const na = opt.na || n, nb = opt.nb || n, P = (f, out) => { const g = Math.max(0, Math.min(1, f)); return [a[0] + (b[0]-a[0])*f + lerp(na[0], nb[0], g)*out, a[1] + (b[1]-a[1])*f + lerp(na[1], nb[1], g)*out]; };
  const Q = (p, y) => [p[0], y, p[1]];
  const top = f => ya + (yb - ya)*f, topOver = (f, w) => Math.min(top(f - w), top(f + w)); // topOver: the lowest the wall gets behind something w wide each way
  // a flat panel across part of the wall, standing out from it
  const panel = (key, f0, f1, y0, y1, out) => { y0 = Math.max(y0, yl); if (y1 <= y0) return; const p0 = P(f0,out), p1 = P(f1,out); quad(buf(key), Q(p0,y0), Q(p1,y0), Q(p1,y1), Q(p0,y1)); };
  // a horizontal band with a top and underside, so it casts a shadow line
  const ledge = (key, y0, y1, depth, slope) => { if (y1 <= yl) return; y0 = Math.max(y0, yl); const s0 = slope ? 0 : 0, f = g => slope ? top(g) - lo : s0;
    const a0 = P(0,0), b0 = P(1,0), a1 = P(0,depth), b1 = P(1,depth);
    quad(buf(key), Q(a1,y0+f(0)), Q(b1,y0+f(1)), Q(b1,y1+f(1)), Q(a1,y1+f(0)));
    quad(buf(key), Q(a0,y0+f(0)), Q(b0,y0+f(1)), Q(b1,y0+f(1)), Q(a1,y0+f(0)));
    quad(buf(key), Q(a0,y1+f(0)), Q(b0,y1+f(1)), Q(b1,y1+f(1)), Q(a1,y1+f(0))); };
  // a vertical strip standing out from the wall (pilaster, rib or mullion)
  const rib = (key, f, w, y0, y1, depth) => { y0 = Math.max(y0, yl); if (y1 <= y0) return; const fw = w/2/len, q0 = P(f-fw,0), q1 = P(f+fw,0), r0 = P(f-fw,depth), r1 = P(f+fw,depth);
    quad(buf(key), Q(r0,y0), Q(r1,y0), Q(r1,y1), Q(r0,y1)); quad(buf(key), Q(q0,y0), Q(r0,y0), Q(r0,y1), Q(q0,y1));
    quad(buf(key), Q(r1,y0), Q(q1,y0), Q(q1,y1), Q(r1,y1)); quad(buf(key), Q(r0,y1), Q(r1,y1), Q(q1,y1), Q(q0,y1)); };
  // a solid block standing out from the wall: front face, top, underside and both ends
  const block = (key, f0, f1, y0, y1, out0, out1) => { y0 = Math.max(y0, yl); if (y1 <= y0) return; const a0 = P(f0,out0), b0 = P(f1,out0), a1 = P(f0,out1), b1 = P(f1,out1);
    quad(buf(key), Q(a1,y0), Q(b1,y0), Q(b1,y1), Q(a1,y1)); quad(buf(key), Q(a0,y1), Q(a1,y1), Q(b1,y1), Q(b0,y1)); quad(buf(key), Q(a0,y0), Q(b0,y0), Q(b1,y0), Q(a1,y0));
    quad(buf(key), Q(a0,y0), Q(a1,y0), Q(a1,y1), Q(a0,y1)); quad(buf(key), Q(b1,y0), Q(b0,y0), Q(b0,y1), Q(b1,y1)); };
  // a slanting bar on the wall (a raking beam), from (fA, yA) to (fB, yB)
  const slant = (key, fA, yA, fB, yB, w, out) => { if (Math.min(yA, yB) < yl) return; const pa = P(fA,out), pb = P(fB,out), qa = P(fA,.05), qb = P(fB,.05);
    quad(buf(key), Q(pa,yA-w/2), Q(pb,yB-w/2), Q(pb,yB+w/2), Q(pa,yA+w/2)); quad(buf(key), Q(qa,yA+w/2), Q(pa,yA+w/2), Q(pb,yB+w/2), Q(qb,yB+w/2));
    quad(buf(key), Q(qa,yA-w/2), Q(qb,yB-w/2), Q(pb,yB-w/2), Q(pa,yA-w/2)); };
  const cells = step => Math.max(1, Math.round(len/step));
  const s0 = opt.along || 0, total = opt.total || len, span = opt.span || len, here = d => d >= s0 && d < s0 + span, at = d => (d - s0)/span; // spots along the whole stand
  const arch = (key, fc, r, y, turn, o0 = 0, pane = "window") => { const K = 4*turn, pt = (a, rr, o) => Q(P(fc + Math.cos(a)*rr/len, o + o0), y + Math.sin(a)*rr);
    for (let k=0;k<K;k++){ const a0 = Math.PI*k/4, a1 = Math.PI*(k+1)/4;
      quad(buf(key), pt(a1,r,.24), pt(a0,r,.24), pt(a0,r+.35,.24), pt(a1,r+.35,.24)); quad(buf(pane), pt(a1,0,.04), pt(a0,0,.04), pt(a0,r,.04), pt(a1,r,.04)); } };
  /* Windows set back into the wall: a deep surround in the wall's own material (so the reveals show), the dark glass
     well behind its face in a slim frame, and a sill that throws a shadow line. */
  const windows = (key, step, storey, first, w, h, sill, arched) => { if (dens <= 0) return; const nC = cells(step/dens); w *= wsz; h = Math.min(h*wsz, storey - 0.6);
    const surround = ACCENTS.has(sill) || !sill ? wallKey : sill, dr = .24, sw = .14/len;
    for (let c=0;c<nC;c++){ const fc = (c + .5)/nC, fw = w/2/len;
      for (let y = first; y + h < Math.min(top(fc), lo + 2) - 1.2; y += storey){
        if (arched) arch(surround, fc, w/2, y + h, 1); else block(surround, fc - fw - sw, fc + fw + sw, y + h, y + h + .18, 0, dr); // the head, round-arched on old brick
        block(surround, fc - fw - sw, fc - fw, y, y + h, 0, dr); block(surround, fc + fw, fc + fw + sw, y, y + h, 0, dr); // the jambs
        const fr = .05/len; panel("frame", fc - fw, fc + fw, y, y + h, .02); panel(key, fc - fw + fr, fc + fw - fr, y + .05, y + h - .05, .035); // glass in a frame
        if (w > 1.1) panel("frame", fc - .03/len, fc + .03/len, y, y + h, .05); // and a mullion down the middle of a wide one
        block(sill || "trim", fc - fw - sw*1.6, fc + fw + sw*1.6, y - .14, y, 0, dr + .1); } } };
  const gable = (w, up) => { const mid = opt.mid == null ? total/2 : opt.mid; if (total <= 40 || !here(mid)) return; stiff = "!"; const fc = at(mid), gw = w/len, yt = top(fc), gh = Math.min(w*.45, 9); // the gable, as at Villa Park or Craven Cottage
      block(wallKey, fc - gw/2, fc + gw/2, yt - 1.2, yt + gh*.5, -1, up); block(wallKey, fc - gw*.3, fc + gw*.3, yt + gh*.5, yt + gh*.8, -1, up);
      for (const [w0, y0] of [[.5, yt + gh*.5], [.3, yt + gh*.8]]) block("trim", fc - gw*w0 - .02, fc + gw*w0 + .02, y0 - .1, y0 + .2, -1.2, up + .25); // stone copings
      arch("trim", fc, Math.min(1.4, gh*.18), yt + gh*.4, 2, up); stiff = ""; };
  /* A tall stand's outside wall (over 14 m), composed at the size of a stadium rather than a house: a street level, a middle
     of big deep bays that throw real shadows, and a top. Laid out along the whole stand, each piece of wall drawing its own
     share. d: metres along the stand; H: the stand's full height; B: the top of its street level; C: where its top starts. */
  const H = opt.hi || lo, tall = ANY_HEIGHT.has(look) || TALL_LOOKS.has(look) && H > 14 && !opt.lift, big = Math.max(.6, Math.min(1.6, wsz/(dens || 1))), B = Math.max(Math.min(4.8, H*.4), Math.min(8, H*.17)), C = H*.84, mid = opt.mid == null ? total/2 : opt.mid;
  const share = (d0, d1) => { const f0 = Math.max(0, at(d0)), f1 = Math.min(1, at(d1)); return f1 > f0 ? [f0, f1] : null; };
  const box = (key, d0, d1, y0, y1, o0, o1) => { const f = share(d0, d1); if (f) block(key, f[0], f[1], y0, Math.min(y1, lo), o0, o1); };
  const flat = (key, d0, d1, y0, y1, out) => { const f = share(d0, d1); if (f) panel(key, f[0], f[1], y0, Math.min(y1, lo), out); };
  const bays = (step, fn) => { const n = Math.max(1, Math.round(total/step)), w = total/n; for (let k = Math.max(0, Math.floor(s0/w) - 1); k <= n && k*w < s0 + span + 1; k++) fn(k*w, w, k, k === n); };
  const lip = (key, y, h, out) => { if (y + h <= lo + .1) ledge(key, y, y + h, out); };
  const tone = v => toned(wallKey, v), club = opt.accent ? tint("band", opt.accent) : tint("clubPanel", S.seat), GL = dens ? "glaze" : tone(.8);
  const glazing = (y0, y1, every, out = .12) => { panel(GL, 0, 1, y0, Math.min(y1, lo), out); if (every) for (let y = y0 + every; y < Math.min(y1, lo) - 1; y += every) ledge("frame", y, y + .4, out + .25); }; // glass, with the edge of each floor behind
  /* An open deck: a shaded back wall well inside, lit from its ceiling on every floor, with a glowing kiosk every so often. */
  const deck = (y0, y1, every, out = .1) => { panel("tierUnder", 0, 1, y0, Math.min(y1, lo), out); for (let y = y0; y + 2.6 < Math.min(y1, lo); y += every){ const h = Math.min(every, y1 - y); panel("concourse", 0, 1, y + h - .75, y + h - .5, out + .04); bays(16, (d, w, k, end) => { if (!end && (k*7 + Math.round(y)) % 3) flat("concourse", d + 6, d + 9.5, y + .9, Math.min(y + 2.5, y + h - 1), out + .03); }); } };
  /* An arched opening cut into a wall that stands out D, from d0 to d1 and y0 to yt, r either side of c, its arch starting at sp: real depth, with a ring of dressed stone. */
  const archway = (key, ring, d0, d1, c, r, y0, sp, yt, D) => { box(key, d0, c - r, y0, yt, 0, D); box(key, c + r, d1, y0, yt, 0, D); if (!here(c)) return;
    const K = 10, p = (k, q, o, y) => { const a = Math.PI*k/K; return Q(P(at(c + Math.cos(a)*q), o), y == null ? sp + Math.sin(a)*q : y); }; const e = Math.min(lo, yt), t = Math.min(.5, r*.16);
    for (let k=0;k<K;k++){ quad(buf(key), p(k, r, D), p(k+1, r, D), p(k+1, r, D, e), p(k, r, D, e)); quad(buf(key), p(k, r, D), p(k+1, r, D), p(k+1, r, .1), p(k, r, .1)); quad(buf(ring), p(k, r, D + .14), p(k+1, r, D + .14), p(k+1, r + t, D + .14), p(k, r + t, D + .14)); } };
  /* A long member from (d0, y0) to (d1, y1), h deep, standing out o0 at its start and o1 at its end: a ramp, a raking strut or a wavy slat. */
  const run = (key, d0, y0, d1, y1, h, o0, o1 = o0) => { const f = share(Math.min(d0, d1), Math.max(d0, d1)); if (!f) return; const g = f.map(q => (s0 + q*span - d0)/(d1 - d0)), Y = g.map(q => Math.min(lo - h, lerp(y0, y1, q))), O = g.map(q => lerp(o0, o1, q));
    const [a0, b0] = f.map(q => P(q, .1)), a1 = P(f[0], O[0]), b1 = P(f[1], O[1]);
    quad(buf(key), Q(a1,Y[0]), Q(b1,Y[1]), Q(b1,Y[1]+h), Q(a1,Y[0]+h)); quad(buf(key), Q(a0,Y[0]+h), Q(a1,Y[0]+h), Q(b1,Y[1]+h), Q(b0,Y[1]+h)); quad(buf(key), Q(a0,Y[0]), Q(b0,Y[1]), Q(b1,Y[1]), Q(a1,Y[0])); };
  /* A round column or tower standing against the wall at d: radius r0 at y0 to r1 at y1, its middle o out from the wall. */
  const RN = 12, round = (key, d, o, y0, y1, r0, r1 = r0) => { const pt = (k, r) => { const a = Math.PI*(k/RN*1.3 - .15); return P(at(d) + Math.cos(a)*r/len, o + Math.sin(a)*r); }; 
    for (const g of opt.gaps || []) if (Math.min(d + r0, g.d1) - Math.max(d - r0, g.d0) > r0*.5) y0 = Math.max(y0, g.y); /* mostly over a road: all of it stops above the opening */ if (y1 > y0) for (let k=0;k<RN;k++){ quad(buf(key), Q(pt(k+1,r0),y0), Q(pt(k,r0),y0), Q(pt(k,r1),y1), Q(pt(k+1,r1),y1)); if (r1 > r0*.9) quad(buf(key), Q(pt(k,r1),y1), Q(P(at(d),o),y1), Q(P(at(d),o),y1), Q(pt(k+1,r1),y1)); } };
  if (tall && look === "temple"){ // a colonnade on steps, an entablature with its blocks and cornice, and a pediment over the way in
    const st = "marble", n = Math.max(2, Math.round(total/Math.max(4, Math.min(11, H*.3)))), w = total/n, r = w*.17, o = r*1.3 + .6, y0 = Math.min(2, H*.08), eB = H*.76, f0 = eB + H*.075, cor = H*.92, out = o + r + .4;
    for (let j=0;j<3;j++) box(st, 0, total, y0*j/3, y0*(j+1)/3, 0, out + 1.8 - j*.6);
    bays(w, (d, w, k, end) => { if (!end){ flat(GL, d + w*.36, d + w*.64, y0, eB*.62, .12); box("frame", d + w*.49, d + w*.51, y0, eB*.62, .1, .3); for (const s of [.33, .67]) box(st, d + w*s - .35, d + w*s + .35, y0, eB*.62, 0, .4); box(st, d + w*.32, d + w*.68, eB*.62, eB*.62 + .6, 0, .5); }
      const c = Math.max(r + .3, Math.min(total - r - .3, d)); if (!here(Math.min(c, total - .01))) return; round(st, c, o, y0, y0 + r*.5, r*1.25); round(st, c, o, y0 + r*.5, eB - r, r, r*.82); round(st, c, o, eB - r, eB - r*.5, r*.85, r*1.25); block(st, at(c - r*1.35), at(c + r*1.35), eB - r*.5, eB, 0, out + .1); });
    lip(st, eB, f0 - eB - .15, out - .3); lip(tone(1), f0 - .15, cor - f0 + .15, out - .45); bays(w/2, d => box(st, d - w*.09, d + w*.09, f0, cor, .1, out - .1)); lip(st, cor, Math.min(lo, H) - cor, out + 1.1);
    if (total > 30 && here(mid)){ stiff = "!"; const q = Math.min(52, total*.4)/2, e = q/span, f = at(mid), D = out + 4, pk = q*.32, nC = 2*Math.max(2, Math.round(q/w)); // the way in: a straight portico standing out from the wall, its pediment on columns of its own, as at the Pantheon
      for (let j=0;j<3;j++) block(st, f - e - (1.4 - j*.6)/span, f + e + (1.4 - j*.6)/span, y0*j/3, y0*(j+1)/3, -4, D + 2.4 - j*.6);
      for (let k=0;k<nC;k++){ const c = mid - q + r*1.4 + (2*q - r*2.8)*k/(nC - 1); round(st, c, D, y0, y0 + r*.5, r*1.25); round(st, c, D, y0 + r*.5, eB - r, r, r*.82); round(st, c, D, eB - r, eB - r*.5, r*.85, r*1.25); block(st, at(c - r*1.35), at(c + r*1.35), eB - r*.5, eB, D - r*1.35, D + r*1.35); }
      const F = D + r + .2, top = H + .4; block(st, f - e, f + e, eB, f0, -4, F); block(tone(1), f - e, f + e, f0, cor, -4, F - .25); for (let k=0;k<=2*nC;k++){ const c = f - e*.97 + e*1.94*k/(2*nC); block(st, c - w*.08/span, c + w*.08/span, f0, cor, F - .3, F + .1); } block(st, f - e - .9/span, f + e + .9/span, cor, top, -4, F + 1);
      const p = (g, o, y) => Q(P(f + g*e, o), y), tri = (key, o) => quad(buf(key), p(-1, o, top), p(1, o, top), p(0, o, top + pk), p(0, o, top + pk)); tri(tone(1), F - .3); tri(st, -4);
      for (const s of [-1, 1]){ const g = s*(1 + .9/q), u = pk*.9/q; quad(buf(st), p(g, F + 1, top - u + .8), p(0, F + 1, top + pk + .8), p(0, -5, top + pk + .8), p(g, -5, top - u + .8)); quad(buf(st), p(g, F + 1, top - u), p(0, F + 1, top + pk - .1), p(0, F + 1, top + pk + .8), p(g, F + 1, top - u + .8)); quad(buf(st), p(g, F + 1, top - u), p(0, F + 1, top + pk - .1), p(0, F - .3, top + pk - .1), p(g, F - .3, top - u)); }
      stiff = ""; }
  } else if (tall && look === "arcade"){ // rows of arches one above another between half columns, under a plain attic, like the Colosseum
    const n = Math.max(1, Math.round(H*.8/11)), h = H*(n > 1 ? .8 : .9)/n; bays(Math.max(4.5, h*.75), (d, w, k, end) => { const c = d + w/2, r = w*.31;
      for (let j=0;j<n;j++){ const y = j*h, sp = y + h*.86 - r - .9; if (here(Math.min(d, total - .01))) round(wallKey, d, 1.4, y + .3, y + h - 1, w*.075); if (end) continue; archway(wallKey, tone(1.1), d, d + w, c, r, y, sp, y + h - .8, 1.5); if (j) box(tone(1.1), c - r, c + r, y, y + 1.3, .1, 1.2); }
      if (!end && n > 1) flat(GL, c - .9, c + .9, H*.86, H*.93, .15); if (n > 1) box(wallKey, d - w*.06, d + w*.06, H*.8, H - 1, 0, 1.9); }); deck(0, h*n - .6, h); if (n > 1) panel(wallKey, 0, 1, h*n, lo, .1);
    for (let j=1;j<=n;j++) lip(tone(1.1), j*h - .9, .9, 2.3); lip(tone(1.1), lo - 1, 1, 2.4);
  } else if (tall && look === "boca"){ // steep trays stacked one over another, each jutting out past the last on stepped concrete ribs, and murals along the street
    const blue = wallKey, gold = opt.accent ? tint("band", opt.accent) : "bocaGold", n = Math.max(1, Math.round((H - B)/14)), h = (H - B)/n, o = j => .4 + j*.9;
    box(gold, 0, total, 0, .9, 0, .5); bays(13, (d, w, k, end) => { if (end) return; for (let q=0;q<6;q++) for (let j=0;j<2;j++) box([blue, gold, "white", blue, "muralRed", gold, "muralGreen"][(k*5 + q*3 + j*4) % 7], d + 1 + q*(w - 2)/6, d + 1 + (q + 1)*(w - 2)/6, .9 + j*(B - 1.6)/2, .9 + (j + 1)*(B - 1.6)/2, 0, .3); });
    const lean = (key, y0, o0, y1, o1) => quad(buf(key), Q(P(0, o0), y0), Q(P(1, o0), y0), Q(P(1, o1), y1), Q(P(0, o1), y1)); // a face leaning out as it climbs
    for (let j=0;j<n;j++){ const y = B + j*h, a = y + h*.26, z = y + h*.8, q = o(j), q2 = q + Math.min(3.4, h*.26); deck(y, a, a - y, q); lip(gold, y - .3, .9, q + .6); lip("steel", y + 1.5, .14, q + .5); // an open gallery, with the next tray leaning out over it
      if (z > lo) continue; lean(blue, a, q, z, q2); box(blue, 0, total, z, Math.min(lo, y + h) - .1, 0, q2); /* (just under the gold rim, so the two tops never flicker) */ lip(gold, z - h*.1, h*.12, q2 + .2);
      bays(13, d => { const c = Math.max(.5, Math.min(total - .5, d)); if (!here(Math.min(c, total - .01))) return; const p = (y, z) => Q(P(at(c), z), y); bar(buf(gold), p(y - .2, q + .3), p(a, q + .3), 1); bar(buf(gold), p(a, q + .3), p(z, q2 + .3), 1); }); }
    bays(13, d => box(gold, d - .5, d + .5, 0, B, 0, .8)); lip(gold, lo - 1.1, 1.1, o(n - 1) + 4);
  } else if (tall && look === "seventies"){ // ribbed cladding over a brick ground floor, a ribbon of box windows, and the white steel frame standing outside it all
    const rb = H*.5, wh = "roofEdge", o = Math.min(5, H*.14); panel(textured("clad_historic", "brick"), 0, 1, 0, B, .12); flat(GL, 0, total, B*.5, B*.82, .2); lip(wh, B, .5, 1.2);
    bays(.9, d => { if (here(d)) for (const [a, b] of [[B + .5, rb - 2], [rb + 3.4, H*.9]]) rib(tone(.85), at(d), .3, a, b, .25); }); // the ribs of the cladding
    box(tone(.7), 0, total, rb - 2, rb + 3.4, 0, 1.7); for (const y of [rb - 1.5, rb + 1]) flat(GL, 0, total, y, y + 1.9, 1.76); lip(wh, rb + .5, .4, 1.95); bays(3, d => box(wh, d - .07, d + .07, rb - 1.5, rb + 2.9, 1.7, 1.9));
    lip(wh, H*.9, lo - H*.9, 2.2); lip("band", H*.94, .7, 2.35);
    bays(12, d => { const c = Math.max(.5, Math.min(total - .5, d)); if (!here(Math.min(c, total - .01))) return; const p = (y, z) => Q(P(at(c), z), y), b = buf(wh);
      bar(b, p(0, o), p(H*.92, o*.62), .75); bar(b, p(0, .6), p(H*.92, .6), .5); const n = Math.max(2, Math.round(H/7)), z = y => o - o*.38*y/H; for (let j=0;j<n;j++){ const y = j*H*.92/n, y2 = y + H*.92/n; bar(b, p(y2, .6), p(y2, z(y2)), .35); bar(b, p(j % 2 ? y : y2, .6), p(j % 2 ? y2 : y, z(j % 2 ? y2 : y)), .32); } }); // braced steel props
  } else if (tall && look === "pixels"){ // square panels scattering from the wall's colour at the top into the club's at the foot
    glazing(0, B, 0); lip("steel", B, .5, 2); const r = Math.max(1, Math.round((H - B - .5)/3.2)), h = (H - B - .5)/r;
    bays(3.2, (d, w, k, end) => { if (!end) for (let j=0;j<r;j++){ const y = B + .5 + j*h, z = ((Math.imul(k + 1, 73856093) ^ Math.imul(j + 1, 19349663)) >>> 3) % 97/97, wave = .5 + .14*Math.sin(d/total*Math.PI*5), u = (j + .5)/r - wave + (z - .5)*.5; box(z > .95 ? GL : u < 0 ? toned(club, z > .5 ? 1 : .8) : tone(z > .5 ? 1 : .88), d + .06, d + w - .06, y + .06, y + h - .06, 0, .4 + (z > .7 ? .35 : 0)); } });
    lip("steel", lo - .5, .5, 1);
  } else if (tall && look === "sheet"){ // big flat panels in two tones over a glazed concourse, split by a ribbon of windows and tall glazed stairs
    const rib2 = B + (C - B)*.52; glazing(0, C, 5); lip("steel", B, .7, 2.6);
    bays(12, (d, w, k, end) => { if (end) return; const stair = k % 5 === 2, t = tone(k % 2 ? .8 : 1);
      if (stair){ box("frame", d + 1, d + w - 1, B, H, .1, 1.2); flat(GL, d + 1.5, d + w - 1.5, B + 1, H - 1, 1.3); for (let y = B + 5; y < lo - 2; y += 5) box("steel", d + 1, d + w - 1, y, y + .5, 1.2, 1.6); return; }
      box(t, d + .25, d + w - .25, B + 1.6, rib2, .1, .9); box(t, d + .25, d + w - .25, rib2 + 2.4, C, .1, .9); box("column", d - .25, d + .25, 0, B, 1, 1.6); });
    ledge("band", C, C + H*.055, 1.5); panel("roofEdge", 0, 1, C + H*.055, lo, .5); lip("steel", lo - .5, .5, 1);
  } else if (tall && look === "fins"){ // deep fins over glass, their feet rising and falling in a long wave
    glazing(0, lo, 5.2, .15); lip("steel", B, .6, 2.8);
    bays(2.2, (d, w, k) => { if (!here(d)) return; const f = at(d), y0 = B + 1.4 + (H - B)*.3*(.5 - .5*Math.cos(d/total*Math.PI*4)), key = k % 9 === 4 ? "band" : tone(k % 3 ? 1 : .8); rib(key, f, .3, y0, top(f), 1.9); });
    lip("steel", lo - .8, .8, 2.2);
  } else if (tall && look === "brick"){ // giant arches between brick piers, an attic of grouped windows, a deep cornice and a gable
    const spring = Math.max(B + 1, C - 9); bays(15*big, (d, w, k, end) => { const r = w/2 - 2.4, c = d + w/2;
      box(wallKey, d - 1, d + 1, 0, C - .6, 0, 2); box("trim", d - 1.2, d + 1.2, C - 1.6, C - .4, 0, 2.3); if (end) return;
      archway(wallKey, "trim", d + 1, d + w - 1, c, r, B, spring, C, 1.3); flat(GL, c - r, c + r, B, spring + r, .1);
      for (const s of [-.5, 0, .5]) box("frame", c + s*r - .1, c + s*r + .1, B, spring + r*(s ? .86 : 1), .1, .35); for (let y = B + 5; y < spring + 1; y += 5) box("frame", c - r, c + r, y, y + .9, .1, .45);
      for (const s of [-3, 3]){ flat("window", c + s - 1.5, c + s + 1.5, .3, B - 1.6, .15); flat("concourse", c + s - 1.4, c + s + 1.4, B - 2.3, B - 2.1, .18); box("trim", c + s - 1.9, c + s + 1.9, B - 1.6, B - 1.1, 0, .6); }
      for (const s of [-1.5, -.5, .5, 1.5]) flat(GL, c + s*2.6 - .9, c + s*2.6 + .9, C + 1.2, H - 2.4, .15); });
    lip("trim", B - .3, .6, .9); lip("trim", C - .4, .9, 2.3); lip("trim", lo - 1.1, 1, 1.9); gable(Math.min(26, total*.24), 2.2);
  } else if (tall && look === "timber"){ // waves of timber slats over glass, held up on great V-shaped timber legs
    const y0 = Math.max(B, H*.3), n = Math.round((H - y0)/2.1), h = (H - y0)/n, leg = "glulam", w = total/Math.max(1, Math.round(total/14)); glazing(0, lo, 5.5, .15);
    bays(w, (d, w, k, end) => { if (end) return; const c = d + w/2; run(leg, c, 0, d + .5, y0, 1.9, 2, 2.6); run(leg, c, 0, d + w - .5, y0, 1.9, 2, 2.6); });
    const out = (d, j) => 1.7 + 1.1*Math.sin(d/total*Math.PI*6 + j*.33); for (let j=0;j<n;j++) run(tone([1, .86, 1.12][j % 3]), s0, y0 + j*h, s0 + span, y0 + j*h, h*.68, out(s0, j), out(s0 + span, j));
    ledge(leg, y0 - .5, y0 + .1, 2.9); lip("steel", B, .4, 1.6); lip(leg, lo - .5, .5, 3);
  } else if (tall && (look === "decotower" || look === "deco")){ // soaring ribs with tall strips of glass between, stepping up to a tower in the middle (closer ribs and no tower for the plainer one)
    bays(look === "deco" ? 4.6 : 6.5, (d, w, k, end) => { box(wallKey, d - .9, d + .9, 0, H - 1, 0, 1.7); box("trim", d - .35, d + .35, 0, H, 1.7, 2.2); if (end) return;
      flat(GL, d + 1.7, d + w - 1.7, 1, C + 1, .15); for (let y = 5; y < C; y += 5) box(tone(.8), d + 1.7, d + w - 1.7, y, y + 1.5, .1, .6); });
    for (const [q, o] of [[0, 1.2], [1.4, .9], [2.8, .6]]) lip("trim", C + H*.03 + q*Math.min(1, H/40), Math.min(.6, H*.02), o); lip("trim", lo - .9, .9, 2.3);
    if (look === "decotower" && total > 40 && here(mid)) for (const [w, up, o] of [[9, 2.5, 2.4], [6, 6, 3], [3, 9.5, 3.6]]){ const q = w/span, f = at(mid); stiff = "!"; block(wallKey, f - q, f + q, 0, H + up, -3, o); block("trim", f - q - .3/span, f + q + .3/span, H + up, H + up + .7, -3.3, o + .3); for (const s of w > 3 ? [-1, 1] : []) for (const z of [.72, .9]) block("trim", f + s*q*z - .25/span, f + s*q*z + .25/span, 0, H + up, o, o + .4); if (w < 9) panel(GL, f - q*.45, f + q*.45, B + 3, H + up - 2, o + .06); stiff = ""; }
  } else if (tall && look === "concrete"){ // round ramp towers, and long ramps climbing between them in front of open decks, like the San Siro
    const nT = Math.max(2, Math.round(total/34)), w = total/nT, n = Math.max(3, Math.round(H/6)), h = H*.93/n; deck(0, H*.93, h); const R = Math.min(5, w*.16), con = opt.colour ? wallKey : "concrete";
    for (let k=0;k<nT;k++) for (let j=0;j<n;j++) run(con, k*w, j*h + h*.1, (k + 1)*w, j*h + h*.62, h*.36, 3);
    bays(w, (d, w, k, end) => { const c = Math.max(R, Math.min(total - R, d)); if (!here(Math.min(c, total - .01))) return; round("tierUnder", c, 2.6, 0, H, R - .7); for (let j=0;j<n*2;j++) round(con, c, 2.6, j*h/2 + h*.16, j*h/2 + h*.5, R); round(con, c, 2.6, H*.95, H + 1.5, R + .3); });
    bays(w/3, d => box(con, d - .5, d + .5, 0, H*.93, .1, 1.6)); lip(con, H*.93, lo - H*.93, 3.6); lip("band", lo - .6, .6, 3.8);
  } else if (tall && look === "glass"){ // a big modern stand, as at Anfield: a colonnade, glass hospitality floors, big metal panels above, solid stair cores
    const cH = Math.min(9, H*.2), up = H*.52; glazing(0, up, 0); bays(9, d => box("column", d - .35, d + .35, 0, cH, 2.4, 3.2)); lip("steel", cH, 1, 3.6);
    for (let y = cH + 5; y < up - 2; y += 4.6) lip("steel", y, .9, 1.4); bays(3, d => box("frame", d - .08, d + .08, cH + 1, up, .1, .4));
    bays(9, (d, w, k, end) => { if (!end){ box(tone(k % 2 ? .86 : 1), d + .15, d + w - .15, up, H - 4, .1, 1.5); } }); panel(GL, 0, 1, H - 4, lo, .3); lip("steel", lo - .9, .9, 2.4); lip("band", up - .6, .9, 1.9);
    for (const d of total > 50 ? [9, total - 9] : []) box(tone(.7), d - 4.5, d + 4.5, 0, H, .1, 4.5), flat(GL, d - .8, d + .8, 3, H - 2, 4.56);
  } else if (tall && look === "veil"){ // perforated panels shading from dark to light over glass, drawn back like a curtain over the way in, as at Tottenham
    glazing(0, lo, 4.6, .15); lip("steel", B, .6, 2.4); const r = Math.max(1, Math.round((H - B - 1)/4)), h = (H - B - 1)/r;
    bays(4, (d, w, k, end) => { if (!end) for (let j=0;j<r;j++){ const y = B + 1 + j*h, x = (d + w/2 - mid - Math.round((d + w/2 - mid)/total)*total)/Math.min(30, total*.24), z = (y + h/2)/(H*.72); if (x*x + z*z < 1) continue;
      const v = Math.round((.5 + .62*(j + .5)/r + ((k*7 + j*13) % 5 - 2)*.035)*10)/10; box(tone(v), d + .08, d + w - .08, y + .08, y + h - .08, .5, 1.1); } });
    lip("steel", lo - .5, .5, 1.5);
  } else if (tall && look === "grid"){ // a great lattice of diamond windows, some of them in the club's colour
    const w = total/Math.max(1, Math.round(total/(12*big))), n = Math.max(1, Math.round((H - B - 1)/(w*1.15))), h = (H - B - 1.4)/n; glazing(0, lo, 0); lip(wallKey, B, .9, 2.4);
    bays(w, (d, w, k, end) => { if (end) return; const c = d + w/2; for (let j=0;j<n;j++){ const y = B + .7 + j*h, m = y + h/2, q = k*5 + j*3; for (const [a, b, e, g] of [[d, m, c, y], [c, y, d + w, m], [d, m, c, y + h], [c, y + h, d + w, m]]) run(wallKey, a, b - .7, e, g - .7, 1.5, 1.5);
        if (q % 7 === 0 && here(c)) quad(buf(club), Q(P(at(d + .7), .7), m), Q(P(at(c), .7), y + 1), Q(P(at(d + w - .7), .7), m), Q(P(at(c), .7), y + h - 1)); } });
    lip(wallKey, lo - 1, 1, 2.2);
  } else if (tall && look === "cookie"){ // one slim column after another, all alike, over shaded decks, under a deep plain ring
    const n = Math.max(1, Math.round(C/7)), h = C/n; deck(0, C, h); for (let j=1;j<n;j++) lip(wallKey, j*h - .4, .8, .5);
    bays(5.5, d => { box(wallKey, d - .45, d + .45, 0, C, .1, 2.6); }); lip(wallKey, C, lo - C, 2.9);
  } else if (tall){ // exposed: the frame on show. Open decks, raking beams under the seats, stairs zigzagging up in bays of their own
    const n = Math.max(2, Math.round(C/8)), h = C/n; deck(0, C, h);
    bays(11, (d, w, k, end) => { box("concrete", d - .6, d + .6, 0, C, .1, 2.2); if (end) return; const stair = k % 4 === 2; if (stair) box("concrete", d + .5, d + w - .5, 0, C, .1, .5); const own = here(d + w/2);
      for (let j=0;j<n;j++){ const y = j*h; if (!own) continue; if (stair) slant("roofEdge", at(d + .8), y + (j % 2 ? h : 0) + .6, at(d + w - .8), y + (j % 2 ? 0 : h) + .6, 1.1, 2.6); else if (j) slant("steel", at(d + .5), y + .3, at(d + w - .5), y + h - .2, .8, 1.4); }
      box(tone(k % 2 ? .86 : 1), d + .1, d + w - .1, C + .5, H, .1, 1.6); });
    for (let j=1;j<=n;j++){ lip("concrete", j*h - .3, .8, 2.4); if (j < n) for (const y of [.8, 1.3]) lip("steel", j*h + y, .1, 2.4); } lip("band", lo - 1.2, 1.2, 1.9);
  } else
  if (look === "brick"){
    panel("trim", 0, 1, 0, 0.9, .1);
    windows("window", 4.5, 4.2, 4.4, 1.5, 2.3, "trim", true);
    for (let c=0;c<=cells(4.5);c+=2) rib("trim", c/cells(4.5), .55, .9, Math.max(1.5, top(c/cells(4.5)) - 1.1), .3);
    for (let y = 3.9; y < lo - 2; y += 4.2) ledge("trim", y, y + .25, .3); // a stone band at each floor
    ledge("trim", lo - 1.1, lo - .4, .45, true);
    if (total > 40 && lo > 7) gable(Math.min(16, total*.2), .5);
  } else if (look === "timber"){
    windows("window", 3, 3.6, 2.4, 1.2, 1.6, "white");
    for (let c=0;c<=cells(1.6);c++) rib(wallKey, c/cells(1.6), .12, .3, Math.max(.8, top(c/cells(1.6)) - .3), .06); // cover battens
    ledge("roofGreen", lo - .9, lo - .2, .3, true);
  } else if (look === "deco"){
    const nC = cells(3.2);
    if (dens > 0) for (let c=0;c<nC;c++){ if (dens < 1 && (c % Math.round(1/dens))) continue; const fc = (c + .5)/nC, fw = .7*wsz/len; panel("window", fc - fw, fc + fw, 2.2, Math.max(2.4, top(fc) - 3), .05); }
    for (let c=0;c<=nC;c++) rib("trim", c/nC, .6, .4, Math.max(1, top(c/nC) - .6), .9);
    ledge("trim", lo - 1.3, lo - .3, .7, true); panel("trim", 0, 1, 0, .6, .12);
  } else if (look === "concrete"){
    for (let y = 3; y + 3.2 < lo - .5; y += 5.2){ if (dens > 0) panel("window", 0, 1, y, y + 1.6*wsz, .05); ledge("concrete", y + 1.6, y + 3.1, .8); }
    ledge("concrete", lo - 1.2, lo - .2, .9, true);
  } else if (look === "sheet"){ // profiled metal panels between the stand's frame, a glazed ground floor and one bold club stripe
    const base = Math.min(4.4, lo - 1.5);
    if (base > 2.5){ panel("window", 0, 1, .3, base, .07); for (let c=0;c<=cells(1.8);c++) rib("frame", c/cells(1.8), .1, .3, base, .14); ledge("steel", base, base + .4, 1.4); }
    const stripe = lo > 10;
    for (let c=0;c<=cells(8);c++) rib(wallKey, c/cells(8), .4, Math.max(0, base) + .4, Math.max(base + .8, stripe ? lo - 3.6 : top(c/cells(8)) - .1), .22);
    if (stripe) ledge("band", lo - 3.6, lo - 1.8, .3, true);
    ledge("steel", lo - .45, lo - .05, .4, true);
    if (total > 40 && lo > 8) for (const d of [4, total - 4]) if (here(d)){ const fc = at(d), tw = 3.5/len, ht = topOver(fc, tw) + 1.5; // glazed stair towers at the ends, 1990s style
      block("glassClad", fc - tw, fc + tw, 0, ht, .3, 6); for (const e of [-1, 1]) block("steel", fc + e*tw - .15/len, fc + e*tw + .15/len, 0, ht, .3, 6.1);
      for (let y = 3.6; y < ht - 1; y += 3.6) block("frame", fc - tw, fc + tw, y, y + .25, .3, 6.05); block("steel", fc - tw - .4/len, fc + tw + .4/len, ht, ht + .6, 0, 6.5); }
  } else if (look === "fins"){
    panel("window", 0, 1, .3, Math.min(4.6, lo - 1), .05); panel("glass", 0, 1, .3, Math.min(4.6, lo - 1), .5);
    const nC = cells(2.4);
    for (let c=0;c<=nC;c++){ const f = c/nC, p0 = P(f, .1), p1 = [p0[0] + n[0]*1.3 + tg[0]*.7, p0[1] + n[1]*1.3 + tg[1]*.7];
      quad(buf("steel"), Q(p0, 5.2), Q(p1, 5.2), Q(p1, Math.max(5.4, top(f) - .2)), Q(p0, Math.max(5.4, top(f) - .2))); }
    ledge("steel", 4.6, 5.2, 1.4);
  } else if (look === "veil"){ // a mosaic of perforated metal panels over glass, as at Tottenham, above a glazed concourse under a canopy
    panel("window", 0, 1, .3, lo - .3, .05); ledge("steel", 4.4, 5, 2.2);
    for (let d = Math.floor(s0/3.2)*3.2; d < s0 + len; d += 3.2){ const cc = Math.round(d/3.2), f0 = Math.max(0, at(d + .06)), f1 = Math.min(1, at(d + 3.14)); if (f1 <= f0) continue; // panels laid out along the whole stand
      for (let r=0, y=5.2; y + 1 < lo - .3; r++, y += 3.2){ const k = (Math.imul(cc, 73856093) ^ Math.imul(r, 19349663)) >>> 0; if (k % 13 === 0) continue; // the odd one left open to show the glass
        panel(["steel", "roofEdge", "steel", "tower"][(k >>> 5) % 4], f0, f1, y, Math.min(lo - .3, y + 3.08), .5); } }
  } else if (look === "glass"){
    panel("glass", 0, 1, .2, Math.max(.4, lo - .2), .35);
    const nC = cells(2.2);
    for (let c=0;c<=nC;c++) rib("steel", c/nC, .14, .2, Math.max(.4, top(c/nC) - .2), .4);
    for (let y = 3.6; y < lo - .5; y += 3.6) ledge("steel", y, y + .14, .4);
  } else if (look === "grid"){
    windows("window", 2.6, 3.3, 1.6, 1.3, 1.8, null);
    for (let y = 3.75; y < lo - 1.5; y += 3.3) ledge(wallKey, y, y + .3, .25); // a floor edge between each storey
    ledge("trim", lo - .8, lo - .2, .3, true);
  }
  else if (look === "exposed"){ // the back of most British stands: the frame on show, not hidden behind a wall
    const conc = Math.min(4.2, lo - 1.5), cw = .7/len, bays = Math.max(1, Math.round(total/8)), step = total/bays; // laid out along the whole stand, not piece by piece
    if (conc > 2.4){ panel("void", 0, 1, 0, conc, .03); ledge("concrete", conc, conc + .8, .55); } // open concourse bays under a beam
    for (let k=0;k<=bays;k++){ const d = k*step; if (d < s0 || d > s0 + len) continue; const fc = at(d);
      rib("concrete", fc, .7, 0, Math.max(conc + 1, top(Math.min(1, fc)) - .3), .65); // the columns
      if (k < bays){ const f1 = at(d + step) - cw; slant("steel", fc + cw, conc + 1.1, f1, Math.max(conc + 1.6, top(Math.min(1, f1)) - .9), .55, .4); } } // a raking beam climbing each bay with the seats behind
    const cores = Math.max(1, Math.round(total/45)), cwid = Math.min(6, total/(cores*3))/len;
    for (let k=0;k<cores;k++){ const d = (k + .5)*total/cores; if (!here(d)) continue; const fc = at(d); // stair cores: solid concrete towers with a slit of window up each
      block("concrete", fc - cwid, fc + cwid, 0, topOver(fc, cwid) + 1, 0, 3.4); panel("window", fc - .25/len, fc + .25/len, 1.5, Math.max(2, topOver(fc, cwid) - 1), 3.43); }
  }
  yl = opt.lift || 0; // the street level itself, from the ground up
  if (street === "brick" && bareBase){ // a red-brick ground floor with round-arched ways in, under a stone band (a modern stand on an old base)
    panel(textured("clad_historic", "brick"), 0, 1, .3, 4.6, .18); // (standing in front of whatever the look puts at street level)
    for (let d = Math.ceil((s0 - 3)/6)*6 + 3; d < s0 + len; d += 6){ const fc = at(d); panel("void", fc - 1.1/len, fc + 1.1/len, .3, 2.7, .19); arch("trim", fc, 1.1, 2.7, 1, .15); }
    ledge("trim", 4.6, 5, .35);
  } else if (street === "stone" && bareBase){ // pale rusticated stone, its courses picked out, under a deep cornice
    panel("trim", 0, 1, .3, 4.6, .18); for (let y = 1; y < 4.5; y += .7) panel("frame", 0, 1, y, y + .05, .185);
    ledge("trim", 4.6, 5.1, .55);
  }
  if (street === "glass" && bareBase){ // a glazed concourse along the ground floor, under a canopy
    panel("window", 0, 1, .3, 4.4, .08); panel("glass", 0, 1, .3, 4.4, .5);
    for (let c=0;c<=cells(2.4);c++) rib("steel", c/cells(2.4), .12, .3, 4.4, .55);
    ledge("steel", 4.4, 4.75, 1.6);
  }
  /* Life at street level, whatever the look: a plinth along the foot of the wall, doors, a pair of roller-shutter gates,
     and blocks of turnstiles standing out from the wall, each under its own little canopy. The wall arrives a few metres
     at a time, so everything is spaced by its distance along the whole stand (opt.along is where this piece starts). */
  if (lo < 3.2 || opt.lift || S.arch && S.arch.skin === "glass") return; // (no doors or turnstiles where a road runs under the stand, or to show through a glass skin)
  ledge("concrete", 0, .55, .16);
  const f = at;
  const turn = []; for (let d = 17; d < total - 6; d += 34) if (!tall || !["temple", "decotower"].includes(look) || Math.abs(d - mid) > 16) turn.push(d); // (clear of a grand entrance)
  const gates = total > 40 ? [total*.25, total*.75].filter(g => turn.every(t => Math.abs(t - g) > 7)) : [];
  for (const d of turn) if (here(d)){ const fc = f(d), tw = 2.75/len; // turnstile blocks
    const o = tall ? 3.4 : 1.6; // (out in front of a big stand's piers and columns)
    block("frame", fc - tw, fc + tw, 0, 3, 0, o); block(club, fc - tw*1.15, fc + tw*1.15, 3, 3.7, 0, o + 1.6); block("steel", fc - tw*1.17, fc + tw*1.17, 3.7, 3.85, 0, o + 1.7);
    for (let s=0;s<4;s++){ const fs = fc - tw + (s + .5)*(2*tw/4); panel("concourse", fs - .45/len, fs + .45/len, .1, 2.4, o + .02); for (const y of [.5, .85, 1.2]) panel("steel", fs - .45/len, fs + .2/len, y, y + .07, o + .05); } }
  for (const d of gates) if (here(d)){ const fg = f(d); panel("steel", fg - 2.1/len, fg + 2.1/len, 0, 3.6, .1); // roller shutters for match-day crowds
    for (let y = .3; y < 3.6; y += .3) panel("frame", fg - 2.1/len, fg + 2.1/len, y, y + .04, .12); block("frame", fg - 2.3/len, fg + 2.3/len, 3.6, 4.1, 0, .35); }
  for (let d = 6.5; d < total - 2; d += 13) if (here(d) && turn.every(t => Math.abs(t - d) > 5) && gates.every(g => Math.abs(g - d) > 4)){
    const fd = f(d); panel("frame", fd - 1/len, fd + 1/len, .3, 2.55, .05); panel("gate", fd - .9/len, fd + .9/len, .3, 2.45, .07); } // doors, in a frame
}
/* Where a stand's lettering goes: its own choice of wall or roof front. The ground's name (naming rights) goes along the
   main stand's roof front, facing the play, and on its outside wall too, facing the street, so it can be seen from
   both. A grand main entrance already carries the name over its doors (and the stand's own lettering, which would
   otherwise run into its atrium), and with one skin round the ground the skin carries it. */
function signSpots(fac, named, homeNamed, look){
  const skin = S.arch && S.arch.skin && S.arch.skin !== "none";
  if (fac.mainEntrance && !skin) return named || homeNamed ? ["roof"] : fac.signAt === "roof" ? ["roof"] : [];
  return named && !skin && look !== "none" ? ["roof", "wall"] : [named || homeNamed ? "roof" : fac.signAt];
}
/* With one skin round the whole ground, the stands' own outside walls are hidden behind it, so they're drawn plain, with
   no gates, towers or entrance of their own to show through or poke out past it. What faces the pitch stays: the stand's
   lettering (moved to its roof front) and a clock on its roof. */
function skinnedFacade(f){
  if (!(S.arch && S.arch.skin && S.arch.skin !== "none")) return f;
  return {look:"plain", sign:f.sign, signAt:"roof", signColour:f.signColour, clock:f.clock === "roof" ? "roof" : ""};
}
/* How far along its outside wall each slice of a stand is (the wall is longer than the rows in front of it where a stand
   turns a corner), so the wall's bays are evenly spaced all the way round. W: the wall's points; loop: whether it closes. */
function wallRun(W, loop){
  const at = [0]; for (let i=1;i<W.length + (loop ? 1 : 0);i++){ const a = W[i-1], b = W[i % W.length]; at.push(at[i-1] + (a && b ? Math.hypot(b[0]-a[0], b[1]-a[1]) : 0)); }
  return at;
}
