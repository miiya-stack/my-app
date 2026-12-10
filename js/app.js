import { firebaseConfig } from "./firebase-config.js";
import { createLocalStore } from "./store-local.js";
import { listen, parseSpeech, voiceSupported } from "./voice.js";

/* ---------- 便利な関数 ---------- */
// やさしいパステルカラー（家族ごとの目印に使う）
const COLORS = ["#f4a7b9", "#9fd0ef", "#a8dcb9", "#c7b3e5", "#f6dd8b", "#f8c09a", "#9edbd6", "#d3c8bb"];
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const UPCOMING_DAYS = 7;

const $ = (s, root = document) => root.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const todayStr = () => ymd(new Date());
const dow = (s) => parse(s).getDay();
const fmtDate = (s) => {
  const d = parse(s);
  return `${d.getMonth() + 1}月${d.getDate()}日(${WD[d.getDay()]})`;
};
const fmtShort = (s) => {
  const d = parse(s);
  return `${d.getMonth() + 1}/${d.getDate()} ${WD[d.getDay()]}`;
};
const monthEnd = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return ymd(new Date(y, m, 0));
};
const shiftMonth = (ym, n) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const toMin = (hm) => {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (n) => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
const isConfigured = (c) => c && typeof c.apiKey === "string" && c.apiKey && !c.apiKey.startsWith("YOUR_");
const timeLabel = (e) => (e.allDay ? "終日" : e.start ? e.start + (e.end ? `–${e.end}` : "") : "");
const sortEvents = (list) =>
  [...list].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(b.allDay) - Number(a.allDay) ||
      (a.start || "99").localeCompare(b.start || "99") ||
      a.title.localeCompare(b.title),
  );

/* ---------- アプリの状態 ---------- */
const state = {
  store: null,
  user: null,
  members: [],
  events: [],
  allowed: [],
  tab: "home",
  month: todayStr().slice(0, 7), // カレンダーで表示中の月
  day: null, // バーチカル表示中の日付（null なら月表示）
  range: null,
  rawEvents: [], // 読み込んだ予定（そのまま）
  repeating: [], // くり返しの予定（元の1件）
  unsub: {},
  fit: loadFit(), // バーチカル表示で1日分を1画面に収めるか
  fitPx: 40, // 1画面に収めるときの1時間の高さ（画面の高さから計算）
};

function loadFit() {
  try {
    return localStorage.getItem("family-schedule-fit") !== "0";
  } catch {
    return true;
  }
}
function saveFit(on) {
  try {
    localStorage.setItem("family-schedule-fit", on ? "1" : "0");
  } catch {
    /* 保存できなくても表示はできる */
  }
}

const main = $("#main");
const dlg = $("#dlg");

function setMain(html) {
  main.innerHTML = html;
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2600);
}

function fail(e) {
  console.error(e);
  const denied = e && e.code === "permission-denied";
  toast(denied ? "権限がありません（管理者に確認してください）" : "保存できませんでした。通信状況を確認してください");
}

function stopAll() {
  Object.values(state.unsub).forEach((f) => f && f());
  state.unsub = {};
  state.range = null;
}

function showChrome(on) {
  $("#tabs").hidden = !on;
  $("#addBtn").hidden = !on;
  $("#micBtn").hidden = !on;
}

/* ---------- 起動 ---------- */
async function boot() {
  const demo = new URLSearchParams(location.search).has("demo");
  if (demo) return startStore(createLocalStore());
  if (!isConfigured(firebaseConfig)) return renderSetup();
  try {
    const { createFirebaseStore } = await import("./store-firebase.js");
    startStore(await createFirebaseStore(firebaseConfig));
  } catch (e) {
    console.error(e);
    renderMessage("読み込みに失敗しました", "インターネット接続を確認して、ページを再読み込みしてください。");
  }
}

function startStore(store) {
  state.store = store;
  $("#modeBadge").hidden = store.mode !== "demo";
  store.onAuth((a) => {
    stopAll();
    state.user = a.user || null;
    if (a.status === "signedOut") return renderLogin();
    if (a.status === "notAllowed") return renderNotAllowed();
    if (a.status === "error")
      return renderMessage("接続できませんでした", "通信状況を確認して、ページを再読み込みしてください。", true);
    startApp();
  });
}

function startApp() {
  showChrome(true);
  state.unsub.members = state.store.subscribeMembers(
    (list) => {
      state.members = list;
      render();
    },
    (e) => fail(e),
  );
  if (state.user.isOwner) {
    state.unsub.allowed = state.store.subscribeAllowed(
      (list) => {
        state.allowed = list.sort();
        if (state.tab === "settings") render();
      },
      (e) => fail(e),
    );
  }
  render();
}

// 表示中の月（前後の週を含む）と「今日から7日間」がカバーできる範囲の予定だけを読み込む
function ensureEventRange() {
  const t = todayStr();
  const from = [addDays(`${state.month}-01`, -7), t].sort()[0];
  const to = [addDays(monthEnd(state.month), 7), addDays(t, UPCOMING_DAYS)].sort()[1];
  const key = `${from}_${to}`;
  if (state.range === key) return;
  state.range = key;
  state.rangeFrom = from;
  state.rangeTo = to;
  state.unsub.events && state.unsub.events();
  state.unsub.events = state.store.subscribeEvents(
    from,
    to,
    (list) => {
      state.rawEvents = list;
      rebuildEvents();
      render();
    },
    (e) => fail(e),
  );
  if (!state.unsub.repeating) {
    state.unsub.repeating = state.store.subscribeRepeating(
      (list) => {
        state.repeating = list;
        rebuildEvents();
        render();
      },
      (e) => fail(e),
    );
  }
  rebuildEvents();
}

