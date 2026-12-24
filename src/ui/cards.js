/* ================= results cards =================
   The Results tab in a fan's words. Each check raises a warning with its exact figures (they're listed under Details);
   here warnings with the same cause share one card: a short title, how many tiers or stands, a plain sentence and a button. */

/* Which card a warning goes on: the one it names itself, or the kind of check it came from. */
const cardId = i => i.card || (/^(C|steep|walk|evac|emerg|head|cant|float|match|road):/.test(i.key) ? i.key.split(":")[0] : i.key.replace(/^type:\w+:/, "type:"));
const seatsHit = l => { const n = l.reduce((a, i) => a + Math.round(i.seats || 0), 0), bad = l.reduce((a, i) => a + Math.round(i.badly || 0), 0); return `${fmt(n)} seats have part of the pitch hidden` + (bad ? `, ${fmt(bad)} of them badly.` : "."); };
/* Each card: its title, what a fan would notice ([one, several] or worked out from its warnings), and what it counts. */
const CARDS = {
  C:["Heads in the way", ["This tier isn't steep enough, so fans can't see properly over the people in front.", "These tiers aren't steep enough, so fans can't see properly over the people in front."], "tier"],
  front:["Front rows too high", "The front rows are too high up to see the near edge of the pitch.", "tier"],
  far:["Too far away", "The fans at the very back are too far from the pitch to follow the game well."],
  pillar:["Pillars in the way", seatsHit, "stand"], overhang:["Tier above in the way", seatsHit, "stand"], roof:["Roof in the way", seatsHit, "stand"], mast:["Masts in the way", seatsHit, "stand"],
  screen:["Screen in the way", seatsHit, "stand"], arch:["Arch in the way", seatsHit, "stand"], dugout:["Dugouts or tunnel in the way", seatsHit, "stand"], boards:["Advertising boards in the way", seatsHit, "stand"],
  steep:["Too steep", ["This tier is steeper than the rules allow, so the steps would feel unsafe.", "These tiers are steeper than the rules allow, so the steps would feel unsafe."], "tier"],
  evac:["Slow to empty", ["Fans here would wait too long to get out at the end of the match.", "Fans in these tiers would wait too long to get out at the end of the match."], "tier"],
  emerg:["Slow to clear in an emergency", ["It would take too long to get everyone out of this tier in an emergency.", "It would take too long to get everyone out of these tiers in an emergency."], "tier"],
  walk:["Too far to the exits", "Some fans have a long walk to get in or out.", "tier"],
  "type:row":["Not enough legroom", "The rows are too close together for comfort."], "type:width":["Seats too narrow", "Fans would be squeezed in shoulder to shoulder."],
  "type:density":["Terraces too packed", "Too many fans are squeezed onto the terraces."], "type:barrier":["Too few crush barriers", "The barriers on the terraces are too far apart to hold back a surge."],
  "gang:every":["Too few gangways", "Fans in the middle of a row have too many people to squeeze past."], "gang:end":["End rows too long", "Fans at the closed end of a row have too many people to squeeze past."], "gang:width":["Gangways too narrow", "Fans would struggle to pass each other on the steps."],
  "access:spaces":["Too few wheelchair spaces", "A ground this size should have room for more fans who use wheelchairs."],
  "away:none":["Away end has no seats", "The away fans have been put in a stand with nowhere to sit."], "away:home":["Home and away fans together", "The away fans are in the home end. Move one of them."],
  "site:floor":["Pitch doesn't fit the plot", "The plot of land is too small for the pitch."], over:["Over the edge of the plot", ["This stand runs past its plot of land.", "These stands run past their plot of land."], "stand"],
  "site:roof":["Roof over the edge of the plot", "The roof runs past the plot of land."], "bowl:closed":["Roof can't close", "With parts of the bowl left out, there's nothing to hold a closed roof, so it's built open."],
  head:["Low ceiling", "Fans in the back rows below have very little room over their heads.", "tier"], cant:["Big overhang", ["This tier reaches a long way out over the one below. Fun here, ambitious in real life.", "These tiers reach a long way out over the ones below. Fun here, ambitious in real life."], "tier"],
  float:["Floating tier", "There's nothing to be seen holding it up.", "tier"], "dugouts:fit":["Dugouts don't fit", "There isn't enough room for them between the touchline and the stand."],
  match:["Roofs don't line up", ["This stand is too tall for its roof to line up with its neighbour's. Take some rows off to match them.", "These stands are too tall for their roofs to line up with their neighbours'. Take some rows off to match them."], "stand"],
  road:["Built over a road", "Some seats are left out to make room for the traffic underneath.", "stand"],
  "screen-cable":["Screen hanging in mid-air", "There's no closed roof to hang it from, so it's drawn on cables."], "screen-none":["Screen left out", "There's no stand there to put it on. Pick another spot for it.", "screen"],
  "screen-legs":["Screen on legs", "There's no stand there, so it stands on legs in the open.", "screen"], "screen-top":["Screen on top of the stand", "There's no roof there to hang it from, so it sits above the back row.", "screen"],
  "screen-squash":["Screen squashed in", "There isn't enough room between the back row and the roof.", "screen"], "screen-low":["Screen hanging too low", "It hangs down into the fans below.", "screen"]};
