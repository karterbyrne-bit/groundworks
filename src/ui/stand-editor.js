/* ================= stand editor ================= */
const $ = id => document.getElementById(id);
const cfgForTab = () => isBowl() || (isHybrid() && tab === "B") ? S.bowl : (tab === "C" ? null : S.stands[tab]);
const tabName = key => key === "B" ? (isHybrid() ? "Lower bowl" : "Bowl") : SIDE_NAMES[key] || "Corners";
const tiersEditable = () => (!isBowl() && tab === "C") ? S.cornerCustom : cfgForTab().tiers;
let clipboard = null;
/* What stays a stand's own when another's settings are copied onto it: its distance from the pitch, length, corners and name. */
const OWN_PLACE = ["dist","run0","run1","wrap0","wrap1","name","share"], withoutPlace = cfg => { const c = clone(cfg); for (const k of OWN_PLACE) delete c[k]; return c; };
/* A stand's tiers when it's built on a lower bowl: the bowl stands in for the lowest tier, but a stand with only one keeps it. */
const overBowl = tiers => tiers.length > 1 ? tiers.slice(1) : tiers;
function fixTab(){
  if (isBowl()) tab = "B";
  else if (tab === "B" && !isHybrid()) tab = "N";
}
const nTiers = n => n + (n === 1 ? " tier" : " tiers");
function renderTabs(){
  const el = $("tabs");
  $("pickHead").hidden = isBowl(); // (one bowl: nothing to pick)
  if (isBowl()){ el.hidden = true; return; }
  el.hidden = false;
  const items = [];
  if (isHybrid()) items.push(["B","Lower bowl", nTiers(S.bowl.tiers.length)]);
  SIDES.forEach(s => items.push([s, SIDE_NAMES[s], S.stands[s].tiers.length ? nTiers(S.stands[s].tiers.length) : "none"]));
  items.push(["C","Corners", CORNERS.filter(c => { const P = cornerPlan(c); return P.wa || P.wb || P.ra > 0 || P.rb > 0 || P.stand; }).length + "/4"]);
  el.innerHTML = items.map(([k,label,n]) => `<button role="tab" aria-selected="${tab===k}" data-tab="${k}">${label}<span class="n">${n}</span></button>`).join("");
}
/* A typed number, kept within its box's own limits: a slip like 5000 rows would leave the app grinding away for good. Rows can
   be typed past their slider, up to the most a share link takes. */
const typed = el => { const p = el.dataset.p || "", hi = /(^|\.)rows(End)?$/.test(p) ? MAX_ROWS : /endRows$/.test(p) || el.max === "" ? Infinity : +el.max; // (endRows is measured against the tier's rows as they are now)
  return Math.max(el.min === "" ? -Infinity : +el.min, Math.min(hi, +el.value)); };
/* A slider paired with an exact number box, both bound to the same setting path. */
const pair = (label, p, val, min, max, step, unit, note) => `<div class="row pair"><label for="pp-${p.replace(/\./g,"-")}">${label}</label>
  <span class="num"><input type="number" data-p="${p}" value="${+(+val).toFixed(2)}" min="${min}" max="${max}" step="${step}" aria-label="${label}"> ${unit}</span>
  <input type="range" id="pp-${p.replace(/\./g,"-")}" data-p="${p}" min="${min}" max="${max}" step="${step}" value="${val}">${note ? `<small class="note">${note}</small>` : ""}</div>`;
const check = (label, p, val) => `<label class="toggle"><input type="checkbox" data-p="${p}"${val ? " checked" : ""}> ${label}</label>`;
const pick = (label, p, val, opts) => `<div class="row"><label>${label}</label><select data-p="${p}" aria-label="${label}">${Object.entries(opts).map(([k,v]) => `<option value="${k}"${k===val?" selected":""}>${v}</option>`).join("")}</select></div>`;
const SIDE_SHORT = {N:"Main", S:"Opposite", E:"East", W:"West"};
/* Rows for each side of a bowl, side by side, instead of one number for the whole way round. */
const TYPE_SHORT = {seated:"Seats", exec:"Boxes", rail:"Rail seats", bench:"Benches", terrace:"Terrace"};
const sideRowsBox = (tr, pre) => `<div class="row"><label>Seating and rows on each side</label></div><div class="siderows">${SIDES.map(s => { const gone = bowlGone(s), ty = sideTypeOf(tr, s);
  return `<label><span>${SIDE_SHORT[s]}</span><select data-p="${pre}sideType.${s}"${gone ? " disabled" : ""} aria-label="Seating on the ${SIDE_NAMES[s].toLowerCase()}">${Object.entries(TYPE_SHORT).map(([k,v]) => `<option value="${k}"${k === ty ? " selected" : ""}>${v}</option>`).join("")}</select>
    <input type="number" data-p="${pre}sideRows.${s}" value="${gone ? 0 : Math.round(sideRowsOf(tr, s))}" min="0" max="120" step="1"${gone ? " disabled" : ""} aria-label="${ty === "terrace" ? "Steps" : "Rows"} on the ${SIDE_NAMES[s].toLowerCase()}"></label>`; }).join("")}</div>`;
const TIER_SHAPES = {even:"The same depth all along", curve:"Curves down towards both ends", wedge:"Deeper at one end than the other"};
const WINDOW_LOOKS = {none:["None: a blank wall", [0, 1]], few:["A few", [.5, 1]], usual:["The usual", [1, 1]], lots:["Lots of small ones", [1.75, .7]], big:["Big picture windows", [.75, 1.5]]};
const TIER_HOLDS = {none:"No visible supports", pillars:"Pillars under its front edge", towers:"Towers at each end with a truss"};
const colourPick = (label, p, val, def) => `<div class="row colour"><label>${label}</label><span class="num"><input type="color" data-p="${p}" value="${val || def || "#888888"}" aria-label="${label}">
  ${val ? `<button class="mini" data-act="clearColour" data-cp="${p}">Default</button>` : `<small>default</small>`}</span></div>`;