/* ---------- くり返しの予定 ---------- */
const REPEATS = {
  daily: "毎日",
  weekdays: "平日",
  weekly: "毎週",
  monthly: "毎月",
};
// くり返しの名前（「毎週火曜」「毎月15日」など）
function repeatLabel(e) {
  if (!e.repeat) return "";
  if (e.repeat === "weekly") return `毎週${WD[dow(e.date)]}曜`;
  if (e.repeat === "monthly") return `毎月${Number(e.date.slice(8))}日`;
  if (e.repeat === "weekdays") return "平日（月〜金）";
  return REPEATS[e.repeat] || "";
}
// その日にくり返しの予定があるか
function repeatsOn(e, d) {
  if (d < e.date || (e.repeatUntil && d > e.repeatUntil)) return false;
  if ((e.skip || []).includes(d)) return false;
  if (e.repeat === "daily") return true;
  if (e.repeat === "weekdays") return dow(d) >= 1 && dow(d) <= 5;
  if (e.repeat === "weekly") return dow(d) === dow(e.date);
  if (e.repeat === "monthly") return d.slice(8) === e.date.slice(8);
  return false;
}
// 読み込んだ予定を、表示する範囲の「1回ずつの予定」に広げる
function rebuildEvents() {
  const single = (state.rawEvents || []).filter((e) => !e.repeat);
  const occ = [];
  const from = state.rangeFrom;
  const to = state.rangeTo;
  if (from && to) {
    for (const base of state.repeating || []) {
      let d = base.date > from ? base.date : from;
      const last = base.repeatUntil && base.repeatUntil < to ? base.repeatUntil : to;
      for (let n = 0; d <= last && n < 400; d = addDays(d, 1), n++) {
        if (repeatsOn(base, d)) occ.push({ ...base, id: `${base.id}@${d}`, baseId: base.id, date: d });
      }
    }
  }
  state.events = [...single, ...occ];
}

/* ---------- ログイン前の画面 ---------- */
function notice(inner) {
  setMain(`<section class="notice">${inner}</section>`);
}

function renderSetup() {
  showChrome(false);
  notice(`
    <h2>Firebase がまだ設定されていません</h2>
    <p>家族と予定を共有するには、README の手順で Firebase を設定してください。</p>
    <p>設定する前に、この端末だけで動くデモを試せます。</p>
    <a class="btn primary" href="?demo">デモで試す</a>`);
}

function renderLogin() {
  showChrome(false);
  notice(`
    <h2>ようこそ</h2>
    <p>家族の予定を共有する予定表です。<br>Google アカウントでログインしてください。</p>
    <button class="btn primary" data-act="signIn">Google でログイン</button>`);
}

function renderNotAllowed() {
  showChrome(false);
  notice(`
    <h2>まだ利用が許可されていません</h2>
    <p><strong>${esc(state.user.email)}</strong> でログインしています。</p>
    <p>管理者に、このメールアドレスを「アクセスできる人」に追加してもらってください。追加されたら再読み込みすると使えます。</p>
    <div class="btn-row">
      <button class="btn primary" data-act="reload">再読み込み</button>
      <button class="btn" data-act="signOut">別のアカウントでログイン</button>
    </div>`);
}

function renderMessage(title, body, withSignOut = false) {
  showChrome(false);
  notice(`
    <h2>${esc(title)}</h2>
    <p>${esc(body)}</p>
    <div class="btn-row">
      <button class="btn primary" data-act="reload">再読み込み</button>
      ${withSignOut ? '<button class="btn" data-act="signOut">ログアウト</button>' : ""}
    </div>`);
}

/* ---------- メイン画面 ---------- */
function render() {
  if (!state.user) return;
  ensureEventRange();
  document
    .querySelectorAll("#tabs button")
    .forEach((b) => b.setAttribute("aria-current", b.dataset.tab === state.tab ? "page" : "false"));
  if (state.tab === "home") renderHome();
  else if (state.tab === "calendar") state.day ? renderDay() : renderMonth();
  else renderSettings();
}

const memberById = (id) => state.members.find((m) => m.id === id);

function withText(e, exceptId) {
  const others = e.memberIds
    .filter((id) => id !== exceptId)
    .map(memberById)
    .filter(Boolean);
  return others.length ? `<span class="with">${others.map((m) => esc(m.name)).join("・")}と</span>` : "";
}

// 送迎の担当（「送り：父／迎え：母」）
function rideText(e) {
  const d = memberById(e.dropoffBy);
  const p = memberById(e.pickupBy);
  if (d && p && d.id === p.id) return `送迎：${esc(d.name)}`;
  return [d && `送り：${esc(d.name)}`, p && `迎え：${esc(p.name)}`].filter(Boolean).join("／");
}

// この人が送迎を担当する予定か（担当の種類を返す）
function dutyOf(e, memberId) {
  const roles = [];
  if (e.dropoffBy === memberId) roles.push("送り");
  if (e.pickupBy === memberId) roles.push("迎え");
  return roles.length === 2 ? "送迎" : roles[0] || "";
}

function line(e, { showDate = false, exceptId = null } = {}) {
  const time = timeLabel(e);
  const duty = exceptId && !e.memberIds.includes(exceptId) ? dutyOf(e, exceptId) : "";
  const ride = rideText(e);
  const what = duty
    ? `<span class="duty">${duty}</span>${e.memberIds.map(memberById).filter(Boolean).map((m) => esc(m.name)).join("・")}の${esc(e.title)}`
    : `${esc(e.title)}${withText(e, exceptId)}${ride ? `<span class="ride">${ride}</span>` : ""}`;
  return `<li><button class="line" type="button" data-ev="${esc(e.id)}">
      <span class="when">${showDate ? `<span class="d">${fmtShort(e.date)}</span>` : ""}${time ? `<span class="t">${time}</span>` : ""}</span>
      <span class="what">${what}${e.repeat ? `<span class="rep">${esc(repeatLabel(e))}</span>` : ""}</span>
    </button></li>`;
}

function emptyMembers() {
  return `<section class="notice">
      <h2>はじめに家族を登録しましょう</h2>
      <p>「家族」のページから、予定を書き込む家族を登録できます。人数に決まりはありません。</p>
      <button class="btn primary" data-act="addMember">家族を登録する</button>
    </section>`;
}

function renderHome() {
  renderDay(true, true);
}