/* The fixes in plain words, [for one, for several]. The checks' own labels carry the figures. */
const SAY = [[/^Switch its steepness|^Allow steeper/, "Make it steeper", "Make them steeper"], [/^Flatten/, "Make it less steep", "Make them less steep"], [/^Tuck/, "Lower this tier", "Lower these tiers"],
  [/^Pull it back|^Move it back/, "Move it back", "Move them back"], [/^Use fewer rows|^Trim/, "Remove the back rows"], [/^Aim/, "Only check the view of the middle of the floor"], [/^Leave this corner/, "Leave this corner open", "Leave these corners open"],
  [/^Cantilever/, "Remove the roof pillars"], [/^Take the pillars/, "Remove the pillars under the tier above"], [/^Cut the overhang/, "Pull the tier above back"], [/^Lower the boards/, "Lower the advertising boards"],
  [/^Add emergency exits/, "Add emergency exits"], [/^Put emergency gates/, "Let fans out onto the pitch in an emergency"], [/^Build it from concrete/, "Build it from concrete and steel"], [/^Bring them in/, "Bring fans in through the middle"],
  [/^Make rows/, "Give fans more legroom"], [/^Widen to/, "Make the seats wider"], [/^Cap at/, "Let fewer fans stand there"], [/^Put a barrier/, "Add more crush barriers"], [/^Add gangways/, "Add more gangways"], [/^Keep end/, "Shorten the end rows"], [/^Widen gang/, "Make the gangways wider"],
  [/^Add more wheel/, "Add more wheelchair spaces"], [/^Fit the plot/, "Make the plot fit the ground"], [/^Raise it to give/, "Raise this tier", "Raise these tiers"], [/^Raise the roof/, "Raise the roof"], [/^Add pillars/, "Add pillars under it", "Add pillars under them"], [/^Cut it back/, "Cut it back to fit", "Cut them back to fit"]];
const plainFix = (label, many) => { const s = SAY.find(([re]) => re.test(label)); return s ? (many && s[2]) || s[1] : label; };
/* A fix that loosens the safety limits says so on its button: always, or only if nothing gentler works. */
const looseNote = l => l === "will" ? "<small>loosens the safety limits</small>" : l === "may" ? "<small>may loosen the safety limits</small>" : "";

