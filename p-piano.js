// 製品：ピアノの形の看板（グランドピアノを上から見た形。夜は内側から光り、前に人が立つとオルゴールが鳴る）
import { MAT, FIN, r1 } from './shared.js';

// ピアノらしい「黒の鏡面塗装」をこの製品だけに足す
const FINS = { ...FIN, gloss: { n: 'ピアノブラック（鏡面塗装）', paint: true, m2: 9000, look: { color: 0x0b0c0f, metal: 0.15, rough: 0.12 } } };
const lookOf = (mat, fin) => {
  const b = MAT[mat], f = FINS[fin].look;
  return { color: f.color ?? b.color, metalness: f.metal ?? b.metal, roughness: f.rough ?? b.rough };
};
const rustOf = (mat, fin) => (MAT[mat].rust && !FINS[fin].paint
  ? { lv: 'ng', t: '鉄はそのままだとさびます', d: `外に立てる物なので、鉄に「${FINS[fin].n}」は使えません。塗装を選ぶか、材質をステンレスにしてください。` }
  : null);

const KH = 200;     // 鍵盤の帯の高さ（mm）
const DEPTH = 160;  // 看板の厚み（mm）

// ---- ピアノの形（グランドピアノを上から見た輪郭。下の直線が鍵盤の側） ----
function pianoShape(T, W, H) {
  const s = new T.Shape();
  s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H * 0.3);
  s.bezierCurveTo(W, H * 0.55, W * 0.58, H * 0.5, W * 0.52, H * 0.76);       // 右の曲がり（ベントサイド）
  s.bezierCurveTo(W * 0.47, H * 1.02, W * 0.06, H * 1.04, 0, H * 0.86);      // 丸いしっぽ
  s.lineTo(0, 0);
  return s;
}
// 輪郭を点に。内側へ t だけずらした点も作る（枠の幅）
function outline(T, W, H, n = 220) {
  const pts = pianoShape(T, W, H).getSpacedPoints(n);
  const out = [];
  for (const p of pts) if (!out.length || out[out.length - 1].distanceTo(p) > 1e-4) out.push(p);
  if (out.length > 2 && out[0].distanceTo(out[out.length - 1]) < 1e-4) out.pop();
  return out;
}
function inset(T, pts, t) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const e1 = new T.Vector2(p.x - a.x, p.y - a.y).normalize(), e2 = new T.Vector2(b.x - p.x, b.y - p.y).normalize();
    const nx = -(e1.y + e2.y), ny = e1.x + e2.x, l = Math.hypot(nx, ny) || 1;       // 左向きの法線＝内側（反時計回り）
    return new T.Vector2(p.x + (nx / l) * t, p.y + (ny / l) * t);
  });
}
const perimeter = (pts) => pts.reduce((a, p, i) => a + p.distanceTo(pts[(i + 1) % pts.length]), 0);
const area = (pts) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p.x * q.y - q.x * p.y; }, 0)) / 2;

// 鍵盤：C4 から白鍵を nWhite 本。黒鍵は C D F G A の右
const WHITE_STEP = [0, 2, 4, 5, 7, 9, 11];
const HAS_BLACK = [true, true, false, true, true, true, false];
const whiteCount = (w) => (w >= 1500 ? 22 : 15);
const blackCount = (nW) => { let k = 0; for (let i = 0; i < nW - 1; i++) if (HAS_BLACK[i % 7]) k++; return k; };

// ---- オルゴールの曲（このために作ったオリジナル曲。3拍子・16小節） ----
const BEAT = 0.42;  // 1拍の秒数
const MEL = [
  [[76, 2], [79, 1]], [[74, 1], [72, 1], [74, 1]], [[76, 2], [81, 1]], [[79, 3]],
  [[81, 1], [79, 1], [77, 1]], [[76, 1], [79, 1], [84, 1]], [[83, 1.5], [81, 0.5], [79, 1]], [[84, 3]],
  [[84, 1], [83, 1], [81, 1]], [[81, 2], [77, 1]], [[79, 1], [76, 1], [72, 1]], [[74, 3]],
  [[77, 1], [81, 1], [84, 1]], [[88, 2], [86, 1]], [[83, 1], [86, 1], [83, 1]], [[84, 3]],
];
// 和音：根音と、長調（3）か短調（4ではなく3半音）か
const CHORD = [[48, 4], [43, 4], [45, 3], [40, 3], [41, 4], [48, 4], [43, 4], [48, 4], [45, 3], [41, 4], [48, 4], [43, 4], [41, 4], [48, 4], [43, 4], [48, 4]];
const SONG = (() => {
  const ev = [];
  MEL.forEach((bar, i) => {
    let b = i * 3;
    for (const [m, len] of bar) { ev.push({ b, m, v: 1 }); b += len; }
    const [r, third] = CHORD[i];
    const last = i === MEL.length - 1;
    ev.push({ b: i * 3, m: r + 12, v: 0.55 });
    if (last) { ev.push({ b: i * 3, m: r + 19, v: 0.4 }, { b: i * 3, m: r + 12 + third + 12, v: 0.35 }); }
    else { ev.push({ b: i * 3 + 1, m: r + 19, v: 0.35 }, { b: i * 3 + 2, m: r + 12 + third + 12, v: 0.3 }); }
  });
  return ev.sort((a, b) => a.b - b.b);
})();
const LOOP = MEL.length * 3 + 3;   // 最後に1小節休む