// 一人ずつの「今日」と「これからの予定」
function peopleHTML() {
  const t = todayStr();
  const end = addDays(t, UPCOMING_DAYS);
  return state.members
    .map((m) => {
      const mine = state.events.filter((e) => e.memberIds.includes(m.id) || dutyOf(e, m.id));
      const today = sortEvents(mine.filter((e) => e.date === t));
      // くり返しの予定は、次の1回だけを出す（毎日の予定で一覧が埋まらないように）
      const seen = new Set(mine.filter((e) => e.date === t && e.baseId).map((e) => e.baseId));
      const next = sortEvents(mine.filter((e) => e.date > t && e.date <= end)).filter((e) => {
        if (!e.baseId) return true;
        if (seen.has(e.baseId)) return false;
        seen.add(e.baseId);
        return true;
      });
      return `<section class="person" style="--c:${m.color}">
          <h2><span class="mark"></span>${esc(m.name)}</h2>
          ${today.length ? `<ul class="lines">${today.map((e) => line(e, { exceptId: m.id })).join("")}</ul>` : '<p class="none">今日の予定はありません</p>'}
          <p class="sub">これからの予定</p>
          ${next.length ? `<ul class="lines">${next.map((e) => line(e, { showDate: true, exceptId: m.id })).join("")}</ul>` : '<p class="none">一週間、予定はありません</p>'}
        </section>`;
    })
    .join("");
}

const eventColor = (e) => (e.memberIds.map(memberById).find(Boolean) || { color: "#d3c8bb" }).color;
const eventNames = (e) => {
  const names = e.memberIds.map(memberById).filter(Boolean).map((m) => m.name);
  return names.length > 2 ? `${names[0]}ほか` : names.join("・");
};
const eventsOn = (date) => sortEvents(state.events.filter((e) => e.date === date));

/* ----- 月のカレンダー ----- */
function renderMonth() {
  const t = todayStr();
  const [y, m] = state.month.split("-").map(Number);
  const first = `${state.month}-01`;
  const lead = dow(first);
  const days = Number(monthEnd(state.month).slice(8));
  const weeks = Math.ceil((lead + days) / 7);
  const start = addDays(first, -lead);
  // スマホは1日2件まで、広い画面は3件まで表示（残りは「+1」）
  const maxChips = window.matchMedia("(min-width: 700px)").matches ? 3 : 2;

  let cells = WD.map((w, i) => `<div class="wd dow${i}">${w}</div>`).join("");
  for (let i = 0; i < weeks * 7; i++) {
    const ds = addDays(start, i);
    const evs = eventsOn(ds);
    const chips = evs
      .slice(0, maxChips)
      .map(
        (e) =>
          `<span class="chip" style="--c:${eventColor(e)}"><span class="who">${esc(eventNames(e))}</span>${esc(e.title)}</span>`,
      )
      .join("");
    const more = evs.length > maxChips ? `<span class="more">+${evs.length - maxChips}</span>` : "";
    const out = ds.slice(0, 7) !== state.month;
    cells += `<button type="button" class="cell dow${i % 7}${out ? " out" : ""}${ds === t ? " today" : ""}"
        data-day="${ds}" aria-label="${fmtDate(ds)} 予定${evs.length}件">
        <span class="num">${Number(ds.slice(8))}</span><span class="chips">${chips}${more}</span></button>`;
  }

  setMain(`
    <div class="cal-nav">
      <button type="button" class="nav-btn" data-month="-1" aria-label="前の月">‹</button>
      <h2>${y}年${m}月</h2>
      <button type="button" class="nav-btn" data-month="1" aria-label="次の月">›</button>
      ${state.month !== t.slice(0, 7) ? '<button type="button" class="btn small" data-act="thisMonth">今日</button>' : ""}
    </div>
    <div class="month" style="--weeks:${weeks}">${cells}</div>
    <p class="hint center">日付をタップすると、その日の予定を家族ごとに縦に並べて表示します。</p>`);
}

/* ----- 1日のバーチカル表示 ----- */
const HOUR_PX = 64;
const MIN_H = 46;
const EV_W = 30; // 予定の枠の幅（px） // 予定の枠の最低の高さ（px）

// 縦書き1列に入る文字数だけ予定名を出す（「ピアノ教室」→ 枠が小さいときは「ピアノ」）
// 送迎の言い方：「ゆいを送る」「ゆいを迎える」
const dutyText = (d) => `${d.who}を${d.kind === "送り" ? "送る" : "迎える"}`;

// 縦書き：1文字ずつ縦に積む。のばす音「ー」やかっこは90度まわし、
// 小さい「ァ・ッ・ャ」や「、。」は右上に寄せる（スマホの文字の種類に左右されないように）
const ROTATE = new Set([..."ー－-−〜～~…‥（）()「」『』［］[]【】〈〉《》｛｝{}＝=→←"]);
const SMALL = new Set([..."ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ"]);
const PUNCT = new Set([..."、。，．,."]);
function tategaki(text) {
  return [...text]
    .map((c) => {
      const cls = ROTATE.has(c) ? "rot" : SMALL.has(c) ? "sm" : PUNCT.has(c) ? "pu" : /[A-Za-z0-9]/.test(c) ? "al" : "";
      return `<i${cls ? ` class="${cls}"` : ""}>${esc(c)}</i>`;
    })
    .join("");
}

function fitTitle(title, h) {
  const chars = [...title];
  const n = Math.max(1, Math.floor((h - 3) / 14));
  return chars.length > n ? chars.slice(0, n).join("") : title;
}

// 同じ人の予定が時間で重なったら、横に並べる
// minDur: 画面上の最小の高さ（分）。短い予定の枠が下の予定に重ならないようにする
function layoutColumn(list, minDur = 0, dutyMin = 0) {
  const items = list
    .map((e) => {
      const s = toMin(e.start);
      const en = Math.max(Math.min(e.end && e.end > e.start ? toMin(e.end) : s + 60, 24 * 60), s + (e.duty ? dutyMin : minDur));
      return { e, s, en };
    })
    .sort((a, b) => a.s - b.s || b.en - a.en);
  let group = [];
  let groupEnd = -1;
  const flush = () => {
    const lanes = [];
    group.forEach((it) => {
      let i = lanes.findIndex((end) => end <= it.s);
      if (i < 0) i = lanes.push(0) - 1;
      lanes[i] = it.en;
      it.lane = i;
    });
    group.forEach((it) => (it.lanes = lanes.length));
    // 右どなりの列が同じ時間に空いていれば、そこまで枠を広げる
    group.forEach((it) => {
      it.span = 1;
      for (let k = it.lane + 1; k < it.lanes; k++) {
        if (group.some((o) => o.lane === k && o.s < it.en && it.s < o.en)) break;
        it.span++;
      }
    });
    group = [];
  };
  items.forEach((it) => {
    if (group.length && it.s >= groupEnd) flush();
    group.push(it);
    groupEnd = Math.max(groupEnd, it.en);
  });
  flush();
  return items;
}

