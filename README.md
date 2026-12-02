# テナント看板 ｜ 3Dで見る・条件から見積まで（スマホアプリ版）

https://demo-3d-seihin.maeoka.workers.dev/sign を、iPhone・Android のホーム画面に置けるアプリ（PWA）にしたものです。

- **ホーム画面に置ける**：アイコン「看板見積」。開くとブラウザの枠なしで、アプリとして動きます
- **電波が弱い・ない現場でも開ける**：一度開くと全ファイル（3D の three.js も含む）を端末に保存し、次からは通信せずに開きます
- **指で押しやすい**：スマホ・タブレットでは、ボタンや選択肢をすべて 48px 以上にしています

## ホーム画面への追加のしかた

- **iPhone / iPad（Safari）**：画面の「📲 ホーム画面に追加」を押すと手順が出ます（共有ボタン → 「ホーム画面に追加」 → 「追加」）
- **Android（Chrome）**：「📲 ホーム画面に追加」ボタン、またはメニュー（︙）→「ホーム画面に追加」/「アプリをインストール」

## ファイル

```
public/                  ← このフォルダをそのまま公開する
  index.html             画面（ホーム画面用の設定入り）
  kit.js / kit.css       画面・3D・書類のエンジンと見た目
  p-sign.js / shared.js  看板の計算・3D の形
  pwa.js                 端末への保存、ホーム画面に追加ボタン、電波なしの表示
  sw.js                  オフライン用（Service Worker）
  manifest.webmanifest   アプリ名・アイコン・色
  icons/                 アイコン（元は icon.svg）
  vendor/three/          three.js 0.160.0（CDN を使わず同梱）
scripts/stamp-sw.mjs     sw.js の版番号とファイル一覧を自動で書き換える
wrangler.jsonc           Cloudflare Workers の設定
```

## 公開（Cloudflare Workers）

```bash
npx wrangler deploy
```

`wrangler deploy` のときに `scripts/stamp-sw.mjs` が自動で動き、sw.js の版番号を更新します。
ほかの方法で `public/` を公開するときは、先に `node scripts/stamp-sw.mjs` を実行してください（忘れると、使っている人の端末が古い版のままになります）。

新しい版を公開すると、使っている人が次にアプリを開いたとき裏で新しい版を取り込み、「新しい版を入れました［更新する］」と出ます。

※ ホーム画面への追加と端末への保存は、https で公開したときだけ動きます（Cloudflare Workers なら自動で https）。
