// public/ の全ファイルから、Service Worker の VERSION（中身のハッシュ）と保存するファイルの一覧を作り、sw.js に書き込む。
// ファイルを変えたら必ず実行する（wrangler deploy のときは自動で実行される）。  node scripts/stamp-sw.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = new URL('../public/', import.meta.url).pathname;
const swPath = join(root, 'sw.js');
const SKIP = new Set(['sw.js', '_headers', '.DS_Store']);

const walk = (dir) => readdirSync(dir).sort().flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return walk(p);
  return SKIP.has(n) || n === 'LICENSE' ? [] : [p];
});

const files = walk(root);
const hash = createHash('sha256');
const urls = files.map((p) => {
  const rel = relative(root, p).split(sep).join('/');
  hash.update(rel).update('\0').update(readFileSync(p)).update('\0');
  return rel === 'index.html' ? './' : rel;   // index.html は「./」で配られる（/index.html は / に転送される）
});
const version = hash.digest('hex').slice(0, 12);

const sw = readFileSync(swPath, 'utf8');
const block = `// ---- stamp:start（scripts/stamp-sw.mjs が書き換える。手で直さない） ----\nconst VERSION = '${version}';\nconst FILES = ${JSON.stringify(urls, null, 2).replace(/"/g, "'")};\n// ---- stamp:end ----`;
const next = sw.replace(/\/\/ ---- stamp:start[\s\S]*?\/\/ ---- stamp:end ----/, block);
if (next === sw) console.log(`sw.js は最新です（VERSION ${version}）`);
else { writeFileSync(swPath, next); console.log(`sw.js を更新しました（VERSION ${version}、${urls.length} ファイル）`); }
