(() => {
  const doc = document.documentElement;
  doc.classList.remove('no-js');

  /* ---- mobile menu ---- */
  const btn = document.querySelector('.menu-btn');
  if (btn) {
    btn.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      btn.setAttribute('aria-expanded', open);
    });
    document.querySelectorAll('.gnav a').forEach(a => a.addEventListener('click', () => {
      document.body.classList.remove('menu-open');
      btn.setAttribute('aria-expanded', 'false');
    }));
  }

  /* ---- reveal on scroll ---- */
  const els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => io.observe(el));
  } else {
    els.forEach(el => el.classList.add('in'));
  }

  /* ---- back to top ---- */
  const top = document.querySelector('.to-top');
  if (top) {
    const onScroll = () => top.classList.toggle('show', window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---- tabs ---- */
  document.querySelectorAll('[role="tablist"]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = tab => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
          select(n); n.focus();
        }
      });
    });
  });

  /* ---- highlight today's column in schedule tables ---- */
  const dow = new Date().getDay(); // 0=Sun
  const col = dow === 0 ? 7 : dow; // table order: 月..土(1-6), 日(7), 祝(8)
  document.querySelectorAll('table.sched').forEach(t => {
    t.querySelectorAll('tr').forEach(tr => {
      const cell = tr.children[col];
      if (cell) cell.classList.add('today');
    });
    const th = t.querySelector('thead tr').children[col];
    if (th) th.setAttribute('title', '本日');
  });

  /* ---- section nav: active state ---- */
  const pnav = document.querySelectorAll('.page-nav a[href^="#"]');
  if (pnav.length && 'IntersectionObserver' in window) {
    const map = new Map();
    pnav.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) map.set(s, a); });
    const so = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { pnav.forEach(a => a.classList.remove('active')); map.get(e.target).classList.add('active'); }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    map.forEach((_, s) => so.observe(s));
  }

  /* ---- filter (FAQ / price) ---- */
  document.querySelectorAll('[data-filter]').forEach(input => {
    const scope = document.querySelector(input.dataset.filter);
    const items = scope.querySelectorAll('[data-item]');
    const empty = scope.querySelector('[data-empty]');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      items.forEach(it => {
        const group = it.closest('[data-group]');
        const heading = group && group.querySelector('h3');
        const hit = !q || it.textContent.toLowerCase().includes(q) ||
          (heading && heading.textContent.toLowerCase().includes(q));
        it.hidden = !hit;
        if (hit) shown++;
        if (q && hit && it.tagName === 'DETAILS') it.open = true;
        if (!q && it.tagName === 'DETAILS') it.open = false;
      });
      scope.querySelectorAll('[data-group]').forEach(g => {
        g.hidden = !g.querySelector('[data-item]:not([hidden])');
      });
      if (empty) empty.hidden = shown !== 0;
    });
  });

  /* ---- first aid quiz ---- */
  document.querySelectorAll('.quiz').forEach(q => {
    const correct = q.dataset.answer;
    const buttons = q.querySelectorAll('.choices button');
    const ans = q.querySelector('.answer');
    const res = ans.querySelector('.res');
    buttons.forEach(b => b.addEventListener('click', () => {
      const ok = b.dataset.key === correct;
      buttons.forEach(x => {
        x.disabled = true;
        if (x.dataset.key === correct) x.classList.add('correct');
        else if (x === b) x.classList.add('wrong');
      });
      res.textContent = (ok ? '正解です！ ' : '残念… ') + '正解は ' + correct;
      ans.hidden = false;
    }));
  });

  /* ---- year ---- */
  document.querySelectorAll('[data-year]').forEach(e => { e.textContent = new Date().getFullYear(); });
})();