/* The tier's own look, its length and what holds it up. */
const openMore = new Set();
const tierMore = (tr, pre, stacked, ends) => `<details class="sub" data-more="${tab}:${pre}"${openMore.has(tab + ":" + pre) ? " open" : ""}><summary>Look, entrances${ends ? ", length" : S.bowl.tiers.includes(tr) ? ", corner gaps" : ""}${stacked ? " and support" : ""}</summary><div class="inner">
  ${colourPick("Front colour", pre + "frontColour", tr.frontColour)}
  ${tr.type === "seated" || tr.type === "rail" ? colourPick("Seat colour", pre + "seatColour", tr.seatColour) : ""}
  ${ends ? pair("Stops short of each end", pre + "trim", Math.max(tr.trim0 || 0, tr.trim1 || 0), 0, 80, 1, "m") : S.bowl.tiers.includes(tr) ? pair("Gap at each corner", pre + "split", tr.split || 0, 0, 12, 0.5, "m") : ""}
  ${pick("Fans get in", pre + "entry", ENTRY[tr.entry] ? tr.entry : "auto", ENTRY)}
  ${tr.entry === "middle" ? pair("How far up the tier", pre + "entryAt", Math.round((tr.entryAt || .42)*100), 15, 85, 5, "%") : ""}
  ${tr.entry && tr.entry !== "auto" ? pair("One entrance every", pre + "entryEvery", tr.entryEvery || S.design.exitEvery, 8, 60, 1, "m") : ""}
  ${stacked ? pick("Held up by", pre + "support", tr.hold === "towers" ? "towers" : tr.pillars ? "pillars" : "none", TIER_HOLDS) : ""}
  ${stacked ? levelPick(tr, pre) : ""}
</div></details>`;
/* The tier leveller: line this tier up with the same tier of another stand (only for a stand's own tiers, on the sides) */
function levelPick(tr, pre){
  const k = +((pre.match(/(?:^|\.)tiers\.(\d+)\.$/) || [])[1]); if (!SIDES.includes(tab) || pre.startsWith("base.") || !isFinite(k)) return "";
  const opts = {"": "Its own height"}; for (const s of SIDES) if (s !== tab && S.stands[s] && S.stands[s].tiers[k]) opts[s] = `${SIDE_NAMES[s]}'s tier ${k + 1}`;
  return Object.keys(opts).length > 1 ? pick("Line up with", pre + "levelWith", tr.levelWith || "", opts) : "";
}
function tierBlocks(arr, above, base, bySide, ends){
  return arr.map((tr,k) => {
    const isT = tr.type === "terrace", nm = tierName(k, arr.length, above), stacked = k > 0 || above;
    const pre = (base ? base + "." : "") + "tiers." + k + ".";
    const depth = tr.rows * S.types[tr.type].row;
    return `<div class="tier" data-k="${k}"><div class="tier-h"><span>${nm ? nm + " tier" : "Tier"}</span><span>${arr.length > 1 ? `<button class="mini adv" data-act="moveTier" data-k="${k}" data-to="${k + 1}"${k === arr.length - 1 ? " disabled" : ""} aria-label="Move this tier up the stand" title="Move up">↑</button> <button class="mini adv" data-act="moveTier" data-k="${k}" data-to="${k - 1}"${k === 0 ? " disabled" : ""} aria-label="Move this tier down the stand" title="Move down">↓</button> ` : ""}<button class="mini" data-act="removeTier" data-k="${k}" aria-label="Remove this tier">Remove</button></span></div>
      ${bySide ? "" : `<div class="row"><label>Type</label><select data-p="${pre}type" aria-label="Seating type">${Object.entries(TYPES).map(([v,o]) => `<option value="${v}"${v===tr.type?" selected":""}>${o.label}</option>`).join("")}</select></div>`}
      ${bySide ? sideRowsBox(tr, pre) : pair(isT ? "Steps" : "Rows", pre + "rows", tr.rows, 1, 90, 1, "", `${depth.toFixed(1)} m deep`)}
      ${tab === "B" && !base ? pair("Slopes down towards the corners", pre + "taper", Math.round((tr.taper || 0)*100), 0, 80, 5, "%", "Like the Emirates' upper tier: deepest at the middle of each side, with fewer rows towards the corners.")
        : !base && !bySide && (SIDES.includes(tab)) ? (() => { const sh = tr.taper > 0 ? "curve" : tr.rowsEnd != null && tr.rowsEnd !== tr.rows ? "wedge" : "even";
          return pick("Along the stand", pre + "shape", sh, TIER_SHAPES) + (sh === "curve" ? pair("Rows left at each end", pre + "endRows", Math.round(tr.rows*(1 - tr.taper)), 0, tr.rows, 1, "", "Like the upper tiers at the Emirates, Benfica or the Vélodrome. The roof and the back of the stand sweep down with it.")
            : sh === "wedge" ? pair("Rows at the right-hand end", pre + "rowsEnd", tr.rowsEnd, 1, 90, 1, "", "Seen from the pitch.") : ""); })() : ""}
      <div class="row"><label class="toggle"><input type="checkbox" data-p="${pre}auto"${tr.auto ? " checked" : ""}> Auto steepness</label><output id="o-rk-${k}"></output>
        ${tr.auto ? "" : `<input type="range" data-p="${pre}rake" min="8" max="60" step="1" value="${tr.rake}" aria-label="Steepness in degrees">`}</div>
      ${stacked ? `${pair("Projects forward over the tier below", pre + "over", tr.over || 0, -15, 40, 0.5, "m", "Negative sets it back instead.")}
      ${pair("Height above the tier below", pre + "gap", tr.gap == null ? 3 : tr.gap, 1.5, 40, 0.5, "m")}
` : ""}
      ${tierMore(tr, pre, stacked, ends)}
    </div>`;
  }).join("");
}
const groundRoofOn = () => !!(S.groundRoof && S.groundRoof.on);
/* The famous roofs, one tap each: they bring in the one roof over the whole ground, set up like the real thing. */
const famousRow = () => `<div class="row famous"><label>Famous roofs</label><span class="chips">${["sansiro", "allianz", "stadefrance", "cardiff"].map(k => `<button class="btn small" data-act="famousRoof" data-f="${k}">${esc(FAMOUS_ROOFS[k].label.split(":")[0])}</button>`).join("")}</span></div>`;
/* The roof's structure, with the pillars' place folded in (pillars outside the stand block nobody's view). */
function supportOpts(){ const o = {}; for (const [k, v] of Object.entries(ROOF_SUPPORTS)){ if (k !== "columns"){ o[k] = v; continue; } for (const [w, t] of Object.entries(PILLAR_SPOTS)) o["col:" + w] = "Pillars " + t.toLowerCase(); } return o; }
/* Whether this tab's stand is under the one roof over the whole ground; and a stand's own say over it: left out from
   under it (to have a roof of its own, or none), or the roof over it reaching further, sitting higher or tilting more. */
const gUnder = () => groundRoofOn() && underGroundRoof(tab);
function groofRows(cfg){
  if (!groundRoofOn() || !(tab in S.stands) || groundRoofOf().cover === "closed") return "";
  const g = cfg.groof || {}, under = g.under !== false;
  return check("Under the one roof over the whole ground", "groof.under", under) + (under
    ? pair("Roof reaches further", "groof.reach", g.reach || 0, -15, 15, 0.5, "m", "Than over the rest of the ground. Negative pulls it back.") + pair("Roof higher or lower", "groof.lift", g.lift || 0, -15, 15, 0.5, "m") + pair("Roof tilts up more", "groof.tilt", g.tilt || 0, -15, 15, 1, "°")
    : `<p class="hint groof">Left out from under the one roof, so this stand has a roof of its own (or none).</p>`);
}
function roofBlock(cfg, bowl){
  const shapes = Object.assign({}, ROOF_SHAPES, {ground:"One roof over the whole ground"}); if (!bowl) delete shapes.closed;
  if (gUnder()){ const gr = groundRoofOf(); return `<details class="sub roof" open><summary>Roof</summary><div class="inner">${pick("Shape", "roof.shape", "ground", shapes)}${famousRow()}
    ${colourPick("Roof colour", "gr.sheet", gr.sheet, "#e9ecee")}${groofRows(cfg)}<p class="hint">One roof covers the whole ground, so this stand's own roof is set aside.
    Change it under <b>One roof over the whole ground</b> below, or switch that off to give each stand its own roof again.</p></div></details>`; }
  const rf = cfg.roof, on = rf.shape !== "none";
  return `<details class="sub roof" open><summary>Roof</summary><div class="inner">${groofRows(cfg)}
    ${pick("Shape", "roof.shape", rf.shape, shapes)}${famousRow()}${on ? colourPick("Roof colour", "roof.colour", rf.colour, "#c9ced1") : ""}
    ${on ? `${pick("Material", "roof.mat", rf.mat, ROOF_MATS)}${pick("Structure", "roof.support", rf.support === "columns" ? "col:" + (rf.colAt || "front") : rf.support, supportOpts())}
    ${bowl ? "" : pair("Roof covers", "roof.cover", Math.round(((rf.coverTo == null ? 1 : rf.coverTo) - (rf.coverFrom || 0))*100), 10, 100, 5, "%", "Less than 100% covers just the middle of the stand.")}
    ${pair("Reaches past the front row", "roof.reach", rf.reach, -40, 40, 0.5, "m", "Negative leaves the front rows open.")}
    ${rf.support === "toptruss" || rf.topTruss ? pick("The truss comes down", "roof.trussEnds", trussEndsOf(rf), TRUSS_ENDS) : ""}
    ${check("Level roofline (one straight height along the stand)", "roof.level", rf.level !== false)}
    ${bowl ? "" : check("Glass screens at the open ends (so the roof doesn't look as if it's floating)", "roof.endScreens", rf.endScreens !== false)}
    ${canSquare() ? check(`Square off the ends (${SIDE_NAMES[OPPOSITE[tab]] && S.stands[OPPOSITE[tab]].tiers.length ? `this stand and the ${lower(OPPOSITE[tab])} run` : "this stand runs"} straight, and ${SIDES.filter(k => k !== tab && k !== OPPOSITE[tab]).map(k => "the " + lower(k)).join(" and ")} stop at the pitch)`, "squareOff", isSquared(tab)) : ""}
    ${check("Line up every roof in the ground at the same height", "roofAlign", !!S.roofAlign)}
    ${SIDE_NAMES[tab] && !bowl && !S.roofAlign ? pick("Roof height", "roof.match", rf.match || "", Object.assign({"":"Its own"}, ...SIDES.filter(k => k !== tab).map(k => ({[k]:"Same as the " + SIDE_NAMES[k].toLowerCase()})))) + (rf.match ? `<p class="hint">If this stand is taller, its rows stay as they are and its roof angles down towards the play to line up, instead of using its own tilt.</p>` : "") : ""}
    ${pair(rf.level !== false ? "Height above the tallest row" : "Height above the top row", "roof.lift", rf.lift, 1.5, 40, 0.5, "m")}
    ${rf.shape !== "gable" ? pair("Tilt up towards the play", "roof.tilt", rf.tilt, -15, 25, 1, "°") + pair("Curve", "roof.curve", Math.round((rf.curve||0)*100), 0, 100, 5, "%") : ""}
    ${rf.shape === "closed" ? pair("Opening in the middle", "roof.opening", Math.round((rf.opening||0)*100), 0, 90, 5, "%") : ""}` : ""}
  </div></details>`;
}
/* A little plan of the bowl: tap a side or corner to leave it out. The main stand is at the top, as it is From above. */
const BOWL_SHAPES = {full:["Full bowl", []], horseshoe:["Horseshoe", ["W","NW","SW"]], sides:["Two sides", ["E","W","NE","SE","SW","NW"]], ell:["L-shape", ["S","W","SE","SW","NW"]]};
function bowlShapeBlock(){
  const cn = {}; for (const c of CORNERS) cn[c.key] = c.name;
  const cell = k => { const on = !bowlGone(k), name = SIDE_NAMES[k] || cn[k];
    return `<button class="bp${k.length === 2 ? " corner" : ""}" data-piece="${k}" aria-pressed="${on}" aria-label="${name}: ${on ? "built" : "left out"}" title="${name}: ${on ? "tap to leave it out" : "tap to build it"}">${SIDE_SHORT[k] || ""}</button>`; };
  return `<details class="sub" open><summary>Shape of the bowl</summary><div class="inner">
    <p class="hint">Tap a side or a corner to leave it out, for a horseshoe or a bowl that stops short. The main stand is at the top, as it is From above.</p>
    <div class="bowlplan">${cell("NW")}${cell("N")}${cell("NE")}${cell("W")}<span class="bp-floor">${field().custom ? "Floor" : "Pitch"}</span>${cell("E")}${cell("SW")}${cell("S")}${cell("SE")}</div>
    <div class="scales"><span>Quick shape:</span>${Object.entries(BOWL_SHAPES).map(([k,[label]]) => `<button class="btn small" data-act="bowlShape" data-shape="${k}">${label}</button>`).join("")}</div>
    ${check("Give each side its own seating and rows", "bowlVary", !!S.bowl.varyRows)}
    ${S.bowl.varyRows ? `<p class="hint">Each side can have its own seating (a seated main stand with terraces round the rest, say) and depth; the corners blend from one side to the next. Set a tier to 0 rows on a side to leave it off there.</p>${S.bowl.tiers.some(tr => SIDES.some(s => sideTypeOf(tr, s) !== sideTypeOf(tr, "N"))) ? pair("Width of the stairs between seats and terracing", "joinW", S.bowl.joinW || JOIN_WAY, .6, 3, .1, "m") + pair("Where those stairs go", "joinAt", S.bowl.joinAt || 0, -100, 100, 5, "%", "0 is where the corner starts. Higher moves them round the corner, lower along the side.") : ""}` : ""}
  </div></details>`;
}
/* Corner controls. A corner is what's left between two stands: each stand sets how far it runs or wraps into it, and the
   corner says what fills any gap. */