// home=true のときは「今日」タブ：今日のバーチカル表示の下に、一人ずつの予定を出す
function renderDay(refit = true, home = false) {
  if (!state.members.length) return setMain(emptyMembers());
  const ds = home ? todayStr() : state.day;
  const t = todayStr();
  const evs = state.events.filter((e) => e.date === ds);
  const isTimed = (e) => !e.allDay && e.start;

  // 表示する時間帯（基本は 7時〜22時、1画面表示では 8時〜20時。予定があれば広げる）
  let h0 = state.fit ? 8 : 7;
  let h1 = state.fit ? 20 : 22;
  evs.filter(isTimed).forEach((e) => {
    const s = toMin(e.start);
    const en = e.end && e.end > e.start ? toMin(e.end) : s + 60;
    const pad = e.dropoffBy || e.pickupBy ? 30 : 0; // 送迎の枠の分も含める
    h0 = Math.min(h0, Math.floor(Math.max(s - pad, 0) / 60));
    h1 = Math.max(h1, Math.ceil(Math.min(en + pad, 24 * 60) / 60));
  });
  h1 = Math.min(h1, 24);
  const HP = state.fit ? state.fitPx : HOUR_PX; // 1時間の高さ
  const px = (min) => ((min - h0 * 60) * HP) / 60;
  const height = (h1 - h0) * HP;

  const head = state.members
    .map((m) => `<div class="vh" style="--c:${m.color}"><span class="mark"></span>${esc(m.name)}</div>`)
    .join("");

  const allDay = state.members
    .map((m) => {
      const list = sortEvents(evs.filter((e) => !isTimed(e) && e.memberIds.includes(m.id)));
      return `<div class="va" data-allday="${esc(m.id)}" data-date="${ds}" style="--c:${m.color}">${list
        .map(
          (e) =>
            `<button type="button" class="vchip" data-ev="${esc(e.id)}">${e.allDay ? "" : '<span class="t">時間未定</span>'}${esc(e.title)}</button>`,
        )
        .join("")}</div>`;
    })
    .join("");

  const hours = Array.from({ length: h1 - h0 }, (_, i) => `<span style="top:${i * HP}px">${h0 + i}:00</span>`).join("");

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nowLine =
    ds === t && nowMin >= h0 * 60 && nowMin <= h1 * 60 ? `<div class="now" style="top:${px(nowMin)}px"></div>` : "";

  // 家族全員の列を1画面の幅に収める。1列の幅の目安（px）
  const colW = (Math.min(main.clientWidth || 360, 1000) - 32 - 46) / state.members.length;
  const cols = state.members
    .map((m) => {
      // 送迎の担当：送りは開始時刻、迎えは終了時刻に30分の枠で表示
      const duties = [];
      evs
        .filter((e) => isTimed(e) && !e.memberIds.includes(m.id))
        .forEach((e) => {
          const kids = e.memberIds.map(memberById).filter(Boolean); // 送り迎えしてもらう人
          const who = kids.map((x) => x.name).join("・");
          const s0 = toMin(e.start);
          if (e.dropoffBy === m.id) duties.push({ e, kind: "送り", who, kids, at: Math.max(s0 - 30, 0) });
          if (e.pickupBy === m.id) {
            const at = e.end && e.end > e.start ? toMin(e.end) : s0 + 60;
            duties.push({ e, kind: "迎え", who, kids, at: Math.min(at, 23 * 60 + 30) });
          }
        });
      const items = [
        ...evs.filter((e) => isTimed(e) && e.memberIds.includes(m.id)),
        ...duties.map((d) => ({ ...d.e, start: fromMin(d.at), end: fromMin(d.at + 30), duty: d })),
      ];
      // 縦書きで3文字は入る高さ（46px）を最低の高さにする
      // 送迎の枠：列が狭いときは「ゆいを／送る」の2行が入る高さにする
      const DUTY_H = colW < 90 ? 36 : 24;
      const laid = layoutColumn(items, Math.ceil((MIN_H * 60) / HP), Math.ceil((DUTY_H * 60) / HP));
      const blocks = laid
        .map(({ e, s, en, lane, lanes, span }) => {
          const top = px(s);
          // 表の下端からはみ出さないようにする
          const h = Math.min(Math.max(px(en) - top, e.duty ? DUTY_H : MIN_H), Math.max(height - top, 24));
          const pos = `top:${top}px;height:${h}px;left:calc(${lane} / ${lanes} * 100%);width:calc(${span} / ${lanes} * 100%)`;
          const laneW = (colW * span) / lanes; // この枠の幅の目安
          // 予定の枠は細い幅（パートくらい）にそろえて左から並べる。入りきらないときだけ細くする
          const w = Math.min(EV_W, (colW - 2) / lanes);
          const evPos = `top:${top}px;height:${h}px;left:${(lane * w).toFixed(1)}px;width:${w.toFixed(1)}px`;
          if (e.duty)
            return `<button type="button" class="vev duty short" data-ev="${esc(e.id)}"
              aria-label="${esc(dutyText(e.duty))}（${esc(e.title)}）" title="${esc(dutyText(e.duty))}（${esc(e.title)}）" style="${pos}">
              <span class="ttl"><b>${e.duty.kind === "送り" ? "送る" : "迎え"}</b> <wbr>${e.duty.kids
                .map((k) => `<span class="who" style="--wc:${k.color}">${esc(k.name)}</span>`)
                .join(" ")}</span></button>`;
          const others = e.memberIds.filter((id) => id !== m.id).map(memberById).filter(Boolean);
          const label = `${timeLabel(e)} ${e.title}${others.length ? `（${others.map((o) => o.name).join("・")}と）` : ""}`;
          // 予定名はすべて縦書きで左に寄せる（細い枠でも読めて、家族全員を1画面に並べられる）
          return `<button type="button" class="vev vertical" data-ev="${esc(e.id)}"
              aria-label="${esc(label)}" title="${esc(label)}" style="${evPos}">
              <span class="ttl">${tategaki(fitTitle(e.title, h))}</span></button>`;
        })
        .join("");
      return `<div class="vcol" data-vcol="${esc(m.id)}" data-date="${ds}" data-h0="${h0}" style="--c:${m.color};height:${height}px">${blocks}${nowLine}</div>`;
    })
    .join("");

  // 予定が重なる人の列は、重なる数に合わせて広くする（画面に入りきらないときは横にスクロール）
  const tpl = `46px repeat(${state.members.length}, minmax(0, 1fr))`;

  const dd = parse(ds);
  setMain(`
    ${
      home
        ? `<div class="date-head over-grid">
      <span class="date-big">${dd.getMonth() + 1}月${dd.getDate()}日</span>
      <span class="date-wd">${WD[dd.getDay()]}曜日</span>
    </div>`
        : state.fit
        ? `<div class="day-nav compact">
      <button type="button" class="btn small" data-act="backMonth" aria-label="${Number(ds.slice(5, 7))}月のカレンダーに戻る">‹ ${Number(ds.slice(5, 7))}月</button>
      <button type="button" class="nav-btn" data-dayshift="-1" aria-label="前の日">‹</button>
      <h2 class="day-title${ds === t ? " is-today" : ""}">${fmtDate(ds)}${ds === t ? '<span class="tag">今日</span>' : ""}</h2>
      <button type="button" class="nav-btn" data-dayshift="1" aria-label="次の日">›</button>
    </div>`
        : `<div class="day-nav">
      <button type="button" class="btn small" data-act="backMonth">‹ ${Number(ds.slice(5, 7))}月のカレンダー</button>
      <span class="grow"></span>
      <button type="button" class="nav-btn" data-dayshift="-1" aria-label="前の日">‹</button>
      <button type="button" class="nav-btn" data-dayshift="1" aria-label="次の日">›</button>
    </div>
    <h2 class="day-title${ds === t ? " is-today" : ""}">${fmtDate(ds)}${ds === t ? '<span class="tag">今日</span>' : ""}</h2>`
    }
    <div class="vwrap">
      <div class="vert${state.fit ? " fit" : ""}" style="--hour:${HP}px; --tpl:${tpl}">
        <div class="vrow vhead"><div class="corner"><button type="button" class="fit-btn" data-act="toggleFit" aria-label="${state.fit ? "大きく表示する" : "1日分を1画面で見る"}">${state.fit ? "拡大" : "全体"}</button></div>${head}</div>
        <div class="vrow vall"><div class="vlabel">終日</div>${allDay}</div>
        <div class="vrow vbody"><div class="vtimes" style="height:${height}px">${hours}</div>${cols}</div>
      </div>
    </div>
    ${
      home
        ? `<h2 class="section-title">一人ずつの予定</h2><div class="people">${peopleHTML()}</div>`
        : '<p class="hint center">空いている時間を押すと、その人のその時間に予定を書き込めます。</p>'
    }`);

  // 細い枠で、予定名のあとに時刻が入りきらないときは時刻を隠す（半分だけ見えないように）
  main.querySelectorAll(".vev.narrow .t").forEach((el) => {
    const box = el.parentElement;
    if (el.offsetTop + el.offsetHeight > box.clientHeight) el.hidden = true;
  });

  // 1画面に収める：画面の残りの高さから1時間の高さを決めて描き直す
  if (state.fit && refit) {
    const body = main.querySelector(".vbody");
    const top = body.getBoundingClientRect().top + window.scrollY;
    const avail = window.innerHeight - top - 10;
    const fitPx = Math.max(20, Math.min(HOUR_PX, Math.floor(avail / (h1 - h0))));
    if (fitPx !== state.fitPx) {
      state.fitPx = fitPx;
      renderDay(false, home);
    }
  }
}

