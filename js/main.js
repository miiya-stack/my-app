(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---- ハンバーガーメニュー ----
  const btn = $('#menuBtn'), nav = $('#nav');
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  };
  btn.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));

  // ---- 診療時間パネル（表をアクセス欄から複製） ----
  const panel = $('#hoursPanel');
  $('.schedule-slot', panel).replaceWith($('#schedule').cloneNode(true));
  $('.schedule', panel).removeAttribute('id');
  const openers = [$('#sideTab'), $('#spHours')];
  const setPanel = (open) => {
    panel.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    openers.forEach((o) => o && o.setAttribute('aria-expanded', String(open)));
  };
  openers.forEach((o) => o && o.addEventListener('click', () => setPanel(!panel.classList.contains('is-open'))));
  $('#panelClose').addEventListener('click', () => setPanel(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setPanel(false); setMenu(false); } });
  document.addEventListener('click', (e) => {
    if (panel.classList.contains('is-open') && !panel.contains(e.target) && !openers.some((o) => o && o.contains(e.target))) setPanel(false);
  });

  // ---- 本日の診療（日本時間。祝日は判定しない） ----
  const schedule = { 1: [[540, 720], [840, 1110]], 2: [[540, 720], [840, 1110]], 3: [[540, 720], [840, 1110]],
                     4: [[540, 720]], 5: [[540, 720], [840, 1110]], 6: [[540, 720]], 0: [] };
  const fmt = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const jst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
  const day = jst.getDay(), now = jst.getHours() * 60 + jst.getMinutes();
  const slots = schedule[day], dayName = '日月火水木金土'[day];
  let html;
  if (!slots.length) {
    html = `本日（${dayName}）は<span class="closed">休診日</span>です`;
  } else {
    const hours = slots.map(([s, e]) => `${fmt(s)}〜${fmt(e)}`).join(' / ');
    if (slots.some(([s, e]) => now >= s && now < e)) html = `<span class="open">ただいま診療中</span><br>本日 ${hours}`;
    else if (slots.some(([s]) => now < s)) html = `本日（${dayName}）は <span class="open">${hours}</span>`;
    else html = `本日の診療は<span class="closed">終了</span>しました`;
  }
  $('#todayStatus').innerHTML = html + '<br><small style="font-weight:500;color:#7d858c">※祝日・臨時休診の際はお休みです</small>';
  $$(`.schedule__table [data-day="${day}"]`).forEach((el) => el.classList.add('is-today'));
  $('#year').textContent = jst.getFullYear();

  // ---- ナビの現在地 ----
  const links = $$('.nav__list a');
  const sections = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const onScroll = () => {
    const y = window.scrollY + 200;
    let cur = sections[0];
    sections.forEach((s) => { if (s.offsetTop <= y) cur = s; });
    links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === '#' + cur.id));
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---- マウスについてくる丸 ----
  const cursor = $('.cursor');
  if (cursor && matchMedia('(hover: hover)').matches) {
    let x = 0, y = 0, cx = 0, cy = 0;
    window.addEventListener('mousemove', (e) => { x = e.clientX; y = e.clientY; cursor.style.opacity = 1; });
    document.addEventListener('mouseleave', () => { cursor.style.opacity = 0; });
    $$('a, button').forEach((el) => {
      el.addEventListener('mouseenter', () => cursor.classList.add('is-hover'));
      el.addEventListener('mouseleave', () => cursor.classList.remove('is-hover'));
    });
    const tick = () => { cx += (x - cx) * 0.18; cy += (y - cy) * 0.18; cursor.style.translate = `${cx}px ${cy}px`; requestAnimationFrame(tick); };
    tick();
  }

  // ---- スクロールでふわっと表示 ----
  const targets = $$('.title-c, .medical__head, .m-card, .f-item, .visit__inner, .step, .news__list, .access__info');
  targets.forEach((el) => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    targets.forEach((el) => io.observe(el));
  } else targets.forEach((el) => el.classList.add('is-visible'));
})();