const pct = v => Math.round(v*100) + "%";
const lower = k => SIDE_NAMES[k].toLowerCase();
function cornerSummary(c){
  const P = cornerPlan(c), A = S.stands[c.a], B = S.stands[c.b], bits = [];
  if (P.cut && layoutOf() === "hybrid") return `Both stands' upper tiers run straight on past the pitch, over the lower bowl, with their front corners clipped to fit and ${P.cut === "gap" ? "a gap" : "a barrier"} between them. Set how far under each stand's Length.`;
  if (P.cut) return `Both stands run on past the pitch, with their front corners clipped to fit and ${P.cut === "gap" ? "an emergency way out" : "a barrier"} between them. ${P.cut === "gap" ? "The front tiers can leave through it, so it counts in the emergency check. " : ""}Set how far under each stand's Length.`;
  if (P.ra > 0) bits.push(`The ${lower(c.a)} runs ${Math.round(P.ra)} m past the pitch into it.`);
  if (P.rb > 0) bits.push(`The ${lower(c.b)} runs ${Math.round(P.rb)} m past the pitch into it.`);
  if (P.wa > 0) bits.push(`The ${lower(c.a)}${roofOnly(c.a) ? "'s roof" : ""} wraps ${pct(P.wa)} of the way round.`);
  if (P.wb > 0) bits.push(`The ${lower(c.b)}${roofOnly(c.b) ? "'s roof" : ""} wraps ${pct(P.wb)} of the way round.`);
  if (P.meet) bits.push("They meet, so the corner is filled.");
  else if (!P.gap) bits.push("Nothing else fits.");
  else if (!bits.length) bits.push(A.tiers.length || B.tiers.length ? "Neither stand comes into it." : "There are no stands either side yet.");
  return bits.join(" ");
}
/* The corner controls: what's in each corner (open, filled by the stands meeting, or a corner stand of its own), and
   where the stands meet. They set the two stands' wraps, the same as each stand's Length controls do. */
const rsrc = c => [S.stands[c.a], S.stands[c.b]].find(x => x.tiers.length && x.roof.shape !== "none"); // the stand a corner stand's roof copies
function cornerHow(c, P){ return P.cut ? P.cut : P.meet || (!P.gap && (P.wa > 0 || P.wb > 0)) ? "fill" : P.stand || (P.gap && S.corners[c.key].mode === "stand") ? "stand" : P.wa || P.wb || P.ra > 0 || P.rb > 0 ? "part" : "open"; }
const meetText = (c, v) => v <= .02 ? "at the " + lower(c.a) : v >= .98 ? "at the " + lower(c.b) : pct(v) + " across";
function setCorner(c, how){
  const A = S.stands[c.a], B = S.stands[c.b], ta = A.tiers.length > 0, tb = B.tiers.length > 0;
  const run = [A.run1, B.run0], was = cornerPlan(c).cut; A.run1 = Math.min(0, A.run1 || 0); B.run0 = Math.min(0, B.run0 || 0); // nothing pushes straight in any more
  delete S.corners[c.key].cut;
  if (CUT_GAP[how]){ const far = k => "NS".includes(k) ? 16 : 8;
    Object.assign(S.corners[c.key], {cut:how, mode:"open"}); A.wrap1 = B.wrap0 = 0; A.run1 = was && run[0] > 0 ? run[0] : far(c.a); B.run0 = was && run[1] > 0 ? run[1] : far(c.b); return true; }
  if (how === "fill"){ if (!ta && !tb){ flash("<b>There's no stand either side of this corner yet.</b> Give one some tiers first."); return false; }
    A.wrap1 = ta ? (tb ? .5 : 1) : 0; B.wrap0 = tb ? (ta ? .5 : 1) : 0; }
  else { A.wrap1 = 0; B.wrap0 = 0; S.corners[c.key].mode = how === "stand" ? "stand" : "open";
    if (how === "stand" && !S.cornerCustom.length) S.cornerCustom.push(t("seated", 12, 22)); }
  return true;
}
/* Square off the ends (Roof tab, separate stands): a roof copies the stand under it, so it's the stands that are straightened.
   This one and the one opposite run straight past the pitch, as far as the backs of the stands at either end (40 m at most, or
   further if they already did), and those stop at the pitch. What the corners were like before is kept in the design
   (S.squareWas, one for each pair of stands), so unticking it puts them back. */
const canSquare = () => layoutOf() === "stands" && SIDES.includes(tab);
const squarePair = s => [s, OPPOSITE[s]].filter(k => S.stands[k].tiers.length);
const isSquared = s => squarePair(s).every(k => [0, 1].every(e => !(S.stands[k]["wrap" + e] > 0) && !cornerPlan(CORNERS.find(c => c.key === SIDE_ENDS[k][e])).cut));
const ENDS = ["run0", "run1", "wrap0", "wrap1"];
function squareOff(s, on){
  const axis = "NS".includes(s) ? "NS" : "EW", was = (S.squareWas || {})[axis];
  if (on){
    const runs = squarePair(s).flatMap(k => [0, 1].map(e => { const st = S.stands[k], c = CORNERS.find(x => x.key === SIDE_ENDS[k][e]), nb = S.stands[c.a === k ? c.b : c.a], from = nb.tiers.length ? nb : st;
      return [st, "run" + e, Math.max(+st["run" + e] || 0, Math.min(40, Math.round(Math.max(0, ...profile(from.tiers, from.dist == null ? S.setback : from.dist).map(p => p.rows > .5 ? p.back : 0)))))]; }));
    S.squareWas = Object.assign({}, S.squareWas, {[axis]:{stands:Object.fromEntries(SIDES.map(k => [k, ENDS.map(f => +S.stands[k][f] || 0)])), corners:Object.fromEntries(CORNERS.map(c => [c.key, [S.corners[c.key].mode || "open", S.corners[c.key].cut || ""]]))}});
    for (const c of CORNERS) setCorner(c, "open");
    for (const [st, f, m] of runs) st[f] = m;
    return; }
  if (!was || !was.stands || !was.corners){ for (const c of CORNERS) setCorner(c, "fill"); return; } // never squared off here: the stands wrap round to meet instead
  for (const k of SIDES) ENDS.forEach((f, i) => { S.stands[k][f] = +(was.stands[k] || [])[i] || 0; });
  for (const c of CORNERS){ const [mode, cut] = was.corners[c.key] || [], cc = S.corners[c.key]; cc.mode = mode === "stand" ? mode : "open"; if (CUT_GAP[cut]) cc.cut = cut; else delete cc.cut; }
  delete S.squareWas[axis];
}
/* A corner stand's own roof: how high it sits (its own height, or a neighbour's), its slope, and how far out it reaches. */
const cornerSlide = (c, f, label, val, min, max, step, unit) => `<div class="row"><label>${label}</label><output>${val}${unit}</output>
  <input type="range" data-croof="${c.key}" data-cf="${f}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label} in ${c.name}"></div>`;