// 画面の向きや大きさが変わったら、1画面に収め直す
let fitTimer;
window.addEventListener("resize", () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(() => {
    if (((state.tab === "calendar" && state.day) || state.tab === "home") && state.fit && !dlg.open) render();
  }, 200);
});

function openDay(ds) {
  if (!state.day) history.pushState({ day: true }, "");
  state.day = ds;
  state.month = ds.slice(0, 7);
  render();
  window.scrollTo(0, 0);
}

function closeDay() {
  if (history.state && history.state.day) return history.back();
  state.day = null;
  render();
}

window.addEventListener("popstate", () => {
  if (state.day) {
    state.day = null;
    render();
  }
});

function renderSettings() {
  const u = state.user;
  const members = state.members
    .map(
      (m) => `<li class="row" style="--c:${m.color}">
        <span class="mark"></span>
        <span class="grow">${esc(m.name)}</span>
        <button type="button" class="btn small" data-edit-member="${esc(m.id)}">編集</button>
      </li>`,
    )
    .join("");

  const access = u.isOwner
    ? `<section class="block">
        <h2>アクセスできる人</h2>
        <p class="hint">ここに登録した Google アカウントの人だけが、この予定表を見たり書き込んだりできます。管理者（あなた）は常に使えます。</p>
        <ul class="rows">${
          state.allowed.length
            ? state.allowed
                .map(
                  (em) => `<li class="row"><span class="grow mono">${esc(em)}</span>
                  <button type="button" class="btn small danger" data-remove-allowed="${esc(em)}">取り消す</button></li>`,
                )
                .join("")
            : '<li class="none">まだ誰も登録されていません</li>'
        }</ul>
        <form class="inline-form" data-form="allowed">
          <input type="email" name="email" placeholder="家族の Gmail アドレス" required autocomplete="off">
          <button class="btn">登録</button>
        </form>
      </section>`
    : "";

  const demo =
    state.store.mode === "demo"
      ? `<section class="block">
          <h2>デモモード</h2>
          <p class="hint">データはこの端末（ブラウザ）にだけ保存されています。家族とは共有されません。</p>
          <button class="btn" data-act="resetDemo">サンプルデータに戻す</button>
        </section>`
      : "";

  setMain(`
    <section class="block">
      <h2>家族</h2>
      <p class="hint">予定を書き込む家族です。何人でも登録できます。</p>
      <ul class="rows">${members || '<li class="none">まだ登録されていません</li>'}</ul>
      <button class="btn" data-act="addMember">＋ 家族を登録</button>
    </section>
    ${access}
    ${demo}
    <section class="block">
      <h2>アカウント</h2>
      <p>${esc(u.name)}${u.isOwner ? ' <span class="tag">管理者</span>' : ""}<br><span class="hint mono">${esc(u.email)}</span></p>
      ${state.store.mode === "demo" ? '<a class="btn" href="./">デモを終了</a>' : '<button class="btn" data-act="signOut">ログアウト</button>'}
    </section>`);
}

