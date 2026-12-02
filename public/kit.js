// 3製品で共通の画面エンジン。製品ファイル（p-*.js）の P を受け取り、画面・3D・書類を全部ここで作る
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { summarize, measure, yen, r1, RATE, DAY_MIN } from './shared.js';

// ---- 小さな道具 ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 0) => Number(n || 0).toLocaleString('ja-JP', { maximumFractionDigits: d });
const kg = (k) => `${num(k, k < 1 ? 3 : 2)} kg`;
const f1 = (v) => Math.round(v * 10) / 10;
const today = () => { const d = new Date(); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
const ymd = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const VERDICT = { ok: 'OK', warn: '注意あり', ng: '作れません' };
const MARK = { ok: '○', warn: '△', ng: '×' };
const ORDER = { ng: 0, warn: 1, ok: 2 };
const TABS = [['bom', '部品表'], ['proc', '工程と納期'], ['quote', '見積書'], ['std', '作業標準書'], ['insp', '検査成績書'], ['draw', '図面']];
const MODES = [['done', '完成'], ['steps', '手順'], ['explode', '分解'], ['wire', '線画（図面）']];
const MARGINS = [0.25, 0.35, 0.45];
const SAMPLES = [3, 5, 10];
const FONT = `'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP',system-ui,sans-serif`;
const VW = 1000; // 図面の横幅（SVGの座標）
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; // 指で操作する端末（スマホ・タブレット）
const SVG_STYLE = `<style>.kd-o{fill:none;stroke:#1c2128;stroke-width:1.8;stroke-linejoin:round}.kd-h{stroke-dasharray:8 5;stroke-width:1.1}.kd-d{fill:none;stroke:#59606b;stroke-width:.9}.kd-t{font-size:15px;fill:#1c2128}.kd-n{font-size:17px;font-weight:700;fill:#1c2128}</style>`;

// 影を落とす・受けるを最初から「入」にした Mesh（製品が false にしたものはそのまま）
class KMesh extends THREE.Mesh {
  constructor(g, m) { super(g, m); this.castShadow = true; this.receiveShadow = true; }
}

export function run(P) {
  const $ = (s) => document.querySelector(s);
  const defaults = () => Object.fromEntries(P.options.map((o) => [o.key, o.def]));

  // ---- 状態 ----
  let cond = defaults();
  const st = { tab: 'bom', bomLot: 1, lot: P.lots[0], margin: 0.35, n: 5, to: '' };
  let mode = 'done', step = 0, sel = null, M, S;
  const ctx = { night: false, nightT: 0, time: 0, wire: false };
  let autoTimer = null;

  // ---- 画面の骨組み ----
  const app = document.getElementById('app');
  app.innerHTML = `
<header class="k-head" id="k-head">
  <div class="k-title">
    <div class="k-tt"><h1>${esc(P.name)}</h1><p class="k-lead">${esc(P.lead)}</p></div>
  </div>
  <div class="k-meters" id="k-meters"></div>
  <div class="k-demo">
    <button type="button" class="k-btn k-auto" id="k-auto">▶ 自動で見せる</button>
    <button type="button" class="k-btn" id="k-big">文字を大きく</button>
    <button type="button" class="k-btn" id="k-full">全画面</button>
  </div>
</header>
<main class="k-work">
  <section class="k-panel k-left">
    <h2>① 条件を決める</h2>
    <div id="k-opts"></div>
    <div class="k-mgrid" id="k-mgrid"></div>
    <button type="button" class="k-btn k-reset" id="k-reset">最初の条件に戻す</button>
  </section>
  <section class="k-stage" id="k-stage">
    <div class="k-nogl" hidden>この端末では3Dが表示できません。条件・チェック・書類は使えます。</div>
    <div class="k-ov k-ov-modes" id="k-modes"></div>
    <div class="k-ov k-ov-acts" id="k-acts"></div>
    <div class="k-ov k-ov-bottom"><div class="k-stepbar" id="k-stepbar" hidden></div><div class="k-hint" id="k-hint">${TOUCH ? '指でなぞって回す／2本指で拡大／部品をタップで説明' : 'ドラッグで回す／ホイールで拡大／部品をクリックで説明'}</div></div>
  </section>
  <section class="k-panel k-right">
    <h2>② 自動設計チェック</h2>
    <div id="k-checks"></div>
    <h3>選んだ部品</h3>
    <div id="k-sel"></div>
    <h3>部品表（要約）</h3>
    <div id="k-bomsum"></div>
  </section>
</main>
<section class="k-docs" id="k-docs">
  <h2>③ 同じ条件から、書類が全部出ます</h2>
  <div class="k-tabs" id="k-tabs">${TABS.map(([id, n]) => `<button type="button" class="k-btn k-tab" data-tab="${id}">${n}</button>`).join('')}</div>
  <div class="k-paper" id="k-doc"></div>
</section>
<section class="k-about">
  <div class="k-cards">${(P.about || []).map((a) => `<article class="k-card"><h3>${esc(a.h)}</h3><p>${esc(a.p)}</p></article>`).join('')}</div>
  <article class="k-zen">
    <h3>この見せ方を、御社の製品でも</h3>
    <p>株式会社Zenは、ツールやシステムを売る会社ではありません。御社の社員の方が、こういう画面を自分で作れるようになるまで、隣に座って支援します。</p>
    <div class="k-links">
      <a class="k-btn k-line" href="https://line.me/R/ti/p/@477wzjiq" target="_blank" rel="noopener">LINEで相談する</a>
      <a class="k-btn" href="https://zen-m.net" target="_blank" rel="noopener">株式会社Zen</a>
    </div>
  </article>
</section>
<footer class="k-foot">架空の製品です。寸法・単価・時間・日数は説明用の目安（試算）で、実際の製品の値ではありません。 作成：株式会社Zen</footer>
<div class="k-cap" id="k-cap" hidden></div>`;

  const head = $('#k-head'), stage = $('#k-stage'), docEl = $('#k-doc'), docsSec = $('#k-docs');
  const autoBtn = $('#k-auto'), bigBtn = $('#k-big'), fullBtn = $('#k-full'), capEl = $('#k-cap');

  // ヘッダーの高さを CSS に渡す（作業エリアの高さ計算用）
  const setHH = () => document.documentElement.style.setProperty('--hh', head.offsetHeight + 'px');
  new ResizeObserver(setHH).observe(head); setHH();

  // ---- ① 条件（ボタン群・文字入力） ----
  const optBtns = {}, optInputs = {};
  const optBox = $('#k-opts');
  for (const o of P.options) {
    const g = document.createElement('div'); g.className = 'k-opt';
    g.innerHTML = `<div class="k-opt-l">${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</div>`;
    if (o.type === 'text') {
      const inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'k-in'; inp.value = cond[o.key] ?? ''; inp.setAttribute('aria-label', o.label);
      if (o.max) inp.maxLength = o.max;
      inp.addEventListener('input', () => { cond[o.key] = inp.value; update(); });
      optInputs[o.key] = inp; g.appendChild(inp);
    } else {
      const row = document.createElement('div'); row.className = 'k-seg';
      optBtns[o.key] = o.choices.map(([v, lab]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'k-chip'; b.textContent = lab;
        b.addEventListener('click', () => setCond(o.key, v));   // 元の型の値（数字は数字のまま）を使う
        row.appendChild(b); return [v, b];
      });
      g.appendChild(row);
    }
    optBox.appendChild(g);
  }
  const syncInputs = () => { for (const k in optInputs) if (optInputs[k].value !== String(cond[k] ?? '')) optInputs[k].value = cond[k] ?? ''; };
  $('#k-reset').addEventListener('click', () => { cond = defaults(); syncInputs(); update(); });

  function setCond(key, value) { cond[key] = value; syncInputs(); update(); }

  // ---- 計算と再描画 ----
  function recalc() {
    M = P.compute(cond); S = summarize(M, st.lot);
    if (step > M.steps.length - 1) step = Math.max(0, M.steps.length - 1);
    if (sel && !M.parts.some((p) => p.id === sel)) sel = null;
  }
  function update(build = true) {
    recalc(); renderHead(); renderLeft(); renderRight(); renderDoc();
    if (build) rebuild();
    renderStage();
  }

  // ヘッダーの5つの数字
  function renderHead() {
    const z = M.size;
    $('#k-meters').innerHTML = [
      ['外形', `${num(z.w)}×${num(z.d)}×${num(z.h)}<small>mm</small>`],
      ['重さ', `${r1(S.weight)}<small>kg</small>`],
      [`原価（1台・${num(st.lot)}台のとき）`, yen(S.unit)],
      ['納期', `${S.days}<small>日</small>`],
      ['判定', VERDICT[S.verdict], 'v-' + S.verdict],
    ].map(([l, v, c]) => `<div class="k-meter ${c || ''}"><span>${esc(l)}</span><b>${v}</b></div>`).join('');
  }

  // 左：選ばれているボタン・目安の数字
  function renderLeft() {
    for (const k in optBtns) for (const [v, b] of optBtns[k]) { const on = v === cond[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    $('#k-mgrid').innerHTML = (M.meters || []).map((m) => `<div class="k-mm"><span>${esc(m.l)}</span><b>${esc(m.v)}</b></div>`).join('');
  }

  // 右：設計チェック・選んだ部品・部品表の要約
  function renderRight() {
    const cs = [...M.checks].sort((a, b) => ORDER[a.lv] - ORDER[b.lv]);
    $('#k-checks').innerHTML = cs.map((c) => `<div class="k-check ${c.lv}"><span class="mk">${MARK[c.lv]}</span><b>${esc(c.t)}</b><p>${esc(c.d)}</p></div>`).join('');
    const p = M.parts.find((x) => x.id === sel);
    $('#k-sel').innerHTML = p
      ? `<div class="k-part"><b class="k-part-n">${esc(p.name)}</b><dl>
          <dt>区分</dt><dd>${p.buy ? '購入品' : '自社で加工'}</dd>
          <dt>材質</dt><dd>${esc(p.mat)}</dd><dt>寸法</dt><dd>${esc(p.size)}</dd>
          <dt>数量</dt><dd>${num(p.qty)} 個</dd><dt>単価</dt><dd>${yen(p.cost)}</dd>
          <dt>手配日数</dt><dd>${p.lead || 0} 日</dd><dt>作り方</dt><dd>${esc(p.how)}</dd></dl></div>`
      : `<p class="k-empty">3Dの部品を${TOUCH ? 'タップ' : 'クリック'}するか、下の部品表から選ぶと、ここに説明が出ます。</p>`;
    $('#k-bomsum').innerHTML = M.parts.map((x) => `<div class="k-bs ${x.id === sel ? 'sel' : ''}" data-part="${esc(x.id)}" role="button" tabindex="0"><span>${esc(x.name)} <small>× ${num(x.qty)}</small></span><b>${yen(x.cost * x.qty)}</b></div>`).join('')
      + `<div class="k-bs sum"><span>材料・購入品の合計（1台）</span><b>${yen(S.material)}</b></div>`;
  }
  $('#k-bomsum').addEventListener('click', (e) => { const r = e.target.closest('[data-part]'); if (r) select(r.dataset.part); });
  $('#k-bomsum').addEventListener('keydown', (e) => { const r = e.target.closest('[data-part]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(r.dataset.part); } });

  // 3Dの上のボタン（見せ方・製品の動き・手順の送り）
  const modesBox = $('#k-modes'), actsBox = $('#k-acts'), stepBar = $('#k-stepbar');
  modesBox.innerHTML = MODES.map(([m, l]) => `<button type="button" class="k-btn k-mode" data-m="${m}">${l}</button>`).join('');
  modesBox.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); });
  actsBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); const a = B && B.actions && B.actions[+b?.dataset.a];
    if (a) { a.run(); if (base) fitTo(null); renderStage(); }
  });
  stepBar.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) setStep(step + +b.dataset.s); });
  function renderStage() {
    modesBox.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
    const acts = (B && B.actions) || [];
    actsBox.innerHTML = acts.map((a, i) => `<button type="button" class="k-btn k-act" data-a="${i}">${esc(typeof a.label === 'function' ? a.label() : a.label)}</button>`).join('');
    const s = M.steps[step];
    if (mode === 'steps' && s) {
      stepBar.hidden = false;
      stepBar.innerHTML = `<div class="k-steprow"><button type="button" class="k-btn" data-s="-1" ${step <= 0 ? 'disabled' : ''} aria-label="前の手順">◀</button>
        <b>手順 ${step + 1}/${M.steps.length}：${esc(s.t)}</b>
        <button type="button" class="k-btn" data-s="1" ${step >= M.steps.length - 1 ? 'disabled' : ''} aria-label="次の手順">▶</button></div><p>${esc(s.d)}</p>`;
    } else stepBar.hidden = true;
  }

  function setMode(m) {
    if (!MODES.some(([k]) => k === m)) return;
    mode = m; applyMode(); renderStage();
    if (st.tab === 'std') renderDoc();
  }
  function setStep(i) {
    if (!M.steps.length) return;
    step = Math.max(0, Math.min(M.steps.length - 1, i | 0));
    mode = 'steps'; applyMode(); renderStage();
    if (st.tab === 'std') renderDoc();
  }
  function select(id) {
    sel = id && M.parts.some((p) => p.id === id) ? id : null;
    renderRight(); updateHelper();
    if (st.tab === 'bom') renderDoc();
  }

  // ---- ③ 書類 ----
  const tabsBox = $('#k-tabs');
  tabsBox.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  function setTab(id) { if (!TABS.some(([k]) => k === id)) return; st.tab = id; renderDoc(); }
  function renderDoc() {
    tabsBox.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab));
    docEl.innerHTML = ({ bom: docBom, proc: docProc, quote: docQuote, std: docStd, insp: docInsp, draw: docDraw })[st.tab]();
  }
  const seg = (act, list, cur, fmt) => `<div class="k-seg">${list.map((v, i) => `<button type="button" class="k-chip ${v === cur ? 'on' : ''}" data-act="${act}" data-i="${i}">${fmt(v)}</button>`).join('')}</div>`;
  const printBtn = (label = '印刷') => `<button type="button" class="k-btn" data-act="print">${label}</button>`;
  const docHead = (title, extra = '') => `<div class="k-dh"><h3>${title}</h3><div class="k-dh-r">品名：${esc(P.name)}<br>作成日：${today()}${extra}</div></div>`;
  const bomLots = () => [1, P.lots[1], P.lots[2]];

  // 部品表
  function docBom() {
    const n = st.bomLot; let tc = 0, tk = 0;
    const rows = M.parts.map((p, i) => {
      const q = p.qty * n, a = p.cost * q, w = p.kg * q; tc += a; tk += w;
      return `<tr class="click ${p.id === sel ? 'sel' : ''}" data-part="${esc(p.id)}"><td>${i + 1}</td><td class="l">${esc(p.name)}</td><td>${p.buy ? '購入' : '加工'}</td><td class="l">${esc(p.mat)}</td><td class="l">${esc(p.size)}</td><td class="r">${num(q)}</td><td class="r">${yen(p.cost)}</td><td class="r">${yen(a)}</td><td class="r">${kg(w)}</td><td class="r">${p.lead || 0}日</td></tr>`;
    }).join('');
    return `<div class="ctl"><span>数量</span>${seg('bomlot', bomLots(), n, (v) => `${num(v)}台分`)}<button type="button" class="k-btn" data-act="csv">CSVで保存（Excelで開ける）</button>${printBtn()}</div>
      ${docHead(`部品表（${num(n)}台分）`)}
      <div class="k-tw"><table class="k-tb"><thead><tr><th>No</th><th>部品名</th><th>区分</th><th>材質</th><th>寸法</th><th>数量</th><th>単価</th><th>金額</th><th>重さ</th><th>手配日数</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><td colspan="7" class="l">合計（材料・購入品）</td><td class="r">${yen(tc)}</td><td class="r">${kg(tk)}</td><td></td></tr></tfoot></table></div>
      <p class="k-small">加工・組立の手間は「工程と納期」に、すべての合計は「見積書」に出ます。</p>`;
  }
  function saveCsv() {
    const n = st.bomLot, q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const lines = [['No', '部品名', '区分', '材質', '寸法', '数量', '単価（円）', '金額（円）', '重さ（kg）', '手配日数'].map(q).join(',')];
    let tc = 0, tk = 0;
    M.parts.forEach((p, i) => {
      const qty = p.qty * n, a = p.cost * qty, w = p.kg * qty; tc += a; tk += w;
      lines.push([i + 1, q(p.name), q(p.buy ? '購入' : '加工'), q(p.mat), q(p.size), qty, Math.round(p.cost), Math.round(a), Math.round(w * 1000) / 1000, p.lead || 0].join(','));
    });
    lines.push(['', q('合計'), '', '', '', '', '', Math.round(tc), Math.round(tk * 1000) / 1000, ''].join(','));
    download(`${P.id}_部品表_${n}台分.csv`, '﻿' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // 工程と納期
  function docProc() {
    const lot = st.lot; let tMin = 0, tSet = 0, tOut = 0, tAll = 0;
    const hm = (m) => `${num(Math.round(m))}分<small>（約${num(m / 60, 1)}時間）</small>`;
    const rows = M.procs.map((p) => {
      const all = (p.min || 0) * lot + (p.setup || 0); tMin += p.min || 0; tSet += p.setup || 0; tOut += p.out || 0; tAll += all;
      return `<tr><td class="l">${esc(p.name)}</td><td class="l">${esc(p.machine)}</td><td class="r">${num(p.min, 1)}</td><td class="r">${num(p.setup)}</td><td class="r">${p.out ? `${yen(p.out)}${p.days ? `<small>（${p.days}日）</small>` : ''}` : '—'}</td><td class="r">${hm(all)}</td></tr>`;
    }).join('');
    const segs = [['a', '部品の手配', S.buyDays], ['b', '製造', S.makeDays], ['c', '外注', S.outDays], ['d', '検査・出荷', 1]];
    return `<div class="ctl"><span>ロット</span>${seg('lot', P.lots, lot, (v) => `${num(v)}台`)}${printBtn()}</div>
      ${docHead(`工程表と納期（${num(lot)}台をまとめて作るとき）`)}
      <div class="k-tw"><table class="k-tb"><thead><tr><th>工程</th><th>設備</th><th>1台あたりの分</th><th>段取りの分</th><th>外注費（1台）</th><th>このロットの合計時間</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><td colspan="2" class="l">合計</td><td class="r">${num(tMin, 1)}</td><td class="r">${num(tSet)}</td><td class="r">${tOut ? yen(tOut) : '—'}</td><td class="r">${hm(tAll)}</td></tr></tfoot></table></div>
      <p class="k-small">段取り＝機械の準備にかかる時間。ロットが大きいほど、1台あたりの段取り代が小さくなります。賃率 ${RATE}円/分、1日 ${DAY_MIN}分 で計算。</p>
      <h4 class="k-h4">納期の内わけ</h4>
      <div class="k-lt">${segs.filter((x) => x[2] > 0).map(([c, l, d]) => `<div class="${c}" style="flex:${d} 1 0"><span>${l}</span><b>${d}日</b></div>`).join('')}</div>
      <p class="k-ltsum">${segs.map(([, l, d]) => `${l} ${d}日`).join(' → ')} ＝ <b>合計 ${S.days}日</b></p>`;
  }

  // 見積書
  function docQuote() {
    const m = st.margin, lot = st.lot;
    const price = Math.round(S.unit / (1 - m)), profit = price - S.unit, sub = price * lot, tax = Math.floor(sub * 0.1), total = sub + tax;
    const spec = P.options.map((o) => {
      const v = cond[o.key]; const lab = o.type === 'text' ? (String(v || '').trim() || 'なし') : (o.choices.find((c) => c[0] === v) || [, v])[1];
      return `${esc(o.label)}：${esc(lab)}`;
    }).join('／');
    const line = (a, b, c, cls = '') => `<tr class="${cls}"><td class="l">${a}</td><td class="l">${b}</td><td class="r">${c}</td></tr>`;
    return `<div class="ctl">
        <label class="k-to">宛先 <input type="text" class="k-in" id="k-to" value="${esc(st.to)}" placeholder="〇〇株式会社" maxlength="30"></label>
        <small class="k-memo">この画面の中だけ。保存も送信もしません</small>
        <span>数量</span>${seg('lot', P.lots, lot, (v) => `${num(v)}台`)}
        <span>利益率</span>${seg('margin', MARGINS, m, (v) => `${Math.round(v * 100)}%`)}
        ${printBtn('印刷・PDFで保存')}</div>
      <div class="k-quote">
        <div class="q-no">見積番号 Z-${ymd()}-${esc(P.id)}<br>発行日 ${today()}</div>
        <h3 class="q-title">御 見 積 書</h3>
        <div class="q-head">
          <div class="q-to"><span id="k-to-name">${esc(st.to || '〇〇株式会社')}</span> 御中</div>
          <div class="q-from">発行：〇〇製作所（見本）<br>営業部</div>
        </div>
        <p>下記のとおり、お見積り申し上げます。</p>
        <div class="q-total"><span>合計金額（税込）</span><b>${yen(total)}</b></div>
        <table class="k-tb q-info"><tbody>
          <tr><th>件名</th><td class="l">${esc(P.name)}</td></tr>
          <tr><th>仕様</th><td class="l">${spec}</td></tr>
          <tr><th>数量</th><td class="l">${num(lot)} 台</td></tr>
          <tr><th>納期</th><td class="l">ご注文から ${S.days}日</td></tr>
          <tr><th>有効期限</th><td class="l">発行日から30日</td></tr>
        </tbody></table>
        <div class="k-tw"><table class="k-tb q-lines"><thead><tr><th>項目</th><th>内容</th><th>金額</th></tr></thead><tbody>
          ${line('材料・購入品', '部品表の合計（1台）', yen(S.material))}
          ${line('加工・組立', `${num(S.workMin, 1)}分 × ${RATE}円/分`, yen(S.work))}
          ${line('外注', '塗装など（1台）', S.out ? yen(S.out) : '—')}
          ${line('段取り（1台あたり）', `${num(S.setupMin)}分 × ${RATE}円/分 ÷ ${num(lot)}台`, yen(S.setup))}
          ${line('原価', '1台あたり', yen(S.unit), 'q-sub')}
          ${line('利益', `利益率 ${Math.round(m * 100)}%`, yen(profit))}
          ${line('単価', `原価 ÷（1 − ${m}）`, yen(price), 'q-sub')}
          ${line('数量', '', `${num(lot)} 台`)}
          ${line('小計', '', yen(sub))}
          ${line('消費税', '10%', yen(tax))}
          ${line('合計', '', yen(total), 'q-grand')}
        </tbody></table></div>
        <p class="q-note">備考：${esc(M.note || '')}</p>
        <p class="k-small">数字は試算です。実際のお見積りは、図面と数量を確かめてから出します。</p>
      </div>`;
  }

  // 作業標準書
  function docStd() {
    const total = M.steps.reduce((a, s) => a + (s.min || 0), 0);
    const rows = M.steps.map((s, i) => `<tr class="click ${mode === 'steps' && step === i ? 'sel' : ''}" data-step="${i}"><td>${i + 1}</td><td class="l"><b>${esc(s.t)}</b></td><td class="l">${esc(s.d)}</td><td class="l k-pt">${esc(s.pt)}</td><td class="r">${num(s.min, 1)}</td></tr>`).join('');
    return `<div class="ctl"><span class="k-memo">行を押すと、3Dがその手順の形になります</span>${printBtn()}</div>
      ${docHead('作業標準書', '<br>作成：〇〇製作所（見本）')}
      <div class="k-tw"><table class="k-tb"><thead><tr><th>No</th><th>作業</th><th>内容</th><th>急所</th><th>時間（分）</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><td colspan="4" class="l">合計（1台）</td><td class="r">${num(total, 1)}</td></tr></tfoot></table></div>
      <p class="k-small">急所＝ここを外すと不良やケガにつながる、大事なところ。</p>`;
  }

  // 検査成績書
  function docInsp() {
    const n = st.n, rows = measure(M, n, JSON.stringify(cond)), ok = rows.every((r) => r.ok);
    const cols = Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('');
    const body = rows.map((r) => `<tr><td class="l">${esc(r.item)}</td><td class="l">${esc(r.spec)}${r.unit ? ` <small>${esc(r.unit)}</small>` : ''}</td>${r.vals.map((v) => (v && typeof v === 'object')
      ? `<td class="r ${v.pass ? '' : 'bad'}">${v.v.toFixed(2)}</td>`
      : `<td class="${r.ok ? '' : 'bad'}">${esc(v)}</td>`).join('')}<td class="${r.ok ? 'good' : 'bad'}">${r.ok ? '合格' : '不合格'}</td></tr>`).join('');
    return `<div class="ctl"><span>検査する数</span>${seg('n', SAMPLES, n, (v) => `${v}台`)}${printBtn()}</div>
      ${docHead('検査成績書', `<br>検査数：${n}台`)}
      <div class="k-banner ${ok ? 'ok' : 'ng'}">総合判定：${ok ? '合格' : '不合格'}</div>
      ${ok ? '' : '<p class="k-fixnote">設計チェックの注意を直すと、合格になります</p>'}
      <div class="k-tw"><table class="k-tb"><thead><tr><th>検査項目</th><th>規格</th>${cols}<th>判定</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="k-small">測定値は、条件から作った見本の値（シミュレーション）です。同じ条件なら、同じ値になります。</p>`;
  }

  // 図面（第三角法：平面図は正面図の上、右側面図は正面図の右）
  const tick = (x, y) => `<line x1="${f1(x - 5)}" y1="${f1(y + 5)}" x2="${f1(x + 5)}" y2="${f1(y - 5)}"/>`;
  function dimH(x1, x2, yObj, yDim, label) {
    const d = yDim > yObj ? 1 : -1;
    return `<g class="kd-d"><line x1="${f1(x1)}" y1="${f1(yObj + 4 * d)}" x2="${f1(x1)}" y2="${f1(yDim + 6 * d)}"/><line x1="${f1(x2)}" y1="${f1(yObj + 4 * d)}" x2="${f1(x2)}" y2="${f1(yDim + 6 * d)}"/>
      <line x1="${f1(x1)}" y1="${f1(yDim)}" x2="${f1(x2)}" y2="${f1(yDim)}"/>${tick(x1, yDim)}${tick(x2, yDim)}</g>
      <text class="kd-t" x="${f1((x1 + x2) / 2)}" y="${f1(yDim - 6)}" text-anchor="middle">${esc(label)}</text>`;
  }
  function dimV(y1, y2, xObj, xDim, label) {
    const d = xDim > xObj ? 1 : -1, my = (y1 + y2) / 2;
    return `<g class="kd-d"><line x1="${f1(xObj + 4 * d)}" y1="${f1(y1)}" x2="${f1(xDim + 6 * d)}" y2="${f1(y1)}"/><line x1="${f1(xObj + 4 * d)}" y1="${f1(y2)}" x2="${f1(xDim + 6 * d)}" y2="${f1(y2)}"/>
      <line x1="${f1(xDim)}" y1="${f1(y1)}" x2="${f1(xDim)}" y2="${f1(y2)}"/>${tick(xDim, y1)}${tick(xDim, y2)}</g>
      <text class="kd-t" x="${f1(xDim - 7)}" y="${f1(my)}" text-anchor="middle" transform="rotate(-90 ${f1(xDim - 7)} ${f1(my)})">${esc(label)}</text>`;
  }
  function shapes(list, X, Y, s) {
    return `<g class="kd-o">${(list || []).map((sh) => {
      const c = sh.dash ? ' class="kd-h"' : '';
      if (sh.t === 'r') return `<rect x="${f1(X(sh.x))}" y="${f1(Y(sh.y + sh.h))}" width="${f1(sh.w * s)}" height="${f1(sh.h * s)}"${c}/>`;
      if (sh.t === 'c') return `<circle cx="${f1(X(sh.cx))}" cy="${f1(Y(sh.cy))}" r="${f1(sh.r * s)}"${c}/>`;
      if (sh.t === 'l') return `<line x1="${f1(X(sh.x1))}" y1="${f1(Y(sh.y1))}" x2="${f1(X(sh.x2))}" y2="${f1(Y(sh.y2))}"${c}/>`;
      if (sh.t === 'p') return `<polyline points="${sh.pts.map(([x, y]) => `${f1(X(x))},${f1(Y(y))}`).join(' ')}"${c}/>`;
      return '';
    }).join('')}</g>`;
  }
  function drawMain() {
    const F = M.views.front, Tp = M.views.top, Sd = M.views.side;
    const ML = 110, MR = 40, MT = 56, GAP = 110, MB = 200, AH = 470;
    const s = Math.min((VW - ML - MR - GAP) / (F.w + Sd.w), AH / (Tp.h + F.h));
    const used = F.w * s + GAP + Sd.w * s;
    const fx = ML + Math.max(0, (VW - ML - MR - used) / 2);
    const tyB = MT + Tp.h * s, fyB = tyB + GAP + F.h * s, sx = fx + F.w * s + GAP, H = fyB + MB;
    const fX = (x) => fx + x * s, fY = (y) => fyB - y * s, tY = (y) => tyB - y * s, sX = (x) => sx + x * s;
    const tbW = 380, tbH = 84, tbX = VW - 20 - tbW, tbY = H - 20 - tbH;
    const inner = `
      ${shapes(Tp.shapes, fX, tY, s)}${shapes(F.shapes, fX, fY, s)}${shapes(Sd.shapes, sX, fY, s)}
      ${dimH(fx, fx + F.w * s, fyB, fyB + 36, `幅 ${num(F.w)}`)}${dimV(fyB - F.h * s, fyB, fx, fx - 36, `高さ ${num(F.h)}`)}
      ${dimV(tyB - Tp.h * s, tyB, fx, fx - 36, `奥行 ${num(Tp.h)}`)}${dimH(sx, sx + Sd.w * s, fyB, fyB + 36, `奥行 ${num(Sd.w)}`)}
      <text class="kd-n" x="${f1(fx + (F.w * s) / 2)}" y="${f1(fyB + 78)}" text-anchor="middle">正面図</text>
      <text class="kd-n" x="${f1(fx + (Tp.w * s) / 2)}" y="${f1(MT - 16)}" text-anchor="middle">平面図</text>
      <text class="kd-n" x="${f1(sx + (Sd.w * s) / 2)}" y="${f1(fyB + 78)}" text-anchor="middle">右側面図</text>
      <g class="kd-d" style="stroke:#1c2128;stroke-width:1.4"><rect x="${tbX}" y="${f1(tbY)}" width="${tbW}" height="${tbH}"/><line x1="${tbX}" y1="${f1(tbY + 44)}" x2="${tbX + tbW}" y2="${f1(tbY + 44)}"/><line x1="${tbX + 258}" y1="${f1(tbY + 44)}" x2="${tbX + 258}" y2="${f1(tbY + tbH)}"/></g>
      <text class="kd-n" x="${tbX + 12}" y="${f1(tbY + 29)}">${esc(P.name)}</text>
      <text class="kd-t" x="${tbX + 12}" y="${f1(tbY + 70)}">第三角法・〇〇製作所（見本）</text>
      <text class="kd-t" x="${tbX + 270}" y="${f1(tbY + 70)}">単位 mm</text>`;
    return { h: H, inner };
  }
  function drawExtra(E) {
    const s = Math.min((VW - 240) / E.w, 440 / E.h), x0 = (VW - E.w * s) / 2, yT = 70, yB = yT + E.h * s, H = yB + 90;
    const X = (x) => x0 + x * s, Y = (y) => yB - y * s;
    const inner = `<text class="kd-n" x="20" y="34">${esc(E.title || '')}</text>${shapes(E.shapes, X, Y, s)}
      ${dimH(x0, x0 + E.w * s, yB, yB + 40, num(E.w))}${dimV(yT, yB, x0, x0 - 36, num(E.h))}`;
    return { h: H, inner };
  }
  const svgTag = (d, cls = 'k-svg') => `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${f1(d.h)}" font-family="${FONT}">${SVG_STYLE}<rect width="${VW}" height="${f1(d.h)}" fill="#fff"/>${d.inner}</svg>`;
  function docDraw() {
    const E = M.views.extra;
    return `<div class="ctl"><button type="button" class="k-btn" data-act="svg">SVGで保存</button>${printBtn()}</div>
      ${docHead('図面（三面図）', '<br>単位 mm')}
      <div class="k-svgw">${svgTag(drawMain())}</div>
      ${E ? `<h4 class="k-h4">${esc(E.title || '')}</h4><div class="k-svgw">${svgTag(drawExtra(E))}</div>` : ''}
      <p class="k-small">点線＝外から見えない線・取り外せる部分など。寸法は目安です。</p>`;
  }
  function saveSvg() {
    const a = drawMain(), b = M.views.extra ? drawExtra(M.views.extra) : null, H = a.h + (b ? b.h : 0);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${VW}" height="${f1(H)}" viewBox="0 0 ${VW} ${f1(H)}" font-family="${FONT}">${SVG_STYLE}<rect width="${VW}" height="${f1(H)}" fill="#fff"/><g>${a.inner}</g>${b ? `<g transform="translate(0 ${f1(a.h)})">${b.inner}</g>` : ''}</svg>`;
    download(`${P.id}_図面.svg`, svg, 'image/svg+xml');
  }

  // 書類の中のボタン（まとめて受ける）
  docEl.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-part],[data-step]'); if (!t) return;
    if (t.dataset.step !== undefined) { setStep(+t.dataset.step); stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (t.dataset.part !== undefined) { select(t.dataset.part); return; }
    const i = +t.dataset.i;
    switch (t.dataset.act) {
      case 'bomlot': st.bomLot = bomLots()[i]; renderDoc(); break;
      case 'lot': st.lot = P.lots[i]; S = summarize(M, st.lot); renderHead(); renderDoc(); break;
      case 'margin': st.margin = MARGINS[i]; renderDoc(); break;
      case 'n': st.n = SAMPLES[i]; renderDoc(); break;
      case 'csv': saveCsv(); break;
      case 'svg': saveSvg(); break;
      case 'print': window.print(); break;
    }
  });
  // 宛先：入力中は書き直さず、表示の名前だけ変える（保存も送信もしない）
  docEl.addEventListener('input', (e) => {
    if (e.target.id !== 'k-to') return;
    st.to = e.target.value; const n = $('#k-to-name'); if (n) n.textContent = st.to || '〇〇株式会社';
  });

  // ---- 3D ----
  let renderer = null, scene, camera, controls, hemi, sun, ground, B = null, group = null, helper = null;
  let homes = {}, explodeT = 0, wired = false, lastR = 0, fly = null;
  const whites = new Map();
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x2a2f36 });
  const T = { ...THREE, Mesh: KMesh };
  const V = () => new THREE.Vector3();
  const bgDay = new THREE.Color(0xe9e6df), bgNight = new THREE.Color(0x14171d), bgWire = new THREE.Color(0xffffff);

  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (err) { renderer = null; }
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.prepend(renderer.domElement);
    scene = new THREE.Scene(); scene.background = bgDay.clone();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    hemi = new THREE.HemisphereLight(0xffffff, 0xd8d2c6, 0.9); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff4e6, 2.2); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003;
    scene.add(sun, sun.target);
    ground = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: 0.95, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.0005; ground.receiveShadow = true; scene.add(ground);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.48; controls.autoRotateSpeed = 1.2;
    controls.addEventListener('start', () => { fly = null; });
    const resize = () => {
      const w = stage.clientWidth || 600, h = stage.clientHeight || 400;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      // 幅が変わったら、同じ見え方になるようカメラの距離を合わせ直す
      if (lastR && fitDist) {
        const nd = camDist(lastR), src = fly ? fly.p1 : camera.position, tgt = fly ? fly.t1 : controls.target;
        const o = src.clone().sub(tgt); o.setLength((o.length() * nd) / fitDist); src.copy(tgt).add(o);
        fitDist = nd; controls.maxDistance = nd * 3.5;
      }
    };
    new ResizeObserver(resize).observe(stage); resize();
    // 部品をクリック（ドラッグは回す操作なので除く）
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', (e) => {
      if (!down) return; const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
      if (d >= 5 || !group) return;
      const rc = cv.getBoundingClientRect();
      ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObject(group, true)) {
        const o = h.object;
        if (!o.isMesh || o.userData.isEdge || !shown(o)) continue;
        if (o.userData.part) { select(o.userData.part); return; }
      }
      select(null);
    });
  } else {
    stage.querySelector('.k-nogl').hidden = false;
    $('#k-hint').hidden = true;
  }

  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const matsOf = (o) => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);

  // 古い3Dを片づける（形・材質・画像）
  function disposeTree(root) {
    root.traverse((o) => {
      o.geometry && o.geometry.dispose();
      for (const m of matsOf(o)) {
        if (m === edgeMat) continue;
        for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); }
        m.dispose();
      }
    });
  }

  // 作り直し：条件が変わるたび
  function rebuild() {
    if (!renderer) { B = null; return; }
    if (wired) setWire(false);
    if (group) { scene.remove(group); disposeTree(group); }
    removeHelper();
    B = P.build(T, M, cond, ctx) || {};
    B.objs = B.objs || {}; B.explode = B.explode || {};
    group = B.group;
    // 線画用の線（ふだんは隠す）
    const meshes = []; group.traverse((o) => { if (o.isMesh && !o.userData.noWire) meshes.push(o); });
    for (const o of meshes) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), edgeMat);
      e.visible = false; e.userData.isEdge = true; e.raycast = () => {}; o.add(e);
    }
    // 部品の目印
    for (const [id, obj] of Object.entries(B.objs)) obj && obj.traverse((o) => { o.userData.part = id; });
    homes = {};
    for (const id in B.explode) if (B.objs[id]) homes[id] = B.objs[id].position.clone();
    scene.add(group);
    applyMode();
    B.tick && B.tick(0, ctx);
    group.updateMatrixWorld(true);
    fitTo(group);
    updateHelper();
  }

  // 大きさに合わせて、カメラ・光・影・床を決める
  // base＝組み上がった形の大きさ（作り直したときに測る）。製品が extent(step) を返せば、そちらを使う
  let base = null;
  function fitTo(obj) {
    if (obj) { const box = new THREE.Box3().setFromObject(obj); if (box.isEmpty()) return; base = { c: box.getCenter(V()), r: Math.max(box.getSize(V()).length() / 2, 0.05) }; }
    if (!base) return;
    const ext = B && B.extent && B.extent(mode === 'steps' ? step : -1, mode);
    const c = ext ? V().fromArray(ext.c) : base.c.clone();
    const r = (ext ? ext.r : base.r) * (mode === 'explode' ? 1.4 : 1);
    sun.position.copy(c).add(V().set(0.6, 1.25, 0.85).normalize().multiplyScalar(r * 4));
    sun.target.position.copy(c);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -r * 1.4; sc.right = sc.top = r * 1.4; sc.near = r * 0.5; sc.far = r * 9; sc.updateProjectionMatrix();
    sun.shadow.normalBias = r * 0.003;
    ground.scale.setScalar(Math.max(1, r * 5));
    const dist = camDist(r); fitDist = dist;
    controls.minDistance = r * 0.4; controls.maxDistance = dist * 3.5;
    camera.near = r / 100; camera.far = dist * 20 + r * 10; camera.updateProjectionMatrix();
    if (!lastR || Math.abs(r - lastR) / lastR > 0.15 || (lastC && lastC.distanceTo(c) > r * 0.15)) {   // 大きさか中心が動いたら寄せ直す
      const pos = c.clone().addScaledVector(V().set(0.75, 0.55, 1).normalize(), dist);
      if (!lastR) { camera.position.copy(pos); controls.target.copy(c); fly = null; }
      else fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: c.clone(), k: 0 };
      lastR = r; lastC = c.clone();
    }
  }
  let fitDist = 0, lastC = null;
  function camDist(r) {
    const v = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return (r / Math.sin(Math.min(v, hf) / 2)) * 1.15;   // 上のボタンに重ならないよう、少し余白をとる
  }

  // 見せ方（完成・手順・分解・線画）を当てはめる
  function applyMode() {
    ctx.wire = mode === 'wire';
    if (!B || !group) return;
    const ids = Object.keys(B.objs);
    const s = M.steps[step];
    if (mode === 'steps' && s) {
      ids.forEach((id) => { if (B.objs[id]) B.objs[id].visible = s.show.includes(id); });
      B.onStep && B.onStep(step);
    } else {
      ids.forEach((id) => { if (B.objs[id]) B.objs[id].visible = true; });
      B.onStep && B.onStep(-1);
    }
    setWire(mode === 'wire');
    if (controls && mode !== 'done') controls.autoRotate = false;
    if (base) fitTo(null);
  }

  // 線画：白い面＋黒い線。元の材質は覚えておいて戻す
  function whiteOf(m) {
    if (Array.isArray(m)) return m.map(whiteOf);
    let w = whites.get(m);
    if (!w) { w = new THREE.MeshBasicMaterial({ color: 0xffffff, side: m.side, transparent: !!m.transparent, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); whites.set(m, w); }
    return w;
  }
  function setWire(on) {
    ctx.wire = on;
    if (!group || on === wired) return;
    wired = on;
    group.traverse((o) => {
      if (o.userData.isEdge) { o.visible = on; return; }
      if (!o.isMesh || o.userData.noWire) return;
      if (on) { o.userData._mat = o.material; o.material = whiteOf(o.material); }
      else if (o.userData._mat) { o.material = o.userData._mat; delete o.userData._mat; }
    });
    if (!on) {
      group.traverse((o) => { if (o.userData._wasVis !== undefined) { o.visible = o.userData._wasVis; delete o.userData._wasVis; } });
      whites.forEach((m) => m.dispose()); whites.clear();
    }
    ground.visible = !on;
  }
  function hideNoWire() {
    group.traverse((o) => { if (o.isMesh && o.userData.noWire) { if (o.userData._wasVis === undefined) o.userData._wasVis = o.visible; o.visible = false; } });
  }

  // 選んだ部品のまわりにオレンジの箱
  function removeHelper() { if (helper) { scene.remove(helper); helper.geometry.dispose(); helper.material.dispose(); helper = null; } }
  function updateHelper() {
    if (!renderer) return;
    removeHelper();
    const obj = sel && B && B.objs[sel];
    if (!obj) return;
    helper = new THREE.BoxHelper(obj, 0xff8a1f); helper.material.depthTest = false; helper.material.transparent = true; helper.renderOrder = 10;
    scene.add(helper);
  }

  // 毎フレーム
  const clock = new THREE.Clock();
  const right = V(), fwd = V(), off = V(), pws = V(), pq = new THREE.Quaternion();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    ctx.time += dt;
    ctx.nightT += ((ctx.night ? 1 : 0) - ctx.nightT) * Math.min(1, dt * 2.5);
    if (Math.abs((ctx.night ? 1 : 0) - ctx.nightT) < 0.001) ctx.nightT = ctx.night ? 1 : 0;
    if (B && B.tick) B.tick(dt, ctx);
    if (!group) { renderer.render(scene, camera); return; }
    if (wired) hideNoWire();

    // 分解：カメラから見て右・上・手前へ
    explodeT += ((mode === 'explode' ? 1 : 0) - explodeT) * Math.min(1, dt * 3);
    if (Math.abs(explodeT) < 1e-4) explodeT = 0;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); right.y = 0; if (right.lengthSq() < 1e-8) right.set(1, 0, 0); right.normalize();
    fwd.copy(camera.position).sub(controls.target); fwd.y = 0; if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1); fwd.normalize();
    for (const id in homes) {
      const o = B.objs[id], e = B.explode[id]; if (!o || !e) continue;
      off.set(0, 0, 0).addScaledVector(right, e[0] * explodeT).add(V().set(0, e[1] * explodeT, 0)).addScaledVector(fwd, (e[2] || 0) * explodeT);
      if (o.parent) { o.parent.getWorldQuaternion(pq); o.parent.getWorldScale(pws); off.applyQuaternion(pq.invert()).divideScalar(pws.x || 1); }
      o.position.copy(homes[id]).add(off);
    }

    // 夜：背景と光を落とし、光らない材質の映り込みを弱める
    const nt = ctx.nightT, k = 1 - 0.88 * nt;
    hemi.intensity = 0.9 * (1 - 0.93 * nt); sun.intensity = 2.2 * (1 - 0.95 * nt);
    scene.background.copy(wired ? bgWire : bgDay).lerp(wired ? bgWire : bgNight, wired ? 0 : nt);
    const dim = (m) => {
      if (!('envMapIntensity' in m)) return;
      if (m.emissive && m.emissive.getHex() !== 0) return;
      if (m.userData._env0 === undefined) m.userData._env0 = m.envMapIntensity;
      m.envMapIntensity = m.userData._env0 * k;
    };
    group.traverse((o) => { if (o.isMesh && !o.userData.isEdge) matsOf(o).forEach(dim); });
    dim(ground.material);

    // カメラをなめらかに寄せる
    if (fly) {
      fly.k = Math.min(1, fly.k + dt / 0.8); const e = ease(fly.k);
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
      if (fly.k >= 1) fly = null;
    }
    controls.update();
    if (helper) { const o = B.objs[sel]; helper.visible = !!o && shown(o); if (helper.visible) helper.update(); }
    renderer.render(scene, camera);
  }

  // ---- 自動で見せる（ループする台本） ----
  const showCap = (t) => { if (t) { capEl.textContent = t; capEl.hidden = false; } };
  const rotate = (on) => { if (controls) controls.autoRotate = on; };
  let beats = [], bi = 0, tourStart = null;
  function plan() {
    const b = [];
    b.push([() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setMode('done'); rotate(true); return '完成した形です'; }, 3200]);
    M.steps.forEach((s, i) => b.push([() => { rotate(false); setStep(i); return `手順${i + 1}：${s.t}`; }, 3200]));
    b.push([() => { setMode('explode'); return '分解：部品ごとに分けて見られます'; }, 3200]);
    b.push([() => { setMode('wire'); return '線画：このまま図面の形になります'; }, 3200]);
    (P.demo || []).forEach(([key, value, pre]) => b.push([() => {
      setMode('done'); setCond(key, value);
      return `${pre} → 原価 ${yen(S.unit)}・納期 ${S.days}日・判定 ${VERDICT[S.verdict]}`;
    }, 4500]));
    TABS.forEach(([id, name], i) => b.push([() => {
      setTab(id); if (i === 0) docsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return `同じ条件から：${name}`;
    }, 4000]));
    return b;
  }
  function nextBeat() {
    if (bi >= beats.length) {   // 1周したら、最初の条件に戻して上へ
      cond = { ...tourStart }; syncInputs(); update();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      beats = plan(); bi = 0;
    }
    const [fn, dur] = beats[bi++];
    showCap(fn());
    autoTimer = setTimeout(nextBeat, dur);
  }
  function startAuto() {
    if (autoTimer) return;
    tourStart = { ...cond }; beats = plan(); bi = 0;
    autoBtn.textContent = '■ 止める'; autoBtn.classList.add('on');
    autoTimer = -1;   // 走っている印（最初の1コマの間）
    nextBeat();
  }
  function stopAuto() {
    if (autoTimer && autoTimer !== -1) clearTimeout(autoTimer);
    autoTimer = null; rotate(false); capEl.hidden = true;
    autoBtn.textContent = '▶ 自動で見せる'; autoBtn.classList.remove('on');
  }
  autoBtn.addEventListener('click', () => (autoTimer ? stopAuto() : startAuto()));
  const stopper = (e) => { if (autoTimer && e.isTrusted && !autoBtn.contains(e.target)) stopAuto(); };
  for (const t of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(t, stopper, { capture: true, passive: true });

  // ---- 文字を大きく・全画面 ----
  bigBtn.addEventListener('click', () => { const on = document.documentElement.classList.toggle('k-big'); bigBtn.classList.toggle('on', on); bigBtn.setAttribute('aria-pressed', on); });
  fullBtn.addEventListener('click', () => {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => { fullBtn.textContent = document.fullscreenElement ? '全画面を終える' : '全画面'; });

  // ---- 自動テスト用の入り口 ----
  window.__demo = {
    setCond, setMode, setStep, setTab, select, startAuto, stopAuto,
    get state() { return { cond, mode, step, tab: st.tab, verdict: S.verdict, unit: S.unit, days: S.days, auto: !!autoTimer }; },
  };

  // ---- 開始 ----
  update();
  if (renderer) requestAnimationFrame(frame);
}
