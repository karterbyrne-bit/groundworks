/* ================= saved designs ================= */
/* My stands: single stands saved to reuse in any design, kept in this browser like saved designs. */
const STANDS_KEY = "groundworks-stands";
function readStands(){ try { const l = JSON.parse(localStorage.getItem(STANDS_KEY)); return Array.isArray(l) ? l.filter(x => x && x.cfg && Array.isArray(x.cfg.tiers)) : []; } catch(e) { return []; } }
/* Both of these say whether the list was really stored, so nothing is called saved when the browser refused (its storage is full or switched off). */
const store = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch(e) { return false; } };
const cantSave = () => { toast("<b>Couldn't save:</b> this browser isn't allowing storage here, or its storage is full.", null, 10000); return false; };
const writeStands = list => store(STANDS_KEY, list) || cantSave();
/* Bring a stand's tiers, roof and walls onto the stand being edited, keeping its place, length and name. */
function applyStandCfg(from){ capSizes(from);
  const cfg = cfgForTab(), keep = {}; for (const k of ["dist","run0","run1","wrap0","wrap1","name","share","removed","varyRows"]) if (cfg[k] !== undefined) keep[k] = cfg[k];
  for (const k of Object.keys(cfg)) delete cfg[k]; Object.assign(cfg, from, keep);
  if (isHybrid() && tab === "B") cfg.tiers = cfg.tiers.slice(0, 1);
  if ((isBowl() || (isHybrid() && tab === "B")) && cfg.roof && cfg.roof.shape === "gable") cfg.roof.shape = "slope";
  if (S.bowl.varyRows && cfg === S.bowl) for (const tr of cfg.tiers) if (!tr.sideRows){ tr.sideRows = {N:tr.rows, S:tr.rows, E:tr.rows, W:tr.rows}; tr.sideType = {N:tr.type, S:tr.type, E:tr.type, W:tr.type}; }
  renderEditor(); changed(true);
}
function readSaves(){ try { return JSON.parse(localStorage.getItem(SAVES_KEY)) || []; } catch(e) { return []; } }
const writeSaves = list => store(SAVES_KEY, list) || cantSave();
/* Saved designs can be kept in groups (a league, a city, anything): each group is listed under its own heading, with how
   many stadiums it holds and their capacity added up; designs in no group come first. */
