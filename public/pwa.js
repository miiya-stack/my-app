// スマホアプリとして使うための追加分（画面本体は kit.js）。
// ・アプリを端末に保存して、電波がなくても開けるようにする（sw.js）
// ・「ホーム画面に追加」ボタン（Android はそのまま追加、iPhone は手順を出す）
// ・電波がないときの表示、新しい版が入ったときのお知らせ
// ・「文字を大きく」を次に開いたときも覚えておく

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (standalone) document.documentElement.classList.add('k-app');

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const demo = document.querySelector('.k-demo');

// ---- 端末に保存（オフライン） ----
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // 新しい版に入れかわったら知らせる（入力中の宛先などを消さないよう、勝手には再読み込みしない）
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || document.getElementById('k-update')) return;
    const bar = el(`<div class="k-toast" id="k-update" role="status"><span>新しい版を入れました</span><button type="button" class="k-btn on">更新する</button></div>`);
    bar.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(bar);
  });
}

// ---- 電波がないときの表示 ----
const offline = el(`<div class="k-offline" role="status" hidden>電波なし：保存済みのアプリで動いています</div>`);
document.body.prepend(offline);
const syncOnline = () => { offline.hidden = navigator.onLine; };
addEventListener('online', syncOnline); addEventListener('offline', syncOnline); syncOnline();

// ---- 全画面ボタン：使えない端末（iPhone）やホーム画面から開いたときは出さない ----
const fullBtn = document.getElementById('k-full');
if (fullBtn && (standalone || !document.documentElement.requestFullscreen)) fullBtn.hidden = true;

// ---- 文字を大きく：選んだ状態を覚えておく ----
const bigBtn = document.getElementById('k-big');
if (bigBtn) {
  try { if (localStorage.getItem('k-big') === '1') bigBtn.click(); } catch (e) { /* 保存できない設定のときは何もしない */ }
  bigBtn.addEventListener('click', () => {
    try { localStorage.setItem('k-big', document.documentElement.classList.contains('k-big') ? '1' : '0'); } catch (e) { /* 同上 */ }
  });
}

// ---- ホーム画面に追加 ----
if (demo && !standalone) {
  const btn = el(`<button type="button" class="k-btn k-install" hidden>📲 ホーム画面に追加</button>`);
  demo.prepend(btn);
  let deferred = null;
  // Android（Chrome など）：ブラウザが「追加できます」と知らせてきたら、ボタンを出す
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; deferred = null; });
  // iPhone・iPad：自動では追加できないので、手順を見せる
  if (isIOS) btn.hidden = false;

  btn.addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; btn.hidden = true; return; }
    const sheet = el(`<div class="k-sheet" role="dialog" aria-modal="true" aria-labelledby="k-sheet-h">
      <div class="k-sheet-box">
        <h2 id="k-sheet-h">ホーム画面に追加する</h2>
        <ol>
          <li>画面の下（iPad は上）の <b>共有ボタン</b> <span class="k-share" aria-hidden="true">□↑</span> を押す</li>
          <li>下へ送って <b>「ホーム画面に追加」</b> を押す</li>
          <li>右上の <b>「追加」</b> を押す</li>
        </ol>
        <p>ホーム画面の「看板見積」から開けます。一度開いておけば、電波がない現場でも使えます。</p>
        <button type="button" class="k-btn on k-sheet-close">閉じる</button>
      </div></div>`);
    const close = () => sheet.remove();
    sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('.k-sheet-close')) close(); });
    document.body.appendChild(sheet);
    sheet.querySelector('.k-sheet-close').focus();
  });
}