function cornerRoofRows(c, cc){
  const rf = rsrc(c).roof;
  return (S.roofAlign ? check("Line up every roof in the ground at the same height", "roofAlign", true) + `<p class="hint">Untick this to give the corner's roof a height of its own.</p>`
    : `<div class="row"><label>Roof height</label><select data-corner="${c.key}" data-cf="match" aria-label="Roof height in ${c.name}">${[["", "Its own"], ...[c.a, c.b].filter(k => S.stands[k].tiers.length).map(k => [k, "Same as the " + SIDE_NAMES[k].toLowerCase()])].map(([v, l]) => `<option value="${v}"${(cc.match != null ? cc.match : SIDES.find(k => S.stands[k] === rsrc(c))) === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>`
      + (cc.match === "" ? cornerSlide(c, "lift", "Roof height above its top row", cc.lift || rf.lift, 1.5, 40, 0.5, " m") : ""))
    + (rf.shape !== "gable" ? cornerSlide(c, "tilt", "Tilt up towards the play", cc.tilt || 0, -15, 25, 1, "°") : "")
    + cornerSlide(c, "reach", "Reaches past the front row", cc.reach != null ? cc.reach : rf.reach, -40, 40, 0.5, " m");
}
/* How far a stand runs or wraps at one end, and a word on what's stopping it when another stand has the corner. */
function endControls(cfg, s, e){
  const ck = SIDE_ENDS[s][e], c = CORNERS.find(x => x.key === ck), other = c.a === s ? c.b : c.a, P = cornerPlan(c), mine = c.a === s ? {w:P.wa, r:P.ra} : {w:P.wb, r:P.rb};
  const want = {w:+cfg["wrap" + e] || 0, r:+cfg["run" + e] || 0}, stands = layoutOf() === "stands";
  if (P.cut) return `<div class="tier-h"><span>Towards the ${lower(other)}</span></div>${pair("Runs past the pitch", "run" + e, Math.max(0, want.r), 0, 40, 1, "m")}<p class="hint">Its front corner is clipped to pass the ${lower(other)}. Change that under Corners.</p>`;
  let note = "";
  if (want.w > 0.005 && mine.w < 0.005) note = `The ${lower(other)} already has this corner, so this end stops at the pitch.`;
  else if (want.w > mine.w + 0.01) note = `It meets the ${lower(other)}, ${pct(mine.w)} of the way round.`;
  else if (stands && !want.w && want.r > 0 && mine.r <= 0) note = `The ${lower(other)} already comes into this corner, so this end stops at the pitch.`;
  return `<div class="tier-h"><span>Towards the ${lower(other)}</span></div>
    <div class="row"><label>Wraps round the corner</label><output>${pct(want.w)}</output>
      <input type="range" data-wrap="${e}" min="0" max="100" step="5" value="${Math.round(want.w*100)}" aria-label="How far the stand wraps round towards the ${lower(other)}"></div>
    ${stands && !want.w ? pair("Runs past the pitch", "run" + e, want.r, -40, 60, 1, "m", "Negative stops it short of the pitch.") : ""}
    ${note ? `<p class="hint">${note}</p>` : ""}`;
}
function renderEditor(){
  fixTab(); renderTabs();
  const ed = $("editor"), hyb = isHybrid();
  // the toggle event comes a moment after a click, so note what's open now in case this redraw beats it
  ed.querySelectorAll("details[data-more]").forEach(d => { if (d.open) openMore.add(d.dataset.more); else openMore.delete(d.dataset.more); });
  if (!isBowl() && tab === "C"){
    const anyStand = CORNERS.some(c => cornerPlan(c).stand);
    ed.innerHTML = `<p class="hint">Each corner can be left open, filled by the stands either side wrapping round to meet, or given its own corner stand. Each can have its own shape, or follow the one under Layout.</p>
      ${CORNERS.map(c => { const cc = S.corners[c.key], P = cornerPlan(c), how = cornerHow(c, P), both = S.stands[c.a].tiers.length > 0 && S.stands[c.b].tiers.length > 0;
        return `<div class="cornerbox"><div class="tier-h"><span>${c.name}</span></div>
        <div class="row"><label>Corner</label><select data-cmode="${c.key}" aria-label="${c.name}">
          ${[["open","Open"],["fill","Filled by the stands"],["stand","Its own corner stand"]].concat(both && canRunOn() ? [["gap","Both run on, gap between"], ["barrier","Both run on, barrier between"]] : [], how === "part" ? [["part","Part way (set under each stand's Length)"]] : []).map(([v,l]) => `<option value="${v}"${how === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        ${CUT_GAP[how] && layoutOf() === "stands" ? "" : `<div class="row"><label>Shape</label><select data-cshape="${c.key}" aria-label="Shape of the ${c.name.toLowerCase()}">${[["", `Same as the rest (${{curved:"curved", angled:"angled", square:"right angle"}[S.cornerShape || "curved"]})`], ["curved","Curved"], ["angled","Angled"], ["square","Right angle"]].map(([v, l]) => `<option value="${v}"${(cc.shape || "") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>`}
        ${layoutOf() !== "stands" && (cc.shape || S.cornerShape) !== "square" ? `<div class="row"><label>Curve size</label><output>${cc.r >= 0 ? cc.r : S.corner} m</output>
          <input type="range" data-cr="${c.key}" min="0" max="40" step="1" value="${cc.r >= 0 ? cc.r : S.corner}" aria-label="Curve size of the ${c.name.toLowerCase()}"></div>` : ""}
        ${how === "fill" && both ? `<div class="row"><label>Where they meet</label><output>${meetText(c, P.wa)}</output>
          <input type="range" data-cmeet="${c.key}" min="0" max="100" step="5" value="${Math.round(P.wa*100)}" aria-label="Where the stands meet in ${c.name}"></div>` : ""}
        <p class="hint">${cornerSummary(c)}</p>${CORNERS.filter(d => d !== c && [d.a, d.b].some(x => x === c.a || x === c.b)).map(d => `<button class="btn link" data-act="copyCorner" data-from="${c.key}" data-to="${d.key}">Copy to the ${d.name.toLowerCase()}</button>`).join(" ")}</div>`; }).join("")}
      <button class="btn link" id="allCorners">Make all four corners match the first</button>
      ${anyStand ? `<div class="tier-h" style="margin-top:4px"><span>Corner stand tiers</span></div><p class="hint">Every corner stand uses these tiers.</p>${tierBlocks(S.cornerCustom, hyb, "cc")}<button class="btn small" data-act="addTier">Add a tier</button>` : ""}
      ${CORNERS.filter(c => cornerHow(c, cornerPlan(c)) === "stand").map(c => { const cc = S.corners[c.key]; return `<div class="cornerbox roofside"><div class="tier-h"><span>${c.name}</span></div>
        <label class="toggle"><input type="checkbox" data-corner="${c.key}" data-cf="roof"${cc.roof ? " checked" : ""}> Roof over the corner stand</label>
        ${cc.roof && rsrc(c) ? cornerRoofRows(c, cc) : ""}</div>`; }).join("") || `<p class="hint roofside">No corner has a stand of its own yet, so there's no corner roof to change. Give one its own corner stand under <b>Seats</b>.</p>`}
      <p class="hint outside">Corners have no wall settings of their own. Pick a stand to change its walls.</p>`;
  } else {
    const cfg = cfgForTab(), bowl = isBowl(), ring = hyb && tab === "B", above = hyb && !ring, side = !bowl && !ring;
    // no tiers, so no roof or walls to change: Roof and Outside ask for the stand first. Over a lower bowl there are seats to roof, and that roof brings walls with it
    const bare = side && !cfg.tiers.length, noRoof = bare && !(above && !bowlGone(tab)), noWalls = noRoof || (bare && cfg.roof.shape === "none"), first = at => `<p class="hint ${at}">Build this stand first.</p>`;
    const sty = STYLES[cfg.style] || STYLES.modern, fac = cfg.facade || {};
    const eras = {}; for (const [k,v] of Object.entries(STYLES)) (eras[v.era] = eras[v.era] || []).push([k,v]);
    ed.innerHTML = `<div class="summary" id="standSummary"></div>
      <div class="acts-row">
        <button class="btn small" data-act="addBoxes">+ Executive boxes</button>
        ${side && OPPOSITE[tab] ? `<details class="copyto"><summary class="btn small">Copy to…</summary><div><button class="btn small" data-act="mirror">The ${SIDE_NAMES[OPPOSITE[tab]].toLowerCase()}</button>${SIDES.filter(k => k !== tab && k !== OPPOSITE[tab]).map(k => `<button class="btn small" data-act="copyNext" data-to="${k}">The ${SIDE_NAMES[k].toLowerCase()}</button>`).join("")}<button class="btn small" data-act="toCorners">The corner stands</button></div></details>` : ""}
        <button class="btn small" data-act="copy">Copy settings</button>
        <button class="btn small" data-act="paste"${clipboard ? "" : " disabled"}>Paste settings</button>
        <button class="btn small" data-act="surprise">Surprise me</button>
        <button class="btn small" data-act="reset">Reset</button>
      </div>
      <div class="row"><label for="sty">Stand style</label><select id="sty" data-act-change="style">${Object.entries(eras).map(([era, list]) => `<optgroup label="${era}">${list.map(([v,o]) => `<option value="${v}"${v===cfg.style?" selected":""}>${o.label}</option>`).join("")}</optgroup>`).join("")}</select></div>
      <p class="hint">${sty.note} Picking a style changes the stand's outside: its walls, structure and look. Its tiers and roof stay as you made them (an empty stand gets the style's own).</p>
      <details class="sub" data-standlib data-more="lib"${openMore.has("lib") ? " open" : ""}><summary>Famous stands and my stands</summary><div class="inner">
        <div class="row"><label for="standPre">Start this stand from</label><select id="standPre" aria-label="Start this stand from"><option value="">Pick a stand…</option>
          <optgroup label="Famous kinds of stand">${Object.entries(STAND_PRESETS).map(([k, v]) => `<option value="p:${k}">${esc(v.label)}</option>`).join("")}</optgroup>
          ${readStands().length ? `<optgroup label="My stands">${readStands().map((x, i) => `<option value="m:${i}">${esc(x.name)}</option>`).join("")}</optgroup>` : ""}</select></div>
        <p class="hint">It keeps this stand's place, length and name, and brings in the tiers, roof and walls. Undo if you liked it better before.</p>
        <div class="saverow"><input type="text" id="standName" maxlength="30" placeholder="Name this stand" aria-label="Name for this stand"><button class="btn small" data-act="saveStand">Save to my stands</button></div>
        ${readStands().length ? `<ul class="savelist">${readStands().map((x, i) => `<li><span>${esc(x.name)}</span><button class="mini" data-act="delStand" data-i="${i}">Delete</button></li>`).join("")}</ul>` : ""}
      </div></details>
      ${ring ? "" : `<div class="scales"><span>Quick size:</span>${Object.entries(SCALES).map(([k,v]) => `<button class="btn small" data-act="scale" data-scale="${k}">${v.label}</button>`).join("")}</div>`}
      ${(side && layoutOf() === "stands") || (above && SIDE_ENDS[tab]) ? `<details class="sub" open><summary>${above ? "Length" : "Position and length"}</summary><div class="inner">
        ${above ? "" : check("Same distance from the play as the other stands", "distSame", cfg.dist == null)}
        ${above || cfg.dist == null ? "" : pair("Distance from the play", "dist", cfg.dist, Math.max(1, hardStop()), 80, 0.5, "m")}
        <p class="hint">${above ? "How far round into each corner this stand's tiers carry on over the bowl." : "How far this stand runs past the pitch, or wraps round into the corner, at each end. Two stands that wrap in meet up."}</p>
        ${[0, 1].map(e => endControls(cfg, tab, e)).join("")}
        ${above ? check("Square off the ends (rows run straight to an open end rather than fanning out; where it meets another stand it still curves round to join it)", "squareEnds", !!cfg.squareEnds) : ""}</div></details>` : ""}
      ${above ? `<p class="hint">These tiers sit on top of the lower bowl and follow its shape. Remove them all to leave just the bowl here, with or without a roof.${bowlGone(tab) ? " The lower bowl is left out on this side, so they start at ground level." : ""}</p>` : ""}
      ${bowl || ring ? bowlShapeBlock() : ""}
      ${tierBlocks(cfg.tiers, above && !bowlGone(tab), "", (bowl || ring) && S.bowl.varyRows, !bowl && !ring)}
      ${noRoof ? first("roofside") : ""}${noWalls ? first("outside") : ""}
      ${cfg.tiers.length < MAX_TIERS ? `<button class="btn small" data-act="addTier" data-also="${noRoof ? "roof " : ""}${noWalls ? "outside" : ""}">Add a tier</button>` : `<p class="hint">${MAX_TIERS} tiers is as high as it goes.</p>`}
      ${ring ? `<p class="hint roofside">The lower bowl has no roof of its own. Pick a stand to change its roof.</p>` : noRoof ? "" : (gUnder() ? "" : `<div class="acts-row roofside"><button class="btn small" data-act="toggleRoof">${cfg.roof.shape === "none" ? "+ Roof" : "Remove roof"}</button><button class="btn small" data-act="altRoof">Try another roof</button></div>`) + roofBlock(cfg, bowl)}
      ${ring ? `<p class="hint outside">The lower bowl has no outside walls of its own. Pick a stand to change its walls.</p>` : noWalls ? "" : S.arch && S.arch.skin && S.arch.skin !== "none" ? `<p class="hint outside">This stand's outside is covered by the skin round the whole ground. Change it under <b>Architecture → Outside of the ground</b>, below.</p>` : `<details class="sub walls" open><summary>Outside walls</summary><div class="inner">
        ${pick("Look", "facade.look", FACADE_LOOKS[fac.look] ? fac.look : sty.look || "plain", FACADE_LOOKS)}
        ${colourPick("Wall colour", "facade.colour", fac.colour, "#" + (sty.clad || 0x888888).toString(16).padStart(6, "0"))}
        ${colourPick("Accent colour", "facade.accent", fac.accent, "#d9d2c2")}
        <p class="hint">The accent colours the trims, bands, ribs and fins.</p>
        ${!["brick", "timber", "deco", "concrete", "grid"].includes(FACADE_LOOKS[fac.look] ? fac.look : sty.look || "plain") ? `<p class="hint">This look has no windows of its own: pick brick, timber, art deco, concrete or windows all over to choose them.</p>` : (() => { const w = fac.windows == null ? 1 : fac.windows, z = fac.winSize || 1, near = Object.keys(WINDOW_LOOKS).sort((a, b) => { const d = k => Math.abs(WINDOW_LOOKS[k][1][0] - w) + Math.abs(WINDOW_LOOKS[k][1][1] - z); return d(a) - d(b); })[0];
          return pick("Windows", "facade.winLook", near, Object.fromEntries(Object.entries(WINDOW_LOOKS).map(([k, v]) => [k, v[0]]))); })()}
        ${["fins", "glass", "exposed", "veil", ...ANY_HEIGHT].includes(FACADE_LOOKS[fac.look] ? fac.look : sty.look || "plain") ? "" : pick("Street level", "facade.street", fac.street != null ? fac.street : fac.concourse ? "glass" : "", STREET_LEVELS)}
        <div class="row"><label for="facSign">Lettering</label><input type="text" id="facSign" data-p="facade.sign" maxlength="30" value="${esc(fac.sign || "")}" placeholder="e.g. YOUR CLUB" aria-label="Lettering"></div>
        ${fac.sign ? pick("Lettering goes", "facade.signAt", fac.signAt || "wall", {wall:"On the outside wall", roof:"Along the roof front"}) + colourPick("Lettering colour", "facade.signColour", fac.signColour, "#ffffff") : ""}
        ${check("Stair towers", "facade.towers", fac.towers)}${check("Entrance gates", "facade.gates", fac.gates)}${check("A grand main entrance: glass reception, canopy, forecourt with flags, ticket office and shop", "facade.mainEntrance", !!fac.mainEntrance)}
        ${sty.era === "Traditional" && cfg.roof && cfg.roof.shape !== "none" ? check("Leitch gable with the club's name in the middle of the roof", "facade.gable", fac.gable) : ""}
        ${pick("Stand clock", "facade.clock", fac.clock || "", {"":"None", roof:"On the roof, facing the pitch", wall:"On the back wall, facing the street"})}
        <button class="btn link" data-act="seeOutside">See it from the street</button></div></details>`}`;
  }
  refreshOutputs(); renderSummary(); renderGroundRoof(); markEditor(); sortEditor();
}
/* Seats, Roof and Outside share this one editor: each tab shows its own part of it (data-also: other tabs it shows on too). */
function sortEditor(){
  const at = STAND_PANES.includes(pane) ? pane : "seats";
  for (const el of $("editor").children) el.classList.toggle("off", !(el.dataset.also || "").includes(at) && at !== (el.matches("details.roof, .roofside") ? "roof" : el.matches("details.walls, .outside") ? "outside" : "seats"));
}
function renderSummary(){
  const el = $("standSummary"); if (!el || !LAST) return;
  const si = LAST.standInfo[tab]; const name = tabName(tab);
  const mine = (tab === "B" ? mergeParts(LAST.parts) : foldBowlIntoSides(mergeParts(LAST.parts), LAST.bowlSides, LAST.bowlKinds)).filter(p => p.key === tab), tiers = [].concat(...mine.map(p => p.tiers || [])); // on a lower bowl, the bowl in front counts too
  const places = mine.length ? mine.reduce((a, p) => a + p.seats, 0) : si && si.seats, bowlNote = mine.some(p => p.bowlSeats) ? ` (with ${fmt(mine.reduce((a, p) => a + (p.bowlSeats || 0), 0))} in the lower bowl)` : "";
  el.innerHTML = si ? `<b>${name}</b>${tab === "C" ? "" : `<span>${fmt(si.width)} m long</span>`}<span>${fmt(si.depth)} m deep</span><span>${fmt(si.height)} m high</span><span>${fmt(places)} fans${bowlNote}</span>` +
    (tiers.length ? `<div class="tierlist">${tiers.map(t => `<span><em>${esc(t.name)}</em> ${fmt(t.seats)} · ${t.rows} ${t.rows === 1 ? "row" : "rows"} of ${({executive:"executive boxes", standing:"terracing", bench:"benches"})[TYPES[t.type].short] || TYPES[t.type].short}</span>`).join("")}</div>` : "")
    : `<b>${name}</b><span>Nothing built here yet.</span>`;
}
function refreshOutputs(){
  const arr = (!isBowl() && tab === "C") ? S.cornerCustom : (cfgForTab() || {}).tiers || [];
  arr.forEach((tr,k) => {
    const rk = $("o-rk-"+k); if (!rk) return;
    const lim = tr.type === "terrace" ? S.limits.terraceRake : S.limits.seatRake;
    const info = LAST && LAST.steepInfo[tab];
    const v = tr.auto ? (info && info[k] ? info[k] : 0) : tr.rake, over = v > lim + 0.05;
    rk.textContent = (tr.auto ? (v ? "up to " + Math.round(v) + "°" : "auto") : tr.rake + "°") + (over ? " · over " + lim + "°" : "");
    rk.classList.toggle("over", over);
    // rows the plot leaves off: say so under the rows, or adding rows looks like it does nothing
    const rowsIn = $("editor").querySelector(`input[type=range][data-p$="tiers.${k}.rows"]`), note = rowsIn && rowsIn.closest(".pair").querySelector(".note");
    if (note){ const c = LAST && LAST.cutInfo && LAST.cutInfo[tab] && LAST.cutInfo[tab][k], word = tr.type === "terrace" ? "steps" : "rows";
      note.innerHTML = (tr.rows*S.types[tr.type].row).toFixed(1) + " m deep" + (c && c.fit < c.want ? ` · <span class="cut">Only ${c.fit} of ${c.want} ${word} fit ${LAST.poly ? "inside the plot" : "clear of the surroundings"}</span>` : ""); }
  });
}
/* keep: the stand already has tiers, and only its architecture is being changed in the editor. Its tiers and roof stay
   exactly as they are; the style changes the outside (walls, structure and look), and its lettering, clock and main
   entrance carry over. An empty stand, or Surprise me, takes the style's own tiers and roof as well. */
function applyStyle(cfg, key, ring, keep){
  const st = STYLES[key], tiers = st.tiers(), was = cfg.facade || {};
  cfg.style = key; cfg.facade = Object.assign({}, st.facade);
  if (keep && cfg.tiers.length){ for (const k of ["sign", "signAt", "signColour", "clock", "mainEntrance"]) if (was[k] != null) cfg.facade[k] = was[k]; return; }
  cfg.tiers = ring ? tiers.slice(0, 1) : isHybrid() ? (tiers.length > 1 ? tiers.slice(1) : tiers) : tiers;
  const roof = st.roof(); if (isBowl() && roof.shape === "gable") roof.shape = "slope"; cfg.roof = roof;
}
function targetObj(){ return (!isBowl() && tab === "C") ? {tiers:S.cornerCustom} : cfgForTab(); }
const getPath = (obj, path) => path.split(".").reduce((o, k) => o == null ? o : o[k], obj);
/* Redraw the editor without losing the typing cursor (for when lettering appears or goes and its options change). */
function renderEditorKeepFocus(el){ const id = el.id, pos = el.selectionStart; renderEditor(); const n = id && document.getElementById(id); if (n){ n.focus(); try { n.setSelectionRange(pos, pos); } catch(e) {} } }
function setPath(obj, path, val){
  const parts = path.split("."); if (parts[0] === "cc"){ obj = {tiers:S.cornerCustom}; parts.shift(); }
  let o = obj; for (let i=0;i<parts.length-1;i++) o = o[parts[i]] = o[parts[i]] || {};
  const last = parts[parts.length-1];
  if (last === "trim"){ o.trim0 = o.trim1 = val; return; } // one distance for both ends
  if (last === "cover"){ const v = val/100; o.coverFrom = (1 - v)/2; o.coverTo = (1 + v)/2; return; } // the middle part of the stand
  if (last === "support" && String(val).startsWith("col:")){ o.support = "columns"; o.colAt = val.slice(4); return; } // pillars, and where they stand
  if (last === "winLook"){ [o.windows, o.winSize] = WINDOW_LOOKS[val][1]; return; }
  if (last === "shape" && parts.includes("tiers")){ o.taper = val === "curve" ? o.taper || .4 : 0; if (val === "wedge") o.rowsEnd = o.rowsEnd == null ? Math.max(1, Math.round(o.rows*.6)) : o.rowsEnd; else delete o.rowsEnd; return; }
  if (last === "endRows"){ o.taper = clamp(1 - val/o.rows, 0, 1); return; } // rows left at each end of a tier that curves down
  if (last === "curve" || last === "opening" || last === "entryAt" || last === "edge" || last === "taper" || last === "coverFrom" || last === "coverTo") val = val/100;
  o[last] = val;
}
$("editor").addEventListener("toggle", e => { const d = e.target; if (d.dataset && d.dataset.more){ if (d.open) openMore.add(d.dataset.more); else openMore.delete(d.dataset.more); } }, true);
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (!b) return; selectTab(b.dataset.tab, false); });
$("editor").addEventListener("input", e => {
  const el = e.target, p = el.dataset.p;
  if (el.dataset.cmeet){ const c = CORNERS.find(x => x.key === el.dataset.cmeet), v = +el.value/100; S.stands[c.a].wrap1 = v; S.stands[c.b].wrap0 = 1 - v;
    el.parentElement.querySelector("output").textContent = meetText(c, v); changed(false, true); return; }
  if (el.dataset.cr){ S.corners[el.dataset.cr].r = +el.value; el.parentElement.querySelector("output").textContent = el.value + " m"; changed(false, true); return; }
  if (el.dataset.croof){ S.corners[el.dataset.croof][el.dataset.cf] = +el.value; el.parentElement.querySelector("output").textContent = el.value + el.dataset.unit; changed(false, true); return; }
  if (el.dataset.wrap){ const cfg = cfgForTab(); cfg["wrap" + el.dataset.wrap] = +el.value/100; el.parentElement.querySelector("output").textContent = el.value + "%"; changed(false, true); return; }
  if (!p || el.tagName === "SELECT") return;
  if (el.type === "checkbox"){
    if (p === "roofAlign"){ S.roofAlign = el.checked; renderEditor(); changed(); return; }
    if (p === "squareOff"){ squareOff(tab, el.checked); renderEditor(); changed(); return; }
    if (p === "roof.level"){ setPath(targetObj(), p, el.checked); renderEditor(); changed(); return; }
    if (p === "bowlVary"){ S.bowl.varyRows = el.checked;
      if (el.checked) S.bowl.tiers.forEach(tr => { tr.sideRows = {N:tr.rows, S:tr.rows, E:tr.rows, W:tr.rows}; tr.sideType = {N:tr.type, S:tr.type, E:tr.type, W:tr.type}; });
      else S.bowl.tiers.forEach(tr => { if (tr.sideRows) tr.rows = Math.max(1, ...SIDES.filter(s2 => !bowlGone(s2)).map(s2 => tr.sideRows[s2] != null ? tr.sideRows[s2] : tr.rows)); }); // keep the deepest side
      renderEditor(); changed(); return; }
    if (p === "distSame"){ cfgForTab().dist = el.checked ? null : (LAST ? LAST.set : S.setback); renderEditor(); changed(); return; }
    setPath(targetObj(), p, el.checked);
    if (p.endsWith(".auto") || p === "groof.under") renderEditor();
    changed(); return;
  }
  if (el.type === "color"){ if (p.startsWith("gr.")) groundRoofOf()[p.slice(3)] = el.value; else setPath(targetObj(), p, el.value); changed(false, true); return; }
  if (el.type === "text"){ const had = !!getPath(targetObj(), p); setPath(targetObj(), p, el.value.replace(/[<>"'`\\]/g, "").slice(0, 30)); if (had !== !!el.value) renderEditorKeepFocus(el); changed(false, true); return; }
  const v = typed(el); if (!isFinite(v)) return;
  setPath(targetObj(), p, p.includes(".sideRows.") ? clamp(Math.round(v), 0, 120) : el.type === "number" && p.endsWith("rows") ? Math.max(1, Math.round(v)) : v);
  $("editor").querySelectorAll(`[data-p="${p}"]`).forEach(o => { if (o !== el) o.value = el.value; });
  if ((p.endsWith(".taper") && v > 0 || p.endsWith(".endRows") && v < getPath(targetObj(), p.replace(/endRows$/, "rows"))) && tab !== "B"){ const rf = targetObj().roof; if (rf && rf.level !== false){ rf.level = false; const cb = $("editor").querySelector('[data-p="roof.level"]'); if (cb) cb.checked = false; } } // a stand's tier curving down takes its roof (and back) down with it
  if (p.endsWith(".rows")){ const tr = p.split(".").slice(-2)[0], tier = targetObj().tiers[+tr]; const note = el.closest(".pair").querySelector(".note"); if (note) note.textContent = (tier.rows*S.types[tier.type].row).toFixed(1) + " m deep"; }
  refreshOutputs(); changed(false, el.type === "range");
});
$("editor").addEventListener("change", e => {
  const el = e.target; if (el.type === "number") el.value = typed(el); // (the box shows what was really used)
  if (el.id === "standPre" && el.value){ const [kind, key] = el.value.split(":"), from = kind === "p" ? STAND_PRESETS[key] && STAND_PRESETS[key].cfg() : (readStands()[+key] || {}).cfg;
    if (from){ applyStandCfg(clone(from)); flash(`<b>${esc(kind === "p" ? STAND_PRESETS[key].label : readStands()[+key].name)}.</b> ${kind === "p" ? esc(STAND_PRESETS[key].note) : ""}`, UNDO); } return; }
  if (el.dataset.wrap){ renderEditor(); return; } // runs and notes depend on how far it wraps
  if (el.dataset.cmode){ const c = CORNERS.find(x => x.key === el.dataset.cmode); if (el.value !== "part") setCorner(c, el.value); renderEditor(); changed(); return; }
  if (el.dataset.cshape){ const cc = S.corners[el.dataset.cshape]; if (el.value) cc.shape = el.value; else delete cc.shape; renderEditor(); changed(); return; }
  if (el.dataset.cmeet || el.dataset.croof || el.dataset.cr){ renderEditor(); return; }
  if (el.dataset.corner){ const cc = S.corners[el.dataset.corner], f = el.dataset.cf; cc[f] = el.type === "checkbox" ? el.checked : el.value; renderEditor(); changed(); return; }
  if (el.dataset.actChange === "style"){ applyStyle(cfgForTab(), el.value, isHybrid() && tab === "B", true); renderEditor(); changed(); return; }
  if (el.tagName === "SELECT" && el.dataset.p && /(^|\.)tiers\.\d+\.support$/.test(el.dataset.p)){ // a tier held up by pillars, towers or nothing (not a roof's structure)
    const tr = el.dataset.p.split(".").slice(0, -1).reduce((o, k) => o[k], el.dataset.p.startsWith("cc.") ? {cc:{tiers:S.cornerCustom}} : targetObj());
    tr.pillars = el.value === "pillars"; if (el.value === "towers") tr.hold = "towers"; else delete tr.hold; renderEditor(); changed(); return; }
  if (el.type === "color") return;
  if (el.tagName === "SELECT" && el.dataset.p && el.dataset.p.includes(".sideType.")){ // keep the side as deep as it was
    const parts = el.dataset.p.split("."), side = parts.pop(), tr = parts.slice(0, -1).reduce((o, k) => o[k], targetObj());
    const from = sideTypeOf(tr, side), rows = sideRowsOf(tr, side);
    tr.sideType = Object.assign({}, tr.sideType, {[side]: el.value});
    tr.sideRows = Object.assign({}, tr.sideRows, {[side]: Math.max(1, Math.round(rows*S.types[from].row/S.types[el.value].row))});
    renderEditor(); changed(); return; }
  if (el.dataset.p === "roof.shape" && el.value === "ground" && groundRoofOn() && tab in S.stands){ cfgForTab().groof = Object.assign({}, cfgForTab().groof, {under:true}); renderEditor(); changed(); return; } // a stand left out goes back under it
  if (el.dataset.p === "roof.shape" && (el.value === "ground" || gUnder())){ // the one roof over the whole ground, picked like any other roof shape (or left for this stand's own)
    groundRoofOf().on = el.value === "ground"; $("grOn").checked = groundRoofOf().on; if (el.value !== "ground") cfgForTab().roof = Object.assign({}, cfgForTab().roof, {shape: el.value});
    renderGroundRoof(); renderEditor(); changed(); return; }
  if (el.tagName === "SELECT" && el.dataset.p){ setPath(targetObj(), el.dataset.p, el.value);
    if (el.value === "curve" && tab !== "B" && targetObj().roof) targetObj().roof.level = false; // the roof sweeps down with the tier
    renderEditor(); changed(); }
});
$("editor").addEventListener("click", e => {
  const pc = e.target.closest("[data-piece]");
  if (pc){ const k = pc.dataset.piece, gone = Object.assign({}, S.bowl.removed), was = !!gone[k];
    gone[k] = !was;
    if (SIDE_ENDS[k]) for (const ck of SIDE_ENDS[k]){ // a side takes the corners at its ends with it, and brings them back where the other side is built
      const c = CORNERS.find(x => x.key === ck), other = c.a === k ? c.b : c.a;
      if (!was) gone[ck] = true; else if (!gone[other]) gone[ck] = false; }
    if (BOWL_PIECES.every(x => gone[x])) return flash("<b>A bowl needs at least one part.</b> Build another side first.");
    for (const x in gone) if (!gone[x]) delete gone[x];
    S.bowl.removed = gone; renderEditor(); changed(); return; }
  const b = e.target.closest("[data-act]"); if (!b) { if (e.target.id === "allCorners"){ // the first corner's set-up, stand by stand, in all four
      const v = clone(S.corners.NE), N0 = S.stands.N, E0 = S.stands.E, wa = N0.wrap1 || 0, wb = E0.wrap0 || 0, ra = N0.run1 || 0, rb = E0.run0 || 0;
      for (const c of CORNERS){ S.corners[c.key] = clone(v); const sw = v.cut && "EW".includes(c.a); Object.assign(S.stands[c.a], {wrap1:wa, run1:sw ? rb : ra}); Object.assign(S.stands[c.b], {wrap0:wb, run0:sw ? ra : rb}); }
      renderEditor(); changed(); } return; }
  const act = b.dataset.act, cfg = cfgForTab(), arr = tiersEditable();
  const say = m => flash(m);
  if (act === "addTier"){ if (arr.length >= MAX_TIERS) return say(`<b>${MAX_TIERS} tiers is as high as a stand goes.</b>`);
    if (pane !== "seats") showPane("seats"); // (pressed on Roof or Outside, on a stand not built yet)
    const k = arr.length; arr.push(t("seated", [18,14,12][k] || 10, Math.min(34, 22 + 4*k), true, k ? {over: k > 1 ? -2 : 3, gap:3.6} : {})); }
  if (act === "removeTier"){ arr.splice(+b.dataset.k, 1); if (!arr.length && (isBowl() || (isHybrid() && tab === "B"))) arr.push(t("seated",16,22)); }
  if (act === "moveTier"){ const k = +b.dataset.k, to = +b.dataset.to; if (to < 0 || to >= arr.length) return; // swap it with its neighbour: each keeps its own settings
    [arr[k], arr[to]] = [arr[to], arr[k]]; }
  if (act === "addBoxes"){ if (arr.length >= MAX_TIERS) return say(`<b>${MAX_TIERS} tiers is as high as a stand goes.</b> Remove one first.`);
    const at = Math.min(1, arr.length); arr.splice(at, 0, t("exec", 4, 22, true, at || isHybrid() ? {over:2, gap:3.6} : {})); }
  if (act === "toggleRoof"){ cfg.roof = cfg.roof.shape === "none" ? STYLES[cfg.style].roof() : Object.assign({}, cfg.roof, {shape:"none"}); if (cfg.roof.shape === "none" && STYLES[cfg.style].roof().shape === "none" && b.textContent.includes("+")) cfg.roof = R("slope"); }
  if (act === "famousRoof") return applyFamousRoof(b.dataset.f);
  if (act === "clearColour" && b.dataset.cp.startsWith("gr.")) delete groundRoofOf()[b.dataset.cp.slice(3)];
  else if (act === "clearColour"){ const parts = b.dataset.cp.split("."), tr = parts.slice(0, -1).reduce((o, k) => o[k], b.dataset.cp.startsWith("cc.") ? {cc:{tiers:S.cornerCustom}} : targetObj()); delete tr[parts[parts.length-1]]; }
  if (act === "bowlShape"){ const [label, gone] = BOWL_SHAPES[b.dataset.shape]; S.bowl.removed = {}; for (const k of gone) S.bowl.removed[k] = true;
    flash(`<b>${label}.</b> Tap the plan to fine-tune it.`, UNDO); }
  if (act === "mirror"){ const m2 = clone(cfg); [m2.run0, m2.run1, m2.wrap0, m2.wrap1] = [cfg.run1, cfg.run0, cfg.wrap1, cfg.wrap0]; // the opposite stand runs the other way round
    S.stands[OPPOSITE[tab]] = m2; flash(`<b>Copied</b> to the ${SIDE_NAMES[OPPOSITE[tab]].toLowerCase()}.`, UNDO); }
  if (act === "toCorners"){ if (!cfg.tiers.length) return say("<b>This stand has no tiers to copy.</b>"); S.cornerCustom = clone(cfg.tiers); // corner stands take their style from the stands either side
    for (const c of CORNERS) S.corners[c.key].roof = cfg.roof.shape !== "none";
    flash(CORNERS.some(c => cornerPlan(c).stand) ? "<b>Copied</b> to the corner stands." : "<b>Copied.</b> Set a corner to <b>Its own corner stand</b> under Corners to see it.", UNDO); }
  if (act === "copyNext"){ const k = b.dataset.to, keep = {}; for (const f of OWN_PLACE) if (f in S.stands[k]) keep[f] = S.stands[k][f];
    S.stands[k] = Object.assign(withoutPlace(cfg), keep); // its own length and corners stay
    flash(`<b>Copied</b> to the ${SIDE_NAMES[k].toLowerCase()}.`, UNDO); }
  if (act === "copyCorner"){ const c = CORNERS.find(x => x.key === b.dataset.from), d = CORNERS.find(x => x.key === b.dataset.to), X = [c.a, c.b].find(x => x === d.a || x === d.b);
    const end = (q, k) => k === q.a ? 1 : 0, get = (q, k) => ({w:S.stands[k]["wrap" + end(q, k)] || 0, r:S.stands[k]["run" + end(q, k)] || 0}); // mirrored across the stand they share
    const sh = get(c, X), ot = get(c, X === c.a ? c.b : c.a), put = (k, v) => Object.assign(S.stands[k], {["wrap" + end(d, k)]:v.w, ["run" + end(d, k)]:v.r});
    S.corners[d.key] = clone(S.corners[c.key]); put(X, sh); put(X === d.a ? d.b : d.a, ot); flash(`<b>Copied</b> to the ${d.name.toLowerCase()}.`, UNDO); }
  if (act === "seeOutside"){ goCam("exterior"); return; }
  if (act === "saveStand"){ const nm = cleanName($("standName").value || "").trim() || "My stand " + (readStands().length + 1), list = readStands();
    const keep = clone(cfg); for (const k of ["dist","run0","run1","wrap0","wrap1","name","share","removed","varyRows"]) delete keep[k];
    list.unshift({name:nm, cfg:keep}); if (!writeStands(list.slice(0, 40))) return; flash(`<b>Saved “${esc(nm)}”</b> to your stands. Pick it from <b>Start this stand from</b> on any stand, in any design.`); renderEditor(); return; }
  if (act === "delStand"){ const list = readStands(), gone = list.splice(+b.dataset.i, 1)[0]; if (!writeStands(list)) return;
    flash(`<b>Deleted “${esc(gone ? gone.name : "")}”.</b>`, {label:"Undo", run:() => { const l2 = readStands(); l2.splice(+b.dataset.i, 0, gone); writeStands(l2); renderEditor(); }}); renderEditor(); return; }
  if (act === "copy"){ clipboard = clone(cfg); say("<b>Copied.</b> Pick another stand and paste."); renderEditor(); return; }
  if (act === "paste" && clipboard){ const c2 = withoutPlace(clipboard); if (isHybrid() && tab === "B") c2.tiers = c2.tiers.slice(0,1); Object.assign(cfg, c2); }
  if (act === "reset"){ const fresh = mk(cfg.style); if (isHybrid()) fresh.tiers = tab === "B" ? fresh.tiers.slice(0,1) : overBowl(fresh.tiers); Object.assign(cfg, fresh); }
  if (act === "scale"){ const sc = SCALES[b.dataset.scale]; cfg.tiers = sc.tiers(); if (isHybrid()) cfg.tiers = overBowl(cfg.tiers); if (cfg.roof.shape !== "none") Object.assign(cfg.roof, sc.roof); }
  if (act === "altRoof"){ const rnd = a => a[Math.floor(Math.random()*a.length)];
    cfg.roof = R(rnd(["slope","slope","gable"]), {mat:rnd(Object.keys(ROOF_MATS)), support:rnd(Object.keys(ROOF_SUPPORTS)), reach:r05(-6 + Math.random()*12), lift:r05(3 + Math.random()*7), tilt:Math.round(-4 + Math.random()*14), curve:Math.random() < .4 ? +(Math.random()*.8).toFixed(2) : 0});
    if (isBowl() && cfg.roof.shape === "gable") cfg.roof.shape = "slope"; }
  if (act === "surprise"){ const keys = Object.keys(STYLES).filter(k => k !== cfg.style), k = keys[Math.floor(Math.random()*keys.length)], st = STYLES[k];
    cfg.style = k; cfg.facade = Object.assign({}, st.facade); const ro = st.roof(); if (ro.shape !== "none" || cfg.roof.shape === "none") cfg.roof = Object.assign(ro, {shape: isBowl() && ro.shape === "gable" ? "slope" : ro.shape});
    flash(`<b>Restyled as ${st.label}.</b> Tiers kept as they were.`, UNDO); }
  renderEditor(); changed();
});

