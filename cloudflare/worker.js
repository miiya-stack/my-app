// メロのピアノ — Cloudflare Worker entry (one script: app page + API + uploaded files)
import html from "./index.html";
import thumb from "./thumb.png";
import iconApple from "./apple-touch-icon.png";
import icon192 from "./icon-192.png";
import icon512 from "./icon-512.png";
import favicon from "./favicon.png";
import manifest from "./manifest.webmanifest";
const PNG = { "/apple-touch-icon.png": iconApple, "/apple-touch-icon-precomposed.png": iconApple, "/icon-192.png": icon192, "/icon-512.png": icon512, "/favicon.png": favicon, "/favicon.ico": favicon };
import { onRequest as api } from "./functions/api/[[path]].js";
import { onRequestGet as blob } from "./functions/_blob/[id].js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname;
    if (p.startsWith("/api/")) return api({ request, env, params: { path: p.slice(5).split("/").filter(Boolean) } });
    if (p.startsWith("/_blob/") && request.method === "GET") return blob({ request, env, params: { id: p.slice(7) } });
    if (PNG[p]) return new Response(PNG[p], { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
    if (p === "/manifest.webmanifest") return new Response(manifest, { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "no-cache" } });
    if (p === "/thumb.png") return new Response(thumb, { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
    if (p === "/" || p === "/index.html") return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
    return new Response("not found", { status: 404 });
  },
};
