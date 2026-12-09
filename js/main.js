(() => {
  // ハンバーガーメニュー
  const btn = document.getElementById('menuBtn');
  const nav = document.getElementById('nav');
  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  };
  btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));

  // 本日の診療状況（祝日は判定しないため注記で補足）
  const schedule = {
    // 0=日 … 6=土, 分単位 [開始, 終了]
    1: [[540, 720], [840, 1110]],
    2: [[540, 720], [840, 1110]],
    3: [[540, 720], [840, 1110]],
    4: [[540, 720]],
    5: [[540, 720], [840, 1110]],
    6: [[540, 720]],
    0: [],
  };
  const fmt = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

  // 日本時間で判定
  const jst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
  const day = jst.getDay();
  const now = jst.getHours() * 60 + jst.getMinutes();
  const slots = schedule[day];
  const dayName = '日月火水木金土'[day];
  const status = document.getElementById('todayStatus');

  let html;
  if (!slots.length) {
    html = `本日（${dayName}）は<span class="closed">休診日</span>です`;
  } else {
    const hours = slots.map(([s, e]) => `${fmt(s)}〜${fmt(e)}`).join(' / ');
    const current = slots.find(([s, e]) => now >= s && now < e);
    if (current) {
      html = `<span class="open">ただいま診療中</span>　本日 ${hours}`;
    } else if (slots.some(([s]) => now < s)) {
      html = `本日（${dayName}）は <span class="open">${hours}</span> 診療`;
    } else {
      html = `本日の診療は<span class="closed">終了</span>しました`;
    }
    if (day === 4 || day === 6) html += '（午後休診）';
  }
  status.innerHTML = html;

  // 時間表の今日の列をハイライト
  document.querySelectorAll(`.hours__table [data-day="${day}"]`).forEach((el) => el.classList.add('is-today'));

  // 年表示
  document.getElementById('year').textContent = jst.getFullYear();

  // スクロールでふわっと表示
  const targets = document.querySelectorAll('.feature, .m-card, .step, .hours__card, .access__grid, .section__head');
  targets.forEach((el) => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.15 });
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach((el) => el.classList.add('is-visible'));
  }
})();
