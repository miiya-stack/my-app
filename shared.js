// 3製品で共通の「決まりごと」と計算。画面にも three.js にも依存しない（テストからそのまま読める）
// 数字はすべて説明用の目安（試算）

export const RATE = 75;       // 加工・組立の賃率（円/分）
export const DAY_MIN = 450;   // 1日に動かせる時間（分）

// 材質：比重 rho（g/cm3）、単価 kg（円/kg）、cut＝切る速さの係数、weld＝溶接の手間の係数
export const MAT = {
  sus: { n: 'ステンレス SUS304', rho: 7.93, kg: 650, cut: 1.0, weld: 1.0, rust: false, color: 0xc9ccd0, metal: 1, rough: 0.3 },
  fe:  { n: '鉄 SPCC',           rho: 7.85, kg: 180, cut: 0.8, weld: 0.8, rust: true,  color: 0x8d9095, metal: 0.6, rough: 0.5 },
  al:  { n: 'アルミ A5052',      rho: 2.68, kg: 780, cut: 0.9, weld: 1.4, rust: false, color: 0xd9dcdf, metal: 1, rough: 0.36 },
};

// 仕上げ：m2＝1㎡あたりの外注費（塗装）、paint＝塗装かどうか
export const FIN = {
  hl:     { n: 'ヘアライン',     paint: false, look: { rough: 0.3 } },
  mirror: { n: '鏡面みがき',     paint: false, look: { rough: 0.04, color: 0xf0f2f4 } },
  black:  { n: '黒の焼付塗装',   paint: true, m2: 3500, look: { color: 0x1f2124, metal: 0.3, rough: 0.45 } },
  white:  { n: '白の粉体塗装',   paint: true, m2: 3200, look: { color: 0xf1efea, metal: 0, rough: 0.6 } },
  green:  { n: '深緑の焼付塗装', paint: true, m2: 3500, look: { color: 0x3f5a4a, metal: 0.3, rough: 0.5 } },
};

export const look = (mat, fin) => {
  const b = MAT[mat], f = fin ? FIN[fin].look : {};
  return { color: f.color ?? b.color, metalness: f.metal ?? b.metal, roughness: f.rough ?? b.rough };
};

export const yen = (n) => '¥' + Math.round(n).toLocaleString('ja-JP');
export const r1 = (n) => Math.round(n * 10) / 10;
export const sum = (list, f) => list.reduce((a, x) => a + (f(x) || 0), 0);

// 仕上げの工程（塗装は外注、みがきは社内）
export function finishProc(fin, areaM2) {
  const f = FIN[fin];
  if (f.paint) return { name: `塗装（${f.n}）`, machine: '外注（塗装工場）', min: 0, setup: 0, out: Math.max(600, areaM2 * f.m2), days: 3 };
  return { name: `みがき（${f.n}）`, machine: 'バフ・研磨機', min: areaM2 * (fin === 'mirror' ? 110 : 25) + 1, setup: 5 };
}

// 鉄をむき出しで使っていないか（どの製品でも同じ決まり）
export function rustCheck(mat, fin, where = '') {
  if (MAT[mat].rust && !FIN[fin].paint) {
    return { lv: 'ng', t: '鉄はそのままだとさびます', d: `${where}鉄に「${FIN[fin].n}」は使えません。塗装を選ぶか、材質をステンレスにしてください。` };
  }
  return null;
}

// 原価・納期・判定をまとめる。部品表（parts）と工程表（procs）だけから出す
export function summarize(m, lot) {
  const material = sum(m.parts, (p) => p.cost * p.qty);
  const workMin = sum(m.procs, (p) => p.min);
  const setupMin = sum(m.procs, (p) => p.setup);
  const work = workMin * RATE;
  const out = sum(m.procs, (p) => p.out);
  const setup = (setupMin * RATE) / lot;
  const unit = material + work + out + setup;
  const buyDays = Math.max(0, ...m.parts.map((p) => p.lead || 0));
  const makeDays = Math.max(1, Math.ceil((workMin * lot + setupMin) / DAY_MIN));
  const outDays = Math.max(0, ...m.procs.map((p) => p.days || 0));
  const days = buyDays + makeDays + outDays + 1;
  const verdict = m.checks.some((c) => c.lv === 'ng') ? 'ng' : m.checks.some((c) => c.lv === 'warn') ? 'warn' : 'ok';
  return { material, work, out, setup, unit, workMin, setupMin, buyDays, makeDays, outDays, days, verdict, weight: sum(m.parts, (p) => p.kg * p.qty) };
}

// 検査成績書の測定値（シミュレーション）。同じ条件なら同じ値になるよう、条件から乱数の種を作る
function rng(seedText) {
  let h = 1779033703;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19);
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
export function measure(m, n, seedText) {
  const rand = rng(seedText);
  return m.inspect.map((it) => {
    if (it.fixed !== undefined) return { ...it, vals: Array(n).fill(it.fixed), ok: it.ok !== false };
    const bias = it.bias || 0, vals = [];
    let ok = true;
    for (let i = 0; i < n; i++) {
      const v = it.one
        ? Math.max(0, (0.4 + bias + (rand() - 0.5) * 0.5) * it.tol)      // 0〜tol の片側の規格
        : it.nom + (bias + (rand() - 0.5) * 0.6) * it.tol;                // ±tol の規格
      const pass = it.one ? v <= it.tol : Math.abs(v - it.nom) <= it.tol;
      if (!pass) ok = false;
      vals.push({ v: Math.round(v * 100) / 100, pass });
    }
    return { ...it, vals, ok };
  });
}