/* ================= one roof over the whole ground ================= */
const groundRoofOf = () => (S.groundRoof = Object.assign({}, GROUND_ROOF, S.groundRoof || {}));
function renderGroundRoof(){
  const box = $("groundRoof"), on = groundRoofOn(); box.hidden = !on; if (!on){ box.innerHTML = ""; return; }
  const gr = groundRoofOf(), p = k => "gr." + k;
  const famous = Object.fromEntries([["", "Pick one…"], ...Object.entries(FAMOUS_ROOFS).map(([k, f]) => [k, f.label])]);
  box.innerHTML = `${pick("Start from a famous roof", p("famous"), "", famous)}${pick("Outline", p("shape"), gr.shape, GROUND_ROOF_SHAPES)}${pick("Cover", p("cover"), gr.cover, GROUND_ROOF_COVER)}
    ${gr.cover === "closed" ? pair("Opening in the middle", p("opening"), Math.round((gr.opening||0)*100), 0, 90, 5, "%") : ""}
    ${pick("Material", p("mat"), gr.mat, ROOF_MATS)}${pick("Structure", p("support"), gr.support, GROUND_ROOF_SUPPORTS)}
    ${gr.support !== "none" ? `<div class="row colour"><label>Steel colour</label><input type="color" data-p="gr.colour" value="${gr.colour || "#e9ecee"}" aria-label="Steel colour"></div>` : ""}
    ${pair("Reaches past the front row", p("reach"), gr.reach, -20, 40, 0.5, "m", gr.shape === "follow" ? "Negative leaves the front rows open." : "Measured halfway along the long sides. Negative leaves the front rows open.")}
    ${gr.cover !== "closed" ? pick("Height", p("height"), gr.height || "level", GROUND_ROOF_HEIGHTS) : ""}${pair(gr.height === "stands" && gr.cover !== "closed" ? "Height above each stand" : "Height above the tallest stand", p("lift"), gr.lift, 1.5, 40, 0.5, "m")}
    ${pair("Tilt up towards the play", p("tilt"), gr.tilt, -15, 25, 1, "°")}${pair("Curve", p("curve"), Math.round((gr.curve||0)*100), 0, 100, 5, "%")}
    ${check("Close in the outside, from the roof down to the backs of the stands", p("wall"), gr.wall)}`;
}
/* A famous roof: its settings, and the architecture that goes with it (its own arch, ramps or skin, and none left over from another). */
function applyFamousRoof(k){ const f = FAMOUS_ROOFS[k]; if (!f) return;
  Object.assign(groundRoofOf(), {colour:"", sheet:"", height:"level"}, f.roof, {on:true}); $("grOn").checked = true; S.arch = Object.assign({}, S.arch || {}, {arch:false, ramps:false, skin:"none"}, f.arch || {});
  renderGroundRoof(); renderEditor(); changed(); toast(`<b>${esc(f.label.split(":")[0])}.</b> Everything stays editable.`); }
$("grOn").addEventListener("change", e => { groundRoofOf().on = e.target.checked; renderGroundRoof(); renderEditor(); changed(); });
$("groundRoof").addEventListener("input", e => { const el = e.target, p = el.dataset.p; if (!p || el.tagName === "SELECT") return;
  const key = p.slice(3), gr = groundRoofOf();
  if (el.type === "checkbox"){ gr[key] = el.checked; changed(); return; }
  if (el.type === "color"){ gr[key] = el.value; changed(false, true); return; }
  const v = typed(el); if (!isFinite(v)) return;
  gr[key] = key === "curve" || key === "opening" ? v/100 : v;
  $("groundRoof").querySelectorAll(`[data-p="${p}"]`).forEach(o => { if (o !== el) o.value = el.value; });
  changed(false, el.type === "range"); });
$("groundRoof").addEventListener("change", e => { const el = e.target; if (el.type === "number") el.value = typed(el); if (el.tagName !== "SELECT" || !el.dataset.p) return;
  const key = el.dataset.p.slice(3); if (key === "famous"){ applyFamousRoof(el.value); return; }
  groundRoofOf()[key] = el.value; renderGroundRoof(); changed(); });