function renderSaves(){
  const list = readSaves(), el = $("saveList"), groups = [...new Set(list.map(d => d.group || ""))].sort((a, b) => !b - !a || a.localeCompare(b)); // (no group first)
  const row = (d, i) => `<li${d.at === openSave ? ' class="open"' : ""}><span><b>${esc(d.name)}</b><small>${d.at === openSave ? "Open now · " : ""}${fmt(d.cap || 0)} capacity · ${new Date(d.edited || d.at).toLocaleDateString("en-GB")}</small></span>
    <span class="acts">${d.at === openSave ? `<button class="primary" data-upd="${i}">Save changes</button>` : ""}<button data-load="${i}">Open</button><button data-dup="${i}">Duplicate</button><button data-grp="${i}">Group</button><button class="ghost" data-del="${i}">Delete</button></span></li>`;
  el.innerHTML = list.length ? groups.map(g => { const mine = list.map((d, i) => [d, i]).filter(([d]) => (d.group || "") === g);
      return (g ? `<li class="grp"><b>${esc(g)}</b><small>${mine.length} ${mine.length === 1 ? "stadium" : "stadiums"} · ${fmt(mine.reduce((a, [d]) => a + (d.cap || 0), 0))} capacity in all</small></li>` : "") + mine.map(([d, i]) => row(d, i)).join(""); }).join("")
    : '<li class="hint">No saved designs yet. Name this one and save it.</li>';
  $("saveGroups").innerHTML = groups.filter(Boolean).map(g => `<option value="${esc(g)}">`).join("");
  const opts = list.map((d,i) => `<option value="${i}">${esc(d.name)}</option>`).join("");
  $("cmpA").innerHTML = `<option value="cur">This design</option>` + opts; $("cmpB").innerHTML = `<option value="cur">This design</option>` + opts;
  if (list.length) $("cmpB").value = "0";
  $("saveBtn").textContent = list.some(d => d.at === openSave) ? "Save as new" : "Save";
}
$("saveBtn").addEventListener("click", () => {
  const name = ($("saveName").value || "").trim() || `Design ${readSaves().length + 1}`;
  const list = readSaves(), group = ($("saveGroup").value || "").trim().slice(0, 40); const at = Date.now(); list.unshift({name, at, cap:LAST ? LAST.total : 0, state:S, group}); if (!writeSaves(list)) return; setOpenSave(at); $("saveName").value = ""; renderSaves(); flash(`<b>Saved “${esc(name)}”${group ? ` in ${esc(group)}` : ""}.</b>`); // (the group box keeps its name, ready for the next stadium in the same group)
});
$("saveList").addEventListener("click", e => {
  const list = readSaves(), l = e.target.closest("[data-load]"), d = e.target.closest("[data-dup]"), x = e.target.closest("[data-del]");
  if (l){ openState(clone(list[+l.dataset.load].state), null, null, list[+l.dataset.load].at); renderSaves(); flash(`<b>Opened “${esc(list[+l.dataset.load].name)}”.</b> Change it, then press Save changes to keep them.`, UNDO); }
  const u = e.target.closest("[data-upd]");
  if (u){ const i = +u.dataset.upd, was = list[i], now = Object.assign({}, was, {state:clone(S), cap:LAST ? LAST.total : 0, edited:Date.now()}); // (it keeps its "at": that's how it's known)
    list[i] = now; if (!writeSaves(list)) return; renderSaves();
    toast(`<b>Saved your changes to “${esc(was.name)}”.</b>`, {label:"Undo", run:() => { const l2 = readSaves(), j = l2.findIndex(x => x.at === was.at); if (j >= 0){ l2[j] = was; writeSaves(l2); renderSaves(); } }}); }
  const g = e.target.closest("[data-grp]");
  if (g){ const it = list[+g.dataset.grp], to = prompt(`Group for “${it.name}” (leave empty for none)`, it.group || ""); if (to != null){ it.group = to.trim().slice(0, 40); writeSaves(list); renderSaves(); } }
  if (d){ const c = clone(list[+d.dataset.dup]); c.name += " (copy)"; c.at = Date.now(); delete c.edited; delete c.beforeLink; list.unshift(c); writeSaves(list); renderSaves(); }
  if (x){ const i = +x.dataset.del, [gone] = list.splice(i, 1); if (!writeSaves(list)) return; renderSaves();
    toast(`<b>Deleted “${esc(gone.name)}”.</b>`, {label:"Undo", run:() => { const l2 = readSaves(); l2.splice(Math.min(i, l2.length), 0, gone); writeSaves(l2); renderSaves(); }}); }
});
/* A copy of a design brought up to date the way opening it does (without the note about a sport that's gone: that's for opening it). */
const upToDate = st => { const note = swappedSport, c = upgradeCorners(clone(st)); swappedSport = note; return c; };
function statsOf(state){ const keep = S; S = upToDate(state); let r; try { r = dryRun(); } finally { S = keep; } return r; }
$("cmpBtn").addEventListener("click", () => {
  const list = readSaves(), get = v => v === "cur" ? {name:"This design", state:S} : list[+v];
  const A = get($("cmpA").value), B = get($("cmpB").value); if (!A || !B) return;
  const a = statsOf(A.state), b = statsOf(B.state);
  const rows = [["Capacity", x => fmt(x.total)], ["Tallest point", x => fmt(x.maxH) + " m"], ["Footprint", x => `${fmt(x.bounds[1]-x.bounds[0])} × ${fmt(x.bounds[3]-x.bounds[2])} m`],
    ["Under cover", x => (x.total ? Math.round(100*x.covered/x.total) : 0) + "%"], ["Worst sightline", x => isFinite(x.minC) ? Math.round(x.minC*1000) + " mm" : "n/a"],
    ["Slowest to empty", x => x.slowest ? x.slowest.toFixed(1) + " min" : "n/a"], ["Restricted-view seats", x => fmt(x.restricted)], ["Checks raised", x => x.issues.length]];
  $("cmpOut").innerHTML = `<table><thead><tr><th></th><th>${esc(A.name)}</th><th>${esc(B.name)}</th></tr></thead><tbody>${rows.map(([k,f]) => `<tr><th>${k}</th><td>${f(a)}</td><td>${f(b)}</td></tr>`).join("")}</tbody></table>`;
});