// ---- オルゴールの音（WebAudio で金属の歯をはじく音を作る。音声ファイルは使わない） ----
const orgel = {
  ac: null, bus: null, on: false, muted: false, t0: 0, idx: 0, events: [],
  make() {
    if (this.ac) return this.ac;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = (this.ac = new AC());
    const bus = (this.bus = ac.createGain()); bus.gain.value = 0;
    const dly = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), lp = ac.createBiquadFilter();
    dly.delayTime.value = 0.23; fb.gain.value = 0.3; wet.gain.value = 0.22; lp.type = 'lowpass'; lp.frequency.value = 3800;
    bus.connect(ac.destination); bus.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(wet); wet.connect(ac.destination);
    return ac;
  },
  wake() { const ac = this.make(); if (ac && ac.state === 'suspended') ac.resume(); },
  note(m, t, v) {
    const ac = this.ac, f = 440 * 2 ** ((m - 69) / 12);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);
    g.connect(this.bus);
    const parts = [[1, 1, 2.4], [2.0, 0.18, 0.9], [5.4, 0.12, 0.18]];   // 倍音（何倍, 大きさ, 鳴る長さ）
    for (const [k, a, len] of parts) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * k;
      og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.5);
    }
  },
  start() {
    if (this.on || this.muted) return;
    const ac = this.make(); if (!ac) return;
    this.on = true; this.idx = 0; this.t0 = ac.currentTime + 0.15; this.events = [];
    const g = this.bus.gain; g.cancelScheduledValues(ac.currentTime); g.setValueAtTime(g.value, ac.currentTime); g.linearRampToValueAtTime(1, ac.currentTime + 0.3);
  },
  stop() {
    if (!this.on) return;
    this.on = false;
    const ac = this.ac, g = this.bus.gain;
    g.cancelScheduledValues(ac.currentTime); g.setValueAtTime(g.value, ac.currentTime); g.linearRampToValueAtTime(0, ac.currentTime + 1.6);   // ゆっくり消える
  },
  pump() {   // 少し先までの音を予約する
    if (!this.on) return;
    const ahead = this.ac.currentTime + 0.3;
    for (;;) {
      const e = SONG[this.idx], t = this.t0 + e.b * BEAT;
      if (t > ahead) break;
      this.note(e.m, t, e.v); this.events.push({ t, m: e.m, mel: e.v === 1 });
      if (++this.idx >= SONG.length) { this.idx = 0; this.t0 += LOOP * BEAT; }
    }
  },
};
// ブラウザは、画面をさわるまで音を出させない。さわったときに音の準備をする
if (typeof window !== 'undefined') for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, () => orgel.wake(), { passive: true });

// 人の場所（条件を変えて作り直しても、立っている状態は続ける）
const person = { standing: false, z: null };

