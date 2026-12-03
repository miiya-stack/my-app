// Uploaded score images and model recordings (same /_blob/<id> address as the claude.ai version)
export async function onRequestGet({ request, env, params }) {
  const id = String(params.id || "");
  if (!/^[a-z0-9]{32}$/.test(id) || !env.DB) return new Response("not found", { status: 404 });
  let rows;
  try { rows = (await env.DB.prepare("SELECT ctype, data FROM blobs WHERE id=? ORDER BY idx").bind(id).all()).results; }
  catch (e) { return new Response("not found", { status: 404 }); }
  if (!rows.length) return new Response("not found", { status: 404 });
  const parts = rows.map((r) => new Uint8Array(r.data)), len = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(len);
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  const h = { "content-type": rows[0].ctype, "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "bytes" };
  // iPhone/iPad play audio and video only from servers that answer byte ranges
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  if (m && (m[1] || m[2])) {
    let a = m[1] ? +m[1] : len - +m[2], b = m[1] && m[2] ? Math.min(+m[2], len - 1) : len - 1;
    if (a < 0) a = 0;
    if (a > b || a >= len) return new Response(null, { status: 416, headers: { "content-range": `bytes */${len}` } });
    return new Response(out.slice(a, b + 1), { status: 206, headers: { ...h, "content-range": `bytes ${a}-${b}/${len}`, "content-length": String(b - a + 1) } });
  }
  return new Response(out, { headers: { ...h, "content-length": String(len) } });
}
