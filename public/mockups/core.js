// 시안 공용: 실제 카드 불러오기(미리보기 API), 매칭, 햅틱, 넘침 검사, 자동 점검.
// 시안 화면에서만 쓴다. 앱(/app.js)과는 별개.
(() => {
  const qs = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.has('still');
  const MC = {
    reduced,
    auto: qs.has('auto'),
    names: { a: '지수', b: '도윤' },
    state: { sid: 'newlywed', cards: [], reveal: {}, a: {}, b: {}, week: '', situations: [] },
    // 실제로는 상황마다 후보가 12~16장이지만 시안은 품목마다 2장씩 8장으로 줄인다.
    perItem: 2,
    ease: { out: 'cubic-bezier(0.23, 1, 0.32, 1)', inOut: 'cubic-bezier(0.77, 0, 0.175, 1)', drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      spring: 'linear(0, 0.009, 0.035 2.1%, 0.141, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1)',
      softSpring: 'linear(0, 0.06 3%, 0.25 8%, 0.6 17%, 0.86 27%, 1.02 37%, 1.05 45%, 1.03 56%, 1 70%, 1)' },
    buzz(ms = 8) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} },
    dur(ms) { return reduced ? Math.min(ms, 120) : ms; },
    esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    // 가린 자리 ○○를 꾸밀 수 있게 span으로 감싼다
    masked(reason, cls = 'mask') { return MC.esc(reason).replaceAll('○○', `<span class="${cls}" aria-label="가린 브랜드">○○</span>`); },
    async api(path, body) {
      const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
      if (!res.ok) throw new Error(`불러오지 못했어요 (${res.status})`);
      return res.json();
    },
    async situations() {
      const r = await MC.api('/api/situations');
      MC.state.situations = r.situations; MC.state.week = r.week;
      return r.situations;
    },
    async load(sid) {
      const r = await MC.api(`/api/cards?s=${sid}`);
      const seen = {}; const cards = [];
      for (const c of r.cards) { seen[c.item] = (seen[c.item] ?? 0) + 1; if (seen[c.item] <= MC.perItem) cards.push(c); }
      // 결과 화면의 브랜드 공개용: 전부 담은 것으로 혼자 모드를 한 번 불러 공개 정보를 받는다(시안 전용 지름길).
      const all = Object.fromEntries(r.cards.map((c) => [c.id, 'like']));
      const s = await MC.api('/api/solo', { s: sid, w: r.week, picks: all });
      const reveal = {};
      for (const c of [...s.result.matched, ...s.result.onlyA]) reveal[c.id] = c;
      Object.assign(MC.state, { sid, cards, reveal, week: r.week, situation: r.situation, a: {}, b: {} });
      return cards;
    },
    match() {
      const { cards, a, b, reveal } = MC.state;
      const out = { both: [], onlyA: [], onlyB: [], vetoed: [] };
      for (const c of cards) {
        const x = { ...c, ...(reveal[c.id] ?? {}) };
        if (a[c.id] === 'veto' || b[c.id] === 'veto') out.vetoed.push({ ...x, by: a[c.id] === 'veto' ? 'a' : 'b' });
        else if (a[c.id] === 'like' && b[c.id] === 'like') out.both.push(x);
        else if (a[c.id] === 'like') out.onlyA.push(x);
        else if (b[c.id] === 'like') out.onlyB.push(x);
      }
      return out;
    },
    grQ: (s) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(s)}`,
    grE: (s) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(s)}`,
    src() { return `출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> (${MC.esc(MC.state.week)} 주 측정, AI 6종의 실제 답변)`; },
    // 화면 전환: View Transitions가 있으면 쓰고, 없으면 바로 바꾼다.
    swap(fn, type) {
      if (!document.startViewTransition || reduced) return fn();
      document.documentElement.dataset.vt = type || 'fwd';
      return document.startViewTransition(fn).updateCallbackDone;
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),

    // ── 넘침 검사 ─────────────────────────────
    issues: [],
    check(step) {
      const vw = document.documentElement.clientWidth;
      const found = [];
      if (document.documentElement.scrollWidth > vw + 1) found.push(`페이지 가로 스크롤 ${document.documentElement.scrollWidth}>${vw}`);
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('[data-scrollx],#mc-report,[aria-hidden="true"]')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const name = el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : el.tagName.toLowerCase();
        if (r.right > vw + 1.5 || r.left < -1.5) found.push(`${name} 화면 밖 ${Math.round(r.left)}~${Math.round(r.right)}`);
        if (el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(cs.overflowX)) found.push(`${name} 글자 잘림 "${el.textContent.trim().slice(0, 14)}"`);
      }
      const uniq = [...new Set(found)].slice(0, 6);
      MC.issues.push({ step, vw, vh: innerHeight, issues: uniq });
      return uniq;
    },
    async run(steps) {
      if (!MC.auto) return;
      const stop = new URLSearchParams(location.search).get('stop');
      for (const [name, fn] of steps) {
        if (stop && name === stop) return;
        try { await fn(); } catch (e) { MC.issues.push({ step: name, issues: [`오류 ${e.message}`] }); }
        await MC.sleep(reduced ? 150 : 1100);
        MC.check(name);
      }
      const bad = MC.issues.filter((x) => x.issues.length);
      const pre = document.createElement('pre');
      pre.id = 'mc-report';
      pre.textContent = `점검 ${innerWidth}x${innerHeight}: ${MC.issues.length}화면, 문제 ${bad.length}\n` + bad.map((x) => `- ${x.step}: ${x.issues.join(' / ')}`).join('\n');
      Object.assign(pre.style, { position: 'fixed', left: '0', right: '0', bottom: '0', margin: '0', zIndex: 99, background: '#000', color: '#0f0', font: '11px/1.4 monospace', padding: '6px', whiteSpace: 'pre-wrap', maxHeight: '40vh', overflow: 'auto' });
      document.body.append(pre);
      document.title = `CHECK ${bad.length}`;
    },
  };
  window.MC = MC;
})();
