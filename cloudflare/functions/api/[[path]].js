// メロのピアノ — Cloudflare Pages Functions backend (D1)
// Same data model as the claude.ai version:
//   class/current   common assignment       read: class members  write: teacher
//   assign/<id>     one student's own one   read: that student    write: teacher
//   progress/<id>   a student's record      read/write: that student and the teacher
// Teacher: password (set once on first visit, stored as a PBKDF2 hash) -> signed token.
// Students: the class code from the teacher's link + a random device id.

const PATH_RE = /^(class\/current|assign\/[A-Za-z0-9_-]{1,64}|progress\/[A-Za-z0-9_-]{1,64})$/;
const SID_RE = /^s_[a-z0-9]{12,40}$/;
const CHUNK = 900000;
let ready = false;

async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS docs (path TEXT PRIMARY KEY, data TEXT NOT NULL, ver INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS blobs (id TEXT NOT NULL, idx INTEGER NOT NULL, ctype TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY (id, idx))"),
  ]);
  ready = true;
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const err = (code, status) => json({ error: code }, status);
const rand = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
async function meta(db, k) { const r = await db.prepare("SELECT v FROM meta WHERE k=?").bind(k).first(); return r ? r.v : null; }
async function setMeta(db, k, v) { await db.prepare("INSERT INTO meta (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, v).run(); }

const norm = (pw) => String(pw || "").normalize("NFKC").replace(/\s+/g, "");
async function pbkdf2(pw, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}
async function hmac(db, msg) {
  let secret = await meta(db, "secret");
  if (!secret) { secret = rand(48); await setMeta(db, "secret", secret); }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg))).replace(/[+/=]/g, "");
}
async function makeToken(db) { const gen = (await meta(db, "tokgen")) || "1", exp = Date.now() + 365 * 864e5; return `${gen}.${exp}.${await hmac(db, gen + "." + exp)}`; }
async function isTeacher(db, req) {
  const t = req.headers.get("x-teacher") || ""; const [gen, exp, sig] = t.split(".");
  if (!sig || +exp < Date.now() || gen !== ((await meta(db, "tokgen")) || "1")) return false;
  return sig === (await hmac(db, gen + "." + exp));
}
async function who(db, req) {
  if (await isTeacher(db, req)) return { teacher: true };
  const code = await meta(db, "classcode"), c = req.headers.get("x-class") || "", sid = req.headers.get("x-student") || "";
  if (code && c && c === code && SID_RE.test(sid)) return { student: sid };
  return {};
}
const canRead = (w, p) => w.teacher || (w.student && (p === "class/current" || p === "assign/" + w.student || p === "progress/" + w.student));
const canWrite = (w, p) => w.teacher || (w.student && p === "progress/" + w.student);