export default {
  id: 'piano',
  name: 'ピアノ看板（オルゴール付き）',
  lead: 'グランドピアノの形をした看板。夜は内側から光り、前に人が立つとオルゴールが鳴ります',
  lots: [1, 3, 10],
  options: [
    { key: 'w', label: '看板の幅', choices: [[1200, '1200mm'], [1500, '1500mm'], [1800, '1800mm']], def: 1500 },
    { key: 'leg', label: '脚の高さ', hint: '地面から鍵盤の下まで', choices: [[500, '500mm'], [800, '800mm'], [1100, '1100mm']], def: 800 },
    { key: 'mat', label: '枠の材質', choices: [['fe', '鉄'], ['sus', 'ステンレス'], ['al', 'アルミ']], def: 'al' },
    { key: 'fin', label: '枠の仕上げ', choices: [['gloss', 'ピアノブラック'], ['white', '白の塗装'], ['black', '黒の塗装'], ['hl', 'ヘアライン']], def: 'gloss' },
    { key: 'light', label: '夜の明かり', hint: '暗くなると自動で点く（明るさセンサー）', choices: [['led', '内照LED'], ['none', 'なし']], def: 'led' },
    { key: 'music', label: 'オルゴール', hint: '人感センサーで、前に立つと鳴る', choices: [['on', 'あり'], ['none', 'なし']], def: 'on' },
    { key: 'range', label: 'センサーが届く距離', choices: [[1000, '1m'], [2000, '2m'], [3000, '3m']], def: 2000 },
    { key: 'name', label: 'お店の名前', type: 'text', def: 'ピアノ教室 ドルチェ', max: 12 },
  ],
  demo: [
    ['w', 1800, '幅を1800mmにすると'],
    ['fin', 'white', '枠を白にすると'],
    ['range', 3000, 'センサーを3mにすると'],
    ['light', 'none', '明かりをなしにすると'],
  ],

  compute(c) {
    const M = MAT[c.mat], F = FINS[c.fin], led = c.light === 'led', mus = c.music === 'on';
    const W = c.w, H = Math.round(W * 0.8);
    const pts = outline({ Shape: ShapeStub, Vector2: V2 }, W, H);
    const faceH = Math.round(H * 0.94), totalH = c.leg + KH + faceH, totalW = W + 20;
    const per = perimeter(pts), faceM2 = area(inset({ Vector2: V2 }, pts, 45)) / 1e6, boardM2 = faceM2 + (W * KH) / 1e6;
    const nW = whiteCount(W), nB = blackCount(nW);
    const bandKg = (per * DEPTH * 1.6 * M.rho) / 1e6;
    const legKg = (Math.PI * 100 * 3.2 * c.leg * M.rho) / 1e6;
    const pipeKgM = (4 * (40 - 1.6) * 1.6 * M.rho) / 1000;
    const kbKg = (pipeKgM * W * 2) / 1000;
    const ledN = led ? Math.ceil(faceM2 * 2 * 16 + nW * 1) : 0, watt = ledN * 0.72 + (mus ? 6 : 0), psuN = led || mus ? Math.max(1, Math.ceil(watt / 60)) : 0;

    const parts = [
      { id: 'body', name: 'ピアノ形の枠（曲げた帯板）', qty: 1, mat: `${M.n} t1.6`, size: `幅${DEPTH} × 長さ${Math.round(per)}`, kg: bandKg, cost: bandKg * M.kg * 1.4, lead: 5, how: '板を帯に切り、ロールでピアノの曲線に曲げて溶接する' },
      { id: 'body', name: '鍵盤の台（角パイプの枠）', qty: 1, mat: `${M.n} 角パイプ 40×40`, size: `${W}×${KH}`, kg: kbKg, cost: kbKg * M.kg * 1.3, lead: 4, how: '角パイプを切って溶接する' },
      { id: 'legs', name: 'ピアノ脚（中に柱）', qty: 2, mat: `${M.n} パイプ φ100 t3.2`, size: `長さ ${c.leg}`, kg: legKg, cost: legKg * M.kg * 1.6 + 3500, lead: 7, how: 'パイプを切り、へら絞りで脚のふくらみを付ける' },
      { id: 'lyre', name: 'ペダルの飾り（真ちゅう）', qty: 1, mat: '真ちゅう C2600', size: `高さ ${c.leg - 60}`, kg: 1.8, cost: 9800, lead: 7, how: '真ちゅうの棒と板を曲げて、ペダル3本を付ける' },
      { id: 'base', name: 'ベースプレート（地面に留める板）', qty: 2, mat: '鋼板 SS400 t12', size: '400×400', kg: 15.1, cost: 15.1 * 190, lead: 5, how: '厚い板をレーザーで切り、穴をあける' },
      { id: 'anchor', name: 'アンカーボルト M16', qty: 8, mat: '鋼', size: 'M16×200', kg: 0.35, cost: 350, lead: 3, buy: true, how: '購入品。基礎のコンクリートに留める' },
      { id: 'face', name: 'アクリル板（ピアノの形・店名）', qty: 2, mat: '乳半アクリル t3', size: `${W - 90}×${H - 90} 曲線切り`, kg: faceM2 * 3 * 1.19, cost: faceM2 * 9000 + 3000, lead: 7, buy: true, how: 'レーザーでピアノの形に切り、店名と五線のシートを貼る（表と裏）' },
      { id: 'keys', name: '白鍵（光る鍵盤）', qty: nW, mat: '乳白アクリル t5', size: `${Math.round(W / nW) - 4}×${KH - 30}`, kg: 0.12, cost: 650, lead: 7, buy: true, how: 'アクリルを切り、角をみがく' },
      { id: 'keys', name: '黒鍵', qty: nB, mat: '黒アクリル t8', size: `${Math.round((W / nW) * 0.58)}×${Math.round((KH - 30) * 0.6)}`, kg: 0.08, cost: 520, lead: 7, buy: true, how: 'アクリルを切り、鍵盤の上に貼る' },
    ];
    if (led) parts.push(
      { id: 'led', name: 'LEDモジュール', qty: ledN, mat: '電球色 3000K', size: '0.72W', kg: 0.012, cost: 220, lead: 10, buy: true, how: '購入品。看板と鍵盤の内側に並べる' },
      { id: 'led', name: '明るさセンサー（夕方に自動で点灯）', qty: 1, mat: '屋外用', size: 'AC100V', kg: 0.15, cost: 3800, lead: 10, buy: true, how: '購入品。暗くなると点き、明るくなると消える' },
    );
    if (mus) parts.push(
      { id: 'sensor', name: '人感センサー（赤外線）', qty: 1, mat: '屋外用 IP55', size: `検知 ${c.range / 1000}m`, kg: 0.1, cost: 4200, lead: 10, buy: true, how: '購入品。鍵盤の下に付け、前に立った人を見つける' },
      { id: 'ctrl', name: 'オルゴール音源ボード', qty: 1, mat: '音源＋アンプ 5W', size: '80×60', kg: 0.15, cost: 6800, lead: 10, buy: true, how: '購入品。オリジナル曲を入れる。音量と鳴らす時間帯を決められる' },
      { id: 'speaker', name: '防水スピーカー', qty: 1, mat: 'IP65 φ80 5W', size: 'φ80', kg: 0.4, cost: 3600, lead: 10, buy: true, how: '購入品。ペダルの箱に、前向きに付ける' },
    );
    if (psuN) parts.push({ id: 'ctrl', name: '電源（屋外用）', qty: psuN, mat: '60W', size: 'AC100V→DC12V', kg: 0.6, cost: 4800, lead: 10, buy: true, how: '購入品' });

    const paintM2 = (per * DEPTH * 2 + W * KH * 2 + c.leg * 320 * 2) / 1e6;
    const procs = [
      { name: '材料を切る（帯板・パイプ・ベース）', machine: 'レーザー・帯のこ', min: 35, setup: 20 },
      { name: 'ピアノの曲線に曲げる', machine: '3本ロール', min: 25 + per / 200, setup: 30 },
      { name: '脚のふくらみを付ける', machine: 'へら絞り', min: 30, setup: 20 },
      { name: '溶接して枠を組む', machine: '溶接機', min: (16 + per / 150) * M.weld, setup: 30 },
      F.paint
        ? { name: `塗装（${F.n}）`, machine: '外注（塗装工場）', min: 0, setup: 0, out: Math.max(12000, paintM2 * F.m2), days: c.fin === 'gloss' ? 7 : 4 }
        : { name: `みがき（${F.n}）`, machine: '研磨機', min: paintM2 * 30, setup: 10 },
    ];
    if (led) procs.push({ name: 'LEDと明るさセンサーを付ける', machine: '手作業', min: ledN * 0.4 + 25, setup: 0 });
    if (mus) procs.push({ name: '人感センサー・スピーカーを付け、音を合わせる', machine: '手作業', min: 40, setup: 0 });
    procs.push({ name: 'アクリル板と鍵盤をはめる', machine: '手作業', min: 20 + (nW + nB) * 1, setup: 0 }, { name: '検査（寸法・点灯・音）', machine: '検査', min: 20, setup: 0 });

    // 風：風速34m/秒で押される力と、アンカー1本が引っぱられる力（目安）
    const windN = 0.613 * 34 * 34 * 1.2 * boardM2;
    const moment = (windN * (c.leg + KH + faceH / 2)) / 1000;
    const pull = moment / (0.3 * 4) / 1000;
    const ratio = pull / 15;
    const checks = [{
      lv: ratio > 1 ? 'ng' : ratio > 0.7 ? 'warn' : 'ok', t: `風への強さ：アンカー1本に ${r1(pull)}kN（目安15kNの ${Math.round(ratio * 100)}%）`,
      d: ratio > 0.7 ? '強い台風で余裕が小さくなります。アンカーを増やすか、基礎を大きくします。' : '風速34m/秒で押されても、アンカーに余裕があります（目安。実際は構造計算が必要です）。',
    }];
    if (totalH > 4000) checks.push({ lv: 'warn', t: `高さ ${r1(totalH / 1000)}m。4mをこえると申請が必要です`, d: '脚を下げるか、幅を小さくすると申請なしで建てられます。' });
    const rust = rustOf(c.mat, c.fin); if (rust) checks.push(rust);
    if (c.fin === 'gloss') checks.push({ lv: 'ok', t: 'ピアノブラックは、塗りを重ねてみがきます', d: '鏡のようにつやが出ます。塗装に7日かかり、指紋が目立つので、引き渡し前にコーティングします。' });
    if (led) checks.push({ lv: 'ok', t: '夕方になると自動で点きます', d: '明るさセンサーで、暗くなると看板と白鍵が光ります。朝、明るくなると消えます。' });
    else checks.push({ lv: 'warn', t: '夜は店名が見えません', d: '明かりなしだと、日が落ちたあと読めなくなります。夜も開いているなら内照LEDを。' });
    if (mus) {
      checks.push({ lv: 'ok', t: `前 ${c.range / 1000}m に人が立つと、オルゴールが鳴ります`, d: '人がはなれると、音はゆっくり小さくなって止まります。曲はこの看板のために作ったオリジナル曲なので、使用料はかかりません。' });
      checks.push(c.range >= 3000
        ? { lv: 'warn', t: '3mだと、前を通るだけの人にも反応します', d: '歩道に近い場所では、鳴りっぱなしになりがちです。2m以下にするか、センサーを下向きにします。' }
        : { lv: 'ok', t: '音の大きさと時間帯を決められます', d: '近所に配慮して、夜は音を小さく、深夜は鳴らさない設定にできます。' });
    }
    checks.push({ lv: 'ok', t: '屋外広告物の許可は、自治体ごとに確認', d: '大きさや色、音の決まりが市町村でちがいます。見積の前に確認します。' });

    const inspect = [
      { item: '全体の幅', spec: `${totalW} ±3`, nom: totalW, tol: 3, unit: 'mm' },
      { item: '全体の高さ', spec: `${totalH} ±3`, nom: totalH, tol: 3, unit: 'mm' },
      { item: '曲線のずれ（型板との差）', spec: '2.0 以下', nom: 0, tol: 2, unit: 'mm', one: true },
      led ? { item: '消費電力', spec: `${Math.round(watt)} ±${Math.max(1, Math.round(watt * 0.1))}`, nom: Math.round(watt), tol: Math.max(1, Math.round(watt * 0.1)), unit: 'W' } : { item: '点灯', spec: '—', fixed: '明かりなし' },
      led ? { item: '自動点灯（暗くしたとき）', spec: '点く', fixed: '点灯' } : null,
      mus ? { item: '人感センサーが反応する距離', spec: `${c.range} ±200`, nom: c.range, tol: 200, unit: 'mm' } : null,
      mus ? { item: '音の大きさ（1m先）', spec: '65 ±5', nom: 65, tol: 5, unit: 'dB' } : null,
      rust ? { item: '外観（屋外30日後）', spec: 'さび・キズなし', fixed: 'さび発生', ok: false } : { item: '外観', spec: 'さび・キズなし', fixed: '異常なし' },
    ].filter(Boolean);

    const s1 = ['legs', 'base', 'anchor', 'lyre'];
    const inner = [...(led ? ['led'] : []), ...(mus ? ['sensor', 'speaker', 'ctrl'] : [])];
    const steps = [
      { t: '脚とベースを作る', d: 'ピアノ脚2本と、ペダルの飾りを作り、地面に留める板を溶接します。', pt: '脚がまっすぐ立っているか、水平器で見る', min: 60, show: s1 },
      { t: 'ピアノの形の枠を組む', d: '帯板をロールで曲げてピアノの輪郭にし、鍵盤の台と一緒に脚へ溶接します。', pt: '型板に当てて、曲線がずれていないか見る', min: 90, show: [...s1, 'body'] },
      { t: led || mus ? '光と音の部品を付ける' : '内側を仕上げる', d: [led ? `LED ${ledN}個と明るさセンサー` : '', mus ? '人感センサー・スピーカー・音源ボード' : ''].filter(Boolean).join('、') + (led || mus ? 'を付けて、電源につなぎます。' : '明かりは付けず、内側を白く仕上げます。'), pt: led ? '暗くして点け、むらがないか見る。前に立って音が鳴るか確かめる' : '内側の汚れを取る', min: (led ? ledN * 0.4 + 25 : 10) + (mus ? 40 : 0), show: [...s1, 'body', ...inner] },
      { t: 'アクリル板と鍵盤をはめる', d: `ピアノの形の板を表と裏に、白鍵 ${nW}本・黒鍵 ${nB}本をはめます。`, pt: '板にキズを付けない。保護紙は最後にはがす', min: 20 + nW + nB, show: [...s1, 'body', ...inner, 'face', 'keys'] },
    ];

    // 図面（mm）。正面＝ピアノの輪郭、側面・上面は箱
    const yb = c.leg + KH, sc = faceH / (H * 1.04);
    const front = [
      { t: 'p', pts: [...pts, pts[0]].map((p) => [p.x + 10, yb + p.y * sc]) },
      { t: 'r', x: 10, y: c.leg, w: W, h: KH },
      { t: 'r', x: 130 - 50, y: 0, w: 100, h: c.leg }, { t: 'r', x: W - 130 - 50 + 20, y: 0, w: 100, h: c.leg },
      { t: 'r', x: W / 2 - 60 + 10, y: 60, w: 120, h: c.leg - 60 },
    ];
    for (let i = 1; i < nW; i++) front.push({ t: 'l', x1: 10 + (W / nW) * i, y1: c.leg, x2: 10 + (W / nW) * i, y2: c.leg + KH, dash: true });
    const views = {
      front: { w: totalW, h: totalH, shapes: front },
      top: { w: totalW, h: 400, shapes: [{ t: 'r', x: 10, y: 120, w: W, h: DEPTH }, { t: 'r', x: 0, y: 0, w: 400, h: 400 }, { t: 'r', x: totalW - 400, y: 0, w: 400, h: 400 }] },
      side: { w: 400, h: totalH, shapes: [{ t: 'r', x: 120, y: yb, w: DEPTH, h: faceH }, { t: 'r', x: 110, y: c.leg, w: DEPTH + 20, h: KH }, { t: 'r', x: 150, y: 0, w: 100, h: c.leg }, { t: 'r', x: 0, y: 0, w: 400, h: 12 }] },
    };

    return {
      size: { w: totalW, d: 400, h: totalH },
      parts, procs, checks, steps, inspect, views,
      meters: [
        { l: '看板の面積', v: `${r1(boardM2)} ㎡` }, { l: '鍵盤の数', v: `${nW + nB} 鍵` },
        { l: '消費電力', v: led || mus ? `${Math.round(watt)} W` : '—' }, { l: 'オルゴール', v: mus ? `${c.range / 1000}m で鳴る` : 'なし' },
      ],
      pull, totalH,
      note: '見積に、基礎工事・現地での据付・電気工事・申請の費用は含みません。曲はオリジナル曲です。',
    };
  },

  build(T, m, c, ctx) {
    const led = c.light === 'led', mus = c.music === 'on';
    const W = c.w / 1000, H = W * 0.8, YB = c.leg / 1000, KHm = KH / 1000, D = DEPTH / 1000, Y0 = YB + KHm;
    const RANGE = c.range / 1000;
    const frame = new T.MeshStandardMaterial(lookOf(c.mat, c.fin));
    const steel = new T.MeshStandardMaterial({ color: 0xa9adb2, metalness: 1, roughness: 0.4 });
    const brass = new T.MeshStandardMaterial({ color: 0xd4ad5a, metalness: 1, roughness: 0.28 });
    const group = new T.Group(), objs = {};
    const G = (id) => { if (objs[id]) return objs[id]; const g = new T.Group(); group.add(g); objs[id] = g; return g; };
    const box = (x, y, z, mat) => new T.Mesh(new T.BoxGeometry(x, y, z), mat);

    // ピアノの形の枠（輪郭の帯）
    const out = outline(T, W, H), inn = inset(T, out, 0.045);
    const fs = new T.Shape(out); fs.holes.push(new T.Path(inn));
    const fg = new T.ExtrudeGeometry(fs, { depth: D, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 1 });
    fg.translate(-W / 2, 0, -D / 2);
    const body = G('body');
    const rim = new T.Mesh(fg, frame); rim.position.y = Y0 - 0.01; body.add(rim);
    // 鍵盤の台
    const kb = box(W + 0.02, KHm, D + 0.004, frame); kb.position.set(0, YB + KHm / 2, 0); body.add(kb);
    const lip = box(W + 0.03, 0.02, D + 0.03, frame); lip.position.set(0, YB + KHm - 0.01, 0); body.add(lip);

    // 中の光（LEDの列）
    if (led) {
      const lg = G('led'), lm = new T.MeshStandardMaterial({ color: 0xfff2d6, emissive: 0xffd9a0, emissiveIntensity: 0.6 });
      for (let i = 1; i <= 5; i++) {
        const y = (H * 0.86 * i) / 6, w = i < 3 ? W * 0.85 : W * (0.95 - i * 0.12);
        const s = box(w, 0.012, 0.012, lm); s.position.set(-W / 2 + 0.06 + w / 2, Y0 + y, 0); s.castShadow = false; lg.add(s);
      }
      const ks = box(W * 0.95, 0.012, 0.012, lm); ks.position.set(0, YB + 0.03, 0); lg.add(ks);
    }

    // 表と裏の板（ピアノの形・店名・五線と音符）
    const cw = 1024, chh = Math.round((1024 * H) / W);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh;
    const g = cv.getContext('2d');
    const X = (x) => (x / W) * cw, Y = (y) => (1 - y / H) * chh;
    const grd = g.createLinearGradient(0, 0, 0, chh); grd.addColorStop(0, '#fffaf0'); grd.addColorStop(1, '#f6efe0');
    g.fillStyle = grd; g.fillRect(0, 0, cw, chh);
    // 五線（ゆるい波）
    g.strokeStyle = '#c9a75c'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      for (let x = 0; x <= cw; x += 8) { const yy = Y(H * 0.12) + i * 14 - Math.sin((x / cw) * Math.PI * 1.6) * 26; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
    g.fillStyle = '#2b2a33'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 64px serif`;
    [[0.15, 0.12, '♪'], [0.32, 0.16, '♫'], [0.55, 0.11, '♩'], [0.76, 0.17, '♪'], [0.9, 0.12, '♫']].forEach(([x, y, s]) => {
      const yy = Y(H * y) - Math.sin(x * Math.PI * 1.6) * 26; g.fillText(s, X(W * x), yy);
    });
    g.font = `700 150px serif`; g.fillStyle = '#c9a75c'; g.fillText('♫', X(W * 0.22), Y(H * 0.66));
    const name = (c.name || '').trim() || ' ';
    let size = Math.round(chh * 0.15);
    const font = () => (g.font = `800 ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Hiragino Sans","Noto Sans JP",serif`);
    font(); while (g.measureText(name).width > cw * 0.82 && size > 14) { size -= 2; font(); }
    g.fillStyle = '#1d1c24'; g.fillText(name, X(W * 0.5), Y(H * 0.36));
    g.font = `600 ${Math.round(size * 0.32)}px "Hiragino Sans","Noto Sans JP",sans-serif`; g.fillStyle = '#8a7340';
    g.fillText('— Music Box Sign —', X(W * 0.5), Y(H * 0.36) + size * 0.75);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.repeat.set(1 / W, 1 / H);
    const texB = tex.clone(); texB.repeat.set(-1 / W, 1 / H); texB.offset.set(1, 0); texB.needsUpdate = true;   // 裏から見ても字が読める
    const faceMat = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
    const faceMatB = new T.MeshStandardMaterial({ map: texB, emissiveMap: texB, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3, side: T.BackSide });
    const fGeo = new T.ShapeGeometry(new T.Shape(inn));
    const face = G('face');
    const f1 = new T.Mesh(fGeo, faceMat), f2 = new T.Mesh(fGeo, faceMatB);
    for (const [f, z] of [[f1, D / 2 - 0.004], [f2, -D / 2 + 0.004]]) { f.position.set(-W / 2, Y0 - 0.01, z); f.castShadow = f.receiveShadow = false; face.add(f); }

    // 鍵盤
    const keysG = G('keys'), nW = whiteCount(c.w), ww = W / nW, KY = YB + KHm / 2 - 0.006, KHk = KHm - 0.03;
    const keys = [];   // { mesh, mat, y0, midi, black, p }
    for (let i = 0; i < nW; i++) {
      const mat = new T.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.25, emissive: 0xfff3dc, emissiveIntensity: 0 });
      const k = box(ww - 0.004, KHk, D + 0.012, mat); k.position.set(-W / 2 + ww * (i + 0.5), KY, 0); keysG.add(k);
      keys.push({ mesh: k, mat, y0: KY, midi: 60 + 12 * Math.floor(i / 7) + WHITE_STEP[i % 7], black: false, p: 0 });
    }
    for (let i = 0; i < nW - 1; i++) if (HAS_BLACK[i % 7]) {
      const mat = new T.MeshStandardMaterial({ color: 0x141418, roughness: 0.2, metalness: 0.1, emissive: 0xffb84d, emissiveIntensity: 0 });
      const y = KY + KHk / 2 - (KHk * 0.6) / 2 + 0.002;
      const k = box(ww * 0.58, KHk * 0.6, D + 0.03, mat); k.position.set(-W / 2 + ww * (i + 1), y, 0); keysG.add(k);
      keys.push({ mesh: k, mat, y0: y, midi: 60 + 12 * Math.floor(i / 7) + WHITE_STEP[i % 7] + 1, black: true, p: 0 });
    }
    const lo = 60, hi = keys.reduce((a, k) => Math.max(a, k.midi), 0);
    const keyOf = (m) => { while (m < lo) m += 12; while (m > hi) m -= 12; return keys.find((k) => k.midi === m); };

    // ピアノ脚（ろくろで挽いたような形）
    const legs = G('legs');
    const prof = [[0.042, 0], [0.05, 0.02], [0.036, 0.05], [0.032, 0.25], [0.045, 0.55], [0.055, 0.8], [0.06, 0.93], [0.07, 0.97], [0.07, 1]].map(([r, h]) => new T.Vector2(r, h * YB));
    const legGeo = new T.LatheGeometry(prof, 32);
    const LX = W / 2 - 0.13;
    for (const sx of [-1, 1]) {
      const l = new T.Mesh(legGeo, frame); l.position.set(sx * LX, 0, 0); legs.add(l);
      const cap = new T.Mesh(new T.CylinderGeometry(0.05, 0.055, 0.03, 24), brass); cap.position.set(sx * LX, 0.015, 0); legs.add(cap);   // 真ちゅうの受け皿
    }
    // ペダルの飾り（リラ）とペダル
    const lyre = G('lyre'), LT = YB - 0.0, LB = 0.12;
    for (const sx of [-1, 1]) { const b = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, LT - LB - 0.08, 12), brass); b.position.set(sx * 0.05, (LT + LB + 0.08) / 2, 0); lyre.add(b); }
    const pbox = box(0.2, 0.08, 0.1, frame); pbox.position.set(0, LB + 0.04, 0); lyre.add(pbox);
    for (const px of [-0.05, 0, 0.05]) {
      const p = box(0.018, 0.012, 0.09, brass); p.position.set(px, LB + 0.02, 0.09); lyre.add(p);
    }
    const rod = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, LB, 12), brass); rod.position.set(0, LB / 2, 0); lyre.add(rod);

    const base = G('base'), anchor = G('anchor');
    for (const sx of [-1, 1]) {
      const p = box(0.4, 0.012, 0.4, steel); p.position.set(sx * LX, 0.006, 0); base.add(p);
      for (const ax of [-1, 1]) for (const az of [-1, 1]) { const b = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.05, 10), steel); b.position.set(sx * LX + ax * 0.15, 0.03, az * 0.15); anchor.add(b); }
    }

    // 人感センサー・スピーカー・音源ボード
    let pirLed = null, zone = null, zoneMat = null, ringMat = null;
    if (mus) {
      const sensor = G('sensor');
      const dome = new T.Mesh(new T.SphereGeometry(0.022, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.15, transparent: true, opacity: 0.85 }));
      dome.rotation.x = Math.PI / 2; dome.position.set(0, YB + 0.005, D / 2 + 0.02); sensor.add(dome);
      const sb = box(0.06, 0.03, 0.03, frame); sb.position.set(0, YB + 0.005, D / 2 + 0.008); sensor.add(sb);
      pirLed = new T.Mesh(new T.SphereGeometry(0.005, 8, 6), new T.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2020, emissiveIntensity: 0 }));
      pirLed.position.set(0.022, YB + 0.005, D / 2 + 0.026); sensor.add(pirLed);
      const speaker = G('speaker');
      const grill = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.006, 24), new T.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.8 }));
      grill.rotation.x = Math.PI / 2; grill.position.set(0, LB + 0.045, 0.053); speaker.add(grill);
      const ctrl = G('ctrl');
      const bd = box(0.16, 0.1, 0.04, new T.MeshStandardMaterial({ color: 0x2f6b3d, roughness: 0.6 })); bd.position.set(W * 0.2, YB + KHm / 2, 0); ctrl.add(bd);
      // センサーが届く範囲（地面の半円）
      const th0 = -Math.PI / 2 - 0.75, thL = 1.5;
      zoneMat = new T.MeshBasicMaterial({ color: 0x5fb3ff, transparent: true, opacity: 0.1, depthWrite: false });
      ringMat = new T.MeshBasicMaterial({ color: 0x5fb3ff, transparent: true, opacity: 0.5, depthWrite: false });
      zone = new T.Group();
      const fill = new T.Mesh(new T.CircleGeometry(RANGE, 48, th0, thL), zoneMat);
      const ring = new T.Mesh(new T.RingGeometry(RANGE - 0.02, RANGE, 48, 1, th0, thL), ringMat);
      for (const z of [fill, ring]) { z.rotation.x = -Math.PI / 2; z.castShadow = z.receiveShadow = false; z.userData.noWire = true; zone.add(z); }
      zone.position.set(0, 0.003, D / 2); group.add(zone);
    }

    // 夜の光が地面を照らす
    const glow = new T.PointLight(0xffe2b0, 0, 5, 2); glow.position.set(0, Y0 + H * 0.35, 0.7); group.add(glow);

    // 人（看板の前に立つ）
    const human = new T.Group();
    const skin = new T.MeshStandardMaterial({ color: 0xe6c2a0, roughness: 0.7 }), coat = new T.MeshStandardMaterial({ color: 0x5b7fa6, roughness: 0.8 }), pants = new T.MeshStandardMaterial({ color: 0x33363d, roughness: 0.8 });
    const torso = new T.Mesh(new T.CapsuleGeometry(0.16, 0.42, 6, 16), coat); torso.position.y = 1.18; torso.scale.z = 0.7;
    const head = new T.Mesh(new T.SphereGeometry(0.11, 20, 14), skin); head.position.y = 1.58;
    const hair = new T.Mesh(new T.SphereGeometry(0.115, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x2a211c, roughness: 0.9 })); hair.position.y = 1.6; hair.rotation.x = 0.35;
    const legL = new T.Mesh(new T.CapsuleGeometry(0.065, 0.62, 4, 10), pants), legR = legL.clone();
    legL.position.set(-0.08, 0.42, 0); legR.position.set(0.08, 0.42, 0);
    human.add(torso, head, hair, legL, legR);
    human.traverse((o) => { if (o.isMesh) o.userData.noWire = true; });
    const AWAY = RANGE + 1.4, NEAR = D / 2 + 0.75;
    if (person.z === null) person.z = AWAY;
    person.z = Math.min(person.z, AWAY);
    human.position.set(0.35, 0, person.z); human.rotation.y = Math.PI; group.add(human);

    // 音符が浮かぶ
    const noteTex = ['♪', '♫'].map((s) => {
      const nc = document.createElement('canvas'); nc.width = nc.height = 128; const ng = nc.getContext('2d');
      ng.font = '700 104px serif'; ng.textAlign = 'center'; ng.textBaseline = 'middle';
      ng.shadowColor = 'rgba(255,210,120,.9)'; ng.shadowBlur = 14; ng.fillStyle = '#f2c35b'; ng.fillText(s, 64, 70);
      const t = new T.CanvasTexture(nc); t.colorSpace = T.SRGBColorSpace; return t;
    });
    const sprites = [];
    for (let i = 0; i < 14; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: noteTex[i % 2], transparent: true, depthWrite: false, opacity: 0 }));
      sp.scale.setScalar(0.14); sp.visible = false; sp.userData.life = 0; group.add(sp); sprites.push(sp);
    }
    let spi = 0;
    const spawn = () => {
      const sp = sprites[spi++ % sprites.length];
      sp.userData = { life: 2.4, vx: (Math.random() - 0.5) * 0.25, x0: -W / 2 + W * (0.15 + Math.random() * 0.45) };
      sp.position.set(sp.userData.x0, Y0 + H * (0.75 + Math.random() * 0.15), D / 2 + 0.06); sp.visible = true;
    };

    let showExtras = true, detect = false, walkT = 0;
    const tick = (dt) => {
      const nt = ctx.nightT;
      // 夜の明かり
      faceMat.emissiveIntensity = faceMatB.emissiveIntensity = led ? 0.95 * nt : 0;
      glow.intensity = led ? 3.2 * nt : 0;
      if (objs.led) objs.led.children.forEach((s) => (s.material.emissiveIntensity = 0.4 + 1.6 * nt));

      // 人が歩く
      const target = person.standing ? NEAR : AWAY;
      const dz = target - person.z, step = Math.sign(dz) * Math.min(Math.abs(dz), dt * 1.1);
      person.z += step; human.position.z = person.z;
      const moving = Math.abs(step) > 1e-5;
      walkT += moving ? dt * 7 : 0;
      const sw = moving ? Math.sin(walkT) * 0.35 : 0;
      legL.rotation.x = sw; legR.rotation.x = -sw; human.position.y = moving ? Math.abs(Math.sin(walkT)) * 0.02 : 0;
      human.rotation.y = person.standing || !moving ? Math.PI : 0;   // 帰るときは背を向ける
      human.visible = showExtras;

      // 人感センサー → オルゴール
      detect = mus && showExtras && person.z - D / 2 <= RANGE;
      if (detect && !orgel.muted) orgel.start(); else orgel.stop();
      if (zone) {
        zone.visible = showExtras && !ctx.wire;
        zoneMat.color.setHex(detect ? 0xffb347 : 0x5fb3ff); ringMat.color.setHex(detect ? 0xffb347 : 0x5fb3ff);
        zoneMat.opacity = detect ? 0.16 : 0.08;
      }
      if (pirLed) pirLed.material.emissiveIntensity = detect ? (Math.sin(ctx.time * 10) > 0 ? 3 : 0.6) : 0;

      // 鳴った音に合わせて鍵盤が沈んで光る
      orgel.pump();
      if (orgel.ac) {
        const now = orgel.ac.currentTime;
        while (orgel.events.length && orgel.events[0].t <= now) {
          const e = orgel.events.shift();
          if (now - e.t > 0.3) continue;
          const k = keyOf(e.m); if (k) k.p = 0.22;
          if (e.mel && showExtras && Math.random() < 0.55) spawn();
        }
      }
      for (const k of keys) {
        k.p = Math.max(0, k.p - dt);
        const a = Math.min(1, k.p / 0.08);
        k.mesh.position.y = k.y0 - 0.006 * a;
        k.mat.emissiveIntensity = (led && !k.black ? 0.75 * nt : 0) + (k.black ? 1.4 : 1.1) * a;
        if (!k.black) k.mat.emissive.setHex(a > 0.01 ? 0xffc46b : 0xfff3dc);
      }
      for (const sp of sprites) {
        if (!sp.visible) continue;
        const u = sp.userData; u.life -= dt;
        if (u.life <= 0 || !showExtras) { sp.visible = false; continue; }
        sp.position.y += dt * 0.28; sp.position.x = u.x0 + Math.sin((2.4 - u.life) * 2.2) * 0.06 + u.vx * (2.4 - u.life);
        sp.material.opacity = Math.min(1, u.life / 0.8, (2.4 - u.life) / 0.2);
      }
    };

    const actions = [
      { label: () => (ctx.night ? '☀️ 昼にする' : '🌙 夜にする'), run: () => { ctx.night = !ctx.night; } },
    ];
    if (mus) {
      actions.push({ label: () => (person.standing ? '🚶 看板からはなれる' : '🚶 看板の前に立つ'), run: () => { orgel.wake(); person.standing = !person.standing; } });
      actions.push({ label: () => (orgel.muted ? '🔈 音を出す' : '🔇 音を消す'), run: () => { orgel.muted = !orgel.muted; if (orgel.muted) orgel.stop(); } });
    }

    const YT = Y0 + H * 1.04;
    const signR = Math.hypot(W + 0.3, YT) / 2;
    return {
      group, objs, tick, actions,
      onStep: (s) => { showExtras = s < 0; },
      extent: () => ({ c: [0, YT / 2, 0.35], r: signR * 1.12 }),
      explode: { legs: [0, -0.1, 0], lyre: [0, -0.05, 0.45], face: [0, 0.1, 0.7], keys: [0, -0.12, 0.6], led: [0, 0, -0.35], sensor: [0, -0.05, 0.4], speaker: [0, -0.05, 0.6], ctrl: [0.2, 0, -0.45], anchor: [0, 0.15, 0], base: [0, 0, 0] },
    };
  },

  about: [
    { h: '形で、何のお店かが伝わる', p: 'ピアノ教室、楽器店、音楽カフェ。看板そのものがピアノの形なので、遠くからでも何のお店かがわかります。輪郭は帯板をロールで曲げて作るので、形を変えても部品表と見積はその場で出ます。' },
    { h: '夜も、音でも、気づいてもらえる', p: '暗くなると明るさセンサーで自動で点き、看板と白鍵がやわらかく光ります。前に人が立つと人感センサーが反応して、オルゴールが鳴り、鳴った音に合わせて鍵盤が光ります。人がはなれると、音はゆっくり止まります。' },
    { h: '近所に配慮した音の決まり', p: 'センサーが届く距離を1〜3mから選べます。3mにすると前を通るだけの人にも反応するので、注意が出ます。音量と、鳴らす時間帯も決められます。' },
  ],
};