/* The warnings of one kind (view, rules or geo) gathered into cards, in the order they were raised. Each keeps its number in the full list. */
function cardsOf(issues, cat){
  const out = new Map(); issues.forEach((i, n) => { if (i.cat !== cat) return; const id = cardId(i); if (!out.has(id)) out.set(id, []); out.get(id).push(Object.assign({n}, i)); });
  return [...out].map(([id, items]) => ({id, items}));
}
/* How many things there are to improve: cards under Views and Safety (Unusual shapes are only notes). */
const toImprove = issues => cardsOf(issues, "view").length + cardsOf(issues, "rules").length;
const openCards = new Set();
function cardHTML({id, items}){
  const [title, says, unit] = CARDS[id] || ["Worth a look", ""], many = items.length > 1, first = items[0], fixes = items.filter(i => i.fix);
  const text = typeof says === "function" ? says(items) : Array.isArray(says) ? says[+many] : says;
  const btn = (i, f, k) => `<button data-fix="${i.n}"${k == null ? "" : ` class="alt" data-alt="${k}"`}>${esc(plainFix(f.label))}${looseNote(f.loosens)}</button>`;
  const acts = i => `<span class="acts">${i.fix ? btn(i, i.fix) : ""}${(i.alts || []).map((a, k) => btn(i, a, k)).join("")}${i.tab ? `<button class="ghost" data-show="${i.n}">Show me</button>` : ""}</span>`;
  const all = [...new Set(fixes.map(i => plainFix(i.fix.label, true)))], loose = ["will", "may"].find(l => fixes.some(i => i.fix.loosens === l));
  const label = all.length === 1 ? all[0] : id === "pillar" ? "Remove the pillars" : all.length === 2 ? `${all[0]} or ${all[1].charAt(0).toLowerCase() + all[1].slice(1)}` : "Fix these for me";
  return `<div class="card" data-id="${id}"><h4>${title}${unit ? ` <small>${items.length} ${unit}${many ? "s" : ""}${!many && first.who ? " · " + esc(first.who) : ""}</small>` : ""}</h4><p>${text}</p>${!many ? acts(first)
    : (fixes.length ? `<span class="acts"><button data-card="${id}">${esc(label)}${looseNote(loose)}</button></span>` : "")
      + `<details data-open="${id}"${openCards.has(id) ? " open" : ""}><summary>See each ${unit || "one"}</summary><ul>${items.map(i => `<li><span><b>${esc(i.who || "")}</b>${i.seats ? ` ${fmt(i.seats)} seats` + (Math.round(i.badly) ? `, ${fmt(i.badly)} badly` : "") : ""}</span>${acts(i)}</li>`).join("")}</ul></details>`}</div>`;
}
/* Whether any stand in the ground is built in one of the Traditional styles. */
function oldStyle(){
  const lay = layoutOf(), cfgs = lay === "bowl" ? [S.bowl] : lay === "ring" ? ringOf().stands : SIDES.map(k => S.stands[k]).concat(lay === "hybrid" ? [S.bowl] : []);
  return cfgs.some(c => c.tiers.length && (STYLES[c.style] || {}).era === "Traditional");
}
/* Everything under the capacity on the Results tab: Views, Safety, then Unusual shapes. */
function renderCards(issues){
  const list = cat => cardsOf(issues, cat), view = list("view"), rules = list("rules"), geo = list("geo"), box = (name, cards, extra) =>
    `<section><h3>${name}${cards.length ? "" : ` <span class="pill good">no problems found</span>`}</h3>${cards.map(cardHTML).join("")}${extra || ""}</section>`;
  const fixable = [...view, ...rules, ...geo].filter(c => c.items.some(i => i.fix)).length, loose = issues.some(i => i.fix && i.fix.loosens);
  $("safety").innerHTML = box("Views", view, (view.length && oldStyle() ? `<p class="hint">Old grounds were often like this. Leave it as it is if you like the character.</p>` : "")
      + (issues.some(i => i.alts && i.alts.length) ? `<label class="toggle small"><input type="checkbox" id="keepClose"${S.keepClose !== false ? " checked" : ""}> When fixing views, keep fans close (steeper tiers) rather than moving them back</label>` : ""))
    + box("Safety", rules) + (geo.length ? box("Unusual shapes", geo) : "")
    + (fixable > 1 ? `<button class="fixall" data-fixall="1">Fix everything for me${looseNote(loose && "may")}</button>` : "")
    + `<label class="toggle small"><input type="checkbox" id="trimToggle"${S.trim ? " checked" : ""}> Colour tiers that break a limit</label>
     <label class="toggle small"><input type="checkbox" id="obsToggle"${S.showObstructed ? " checked" : ""}> Colour seats with a blocked view (amber: partly, red: badly)</label>
     <p class="disclaimer">Stadio is a creative sandbox. Passing these checks doesn't mean a design is safe, legal or buildable; real stadiums need professional design and approval.</p>`;
}
document.getElementById("safety").addEventListener("toggle", e => { const id = e.target.dataset.open; if (id) openCards[e.target.open ? "add" : "delete"](id); }, true);
document.getElementById("safety").addEventListener("click", e => {
  const fb = e.target.closest("[data-fix]"), cb = e.target.closest("[data-card]"), sb = e.target.closest("[data-show]");
  if (fb){ const is = LAST.issues[+fb.dataset.fix]; runFix(fb.dataset.alt != null ? {fix:is.alts[+fb.dataset.alt]} : is); }
  else if (cb) fixCard(cb.dataset.card);
  else if (sb) showIssue(LAST.issues[+sb.dataset.show]);
  else if (e.target.closest("[data-fixall]")) fixAll();
});
document.getElementById("safety").addEventListener("change", e => { const set = {trimToggle:"trim", keepClose:"keepClose", obsToggle:"showObstructed"}[e.target.id]; if (set){ S[set] = e.target.checked; changed(); } });