/* ---------- ダイアログ ---------- */
function openDialog(html, onSubmit) {
  dlg.innerHTML = `<form class="dlg-form" novalidate>${html}</form>`;
  const form = $("form", dlg);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = $("button.primary", form);
    btn.disabled = true;
    try {
      if ((await onSubmit(form)) !== false) dlg.close();
    } catch (e) {
      fail(e);
    } finally {
      btn.disabled = false;
    }
  });
  form.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-close]")) dlg.close();
  });
  form.addEventListener("input", () => {
    const err = $(".form-error", form);
    if (err) err.hidden = true;
  });
  dlg.showModal();
  const first = $("input:not([type=checkbox]):not([type=radio])", form);
  if (first && !first.value) first.focus();
  return form;
}

function formError(form, msg) {
  const box = $(".form-error", form);
  box.textContent = msg;
  box.hidden = false;
  return false;
}

function openEventDialog(e = null, date = todayStr(), memberId = null, preset = {}) {
  if (!state.members.length) {
    toast("先に家族を登録してください");
    state.tab = "settings";
    return render();
  }
  // くり返しの予定の1回分を押したときは、元の予定（くり返し全体）を直す
  const occDate = e && e.baseId ? e.date : null;
  if (occDate) {
    const base = (state.repeating || []).find((x) => x.id === e.baseId);
    if (!base) return toast("この予定が見つかりませんでした");
    e = base;
  }
  const ev = e || {
    title: "",
    date,
    start: "",
    end: "",
    allDay: false,
    memberIds: memberId ? [memberId] : [],
    dropoffBy: "",
    pickupBy: "",
    note: "",
    ...preset,
  };
  const rideSelect = (name, value) =>
    `<select name="${name}"><option value="">なし</option>${state.members
      .map((m) => `<option value="${esc(m.id)}" ${value === m.id ? "selected" : ""}>${esc(m.name)}</option>`)
      .join("")}</select>`;
  const checks = state.members
    .map(
      (m) => `<label class="pick" style="--c:${m.color}">
        <input type="checkbox" name="member" value="${esc(m.id)}" ${ev.memberIds.includes(m.id) ? "checked" : ""}>
        <span class="mark"></span><span>${esc(m.name)}</span></label>`,
    )
    .join("");

  const form = openDialog(
    `<div class="dlg-head">
      <h2>${e ? "予定を直す" : "予定を書く"}</h2>
      <button type="button" class="mic-btn" data-mic aria-label="声で入力">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2Z"/></svg>
        <span>声で入力</span>
      </button>
    </div>
    <div class="voice-box" hidden>
      <p class="voice-state"></p>
      <p class="voice-text"></p>
    </div>
    <label class="field">何をする？<input name="title" maxlength="100" value="${esc(ev.title)}" placeholder="例：歯医者、塾、飲み会"></label>
    ${occDate ? '<p class="repeat-note">くり返しの予定です。ここで直すと、<b>すべての回</b>が変わります。</p>' : ""}
    <label class="field">${ev.repeat ? "はじまりの日" : "日付"}<input type="date" name="date" value="${esc(ev.date)}"></label>
    <div class="repeat-row">
      <label class="field">くり返し<span class="sel"><select name="repeat">
        ${[
          ["", "しない"],
          ["daily", "毎日"],
          ["weekdays", "平日（月〜金）"],
          ["weekly", "毎週（同じ曜日）"],
          ["monthly", "毎月（同じ日）"],
        ]
          .map(([v, l]) => `<option value="${v}" ${(ev.repeat || "") === v ? "selected" : ""}>${l}</option>`)
          .join("")}
      </select></span></label>
      <label class="field until"${ev.repeat ? "" : " hidden"}>いつまで<input type="date" name="repeatUntil" value="${esc(ev.repeatUntil || "")}"></label>
    </div>
    <label class="check"><input type="checkbox" name="allDay" ${ev.allDay ? "checked" : ""}> 一日中</label>
    <div class="times"${ev.allDay ? " hidden" : ""}>
      <label class="field">はじまり<input type="time" name="start" value="${esc(ev.start)}"></label>
      <label class="field">おわり<input type="time" name="end" value="${esc(ev.end)}"></label>
    </div>
    <fieldset class="field"><legend>だれの予定？</legend><div class="picks">${checks}</div></fieldset>
    <div class="times rides">
      <label class="field">送り<span class="sel">${rideSelect("dropoffBy", ev.dropoffBy || "")}</span></label>
      <label class="field">迎え<span class="sel">${rideSelect("pickupBy", ev.pickupBy || "")}</span></label>
    </div>
    <label class="field">メモ<textarea name="note" maxlength="1000" rows="2">${esc(ev.note)}</textarea></label>
    <p class="form-error" hidden></p>
    <div class="dlg-actions">
      ${e ? `<button type="button" class="btn danger" data-del>${occDate ? "すべて削除" : "削除"}</button>` : ""}
      ${occDate ? `<button type="button" class="btn" data-skip>${fmtShort(occDate)}だけ休み</button>` : ""}
      <span class="grow"></span>
      <button type="button" class="btn" data-close>やめる</button>
      <button class="btn primary">保存</button>
    </div>`,
    async (f) => {
      const title = f.title.value.trim();
      const allDay = f.allDay.checked;
      const start = allDay ? "" : f.start.value;
      const end = allDay ? "" : f.end.value;
      const memberIds = [...f.querySelectorAll("input[name=member]:checked")].map((i) => i.value);
      if (!title) return formError(f, "何をするか書いてください");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) return formError(f, "日付を選んでください");
      if (!memberIds.length) return formError(f, "だれの予定か選んでください");
      if (start && end && end < start) return formError(f, "おわりの時刻が、はじまりより前になっています");
      const repeat = f.repeat.value;
      const repeatUntil = repeat ? f.repeatUntil.value : "";
      if (repeatUntil && repeatUntil < f.date.value) return formError(f, "「いつまで」が、はじまりの日より前になっています");
      const data = {
        title,
        date: f.date.value,
        start,
        end,
        allDay,
        memberIds,
        dropoffBy: f.dropoffBy.value,
        pickupBy: f.pickupBy.value,
        note: f.note.value.trim(),
      };
      // くり返しのときだけ項目を足す（くり返さない予定は今までと同じ形で保存）
      if (repeat) Object.assign(data, { repeat, repeatUntil, skip: (e && e.skip) || [] });
      await state.store.saveEvent(e ? { id: e.id, ...data } : data);
      toast(e ? "予定を直しました" : "予定を書きました");
    },
  );

  form.allDay.addEventListener("change", () => ($(".times", form).hidden = form.allDay.checked));
  form.repeat.addEventListener("change", () => ($(".until", form).hidden = !form.repeat.value));
  const skipBtn = $("[data-skip]", form);
  if (skipBtn)
    skipBtn.addEventListener("click", async () => {
      if (!confirm(`「${e.title}」を ${fmtShort(occDate)} だけ休みにしますか？（ほかの日はそのままです）`)) return;
      try {
        const { id, ...rest } = e;
        await state.store.saveEvent({ id, ...rest, skip: [...new Set([...(e.skip || []), occDate])].sort() });
        dlg.close();
        toast(`${fmtShort(occDate)}を休みにしました`);
      } catch (err) {
        fail(err);
      }
    });
  setupVoice(form);
  if (preset.voice) $("[data-mic]", form).click();
  const del = $("[data-del]", form);
  if (del)
    del.addEventListener("click", async () => {
      if (!confirm(occDate ? `くり返しの予定「${e.title}」を、すべての回まとめて削除しますか？` : `「${e.title}」を削除しますか？`)) return;
      try {
        await state.store.deleteEvent(e.id);
        dlg.close();
        toast("予定を削除しました");
      } catch (err) {
        fail(err);
      }
    });
}

