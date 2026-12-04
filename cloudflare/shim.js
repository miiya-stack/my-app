/* Cloudflare版: gives the app the same window.claude.use("db"/"user"/"assets") interface it has on claude.ai,
   backed by this site's /api (Cloudflare Pages Functions + D1). Changes are picked up by polling. */
(function () {
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const q = new URLSearchParams(location.search);
  if (q.get("c")) { LS.set("melo.class", q.get("c").trim()); }
  // the student id can come in the address too: an icon added to the iPhone/iPad home screen keeps the address
  // but not Safari's storage, so the address carries "which class" and "who" into the home-screen app
  if (/^s_[a-z0-9]{12,40}$/.test(q.get("s") || "")) LS.set("melo.sid", q.get("s"));
  let sid = LS.get("melo.sid");
  if (!sid || !/^s_[a-z0-9]{12,40}$/.test(sid)) { const a = new Uint8Array(16); crypto.getRandomValues(a); sid = "s_" + [...a].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); LS.set("melo.sid", sid); }
  { const code = LS.get("melo.class"); if (code && !q.has("sensei") && !q.has("t")) { q.set("c", code); q.set("s", sid); history.replaceState(null, "", location.pathname + "?" + q + location.hash); } }
  const POLL = 15000;
  const CF = (window.MELO_CF = {
    teacher: false, connected: false,
    token: () => LS.get("melo.teacher"), classCode: () => LS.get("melo.class"),
    studentLink: (code) => location.origin + location.pathname + "?c=" + encodeURIComponent(code || CF.classCodeT || ""),
    headers(extra) { const h = { "x-student": sid, ...(extra || {}) }; const t = CF.token(), c = CF.classCode(); if (t) h["x-teacher"] = t; if (c) h["x-class"] = c; return h; },
    async api(path, opt = {}) { const r = await fetch("/api/" + path, { ...opt, headers: CF.headers(opt.headers) }); let d = null; try { d = await r.json(); } catch (e) {} if (!r.ok) { const e = new Error((d && d.error) || "http_" + r.status); e.status = r.status; e.code = d && d.error; throw e; } return d; },
    async status() { return CF.api("status"); },
    async login(password, setup) { const d = await CF.api(setup ? "setup" : "login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }); LS.set("melo.teacher", d.token); CF.classCodeT = d.classCode; return d; },
    logout() { LS.set("melo.teacher", null); location.reload(); },
    async newClassCode() { const d = await CF.api("teacher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "newClassCode" }) }); CF.classCodeT = d.classCode; return d.classCode; },
    async changePassword(password) { const d = await CF.api("teacher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "password", password }) }); LS.set("melo.teacher", d.token); },
  });

  // ---------- documents with polling snapshots ----------
  const cache = {}; // path -> {exists, ver, data}
  const docSubs = {}; // path -> Set(fn)
  const colSubs = {}; // name -> Set(fn)
  const cols = {}; // name -> Map(id -> {ver,data})
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const snapOf = (path, c) => ({ id: path.split("/").pop(), exists: !!(c && c.exists), data: () => (c && c.exists ? clone(c.data) : undefined), metadata: { fromCache: false, hasPendingWrites: false } });
  async function fetchDoc(path) {
    const c = cache[path]; const d = await CF.api("doc?p=" + encodeURIComponent(path) + (c && c.exists ? "&v=" + c.ver : ""));
    if (d.same) return false;
    const n = { exists: d.exists, ver: d.ver || 0, data: d.data };
    const changed = !c || c.exists !== n.exists || c.ver !== n.ver; cache[path] = n; return changed;
  }
  function emitDoc(path) { (docSubs[path] || []).forEach((f) => { try { f(snapOf(path, cache[path])); } catch (e) {} }); }
  function colSnap(name) { const docs = [...(cols[name] || new Map())].map(([id, v]) => ({ id, data: () => clone(v.data), exists: true })); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } }; }
  async function fetchCol(name) {
    const m = cols[name] || (cols[name] = new Map()); let since = 0; m.forEach((v) => (since = Math.max(since, v.ver)));
    const d = await CF.api("col?c=" + name + "&since=" + (m.size ? since : 0)); let changed = !m.__loaded; m.__loaded = true; const seen = new Set();
    for (const x of d.docs) { seen.add(x.id); const o = m.get(x.id); if (x.data !== undefined) { if (!o || o.ver !== x.ver) changed = true; m.set(x.id, { ver: x.ver, data: x.data }); } else if (!o || o.ver !== x.ver) { /* missed data: refetch everything next time */ m.clear(); m.__loaded = false; return fetchCol(name); } }
    [...m.keys()].forEach((k) => { if (!seen.has(k)) { m.delete(k); changed = true; } });
    return changed;
  }
  function emitCol(name) { (colSubs[name] || []).forEach((f) => { try { f(colSnap(name)); } catch (e) {} }); }
  async function pollAll() {
    if (document.hidden) return;
    for (const p of Object.keys(docSubs)) if (docSubs[p].size) { try { if (await fetchDoc(p)) emitDoc(p); } catch (e) {} }
    for (const n of Object.keys(colSubs)) if (colSubs[n].size) { try { if (await fetchCol(n)) emitCol(n); } catch (e) {} }
  }
  let timer = null; const startPolling = () => { if (!timer) timer = setInterval(pollAll, POLL); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pollAll(); });
  function afterLocalWrite(path, n) {
    cache[path] = n; emitDoc(path);
    const [name, id] = path.split("/"); const m = cols[name];
    if (m && m.__loaded) { if (n.exists) m.set(id, { ver: n.ver, data: n.data }); else m.delete(id); emitCol(name); }
  }
  const docRef = (path) => ({
    id: path.split("/").pop(), path,
    async get() { await fetchDoc(path); return snapOf(path, cache[path]); },
    async set(data) { const body = JSON.stringify(data); const d = await CF.api("doc?p=" + encodeURIComponent(path), { method: "PUT", headers: { "content-type": "application/json" }, body }); afterLocalWrite(path, { exists: true, ver: d.ver, data: JSON.parse(body) }); },
    async delete() { await CF.api("doc?p=" + encodeURIComponent(path), { method: "DELETE" }); afterLocalWrite(path, { exists: false, ver: 0 }); },
    onSnapshot(next, onErr) {
      (docSubs[path] || (docSubs[path] = new Set())).add(next); startPolling();
      fetchDoc(path).then(() => next(snapOf(path, cache[path])), (e) => onErr && onErr(e));
      return () => docSubs[path].delete(next);
    },
  });
  const db = {
    doc: docRef,
    collection: (name) => ({
      doc: (id) => docRef(name + "/" + id),
      onSnapshot(next, onErr) {
        (colSubs[name] || (colSubs[name] = new Set())).add(next); startPolling();
        fetchCol(name).then(() => next(colSnap(name)), (e) => onErr && onErr(e));
        return () => colSubs[name].delete(next);
      },
    }),
  };
  const assets = {
    async upload(blob, opt) { return CF.api("blob", { method: "POST", headers: { "content-type": (opt && opt.contentType) || blob.type || "application/octet-stream" }, body: blob }); },
    async delete(id) { return CF.api("blob?id=" + encodeURIComponent(id), { method: "DELETE" }); },
  };
  let whoP = null;
  const whoami = () => whoP || (whoP = CF.api("whoami").then((w) => { if (!w.teacher && CF.token()) LS.set("melo.teacher", null); CF.teacher = !!w.teacher; CF.connected = !!(w.teacher || w.student); if (w.classCode) CF.classCodeT = w.classCode; return w; }, () => ({ offline: true })));
  const user = {
    canEdit: async () => !!(await whoami()).teacher,
    isOwner: async () => !!(await whoami()).teacher,
    id: async () => ((await whoami()).teacher ? "teacher" : sid),
    me: async () => ({ id: sid, name: "" }),
    profiles: async () => ({}),
  };
  window.claude = {
    use: async (name) => {
      const w = await whoami();
      if (name === "db") return w.teacher || w.student ? db : null;
      if (name === "user") return user;
      if (name === "assets") return w.teacher ? assets : null;
      return null;
    },
  };
})();
