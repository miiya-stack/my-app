# メロのピアノ — Cloudflare版

claude.ai版と同じアプリを Cloudflare Pages で公開し、課題・記録・名前を自動でやりとりします。

- `functions/` … サーバー(Pages Functions)。データは D1 データベース `melo-piano` に保存。
- `shim.js` … アプリに claude.ai と同じ形の `window.claude.use("db"/"user"/"assets")` を用意(15秒ごとに更新を確認)。
- `build.py` … `../index.html` + `shim.js` から `public/` を作る。
- `deploy.py` … D1・Pagesプロジェクトを(なければ)作って公開する。

## つかいかた
1. 先生: `https://melo-piano.pages.dev/?sensei` を開き、はじめてのときはパスワードを決める。
2. 先生用ページ →「課題・設定」→「生徒に おくる リンク」をコピーして生徒に送る。
3. 生徒: そのリンクで開く(端末に記憶されるので、次からはふつうに開いてよい)。

## 公開(デプロイ)
```
python3 cloudflare/deploy.py
```
Cloudflare API トークン(権限: Account › Cloudflare Pages › Edit, Account › D1 › Edit)が必要です。
