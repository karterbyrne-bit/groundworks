// Short share links. The app sends a stadium's design code, its name, capacity and a 1200 x 630 picture; they're kept in
// Vercel Blob storage under a random 8-letter id, and the app is given buildstadio.app/s/<id> to share. api/s.js serves that link.
// Everything sent is checked first: the design code is only letters, digits, - and _ (the same check the app makes
// when it opens a link), the name is plain text, and the picture must really be a 1200 x 630 JPEG.
// Only Stadio's own pages may ask: a request from any other website is turned away. (A script run outside a browser can
// fake where it comes from, so the limit on how often this can be called is set in Vercel's firewall, not here.)
import { put } from "@vercel/blob";
import { randomBytes } from "node:crypto";

const LETTERS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/l/I, so ids read clearly
const newId = () => [...randomBytes(8)].map(b => LETTERS[b % LETTERS.length]).join("");
const no = (why, status = 400) => Response.json({ error: why }, { status });
const OURS = new Set(["https://www.buildstadio.app", "https://buildstadio.app", "https://groundworks-theta.vercel.app"]);

// A JPEG's width and height, read from its header (the first "start of frame" marker), or null if it can't be found.
function jpegSize(b) {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }                                  // padding before a marker
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; } // markers with no length
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

// The store may have been made private (recommended) or public; whichever it is, use it.
async function keep(path, body, contentType) {
  try { return await put(path, body, { access: "private", contentType, addRandomSuffix: false }); }
  catch (e) { if (!/access|public|private/i.test(String(e && e.message))) throw e;
    return put(path, body, { access: "public", contentType, addRandomSuffix: false }); }
}

export async function POST(request) {
  if (!OURS.has(request.headers.get("origin"))) return no("not from Stadio", 403);
  let b; try { b = await request.json(); } catch { return no("not JSON"); }
  if (!b || typeof b.d !== "string" || !/^[zj][A-Za-z0-9_-]{8,40000}$/.test(b.d)) return no("bad design code");
  const name = typeof b.name === "string" ? b.name.replace(/[<>"'`&\\]/g, "").trim().slice(0, 80) : "";
  const cap = Number.isInteger(b.cap) && b.cap >= 0 && b.cap < 1e6 ? b.cap : 0;
  const m = typeof b.img === "string" && b.img.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  const img = m && Buffer.from(m[1], "base64");
  if (!img || img.length > 700000 || img[0] !== 0xff || img[1] !== 0xd8) return no("bad picture");
  const size = jpegSize(img);
  if (!size || size.w !== 1200 || size.h !== 630) return no("picture must be 1200 x 630");
  const id = newId();
  try {
    await keep(`s/${id}.jpg`, img, "image/jpeg");
    await keep(`s/${id}.json`, JSON.stringify({ d: b.d, name, cap, at: Date.now() }), "application/json");
  } catch (e) { console.error(e); return no("couldn't store it", 503); }
  return Response.json({ id });
}
