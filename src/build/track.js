/* The running track guide: a see-through 400 m, eight-lane track at its true size, centred on the pitch and drawn over
   everything, so it shows which stands a real one would cut into. Only a picture: no stand, seat or check knows it's there. */
const trackMats = [new THREE.MeshBasicMaterial({color:0xc4532f, transparent:true, opacity:.45, side:THREE.DoubleSide, depthTest:false, depthWrite:false}),
  new THREE.LineBasicMaterial({color:0xffffff, transparent:true, opacity:.6, depthTest:false, depthWrite:false})];
trackMats.forEach(m => m.keep = true);
const canGuide = () => S.sport === "football" || S.sport === "rugby";
function addTrackGuide(){
  if (!S.trackGuide || !canGuide()) return;
  const {W, H} = SPORTS.athletics, L = (W - H)/2, N = 64, lanes = 8, band = [], lines = [];
  const at = (k, i) => { const t = (i % N + .5)/N*2*Math.PI - Math.PI/2, R = H/2 - k*1.22; return [(Math.cos(t) > 0 ? L : -L) + R*Math.cos(t), .1, R*Math.sin(t)]; }; // lane line k (0 the outside), point i of N
  for (let i=0;i<N;i++){ quad(band, at(0, i), at(0, i+1), at(lanes, i+1), at(lanes, i)); for (let k=0;k<=lanes;k++) lines.push(...at(k, i), ...at(k, i+1)); }
  const edge = new THREE.BufferGeometry(); edge.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  for (const o of [meshFrom(band, trackMats[0], false), new THREE.LineSegments(edge, trackMats[1])]){ o.renderOrder = 4; o.receiveShadow = false; o.raycast = () => {}; group.add(o); } // (a tap goes through it to the stand)
}