export async function onRequest({ request, env, params }) {
  const db = env.DB;
  if (!db) return err("no_database", 500);
  await init(db);
  const url = new URL(request.url), route = (params.path || []).join("/"), m = request.method;
  try {
    if (route === "status") return json({ setup: !!(await meta(db, "pw")) });

    if (route === "setup" && m === "POST") {
      if (await meta(db, "pw")) return err("already_set", 409);
      const { password } = await request.json();
      if (!password || norm(password).length < 6) return err("short", 400);
      const salt = rand(16);
      await setMeta(db, "pw", salt + ":" + (await pbkdf2(norm(password), salt)));
      if (!(await meta(db, "classcode"))) await setMeta(db, "classcode", rand(8));
      return json({ token: await makeToken(db), classCode: await meta(db, "classcode") });
    }
    if (route === "login" && m === "POST") {
      const { password } = await request.json(), stored = await meta(db, "pw");
      if (!stored) return err("not_set", 409);
      const [salt, hash] = stored.split(":");
      const tries = [...new Set([String(password || ""), norm(password)])];
      let ok = false; for (const t of tries) if ((await pbkdf2(t, salt)) === hash) { ok = true; break; }
      if (!ok) { await new Promise((r) => setTimeout(r, 800)); return err("wrong", 403); }
      return json({ token: await makeToken(db), classCode: await meta(db, "classcode") });
    }

    const w = await who(db, request);
    if (route === "whoami") return json({ teacher: !!w.teacher, student: w.student || null, classCode: w.teacher ? await meta(db, "classcode") : undefined });

    if (route === "teacher" && m === "POST") {
      if (!w.teacher) return err("forbidden", 403);
      const body = await request.json();
      if (body.action === "newClassCode") { const c = rand(8); await setMeta(db, "classcode", c); return json({ classCode: c }); }
      if (body.action === "password") {
        if (!body.password || norm(body.password).length < 6) return err("short", 400);
        const salt = rand(16); await setMeta(db, "pw", salt + ":" + (await pbkdf2(norm(body.password), salt)));
        await setMeta(db, "tokgen", String(Date.now())); // logs out every other device
        return json({ token: await makeToken(db) });
      }
      return err("bad_action", 400);
    }

    if (route === "doc") {
      const p = url.searchParams.get("p") || "";
      if (!PATH_RE.test(p)) return err("bad_path", 400);
      if (m === "GET") {
        if (!canRead(w, p)) return err("forbidden", 403);
        const r = await db.prepare("SELECT data, ver FROM docs WHERE path=?").bind(p).first();
        if (!r) return json({ exists: false, ver: 0 });
        if (url.searchParams.get("v") === String(r.ver)) return json({ exists: true, same: true, ver: r.ver });
        return json({ exists: true, ver: r.ver, data: JSON.parse(r.data) });
      }
      if (!canWrite(w, p)) return err("forbidden", 403);
      if (m === "PUT") {
        const text = await request.text();
        if (text.length > 1900000) return err("too_big", 413);
        JSON.parse(text);
        const ver = Date.now();
        await db.prepare("INSERT INTO docs (path,data,ver) VALUES (?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data, ver=excluded.ver").bind(p, text, ver).run();
        return json({ ok: true, ver });
      }
      if (m === "DELETE") { if (!w.teacher) return err("forbidden", 403); await db.prepare("DELETE FROM docs WHERE path=?").bind(p).run(); return json({ ok: true }); }
    }

    if (route === "col" && m === "GET") {
      const c = url.searchParams.get("c");
      if (!w.teacher || !["assign", "progress"].includes(c)) return err("forbidden", 403);
      const since = +url.searchParams.get("since") || 0;
      const rows = (await db.prepare("SELECT path, ver, CASE WHEN ver > ? THEN data END AS data FROM docs WHERE path LIKE ?").bind(since, c + "/%").all()).results;
      return json({ docs: rows.map((r) => ({ id: r.path.slice(c.length + 1), ver: r.ver, data: r.data == null ? undefined : JSON.parse(r.data) })) });
    }

    if (route === "blob") {
      if (!w.teacher) return err("forbidden", 403);
      if (m === "POST") {
        const buf = new Uint8Array(await request.arrayBuffer());
        if (buf.length > 25 * 1048576) return err("too_big", 413);
        const id = rand(32), ctype = request.headers.get("content-type") || "application/octet-stream", st = [];
        for (let i = 0, k = 0; i < buf.length || k === 0; i += CHUNK, k++) st.push(db.prepare("INSERT INTO blobs (id,idx,ctype,data) VALUES (?,?,?,?)").bind(id, k, ctype, buf.slice(i, i + CHUNK)));
        for (let i = 0; i < st.length; i += 10) await db.batch(st.slice(i, i + 10));
        return json({ id, url: "/_blob/" + id });
      }
      if (m === "DELETE") { await db.prepare("DELETE FROM blobs WHERE id=?").bind(url.searchParams.get("id") || "").run(); return json({ ok: true }); }
    }
    return err("not_found", 404);
  } catch (e) {
    return err("server_error: " + (e && e.message), 500);
  }
}
