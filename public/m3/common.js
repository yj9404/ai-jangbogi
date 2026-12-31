// 시안 세 개가 같이 쓰는 것: 카드, 매칭, 스프링, 끌기.
(() => {
  // data.js가 없는 저장소 미리보기에서는 주소 뒤 #d=로 한 번 받은 카드를 이 브라우저에만 두고 쓴다.
  if (!window.DATA) {
    try {
      const h = (location.hash.match(/d=([^&]+)/) || [])[1];
      if (h) localStorage.setItem('m3', new TextDecoder().decode(Uint8Array.from(atob(decodeURIComponent(h)), (c) => c.charCodeAt(0))));
      window.DATA = JSON.parse(localStorage.getItem('m3'));
    } catch {}
    window.DATA ||= { week: '', weekKo: '', items: [{ key: 'ramen', name: '' }], cards: [] };
  }
  const D = window.DATA;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = D.cards.map((c, i) => ({ id: i, item: c[0], reason: c[1], ai: c[2], n: c[3], brand: c[4], slug: c[5], ...{ kind: D.items[c[0]].key, itemName: D.items[c[0]].name, v: i % 4 } }));
  // 가상 상대(도윤)의 선택. 실제 앱에서는 상대 폰에서 온다.
  const partner = { 0: 1, 3: 1, 5: 1, 6: 1, 8: 1, 11: 1, 12: 1, 14: 1, 7: 'x' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const M = {
    D, cards, partner, esc, me: '지수', you: '도윤',
    get still() { return mq.matches; },
    q: new URLSearchParams(location.search),
    mask: (s, html) => esc(s).replaceAll('○○', html),
    eUrl: (c) => 'https://www.genrank.com/ko-kr/e/' + encodeURIComponent(c.slug),
    qUrl: (i) => 'https://www.genrank.com/ko-kr/q/' + D.items[i].q,
    source: () => `출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>, ${D.weekKo} 측정`,
    // mine: {id: 1 | 'x'}
    match(mine) {
      const both = [], one = [];
      for (const c of cards) {
        const a = mine[c.id], b = partner[c.id];
        if (a === 'x' || b === 'x') { if (a || b) one.push({ c, why: a === 'x' ? '내가 거부권' : `${M.you}이 거부권` }); }
        else if (a && b) both.push(c);
        else if (a) one.push({ c, why: '나만' });
        else if (b) one.push({ c, why: `${M.you}만` });
      }
      return { both, one };
    },
    buzz(ms = 8) { try { navigator.vibrate?.(ms); } catch {} },
    wait: (ms) => new Promise((r) => setTimeout(r, mq.matches ? Math.min(ms, 60) : ms)),
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    rubber: (o, dim, k = .55) => (o * dim * k) / (dim + k * Math.abs(o)),
    // 끊어도 이어지는 스프링. stop()으로 멈추면 현재 값과 속도를 돌려준다.
    spring({ from = 0, to = 1, v = 0, k = 240, c = 24, on, done }) {
      let x = from, last = performance.now(), raf;
      if (mq.matches) { on(to, 0); done?.(); return { stop: () => ({ x: to, v: 0 }), to() {} }; }
      const tick = (t) => {
        let dt = Math.min(.032, (t - last) / 1000); last = t;
        for (let i = 0; i < 4; i++) { const a = -k * (x - to) - c * v; v += a * dt / 4; x += v * dt / 4; }
        if (Math.abs(x - to) < .002 * Math.max(1, Math.abs(to - from)) && Math.abs(v) < .02 * Math.max(1, Math.abs(to - from))) { on(to, 0); done?.(); return; }
        on(x, v); raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return { stop() { cancelAnimationFrame(raf); return { x, v }; }, to(n) { to = n; } };
    },
    // 손가락을 1:1로 따라가는 끌기. 마지막 움직임의 속도를 넘긴다.
    drag(el, { start, move, end, tap, can = () => true, slop = 6 }) {
      el.addEventListener('pointerdown', (e) => {
        if (e.button || !can(e)) return;
        const x0 = e.clientX, y0 = e.clientY; let live = false, lx = x0, ly = y0, lt = performance.now(), vx = 0, vy = 0;
        const mv = (ev) => {
          if (ev.pointerId !== e.pointerId) return;
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (!live) { if (Math.hypot(dx, dy) < slop) return; live = true; try { el.setPointerCapture(e.pointerId); } catch {} start?.(e); }
          const t = performance.now(), dt = Math.max(8, t - lt);
          vx = (ev.clientX - lx) / dt * 1000; vy = (ev.clientY - ly) / dt * 1000; lx = ev.clientX; ly = ev.clientY; lt = t;
          move?.({ dx, dy, vx, vy, x: ev.clientX, y: ev.clientY, e: ev });
        };
        const up = (ev) => {
          if (ev.pointerId !== e.pointerId) return;
          removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
          if (!live) { if (ev.type === 'pointerup') tap?.(e); return; }
          const rested = performance.now() - lt > 50 || ev.type === 'pointercancel';
          el._dragged = true; setTimeout(() => { el._dragged = false; }, 30);
          end?.({ dx: ev.clientX - x0, dy: ev.clientY - y0, vx: rested ? 0 : vx, vy: rested ? 0 : vy, x: ev.clientX, y: ev.clientY, cancel: ev.type === 'pointercancel' });
        };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      });
    },
    toast(msg) {
      let t = document.getElementById('toast');
      if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
      t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2400);
    },
    async share(both) {
      const txt = `${M.me}와 ${M.you}의 장보기 메모\n` + both.map((c) => `- ${c.itemName}: ${c.brand}`).join('\n');
      try { await navigator.clipboard.writeText(txt); M.toast('메모를 복사했어요. 대화창에 붙여 넣으세요.'); } catch { M.toast('실제 앱에서는 여기서 공유 창이 열려요.'); }
    },
    shuffle: null,
  };
  window.M = M;
})();
