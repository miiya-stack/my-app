// オフライン用の Service Worker。
// アプリの全ファイルを端末に保存し、次からは電波がなくても（弱くても）保存済みのファイルからすぐ開く。
// 新しい版を置いたら `node scripts/stamp-sw.mjs` を実行する（下の VERSION と FILES を自動で書き換える）。
// VERSION が変わると、ブラウザが新しい版をまとめて取り直し、古い版と入れかえる。

// ---- stamp:start（scripts/stamp-sw.mjs が書き換える。手で直さない） ----
const VERSION = '325097ded3a3';
const FILES = [
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  './',
  'kit.css',
  'kit.js',
  'manifest.webmanifest',
  'p-sign.js',
  'pwa.js',
  'shared.js',
  'vendor/three/addons/controls/OrbitControls.js',
  'vendor/three/addons/environments/RoomEnvironment.js',
  'vendor/three/three.module.min.js'
];
// ---- stamp:end ----

const CACHE = `sign-app-${VERSION}`;

// 転送（リダイレクト）された応答は、そのままだと Safari で開けないので作り直す
async function clean(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 1つでも取れなければ入れかえない（中途半端な版にしない）
    await Promise.all(FILES.map(async (url) => {
      const res = await fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      await cache.put(url, await clean(res));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('sign-app-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // LINE などの外のページは、ふつうに通信する

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // 画面（ページ）はどの URL で開かれても、保存済みのアプリ本体を返す
    if (req.mode === 'navigate') {
      const hit = (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./'));
      if (hit) return hit;
    } else {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
    }
    // 保存していない物だけ通信する（取れたら保存しておく）
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, await clean(res.clone())).catch(() => {});
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:18px sans-serif;padding:2rem">電波がつながりません。電波のある所で一度開くと、次からは電波がなくても使えます。</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      throw err;
    }
  })());
});
