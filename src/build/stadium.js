let PRE = false;
function build(){
  /* Builds the whole stadium, one stage at a time. ALL holds what the stages share: a stage takes what it needs from it at
     the top and adds what it worked out at the bottom. Running numbers that several stages change (the total, the tallest
     point) are always read and changed as ALL.total, ALL.maxH and so on. STAND and TIER do the same for one stand and one tier. */
  const ALL = {};
  startBuild(ALL);
  checkRules(ALL);
  courtsideSeats(ALL);
  planLayout(ALL);
  if (ALL.lay === "bowl"){
    layoutBowl(ALL);
  } else if (ALL.lay === "ring"){
    layoutRing(ALL);
  } else if (ALL.lay === "stands"){
    layoutStands(ALL);
  } else {
    layoutHybrid(ALL);
  }
  coverGround(ALL);
  addUp(ALL);
  planBoards(ALL);
  checkViews(ALL);
  if (DRY) return ALL.result;
  drawParts(ALL);
  drawFloor(ALL);
  drawAround(ALL);
  finishBuild(ALL);
  return ALL.result;
}
/* Fixing a flag: try candidate values with a quick behind-the-scenes rebuild until that flag clears. */
let DRY = false;
function dryRun(){ DRY = true; let r; try { r = build(); } finally { DRY = false; } return r; }
function dryIssues(){ return dryRun().issues; }
function searchFix(apply, values, key, still = () => true){ // still: whether a check that's left is still the one being fixed
  const snap = JSON.stringify(S);
  for (const v of values){ apply(v); if (!dryIssues().some(i => i.key === key && still(i))) return true; }
  putBack(snap); return false;
}
/* Puts the design back as it was in a snapshot, inside the same objects rather than fresh copies: the fixes still to be tried hold on to the tier or stand they change. */
function putBack(snap){
  const into = (to, from) => { if (Array.isArray(to)) to.length = from.length; else for (const k in to) if (!(k in from)) delete to[k];
    for (const k in from){ const a = to[k], b = from[k]; if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) into(a, b); else to[k] = b; } };
  into(S, JSON.parse(snap));
}