// 予定の入力画面の「声で入力」
function setupVoice(form) {
  const btn = $("[data-mic]", form);
  const box = $(".voice-box", form);
  const stateEl = $(".voice-state", form);
  const textEl = $(".voice-text", form);
  let session = null;

  const show = (st, text = "") => {
    box.hidden = false;
    stateEl.textContent = st;
    textEl.textContent = text;
  };

  btn.addEventListener("click", async () => {
    if (session) return session.stop();
    if (!voiceSupported()) {
      show(
        "このブラウザは声の入力に対応していません",
        "スマホのキーボードにあるマイクのボタンを使うと、各欄に声で入力できます。",
      );
      return;
    }
    show("聞いています…　話し終わると自動で止まります", "例：「明日の4時から5時、ゆいの水泳、送りは母、迎えは父」");
    btn.classList.add("on");
    try {
      session = listen({ onText: (t) => (textEl.textContent = `「${t}」`) });
      const text = await session.done;
      if (!text) return show("聞き取れませんでした。もう一度マイクを押してください");
      const r = parseSpeech(text, state.members);
      applyVoice(form, r, text);
      const filled = [
        r.title && "内容",
        r.date && "日付",
        (r.start || r.allDay) && "時刻",
        r.memberIds && "だれ",
        (r.dropoffBy || r.pickupBy) && "送迎",
      ].filter(Boolean);
      show(
        filled.length ? `${filled.join("・")}を入れました。違うところは直してください` : "うまく振り分けられませんでした。内容の欄に入れました",
        `「${text}」`,
      );
      if (!filled.length) form.title.value = text;
    } catch (err) {
      const msg =
        err === "not-allowed" || err === "service-not-allowed"
          ? "マイクの使用が許可されていません。ブラウザの設定でマイクを許可してください"
          : err === "no-speech"
            ? "声が聞こえませんでした。もう一度マイクを押してください"
            : "声の入力でエラーが起きました（" + err + "）";
      show(msg);
    } finally {
      session = null;
      btn.classList.remove("on");
    }
  });

  // ダイアログを閉じたら聞き取りも止める
  dlg.addEventListener("close", () => session && session.stop(), { once: true });
}

function applyVoice(form, r, text = "") {
  // 「毎週」「毎日」「平日」「毎月」と言ったら、くり返しにする
  const rep = /毎週/.test(text) ? "weekly" : /平日/.test(text) ? "weekdays" : /毎日/.test(text) ? "daily" : /毎月/.test(text) ? "monthly" : "";
  if (rep) {
    form.repeat.value = rep;
    $(".until", form).hidden = false;
  }
  if (r.title) form.title.value = r.title.replace(/^(毎週|毎日|平日|毎月)(の|は|に)?/, "") || r.title;
  if (r.date) form.date.value = r.date;
  if (r.allDay !== undefined) {
    form.allDay.checked = r.allDay;
    $(".times", form).hidden = r.allDay;
  }
  if (r.start) form.start.value = r.start;
  if (r.end) form.end.value = r.end;
  else if (r.start && (!form.end.value || form.end.value <= r.start)) form.end.value = "";
  if (r.memberIds) form.querySelectorAll("input[name=member]").forEach((i) => (i.checked = r.memberIds.includes(i.value)));
  if (r.dropoffBy) form.dropoffBy.value = r.dropoffBy;
  if (r.pickupBy) form.pickupBy.value = r.pickupBy;
}