/* ================= share links, random stadiums ================= */
/* A shared design must look like one of ours. Text containing markup characters is refused outright, since parts of
   a design end up in the page. A plain apostrophe (as in an older design's "Members' Stand") becomes a curly one first. */
function curlApostrophes(v, depth){
  if (depth > 12 || !v || typeof v !== "object") return;
  for (const k in v){ if (typeof v[k] === "string") v[k] = v[k].replace(/'/g, "’"); else curlApostrophes(v[k], depth + 1); }
}
function safeState(st){
  if (!st || typeof st !== "object" || st.version !== 6 || !SPORTS[st.sport] || !st.stands || !st.bowl || !st.limits || !st.types) return false;
  let ok = true;
  (function walk(v, depth){ if (!ok) return; if (depth > 12) { ok = false; return; }
    if (typeof v === "string"){ if (/[<>"'`\\]/.test(v) || v.length > 200) ok = false; }
    else if (v && typeof v === "object") for (const k in v){ if (/[<>"'`]/.test(k)) { ok = false; return; } walk(v[k], depth + 1); } })(st, 0);
  return ok;
}
/* Choices this app doesn't have (an unknown layout, corner shape or style) become the usual one, rather than something half
   drawn. (Unknown wall looks, materials and the like already fall back by themselves.) */
function realChoices(st){
  const fix = (o, k, opts, usual) => { if (o && typeof o === "object" && o[k] != null && !opts.includes(o[k])) o[k] = usual; }, shapes = ["curved", "angled", "square"];
  fix(st, "layout", ["stands", "bowl", "hybrid"], BASE.layout); fix(st, "cornerShape", shapes, BASE.cornerShape);
  for (const k in st.corners || {}) fix(st.corners[k], "shape", ["", ...shapes], "");
  fix(st.outer, "shape", ["follow", "oval", "circle"], "follow"); fix(st.outer, "fit", ["ring", "fill", "low"], "ring");
  fix(st.groundRoof, "shape", Object.keys(GROUND_ROOF_SHAPES), "follow"); fix(st.groundRoof, "support", Object.keys(GROUND_ROOF_SUPPORTS), "columns"); fix(st.custom, "kind", Object.keys(KINDS), "plain");
  for (const c of [st.bowl, ...Object.values(st.stands)]){ fix(c, "style", Object.keys(STYLES), "modern");
    if (c) fix(c.roof, "shape", Object.keys(ROOF_SHAPES), "none"); }
}
/* A shared link can arrive damaged: cut off when it was pasted, or edited by hand. Before opening one, fill in
   anything a newer version added, check every stand has proper tiers, then try building it out of sight. If any of that
   fails it's refused, rather than half-loading and freezing the 3D view. */
function soundState(st){
  dropRemovedSports(st); curlApostrophes(st, 0); if (!safeState(st)) return false;
  capSizes(st); realChoices(st);
  const num = v => typeof v === "number" && isFinite(v);
  const tiersOk = a => Array.isArray(a) && a.length <= 40 && a.every(x => x && typeof x === "object" && TYPES[x.type] && num(x.rows) && x.rows >= 0 && x.rows <= MAX_ROWS && num(x.rake));
  const standOk = c => !!c && typeof c === "object" && tiersOk(c.tiers) && !!c.roof && typeof c.roof === "object" && typeof c.roof.shape === "string";
  const trial = x => { try { const r = statsOf(x); return !!r && num(r.total) && num(r.maxH); } catch(e) { return false; } };
  if (!trial(st)){ for (const k in BASE) if (st[k] === undefined) st[k] = clone(BASE[k]); } // an older design missing something newer
  if (!standOk(st.bowl) || !SIDES.every(k => standOk(st.stands[k]))) return false;
  if (st.cornerCustom != null && !tiersOk(st.cornerCustom)) return false;
  if (!st.corners || typeof st.corners !== "object") return false;
  for (const k in BASE.types) if (!st.types[k] || !num(st.types[k].row)) return false;
  if (!num(st.setback) || !num(st.corner)) return false;
  return trial(st);
}
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function pipe(bytes, stream){ return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
async function shareCode(){
  const raw = new TextEncoder().encode(JSON.stringify(S));
  if (window.CompressionStream){ try { return "z" + b64u(await pipe(raw, new CompressionStream("deflate-raw"))); } catch(e) {} }
  return "j" + b64u(raw);
}
async function readShareCode(code){
  let bytes = unb64u(code.slice(1));
  if (code[0] === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  return JSON.parse(new TextDecoder().decode(bytes));
}
/* Report a problem: an email to the maker, with a link to the design on screen (when it's short enough for an email link). */
$("reportLink").addEventListener("click", async e => { e.preventDefault(); let link = "";
  try { link = location.href.split("#")[0] + "#d=" + await shareCode(); } catch(err) {}
  const body = "What happened, and what did you expect?\n\n\nPhone or computer, and which browser:\n\n" + (link && link.length < 1500 ? "The design I was looking at:\n" + link + "\n" : "");
  location.href = "mailto:stadio.stadiumapp@gmail.com?subject=" + encodeURIComponent("Stadio: a problem") + "&body=" + encodeURIComponent(body); });
/* Short links: on the live site the design is kept on the server with a 1200 x 630 picture of it, and the link is just
   buildstadio.app/s/xxxxxxxx, which social apps show with that stadium's own picture, name and capacity (api/s.js).
   Anywhere else, or if the server can't keep it, the long link carries the whole design. The same design isn't kept twice. */
let shortFor = {};
async function shareUrl(){
  const code = await shareCode(); if (shortFor.code === code) return shortFor.url;
  let url = location.href.split("#")[0] + "#d=" + code;
  if (location.protocol === "https:" && !/localhost/.test(location.hostname)) try {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 630; renderShot(c.getContext("2d"), 1200, 630, posterPose());
    const r = await fetch("/api/share", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({d:code, name:sponsorsOf().title || "", cap:LAST.total, img:c.toDataURL("image/jpeg", .8)})});
    const j = r.ok && await r.json(); if (j && j.id) shortFor = {code, url: url = location.origin + "/s/" + j.id};
  } catch(e) {}
  return url;
}
$("shareBtn").addEventListener("click", async () => {
  const url = await shareUrl();
  if (navigator.share && matchMedia("(pointer:coarse)").matches){ try { await navigator.share({title: sponsorsOf().title || "My Stadio stadium", text:`${sponsorsOf().title || "My stadium"} holds ${fmt(LAST.total)}. Have a look:`, url}); return; } catch(e) { if (e && e.name === "AbortError") return;
    if (e && e.name === "NotAllowedError") return toast("<b>Your link is ready.</b> Tap Share again to send it."); } } // (making it took too long for the phone)
  try { await navigator.clipboard.writeText(url); toast(`<b>Link copied.</b> Anyone who opens it gets this exact stadium.`); }
  catch(e) { prompt("Copy this link to share your stadium:", url); } // (the browser wouldn't copy it for us)
});
/* Save as image: a clean picture of the 3D view (none of the buttons over it), at least 1600 pixels wide and drawn at the
   best settings, big soft shadows, even on a phone, with a caption bar along the bottom. */
/* One frame of the 3D view at w x h, drawn on g. With a pose ({p, t}) it's taken from there with the normal camera, and
   the view on screen is put back afterwards. */
function renderShot(g, w, h, pose){
  const keep = {pr:renderer.getPixelRatio(), map:sun.shadow.mapSize.clone(), radius:sun.shadow.radius, ol:ortho.left, or:ortho.right,
    cam:camera, p:persp.position.clone(), q:persp.quaternion.clone(), fov:persp.fov, handles:group.children.filter(m => m.userData.handle && m.visible)};
  const freshShadows = () => { if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.needsUpdate = true; };
  try {
    keep.handles.forEach(m => { m.visible = false; }); // the drag handles stay out of the picture
    if (pose){ camera = persp; persp.position.copy(pose.p); persp.lookAt(pose.t); if (pose.fov) persp.fov = pose.fov; }
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); persp.aspect = w/h; persp.updateProjectionMatrix();
    const oh = (ortho.top - ortho.bottom)/2; ortho.left = -oh*w/h; ortho.right = oh*w/h; ortho.updateProjectionMatrix();
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; freshShadows();
    renderer.render(scene, camera);
    g.drawImage(renderer.domElement, 0, 0, w, h); // straight after drawing, while the picture is still there to copy
  } finally {
    keep.handles.forEach(m => { m.visible = true; });
    if (pose){ camera = keep.cam; persp.position.copy(keep.p); persp.quaternion.copy(keep.q); persp.fov = keep.fov; persp.updateProjectionMatrix(); }
    renderer.setPixelRatio(keep.pr); sun.shadow.mapSize.copy(keep.map); sun.shadow.radius = keep.radius; freshShadows();
    ortho.left = keep.ol; ortho.right = keep.or; ortho.updateProjectionMatrix(); resize(); invalidate(); }
}
async function stadiumImage(){
  const vw = view.clientWidth || 1200, vh = view.clientHeight || 800, w = Math.max(1600, Math.round(vw*renderer.getPixelRatio())), h = Math.round(w*vh/vw);
  const pic = document.createElement("canvas"), cap = Math.round(w*0.05); pic.width = w; pic.height = h + cap; const g = pic.getContext("2d");
  renderShot(g, w, h);
  // the caption: the ground's name (or My stadium), its capacity, and a small credit with the site's address
  const site = /^https?:/.test(location.protocol) ? (location.host + location.pathname.replace(/index\.html$/, "")).replace(/\/$/, "") : "Stadio";
  const name = (sponsorsOf().title || "My stadium").toUpperCase(), y = h + cap/2;
  g.fillStyle = "#111714"; g.fillRect(0, h, w, cap); g.textBaseline = "middle";
  g.font = `700 ${Math.round(cap*.4)}px 'Inter Display', 'Arial', sans-serif`; g.fillStyle = "#ffffff"; g.fillText(name, cap*.45, y);
  const nw = g.measureText(name).width;
  g.font = `500 ${Math.round(cap*.32)}px 'IBM Plex Sans', sans-serif`; g.fillStyle = "#cfd8d2"; g.fillText(`${fmt(LAST.total)} capacity`, cap*.45 + nw + cap*.5, y);
  g.textAlign = "right"; g.font = `400 ${Math.round(cap*.24)}px ui-monospace, Menlo, monospace`; g.fillStyle = "#9fb0a6"; g.fillText(`Made with Stadio · ${site}`, w - cap*.45, y);
  return new Promise((res, rej) => pic.toBlob(b => b ? res(b) : rej(new Error("no image")), "image/png"));
}
/* The poster: a portrait picture for social feeds (1080 x 1350), the same for every stadium whatever view is on screen.
   The ground from up over one corner flag, looking across the pitch at the stands opposite, then its name, its capacity, a line of facts
   and the site's address on a dark panel, in the style of the link preview card. */
function posterPose(){ // from up over one corner flag, looking across the pitch at the stands on the far side
  const fw = LAST.F.W/2, fh = LAST.F.H/2, mh = Math.max(LAST.maxH, 10);
  return {p:new THREE.Vector3(fw*.98, Math.max(8, mh*.55), fh*1.02), t:new THREE.Vector3(-fw*.45, mh*.32, -fh*.85), fov:54};
}
async function stadiumPoster(){
  const W = 1080, H = 1350, top = 980, D = LAST;
  const pic = document.createElement("canvas"); pic.width = W; pic.height = H; const g = pic.getContext("2d");
  const shot = document.createElement("canvas"); shot.width = W*2; shot.height = top*2;
  renderShot(shot.getContext("2d"), W*2, top*2, posterPose());
  g.fillStyle = "#0d1b2a"; g.fillRect(0, 0, W, H); g.drawImage(shot, 0, 0, W, top);
  const fade = g.createLinearGradient(0, top - 260, 0, top); fade.addColorStop(0, "rgba(13,27,42,0)"); fade.addColorStop(1, "#0d1b2a");
  g.fillStyle = fade; g.fillRect(0, top - 260, W, 260);
  const F = (wt, px) => `${wt} ${px}px 'Inter Display', 'Arial', sans-serif`, fit = (txt, wt, px, max) => { g.font = F(wt, px); while (px > 30 && g.measureText(txt).width > max){ px -= 4; g.font = F(wt, px); } };
  const name = (sponsorsOf().title || "My stadium").toUpperCase(), x = 64; g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = "#fff"; fit(name, 700, 78, W - 2*x); g.fillText(name, x, top - 40);
  g.fillStyle = "#7cf0c8"; g.font = F(700, 120); const n = fmt(D.total), nw = g.measureText(n).width; g.fillText(n, x, top + 110);
  g.fillStyle = "#cfd8d2"; g.font = "500 40px 'IBM Plex Sans', sans-serif"; g.fillText("capacity", x + nw + 22, top + 108);
  const stands = Object.values(D.standInfo).filter(s => s.seats > 0).length, tall = Math.round(Math.max(0, ...Object.values(D.standInfo).map(s => s.height || 0)));
  g.font = "500 34px 'IBM Plex Sans', sans-serif"; g.fillStyle = "#9fb0a6";
  g.fillText([stands > 1 ? `${stands} stands` : "", tall ? `${tall} m high` : ""].filter(Boolean).join("  ·  "), x, top + 180);
  g.fillStyle = "#fff"; g.font = F(700, 52); g.fillText("STADIO", x, H - 64);
  const site = /^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.host : "buildstadio.app", pill = "Build yours at " + site;
  g.font = "600 30px 'IBM Plex Sans', sans-serif"; const pw = g.measureText(pill).width + 56, px0 = W - x - pw;
  g.fillStyle = "#7cf0c8"; g.beginPath(); g.roundRect(px0, H - 112, pw, 64, 32); g.fill(); g.fillStyle = "#0d1b2a"; g.fillText(pill, px0 + 28, H - 69);
  return new Promise((res, rej) => pic.toBlob(b => b ? res(b) : rej(new Error("no image")), "image/png"));
}
/* Phones get the share sheet with the picture where they can; everything else downloads it. */
async function saveImage(btn, make, what){
  if (!LAST) return; btn.disabled = true;
  try {
    const blob = await (make || stadiumImage)(), fname = ((sponsorsOf().title || "my stadium").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-stadium") + (what || "") + ".png";
    const file = new File([blob], fname, {type:"image/png"});
    if (navigator.canShare && matchMedia("(pointer:coarse)").matches && navigator.canShare({files:[file]})){
      try { await navigator.share({files:[file], title: sponsorsOf().title || "My Stadio stadium"}); return; } catch(e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast("<b>Picture saved.</b> Look for it in your downloads.");
  } catch(e) { toast("<b>Couldn't make the picture.</b> Try again, or take a screenshot instead."); }
  finally { btn.disabled = false; }
}
document.querySelectorAll("[data-saveimage]").forEach(b => b.addEventListener("click", () => saveImage(b)));
/* The poster carries the ground's name, so an unnamed stadium is asked for one first (it goes on the stadium too). */
document.querySelectorAll("[data-poster]").forEach(b => b.addEventListener("click", async () => {
  if (LAST && !sponsorsOf().title){ const name = cleanName(prompt("What's your stadium called? It goes on the poster.") || "");
    if (name){ $("spTitle").value = name; $("spTitle").dispatchEvent(new Event("input")); while (pending || drafted) await new Promise(r => setTimeout(r, 100)); } }
  saveImage(b, stadiumPoster, "-poster"); }));
/* Opening a shared link replaces the design on screen, so the visitor's own is kept first, in Saved designs. There's only ever
   one of these: the next link opened replaces it. Nothing is kept for a bare pitch, for a design that's already saved just as
   it is, or for a shared design that hasn't been changed since it was opened (so a second link can't push out their own).
   Says what happened: "kept", "failed", or "" when there was nothing to keep. */
const KEPT_NAME = "Before opening a link", asOpened = st => hashSeed(JSON.stringify(upToDate(st)));
function keepBeforeLink(next){
  const list = readSaves(), old = list.findIndex(d => d.beforeLink), now = asOpened(S);
  if (!hasPlaces() || now === asOpened(next) || old >= 0 && list[old].linked === now || list.some(d => { try { return asOpened(d.state) === now; } catch(e) { return false; } })) return "";
  if (old >= 0) list.splice(old, 1);
  list.unshift({name:KEPT_NAME, at:Date.now(), cap:LAST.total, state:S, group:"", beforeLink:true}); return store(SAVES_KEY, list) ? "kept" : "failed";
}
/* Remembers, on the design that was kept, which shared one is open now. */
function markLinked(){ const list = readSaves(), d = list.find(x => x.beforeLink); if (d){ d.linked = asOpened(S); store(SAVES_KEY, list); } }
async function openFromLink(){
  const m = location.hash.match(/^#d=([zj][A-Za-z0-9_-]+)$/); if (!m) return false;
  const real = new URLSearchParams(location.search).get("g"); // (a ground page's link names its ground: ?g=Carrow%20Road)
  history.replaceState(null, "", location.pathname + (real ? "" : location.search));
  try { const st = await readShareCode(m[1]); if (!soundState(st)) throw 0; const kept = keepBeforeLink(st), note = swapNote(); if (real) openReal(real, st); else openState(st); markLinked(); // (one message: a phone only shows the latest)
    toast(`<b>Opened ${real ? esc(real) : "a shared stadium"}.</b> ` + (note && note + " ") + (kept === "kept" ? `Your own design is in Saved designs, as “${KEPT_NAME}”.` : kept ? "<b>Couldn't save</b> a copy of your own design first: this browser isn't allowing storage here, or its storage is full. Undo brings it back until you close this page." : "Undo takes you back."), UNDO, kept || note ? 15000 : 0); return true; }
  catch(e) { toast("<b>That link didn't contain a design we could open.</b> It may have been cut short when it was copied."); return false; }
}
function randomStadium(){
  const pick = a => a[Math.floor(Math.random()*a.length)];
  const keys = Object.keys(PRESETS).filter(k => !["ot", "ibrox"].includes(k) && (WRESTLE_OK || k !== "wrestle")), styleKeys = Object.keys(STYLES);
  openState(clone(PRESETS[pick(keys)]), null, () => {
    if (isBowl()) applyStyle(S.bowl, pick(styleKeys), false);
    else { const one = Math.random() < .5 ? pick(styleKeys) : null;
      for (const k of SIDES) if (S.stands[k].tiers.length || !isHybrid()) applyStyle(S.stands[k], one || pick(styleKeys), false); }
    S.seat = pick(SWATCHES)[1];
    if (Math.random() < .35){ S.seatPattern = pick(["bands","mosaic","tiers"]); S.seat2 = pick(SWATCHES.filter(s => s[1] !== S.seat))[1]; }
    S.night = Math.random() < .3;
    const A = archOf(); A.arch = Math.random() < .15; A.towers = Math.random() < .2; A.ramps = Math.random() < .1;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => toast(`🎲 <b>${fmt(LAST.total)} capacity.</b> ${likeText(LAST.total)} Tap a stand to tweak it.`, UNDO)));
}
$("randomBtn").addEventListener("click", randomStadium);

