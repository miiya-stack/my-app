// 製品3：テナント看板（建物の前に立てる、店名を並べる看板）
import { MAT, FIN, look, r1, rustCheck } from './shared.js';

const NAMES = ['カフェ ひだまり', '調剤薬局', 'ベーカリー', '花屋 Fleur', 'さくら歯科', '整骨院', '眼科クリニック', '美容室 Lino', '英会話スクール', '学習塾', '税理士事務所', 'ヨガ教室', '不動産', '保険の窓口', '司法書士事務所', '写真スタジオ', '設計事務所', '鍼灸院', '料理教室', '空室'];
const WIDE = 'スーパーマーケット';

export default {
  id: 'sign',
  name: 'テナント看板（外構サイン）',
  lead: '建物の前に立てて、入っているお店の名前を並べる看板。マスの数を変えると、部品も風への強さも変わります',
  lots: [1, 3, 10],
  options: [
    { key: 'rows', label: '段の数', choices: [[3, '3段'], [4, '4段'], [5, '5段']], def: 4 },
    { key: 'cols', label: '列の数', choices: [[2, '2列'], [3, '3列'], [4, '4列']], def: 4 },
    { key: 'cw', label: '1マスの幅', choices: [[400, '400mm'], [500, '500mm'], [600, '600mm']], def: 500 },
    { key: 'ch', label: '1マスの高さ', choices: [[250, '250mm'], [350, '350mm'], [450, '450mm']], def: 350 },
    { key: 'leg', label: '脚の高さ', hint: '地面から看板の下まで', choices: [[600, '600mm'], [1000, '1000mm'], [1500, '1500mm']], def: 1000 },
    { key: 'mat', label: '枠の材質', choices: [['fe', '鉄'], ['sus', 'ステンレス'], ['al', 'アルミ']], def: 'fe' },
    { key: 'fin', label: '枠の仕上げ', choices: [['green', '深緑の塗装'], ['black', '黒の塗装'], ['white', '白の塗装'], ['hl', 'ヘアライン']], def: 'green' },
    { key: 'light', label: '夜の明かり', hint: '内照＝看板の内側から照らす', choices: [['led', '内照LED'], ['none', 'なし']], def: 'led' },
    { key: 'vbar', label: '縦の仕切り（縦桟）', hint: '外せると、横一列を1枚にできる', choices: [['removable', '取り外せる'], ['fixed', '固定']], def: 'removable' },
    { key: 'name', label: '建物の名前', type: 'text', def: 'けやきテラス', max: 12 },
  ],
  demo: [
    ['rows', 5, '5段に増やすと'],
    ['leg', 1500, '脚を1500mmに上げると'],
    ['mat', 'sus', '枠をステンレスにすると'],
    ['light', 'none', '明かりをなしにすると'],
  ],

  compute(c) {
    const M = MAT[c.mat], F = FIN[c.fin], led = c.light === 'led', rem = c.vbar === 'removable';
    const faceW = c.cols * c.cw, gridH = c.rows * c.ch, faceH = gridH + 350;
    const totalH = c.leg + faceH + 50, totalW = faceW + 320;
    const pipeKgM = (4 * (40 - 1.6) * 1.6 * M.rho) / 1000;        // 角パイプ 40×40 t1.6 の 1m あたり
    const railN = c.rows + 2, vbarN = (c.cols - 1) * c.rows;
    const colKg = (1200 * 3.2 * totalH * M.rho) / 1e6, legKg = (720 * 3.2 * c.leg * M.rho) / 1e6;
    const cells = c.rows * c.cols, cellM2 = ((c.cw - 40) * (c.ch - 40)) / 1e6, headM2 = ((faceW - 40) * 260) / 1e6;
    const faceM2 = (faceW * faceH) / 1e6;
    const ledN = led ? Math.ceil(faceM2 * 18) : 0, watt = ledN * 0.72, psuN = led ? Math.ceil(watt / 60) : 0;

    const parts = [
      { id: 'column', name: '主柱（太い柱）', qty: 1, mat: `${M.n} t3.2`, size: `320×280×${totalH}`, kg: colKg, cost: colKg * M.kg * 1.15, lead: 5, how: '板を曲げて箱の柱にし、溶接する' },
      { id: 'leg', name: '脚', qty: 1, mat: `${M.n} t3.2`, size: `180×180×${c.leg}`, kg: legKg, cost: legKg * M.kg * 1.15, lead: 5, how: '角パイプを切る' },
      { id: 'base', name: 'ベースプレート（地面に留める板）', qty: 2, mat: '鋼板 SS400 t12', size: '600×420 / 500×420', kg: 21.8, cost: 21.8 * 190, lead: 5, how: '厚い板をレーザーで切り、穴をあける' },
      { id: 'rail', name: '横桟（よこざん）', qty: railN, mat: `${M.n} 角パイプ 40×40`, size: `長さ ${faceW}`, kg: (pipeKgM * faceW) / 1000, cost: ((pipeKgM * faceW) / 1000) * M.kg * 1.3, lead: 4, how: '角パイプを切って溶接する' },
      { id: 'vbar', name: rem ? '縦桟（取り外し式）' : '縦桟（固定）', qty: vbarN, mat: `${M.n} 角パイプ 40×40`, size: `長さ ${c.ch - 40}`, kg: (pipeKgM * (c.ch - 40)) / 1000, cost: ((pipeKgM * (c.ch - 40)) / 1000) * M.kg * 1.3, lead: 4, how: rem ? '角パイプを切る。金具ではめ込む' : '角パイプを切って溶接する' },
    ];
    if (rem) parts.push({ id: 'clip', name: '縦桟の取り外し金具', qty: vbarN * 2, mat: 'ステンレス', size: '30×20', kg: 0.02, cost: 120, lead: 7, buy: true, how: '購入品。工具なしで外せる' });
    if (led) parts.push(
      { id: 'led', name: 'LEDモジュール', qty: ledN, mat: '白色 6500K', size: '0.72W', kg: 0.012, cost: 220, lead: 10, buy: true, how: '購入品。看板の内側に並べる' },
      { id: 'psu', name: 'LED電源（屋外用）', qty: psuN, mat: '60W', size: 'AC100V→DC12V', kg: 0.6, cost: 4800, lead: 10, buy: true, how: '購入品' },
    );
    else parts.push({ id: 'inner', name: '内側の板（白）', qty: 1, mat: 'アルミ複合板 t3', size: `${faceW - 20}×${faceH - 20}`, kg: faceM2 * 3.8, cost: faceM2 * 4200, lead: 5, buy: true, how: '板を切ってはめる。光を通さない' });
    parts.push(
      { id: 'acrylic', name: 'アクリル板（店名）', qty: cells, mat: '乳半アクリル t3', size: `${c.cw - 40}×${c.ch - 40}`, kg: cellM2 * 3 * 1.19, cost: cellM2 * 9000 + 400, lead: 7, buy: true, how: '板を切り、店名のシートを貼る' },
      { id: 'header', name: 'アクリル板（建物名）', qty: 1, mat: '乳半アクリル t3', size: `${faceW - 40}×260`, kg: headM2 * 3 * 1.19, cost: headM2 * 9000 + 1500, lead: 7, buy: true, how: '板を切り、建物名のシートを貼る' },
      { id: 'anchor', name: 'アンカーボルト M16', qty: 8, mat: '鋼', size: 'M16×200', kg: 0.35, cost: 350, lead: 3, buy: true, how: '購入品。基礎のコンクリートに留める' },
    );

    const paintM2 = (1.2 * totalH + 0.72 * c.leg + 0.16 * (railN * faceW + vbarN * c.ch)) / 1000;
    const joints = railN * 2 + (rem ? 0 : vbarN * 2) + 6;
    const procs = [
      { name: '材料を切る（パイプ・板）', machine: '帯のこ・レーザー', min: (railN + vbarN + 4) * 1.2 + 15, setup: 20 },
      { name: '柱を曲げる', machine: 'プレスブレーキ（4m）', min: 12, setup: 20 },
      { name: '溶接して枠を組む', machine: '溶接機', min: joints * 3 * M.weld, setup: 30 },
      F.paint
        ? { name: `塗装（${F.n}）`, machine: '外注（塗装工場）', min: 0, setup: 0, out: Math.max(8000, paintM2 * F.m2), days: 4 }
        : { name: `みがき（${F.n}）`, machine: '研磨機', min: paintM2 * 30, setup: 10 },
    ];
    if (led) procs.push({ name: 'LEDと配線を付ける', machine: '手作業', min: ledN * 0.4 + 20, setup: 0 });
    procs.push({ name: 'アクリル板をはめる', machine: '手作業', min: cells * 2 + 5, setup: 0 }, { name: '検査（寸法・点灯）', machine: '検査', min: 15, setup: 0 });

    // 風：風速34m/秒（強い台風）で押される力と、アンカー1本が引っぱられる力（目安）
    const windN = 0.613 * 34 * 34 * 1.2 * faceM2;
    const moment = (windN * (c.leg + faceH / 2)) / 1000;           // N·m
    const pull = moment / (0.3 * 4) / 1000;                        // kN（アンカー間0.3m、片側4本）
    const ratio = pull / 15;                                       // 目安の許容 15kN
    const sag = c.cw >= 600 && c.ch >= 450;
    const checks = [{
      lv: ratio > 1 ? 'ng' : ratio > 0.7 ? 'warn' : 'ok', t: `風への強さ：アンカー1本に ${r1(pull)}kN（目安15kNの ${Math.round(ratio * 100)}%）`,
      d: ratio > 0.7 ? '強い台風で余裕が小さくなります。アンカーを増やすか、基礎を大きくします。' : '風速34m/秒で押されても、アンカーに余裕があります（目安。実際は構造計算が必要です）。',
    }];
    if (totalH > 4000) checks.push({ lv: 'warn', t: `高さ ${r1(totalH / 1000)}m。4mをこえると申請が必要です`, d: '高さ4mをこえる看板は、建てる前に「工作物の確認申請」が要ります。脚を下げるか段を減らすと、申請なしで建てられます。' });
    const rust = rustCheck(c.mat, c.fin, '外に立てる物なので、');
    if (rust) checks.push(rust);
    if (sag) checks.push({ lv: 'warn', t: '大きいマスは、アクリル板がたわみます', d: '600×450mmのマスに厚み3mmだと、風で板がふくらみます。板を5mmにするか、マスを小さく。' });
    if (!led) checks.push({ lv: 'warn', t: '夜は店名が見えません', d: '明かりなしだと、日が落ちたあと読めなくなります。夜も開いている店があるなら内照LEDを。' });
    checks.push(rem
      ? { lv: 'ok', t: '横一列を1枚の看板にできます', d: '縦の仕切りを外せるので、大きなお店が入ったら横一列をつなげられます。' }
      : { lv: 'ok', t: '縦の仕切りは固定です', d: '金具がいらない分、安く作れます。あとから横一列をつなげることはできません。' });
    checks.push({ lv: 'ok', t: '屋外広告物の許可は、自治体ごとに確認', d: '大きさや色の決まりが市町村でちがいます。見積の前に確認します。' });

    const inspect = [
      { item: '全体の幅', spec: `${totalW} ±3`, nom: totalW, tol: 3, unit: 'mm' },
      { item: '全体の高さ', spec: `${totalH} ±3`, nom: totalH, tol: 3, unit: 'mm' },
      { item: '枠の対角の差', spec: '3.0 以下', nom: 0, tol: 3, unit: 'mm', one: true },
      { item: 'アクリル板のたわみ', spec: '2.0 以下', nom: 0, tol: 2, unit: 'mm', one: true, bias: sag ? 0.9 : 0 },
      led ? { item: '消費電力', spec: `${Math.round(watt)} ±${Math.max(1, Math.round(watt * 0.1))}`, nom: Math.round(watt), tol: Math.max(1, Math.round(watt * 0.1)), unit: 'W' } : { item: '点灯', spec: '—', fixed: '明かりなし' },
      led ? { item: '絶縁抵抗', spec: '1MΩ 以上', fixed: '100MΩ 以上' } : null,
      rust ? { item: '外観（屋外30日後）', spec: 'さび・キズなし', fixed: 'さび発生', ok: false } : { item: '外観', spec: 'さび・キズなし', fixed: '異常なし' },
    ].filter(Boolean);

    const s1 = ['column', 'leg', 'base', 'anchor'], inId = led ? 'led' : 'inner';
    const steps = [
      { t: '柱と脚を作る', d: '太い柱と脚を作り、地面に留める板（ベースプレート）を溶接します。', pt: '柱がねじれていないか、対角を測る', min: 60, show: s1 },
      { t: '横の枠を組む', d: `横桟 ${railN}本を、柱と脚のあいだに溶接します。`, pt: '段ごとの間隔をそろえる', min: railN * 6, show: [...s1, 'rail'] },
      { t: '縦の仕切りを付ける', d: rem ? `縦桟 ${vbarN}本を、金具ではめ込みます（あとで外せます）。` : `縦桟 ${vbarN}本を溶接します。`, pt: rem ? '手で外せるか、1本ずつ確かめる' : 'マスの幅をそろえる', min: vbarN * (rem ? 1.5 : 6), show: [...s1, 'rail', 'vbar'] },
      { t: led ? 'LEDを並べる' : '内側を仕上げる', d: led ? `看板の内側に LED ${ledN}個を並べ、電源につなぎます。` : '明かりは付けず、内側を白く仕上げます。', pt: led ? '点けて、暗いところがないか見る' : '内側の汚れを取る', min: led ? ledN * 0.4 + 20 : 10, show: [...s1, 'rail', 'vbar', inId] },
      { t: 'アクリル板をはめる', d: `建物名の板1枚と、店名の板 ${cells}枚をはめます。`, pt: '板にキズを付けない。保護紙は最後にはがす', min: cells * 2 + 5, show: [...s1, 'rail', 'vbar', inId, 'acrylic', 'header'] },
    ];

    const fx = 0, fy = c.leg;
    const front = [
      { t: 'r', x: faceW, y: 0, w: 320, h: totalH }, { t: 'r', x: 30, y: 0, w: 180, h: c.leg },
      { t: 'r', x: fx, y: fy, w: faceW, h: faceH }, { t: 'l', x1: 0, y1: fy + gridH, x2: faceW, y2: fy + gridH },
    ];
    for (let r = 1; r < c.rows; r++) front.push({ t: 'l', x1: 0, y1: fy + r * c.ch, x2: faceW, y2: fy + r * c.ch });
    for (let k = 1; k < c.cols; k++) front.push({ t: 'l', x1: k * c.cw, y1: fy, x2: k * c.cw, y2: fy + gridH, dash: rem });
    const views = {
      front: { w: totalW, h: totalH, shapes: front },
      top: { w: totalW, h: 280, shapes: [{ t: 'r', x: 0, y: 50, w: faceW, h: 180 }, { t: 'r', x: faceW, y: 0, w: 320, h: 280 }] },
      side: { w: 420, h: totalH, shapes: [{ t: 'r', x: 70, y: 0, w: 280, h: totalH }, { t: 'r', x: 0, y: 0, w: 420, h: 12 }] },
    };

    return {
      size: { w: totalW, d: 280, h: totalH },
      parts, procs, checks, steps, inspect, views,
      meters: [
        { l: 'マスの数', v: `${cells} マス` }, { l: '看板の面積', v: `${r1(faceM2)} ㎡` },
        { l: '風で押される力', v: `${Math.round(windN / 9.8)} kgf` }, { l: '消費電力', v: led ? `${Math.round(watt)} W` : '—' },
      ],
      pull, totalH,
      note: '見積に、基礎工事・現地での据付・電気工事・申請の費用は含みません。',
    };
  },

  build(T, m, c, ctx) {
    const led = c.light === 'led', rem = c.vbar === 'removable';
    const CW = c.cw / 1000, RH = c.ch / 1000, W = c.cols * CW, YB = c.leg / 1000, GT = YB + c.rows * RH, HEAD = 0.3, YT = GT + 0.05 + HEAD;
    const X0 = -W / 2, X1 = W / 2, D = 0.18, BAR = 0.04, HT = YT + 0.05;
    const frame = new T.MeshStandardMaterial(look(c.mat, c.fin));
    const steel = new T.MeshStandardMaterial({ color: 0xa9adb2, metalness: 1, roughness: 0.4 });
    const box = (x, y, z, mat) => new T.Mesh(new T.BoxGeometry(x, y, z), mat);
    const group = new T.Group(), objs = {};
    const G = (id) => { const g = new T.Group(); group.add(g); objs[id] = g; return g; };

    const col = box(0.32, HT, 0.28, frame); col.position.set(X1 + 0.16, HT / 2, 0); G('column').add(col);
    const leg = box(0.18, YB, 0.18, frame); leg.position.set(X0 + 0.12, YB / 2, 0); G('leg').add(leg);
    const base = G('base'), anchor = G('anchor');
    for (const [x, w] of [[X1 + 0.16, 0.6], [X0 + 0.12, 0.5]]) {
      const p = box(w, 0.012, 0.42, steel); p.position.set(x, 0.006, 0); base.add(p);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.05, 10), steel); b.position.set(x + sx * (w / 2 - 0.05), 0.03, sz * 0.15); anchor.add(b); }
    }
    const rail = G('rail');
    const addRail = (y) => { const r = box(W, BAR + 0.01, D, frame); r.position.set(0, y, 0); rail.add(r); };
    addRail(YT); addRail(YB); addRail(GT);
    for (let r = 1; r < c.rows; r++) addRail(YB + RH * r);
    const stile = box(BAR + 0.02, YT - YB, D, frame); stile.position.set(X0, (YT + YB) / 2, 0); rail.add(stile);

    // 縦桟（上の段だけ、外す動きをさせる）
    const vbar = G('vbar'), topBars = [];
    for (let r = 0; r < c.rows; r++) for (let k = 1; k < c.cols; k++) {
      const top = r === c.rows - 1;
      const b = box(BAR, RH, D, top ? frame.clone() : frame);
      b.position.set(X0 + CW * k, YB + RH * r + RH / 2, 0); vbar.add(b);
      if (top) { b.material.transparent = true; b.userData.home = b.position.clone(); topBars.push(b); }
    }

    // 内側（LEDの点々）
    const ledG = G(led ? 'led' : 'inner');
    const dc = document.createElement('canvas'); dc.width = dc.height = 128;
    const dg = dc.getContext('2d'); dg.fillStyle = led ? '#3a3f46' : '#e9e7e2'; dg.fillRect(0, 0, 128, 128);
    if (led) { dg.fillStyle = '#fffbe6'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { dg.beginPath(); dg.arc(16 + i * 32, 16 + j * 32, 5, 0, 7); dg.fill(); } }
    const dt = new T.CanvasTexture(dc); dt.wrapS = dt.wrapT = T.RepeatWrapping; dt.repeat.set(W * 3, (YT - YB) * 3); dt.colorSpace = T.SRGBColorSpace;
    const inner = box(W - 0.02, YT - YB - 0.02, D * 0.5, new T.MeshStandardMaterial({ map: dt, emissiveMap: led ? dt : null, emissive: led ? 0xffffff : 0x000000, emissiveIntensity: led ? 0.5 : 0, roughness: 0.8 }));
    inner.position.set(0, (YT + YB) / 2, 0); inner.castShadow = false; inner.userData.noWire = true; ledG.add(inner);

    // 文字の板
    const mats = [];
    const panel = (w, h, text, big) => {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round((512 * h) / w);
      const g = cv.getContext('2d'), CWp = cv.width, CH = cv.height;
      g.fillStyle = big ? '#ffffff' : '#f7f5ef'; g.fillRect(0, 0, CWp, CH);
      const mm = text.match(/^(\d+F)\s+(.*)$/), floor = mm ? mm[1] : '', name = mm ? mm[2] : text;
      let size = Math.round(CH * (big ? 0.5 : 0.42));
      const font = () => (g.font = `700 ${size}px "Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif`);
      font(); while (g.measureText(name).width > CWp * 0.9 && size > 12) { size -= 2; font(); }
      g.fillStyle = '#22262b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, CWp / 2, CH * (floor ? 0.58 : 0.5));
      if (floor) { g.font = `700 ${Math.round(CH * 0.2)}px sans-serif`; g.fillStyle = '#8a9098'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(floor, CWp * 0.04, CH * 0.06); }
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const mat = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.35 }); mats.push(mat);
      const pg = new T.Group();
      const f = new T.Mesh(new T.PlaneGeometry(w, h), mat); f.position.z = D / 2 + 0.004;
      const b = new T.Mesh(new T.PlaneGeometry(w, h), mat); b.position.z = -D / 2 - 0.004; b.rotation.y = Math.PI;
      f.castShadow = b.castShadow = false; f.receiveShadow = b.receiveShadow = false;   // 枠の影がギザギザに落ちるのを防ぐ
      pg.add(f, b); return pg;
    };
    const header = G('header');
    const hp = panel(W - BAR, YT - GT - 0.03, (c.name || '').trim() || ' ', true); hp.position.set(0, (GT + YT) / 2, 0); header.add(hp);   // 上下の枠に少し重ねる
    const acrylic = G('acrylic'), topCells = [];
    for (let r = 0; r < c.rows; r++) for (let k = 0; k < c.cols; k++) {
      const p = panel(CW - BAR, RH - 0.03, `${c.rows - r}F ${NAMES[(r * c.cols + k) % NAMES.length]}`);
      p.position.set(X0 + CW * k + CW / 2, YB + RH * (c.rows - 1 - r) + RH / 2, 0); acrylic.add(p);
      if (r === 0) topCells.push(p);
    }
    const wide = panel(W - BAR, RH - 0.03, `${c.rows}F ${WIDE}`, true); wide.position.set(0, YB + RH * (c.rows - 1) + RH / 2, 0); wide.visible = false; acrylic.add(wide);

    let merged = false, mt = 0;
    const tick = (dtt) => {
      mt += ((merged ? 1 : 0) - mt) * Math.min(1, dtt * 2.5);
      topBars.forEach((b) => { b.position.copy(b.userData.home); b.position.z += Math.min(1, mt * 2) * 0.5; b.position.y += Math.max(0, mt * 2 - 1) * 0.3; b.material.opacity = 1 - Math.max(0, mt * 2 - 1); b.visible = b.material.opacity > 0.02; });
      const w = mt > 0.6; wide.visible = w; topCells.forEach((p) => (p.visible = !w));
      const em = led ? 1.15 * ctx.nightT : 0;
      mats.forEach((x) => (x.emissiveIntensity = em));
    };
    const actions = [{ label: () => (ctx.night ? '☀️ 昼にする' : '🌙 夜にする'), run: () => { ctx.night = !ctx.night; } }];
    if (rem) actions.push({ label: () => (merged ? '上の段を元に戻す' : '上の段をつなげる'), run: () => { merged = !merged; } });
    return {
      group, objs, tick, actions,
      explode: { column: [0.35, 0, 0], leg: [-0.3, 0, 0], vbar: [0, 0, 0.35], acrylic: [0, 0, 0.75], header: [0, 0.12, 0.75], anchor: [0, 0.15, 0], [led ? 'led' : 'inner']: [0, 0, -0.3] },
    };
  },

  about: [
    { h: '特注品でも、その場で見積が出る', p: '看板は1件ごとに大きさがちがう特注品です。それでも、マスの数と大きさが決まれば、枠の長さ・板の枚数・LEDの数は計算で出ます。お客様の前で条件を押して、その場で金額と納期を答えられます。' },
    { h: '決まりごとを、先に教えてくれる', p: '「5段」「マスの高さ450mm」「脚1500mm」を選んでみてください。高さが4mをこえ、「申請が必要です」と出ます。あとで気づくと、申請の分だけ工期が延びます。風への強さも同じ表から出しています。' },
    { h: '御社に当てはめるなら', p: '特注の見積に何日かかっていますか。部材の単価、溶接1か所の時間、外注の日数、法律の決まり。これを1枚の表にすると、営業の方がその場で答えられるようになり、設計の方は確かめるだけで済みます。' },
  ],
};
