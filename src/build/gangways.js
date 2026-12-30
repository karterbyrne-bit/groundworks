/* ================= gangways that run straight =================
   A stand is built in slices, which lean towards the corners where its back rows are longer than its front ones. Real gangways don't: they climb dead
   straight, square to the rows. squareWay finds that line for the gangway (or exit tunnel) at slice s, through the point where the slice meets row ref: at
   each row, which piece of the row it crosses (i, and a share f along it). Going down towards the pitch it stops where the line would run into the next
   side of the ground, so near a square corner a gangway starts part way up, as they do at Old Trafford. Returns null where the slice is square already,
   as on a curve, or where the rows aren't level enough to step across. at(d, w) is a point d back along it (measured as the slices are), w to one side. */
function squareWay(STAND, pk, T, s, ref){
  const {pt, m, closed, tangent, cum, lenTotal, bend} = STAND, p = pk(s), n = p && !p.ghost ? nRows(p) : 0; if (n < 3 || bend[s] && bend[s].clip) return null;
  const dRef = p.front + (ref + .5)*T, Q = pt(s, dRef), t = tangent(s, dRef), a = pt(s, p.front), b = pt(s, p.front + n*T), L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, d = [(b[0]-a[0])/L, (b[1]-a[1])/L];
  let N = [-t[1], t[0]]; if (N[0]*d[0] + N[1]*d[1] < 0) N = [-N[0], -N[1]]; if (N[0]*d[0] + N[1]*d[1] > .9985) return null; // square to within three degrees
  const wrap = i => closed ? (i + m)%m : i, rows = [];
  const cross = (j, near) => { for (let q=0;q<60;q++) for (const i0 of q ? [near + q, near - q] : [near]){ const i = wrap(i0), k = wrap(i + 1); if (i < 0 || k >= m) continue; const p0 = pk(i), p1 = pk(k); if (!p0 || !p1 || p0.ghost || p1.ghost || nRows(p0) <= j || nRows(p1) <= j) continue;
      const A = pt(i, p0.front + (j + .5)*T), B = pt(k, p1.front + (j + .5)*T), sa = (A[0]-Q[0])*t[0] + (A[1]-Q[1])*t[1], sb = (B[0]-Q[0])*t[0] + (B[1]-Q[1])*t[1]; if (sa*sb > 0 || sa === sb) continue;
      const len = Math.hypot(B[0]-A[0], B[1]-A[1]), f = sa/(sa - sb), u = lerp((A[0]-Q[0])*N[0] + (A[1]-Q[1])*N[1], (B[0]-Q[0])*N[0] + (B[1]-Q[1])*N[1], f); if (Math.abs(u - (j - ref)*T) > 3*T) continue;
      if (Math.abs(sb - sa)/len < .9 || Math.abs(p0.hs[j] - p.hs[j]) > .06 || Math.abs(p1.hs[j] - p.hs[j]) > .06) return null;
      return {i, k, f, u, len, cum: cum[i] + f*((closed && k === 0 ? lenTotal : cum[k]) - cum[i])}; } return null; };
  for (const [from, by] of [[ref, 1], [ref - 1, -1]]) for (let j=from, near=s; j>=0 && j<n; j+=by){ const h = cross(j, near); if (!h) break; rows[j] = h; near = h.i; }
  let lo = ref, hi = ref; if (!rows[ref]) return null; while (lo > 0 && rows[lo-1]) lo--; while (hi < n-1 && rows[hi+1]) hi++;
  if (hi < n - 1 || hi - lo < Math.max(2, n*.2)) return {none:true, rows, lo:0}; // (too short to be any use, tucked into the corner: left out)
  const edge = j => j <= lo ? rows[lo].u - T/2 : j > hi ? rows[hi].u + T/2 : (rows[j-1].u + rows[j].u)/2;
  return {rows, lo, t, at:(dd, w) => { const x = Math.max(lo, Math.min(n, (dd - p.front)/T)), j = Math.min(n - 1, Math.floor(x)), u = lerp(edge(j), edge(j + 1), x - j) + ((dd - p.front)/T - x)*T; return [Q[0] + N[0]*u + t[0]*w, Q[1] + N[1]*u + t[1]*w]; }};
}
/* The gaps those straight gangways and tunnels leave in the rows: for each row, and each piece of it, the stretches (as shares of the piece) with no seats.
   ways: each one, the rows it takes seats from, and half its width. */
function wayGaps(STAND, pk, T, ways){
  const {pt, m, closed} = STAND, out = {};
  for (const {way, r0, r1, hw} of ways) for (let j=Math.max(r0, way.lo);j<r1;j++){ const h = way.rows[j]; if (!h) continue;
    const put = (i, a, b) => { const q = j + "|" + i; (out[q] = out[q] || []).push([Math.max(0, a), Math.min(1, b)]); }; put(h.i, h.f - hw/h.len, h.f + hw/h.len);
    for (const by of [-1, 1]){ let left = hw - (by > 0 ? 1 - h.f : h.f)*h.len, i = h.i; while (left > .02){ i = closed ? (i + by + m)%m : i + by; const k = closed ? (i + 1)%m : i + 1; if (i < 0 || k >= m) break; const p0 = pk(i), p1 = pk(k); if (!p0 || !p1) break;
        const A = pt(i, p0.front + (j + .5)*T), B = pt(k, p1.front + (j + .5)*T), l = Math.hypot(B[0]-A[0], B[1]-A[1]) || 1e-6; put(i, by > 0 ? 0 : 1 - left/l, by > 0 ? left/l : 1); left -= l; } } }
  return out;
}
/* Takes those gaps out of the pieces of a row ([from, to, what's there]). */
const cutGaps = (pieces, gaps) => pieces.flatMap(([a, b, md]) => md === "cut" ? [[a, b, md]] : gaps.reduce((bits, [g0, g1]) => bits.flatMap(([x, y]) => g1 <= x || g0 >= y ? [[x, y]] : [[x, g0], [g1, y]].filter(([p, q]) => q - p > .01)), [[a, b]]).map(([x, y]) => [x, y, md]));