// compute() は three.js なしでも動くよう、形を点にする部分だけ小さな代わりを使う
function V2(x = 0, y = 0) { if (!(this instanceof V2)) return new V2(x, y); this.x = x; this.y = y; }
V2.prototype.distanceTo = function (p) { return Math.hypot(this.x - p.x, this.y - p.y); };
V2.prototype.normalize = function () { const l = Math.hypot(this.x, this.y) || 1; this.x /= l; this.y /= l; return this; };
function bez(t, a, b, c, d) { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; }
// THREE.Shape と同じ形を、等間隔の点にする（getSpacedPoints の代わり）
function ShapeStub() { this.segs = []; this.cur = null; }
ShapeStub.prototype.moveTo = function (x, y) { this.cur = [x, y]; };
ShapeStub.prototype.lineTo = function (x, y) { const a = this.cur; this.segs.push((t) => [a[0] + (x - a[0]) * t, a[1] + (y - a[1]) * t]); this.cur = [x, y]; };
ShapeStub.prototype.bezierCurveTo = function (x1, y1, x2, y2, x, y) { const a = this.cur; this.segs.push((t) => [bez(t, a[0], x1, x2, x), bez(t, a[1], y1, y2, y)]); this.cur = [x, y]; };
ShapeStub.prototype.getSpacedPoints = function (n) {
  const fine = [];
  for (const s of this.segs) for (let i = 0; i < 60; i++) fine.push(s(i / 60));
  fine.push(this.cur);
  const len = [0]; for (let i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const L = len[len.length - 1], out = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = (L * i) / n; while (j < len.length - 2 && len[j + 1] < d) j++;
    const k = (d - len[j]) / (len[j + 1] - len[j] || 1);
    out.push(V2(fine[j][0] + (fine[j + 1][0] - fine[j][0]) * k, fine[j][1] + (fine[j + 1][1] - fine[j][1]) * k));
  }
  return out;
};