/* ---------- the fixes ---------- */
/* What to say if a fix has loosened the safety limits (was: the limits before it). */
function loosened(was){
  const L = S.limits, up = [L.seatRake > was.seatRake ? `seats can now be ${L.seatRake}° steep` : "", L.terraceRake > was.terraceRake ? `terraces can now be ${L.terraceRake}° steep` : ""].filter(Boolean);
  return up.length ? ` This loosened the safety limits: ${up.join(" and ")}.` : "";
}
const CANT_FIX = "<b>That one needs a bigger change</b> than I can make safely.";
function runFix(is){
  if (!is || !is.fix) return;
  const was = Object.assign({}, S.limits), label = plainFix(is.fix.label), ok = is.fix.run();
  renderEditor(); changed();
  flash(ok ? `<b>Done:</b> ${esc(label.charAt(0).toLowerCase() + label.slice(1))}.${loosened(was)}` : CANT_FIX + (is.tab ? " Use Show me to go to its settings." : ""), ok ? UNDO : null);
}
/* A card's button: each warning's own fix, one after another, looked up afresh each time as one can change what the next needs. One undo takes them all back. */
function fixCard(id){
  const was = Object.assign({}, S.limits), keys = LAST.issues.filter(i => i.fix && cardId(i) === id).map(i => i.key); let done = 0;
  for (const k of keys){ const is = dryIssues().find(i => i.key === k); if (is && is.fix && is.fix.run()) done++; }
  const left = dryIssues().filter(i => cardId(i) === id).length;
  renderEditor(); changed();
  flash(done ? `<b>${left ? "Fixed what I could." : "All fixed."}</b>${loosened(was)}${left ? ` ${left} still ${left === 1 ? "needs" : "need"} a decision from you.` : ""}` : CANT_FIX, done ? UNDO : null);
}
function fixAll(){
  const was = Object.assign({}, S.limits), done = new Set(); let fixed = 0, tries = 0;
  while (tries++ < 24){
    const list = dryIssues().filter(i => i.fix && !done.has(i.key + "|" + i.fix.label));
    if (!list.length) break;
    const is = list[0]; done.add(is.key + "|" + is.fix.label);
    if (is.fix.run()) fixed++; // each fix already works through every way of clearing its check, in the preferred order
  }
  renderEditor(); changed();
  const left = toImprove(dryIssues());
  flash(fixed ? `<b>${left ? "Fixed what I could." : "All fixed."}</b>${loosened(was)}${left ? ` ${left} still ${left === 1 ? "needs" : "need"} a decision from you.` : ""}` : CANT_FIX, fixed ? UNDO : null);
}