function openMemberDialog(m = null) {
  const used = new Set(state.members.map((x) => x.color));
  const color = m ? m.color : COLORS.find((c) => !used.has(c)) || COLORS[state.members.length % COLORS.length];
  const swatches = COLORS.map(
    (c, i) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}" ${c === color ? "checked" : ""}
      aria-label="色 ${i + 1}"><span></span></label>`,
  ).join("");

  const form = openDialog(
    `<h2>${m ? "家族を編集" : "家族を登録"}</h2>
    <label class="field">名前<input name="name" maxlength="30" value="${esc(m ? m.name : "")}" placeholder="例：父、母、ゆい"></label>
    <fieldset class="field"><legend>目印の色</legend><div class="swatches">${swatches}</div></fieldset>
    <p class="form-error" hidden></p>
    <div class="dlg-actions">
      ${m ? '<button type="button" class="btn danger" data-del>削除</button>' : ""}
      <span class="grow"></span>
      <button type="button" class="btn" data-close>やめる</button>
      <button class="btn primary">保存</button>
    </div>`,
    async (f) => {
      const name = f.name.value.trim();
      if (!name) return formError(f, "名前を入れてください");
      const order = m ? m.order : Math.max(0, ...state.members.map((x) => x.order || 0)) + 1;
      await state.store.saveMember({ ...(m ? { id: m.id } : {}), name, color: f.color.value, order });
      toast(m ? "変更しました" : `${name}さんを登録しました`);
    },
  );

  const del = $("[data-del]", form);
  if (del)
    del.addEventListener("click", async () => {
      if (!confirm(`「${m.name}」を削除しますか？\nこの人だけの予定は表示されなくなります。`)) return;
      try {
        await state.store.deleteMember(m.id);
        dlg.close();
        toast("削除しました");
      } catch (err) {
        fail(err);
      }
    });
}

/* ---------- 操作 ---------- */
document.addEventListener("click", async (ev) => {
  const t = ev.target;
  if (dlg.open && dlg.contains(t)) return;

  const tab = t.closest("#tabs button");
  if (tab) {
    state.tab = tab.dataset.tab;
    if (state.day) {
      // 「カレンダー」を押したら月表示に戻る
      state.day = null;
      if (history.state && history.state.day) history.replaceState(null, "");
    }
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (t.closest("#micBtn"))
    return openEventDialog(null, state.tab === "calendar" && state.day ? state.day : todayStr(), null, { voice: true });
  if (t.closest("#addBtn")) return openEventDialog(null, state.tab === "calendar" && state.day ? state.day : todayStr());

  const evBtn = t.closest("[data-ev]");
  if (evBtn) {
    const e = state.events.find((x) => x.id === evBtn.dataset.ev);
    if (e) openEventDialog(e);
    return;
  }
  const day = t.closest("[data-day]");
  if (day) return openDay(day.dataset.day);

  const col = t.closest("[data-vcol]");
  if (col) {
    // 押した位置の時刻（30分単位）で予定を書き始める
    const y = ev.clientY - col.getBoundingClientRect().top;
    const hp = parseFloat(getComputedStyle(col).getPropertyValue("--hour")) || HOUR_PX;
    const start = Math.min(Number(col.dataset.h0) * 60 + Math.floor((y / hp) * 2) * 30, 23 * 60 + 30);
    return openEventDialog(null, col.dataset.date, col.dataset.vcol, {
      start: fromMin(start),
      end: fromMin(Math.min(start + 60, 23 * 60 + 59)),
    });
  }
  const ad = t.closest("[data-allday]");
  if (ad) return openEventDialog(null, ad.dataset.date, ad.dataset.allday, { allDay: true });

  const mon = t.closest("[data-month]");
  if (mon) {
    state.month = shiftMonth(state.month, Number(mon.dataset.month));
    return render();
  }
  const shift = t.closest("[data-dayshift]");
  if (shift) {
    state.day = addDays(state.day, Number(shift.dataset.dayshift));
    state.month = state.day.slice(0, 7);
    return render();
  }
  const editM = t.closest("[data-edit-member]");
  if (editM) return openMemberDialog(memberById(editM.dataset.editMember));

  const rmA = t.closest("[data-remove-allowed]");
  if (rmA) {
    const em = rmA.dataset.removeAllowed;
    if (!confirm(`${em} のアクセスを取り消しますか？`)) return;
    try {
      await state.store.removeAllowed(em);
      toast("取り消しました");
    } catch (e) {
      fail(e);
    }
    return;
  }

  const act = t.closest("[data-act]");
  if (!act) return;
  switch (act.dataset.act) {
    case "signIn":
      try {
        await state.store.signIn();
      } catch (e) {
        console.error(e);
        toast("ログインできませんでした（" + (e.code || "エラー") + "）");
      }
      break;
    case "signOut":
      await state.store.signOut();
      break;
    case "reload":
      location.reload();
      break;
    case "addMember":
      openMemberDialog();
      break;
    case "thisMonth":
      state.month = todayStr().slice(0, 7);
      render();
      break;
    case "backMonth":
      closeDay();
      break;
    case "toggleFit":
      state.fit = !state.fit;
      saveFit(state.fit);
      render();
      break;
    case "resetDemo":
      if (confirm("デモのデータをサンプルに戻しますか？")) state.store.reset();
      break;
  }
});

document.addEventListener("submit", async (ev) => {
  const f = ev.target.closest("[data-form=allowed]");
  if (!f) return;
  ev.preventDefault();
  const email = f.email.value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("メールアドレスの形が正しくありません");
  try {
    await state.store.addAllowed(email);
    f.reset();
    toast(`${email} を登録しました`);
  } catch (e) {
    fail(e);
  }
});

// 日付が変わったら「今日」を更新する
let lastDay = todayStr();
setInterval(() => {
  if (todayStr() !== lastDay) {
    lastDay = todayStr();
    render();
  }
}, 60_000);

boot();
