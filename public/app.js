{
// AI 장보기 매칭 화면. 냉장고 문에 붙은 쪽지(AI가 든 추천 이유)를 각자 떼고, 둘 다 남긴 것만 냉장고 안(장보기 메모)에 놓인다.
// 프레임워크 없이 장면 하나씩 그린다. 서버 값은 모두 esc()를 거쳐 넣는다.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const GR = 'https://www.genrank.com/ko-kr';
const grQ = (s) => `${GR}/q/${encodeURIComponent(s)}`;
const grE = (s) => `${GR}/e/${encodeURIComponent(s)}`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

// ── 움직임 ────────────────────────────────────────────
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => calm.matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rubber = (o, dim, k = 0.55) => (o * dim * k) / (dim + k * Math.abs(o));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const wait = (ms) => new Promise((r) => setTimeout(r, still() ? Math.min(ms, 60) : ms));
// 끊어도 이어지는 스프링. stop()으로 멈춘다.
function spring({ from = 0, to = 1, v = 0, k = 240, c = 24, on, done }) {
  if (still()) { on(to, 0); done?.(); return { stop() {} }; }
  let x = from, last = performance.now(), raf;
  const near = Math.max(1, Math.abs(to - from));
  const tick = (t) => {
    const dt = clamp((t - last) / 1000, 0, 0.032); last = t; // 첫 프레임 시각은 시작보다 앞설 수 있다
    for (let i = 0; i < 4; i++) { v += (-k * (x - to) - c * v) * dt / 4; x += v * dt / 4; }
    if (Math.abs(x - to) < 0.002 * near && Math.abs(v) < 0.02 * near) { on(to, 0); done?.(); return; }
    on(x, v); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { stop() { cancelAnimationFrame(raf); } };
}
// 손가락을 1:1로 따라가는 끌기. 놓을 때 마지막 속도를 넘긴다.
function drag(el, { start, move, end, slop = 6 }) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a')) return;
    const x0 = e.clientX, y0 = e.clientY;
    let live = false, lx = x0, ly = y0, lt = performance.now(), vx = 0, vy = 0;
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!live) { if (Math.hypot(dx, dy) < slop) return; live = true; try { el.setPointerCapture(e.pointerId); } catch {} start?.(e); }
      const t = performance.now(), dt = Math.max(8, t - lt);
      vx = (ev.clientX - lx) / dt * 1000; vy = (ev.clientY - ly) / dt * 1000; lx = ev.clientX; ly = ev.clientY; lt = t;
      move?.({ id: e.pointerId, dx, dy, vx, vy, x: ev.clientX, y: ev.clientY });
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!live) return;
      const cancel = ev.type === 'pointercancel', rested = cancel || performance.now() - lt > 50;
      el._dragged = true; setTimeout(() => { el._dragged = false; }, 30);
      end?.({ id: e.pointerId, dx: ev.clientX - x0, dy: ev.clientY - y0, vx: rested ? 0 : vx, vy: rested ? 0 : vy, x: ev.clientX, y: ev.clientY, cancel });
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

// ── 글 ────────────────────────────────────────────────
const final = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const plain = (n) => n === '나' || n === '상대' || n === '가상 상대';
const subj = (n) => (n === '나' ? '내가' : plain(n) ? `${n}${final(n) ? '이' : '가'}` : `${n}님이`);
const to = (n) => (plain(n) ? `${n}에게` : `${n}님에게`);
const NUM = ['', '한', '두', '세', '네', '다섯', '여섯'];
const weekKo = (w) => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(w || ''); return m ? `${+m[2]}월 ${+m[3]}일 주 측정` : ''; };
const src = (week) => `<p class="src">출처: <a href="${GR}" target="_blank" rel="noopener">GenRank.com</a>${week ? `, ${weekKo(week)}` : ''}</p>`;
const sampleNote = (on) => (on ? '<p class="sample">화면을 보여 드리려고 만든 가짜 데이터예요. 브랜드와 숫자는 실제가 아니에요.</p>' : '');

// 품목마다 남길 수 있는 쪽지 수. src/match.js의 keepLimit과 같은 규칙이다.
const keepLimit = (n) => (n >= 3 ? 2 : 1);

function toast(msg) {
  $('#toast')?.remove();
  const t = document.createElement('div');
  t.id = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 2600);
}

async function api(path, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(path, body === undefined ? { signal: ctrl.signal } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || '불러오지 못했어요. 다시 시도해 주세요.'), { code: data.code, status: res.status });
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('응답이 너무 늦어요. 연결을 확인하고 다시 시도해 주세요.');
    if (e instanceof TypeError) throw new Error('인터넷에 연결되어 있지 않은 것 같아요. 연결을 확인해 주세요.');
    throw e;
  } finally { clearTimeout(t); }
}

// ── 장면 바꾸기 ───────────────────────────────────────
let timers = [], scene = '';
const every = (fn, ms) => timers.push(setInterval(() => { if (!document.hidden) fn(); }, ms));
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function enter(name) { for (const t of timers) { clearTimeout(t); clearInterval(t); } timers = []; scene = name; }

// ── 쪽지와 자석 ───────────────────────────────────────
const PAPER = ['#FFE36B', '#fff', '#E6F4FF', '#CDEFC4'], ROT = [-2.2, 1.6, 1.4, -1.8];
const SCR = '<svg class="scr" viewBox="0 0 60 20" role="img" aria-label="가린 브랜드" preserveAspectRatio="none"><path d="M2 8Q8 2 10 14T20 6t8 9 8-10 8 10 7-9 7 7M3 14q10-9 18 1t18-6 19 4M2 4q20 3 56 1" fill="none" stroke="#241310" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MAG = [
  '<path d="M20 4c12-3 20 8 17 18S26 38 16 36 1 26 4 16 11 6 20 4z" fill="#fff"/><circle cx="21" cy="20" r="9" fill="#FFB81C"/><path d="M16 16q3-4 7-3" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  '<path d="M4 22C4 10 14 5 22 7c5 1 8 0 11 2 2 2 1 5 2 8 2 10-6 19-17 18C10 34 4 30 4 22z" fill="#FFD91A"/><path d="M11 17q3-6 10-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
  '<path d="M2 14h36a18 18 0 0 1-36 0z" fill="#1E8E4E"/><path d="M5 14h30a15 15 0 0 1-30 0z" fill="#fff"/><path d="M8 14h24a12 12 0 0 1-24 0z" fill="#FF6A5E"/><path d="M14 18v2M20 20v2M26 18v2" stroke="#241310" stroke-width="2.2" stroke-linecap="round"/>',
  '<circle cx="20" cy="20" r="17" fill="#FF8A1F"/><circle cx="20" cy="20" r="13.5" fill="#FFE0B3"/><path d="M20 20V8M20 20l10-6M20 20l10 6M20 20v12M20 20l-10 6M20 20l-10-6" stroke="#FF8A1F" stroke-width="2.5"/>',
];
const mag = (v) => `<svg class="mag" viewBox="0 0 40 40" aria-hidden="true">${MAG[v % 4]}</svg>`;
const masked = (reason) => esc(reason).replaceAll('○○', SCR);

// ── 1. 오늘 살 품목 고르기 ────────────────────────────
// ALL은 이번 주에 고를 수 있는 품목과 쪽지 전부. 첫 화면 HTML에 실려 온다.
let ALL = null;
const names = (items) => { const n = items.length > 5 ? 4 : 5; return `${items.slice(0, n).map((i) => i.item).join(', ')}${items.length > n ? ` 외 ${items.length - n}개` : ''}`; };
async function all() {
  ALL ??= await api('/api/cards');
  if (!ALL.items.length) { ALL = null; throw new Error('이번 주 측정에서 쓸 수 있는 쪽지가 없어요. 다음 주에 다시 와 주세요.'); }
  return ALL;
}
async function choose(first) {
  if (!ALL) loading();
  try { await all(); } catch (e) { return failed(e, () => choose(first)); }
  enter('choose');
  const byKey = new Map(ALL.items.map((i) => [i.key, i])), known = (l) => (l || []).filter((k) => byKey.has(k));
  let sel = known(first).slice(0, ALL.max);
  if (!sel.length) sel = known(store.get('jb:items')).slice(0, ALL.max);
  if (!sel.length) sel = [...(ALL.presets[0]?.items ?? [ALL.items[0].key])];
  // 처음에는 서버가 그려 온 화면을 그대로 쓰고, 다시 올 때는 같은 함수(src/home.js)로 그린다.
  const ssr = $('.choose[data-ssr]');
  if (ssr) ssr.removeAttribute('data-ssr'); else app.innerHTML = homeBody(ALL, { icon });
  const paintSel = () => {
    const l = ALL.items.filter((i) => sel.includes(i.key));
    $$('.mags button').forEach((b) => b.setAttribute('aria-pressed', sel.includes(b.dataset.k)));
    $$('.chips button').forEach((b) => { const p = ALL.presets.find((x) => x.id === b.dataset.p); b.setAttribute('aria-pressed', p.items.length === sel.length && p.items.every((k) => sel.includes(k))); });
    $('#n').textContent = l.length ? `${l.length}개` : '';
    $('#lst').textContent = l.length ? names(l) : '살 것을 눌러 적어 주세요';
    $('#clear').hidden = !l.length;
    const now = ALL.presets.find((p) => p.items.length === sel.length && p.items.every((k) => sel.includes(k))); if (now?.head) $('#when').textContent = now.head;
    const go = $('#go'); go.disabled = !l.length; go.textContent = l.length ? '이대로 쪽지 붙이기' : '품목을 골라 주세요';
  };
  $$('.mags button').forEach((b) => { b.onclick = () => {
    const k = b.dataset.k;
    if (sel.includes(k)) sel = sel.filter((x) => x !== k);
    else if (sel.length >= ALL.max) { buzz(14); return toast(`${ALL.max}개까지 담을 수 있어요. 하나를 빼 주세요.`); }
    else sel.push(k);
    buzz(); paintSel();
    if (!still() && sel.includes(k)) $('svg', b).animate([{ transform: 'translateY(-14px) rotate(-7deg)' }, { transform: 'scale(1.08,.9)', offset: 0.55 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' });
  }; });
  $$('.chips button').forEach((b) => { b.onclick = () => { sel = [...ALL.presets.find((p) => p.id === b.dataset.p).items]; buzz(); paintSel(); $(`[data-k="${sel[0]}"]`).scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); }; });
  $('#clear').onclick = () => { sel = []; paintSel(); };
  $('#go').onclick = () => {
    const keys = ALL.items.filter((i) => sel.includes(i.key)).map((i) => i.key);
    history.pushState(null, '', `/?i=${keys.join()}`);
    openDoor(keys);
  };
  paintSel(); lastMemo();
  // 묶음 주소로 들어오면 담긴 품목이 아래에 있을 수 있어 그 자리까지 내려 둔다.
  if (first?.length) $(`[data-k="${sel[0]}"]`).closest('section').scrollIntoView();
}

// 지난번에 둘 다 남긴 메모. 그사이 새 측정이 나왔으면, 메모에 있던 것이 이번 주에도 추천에 있는지 알려 준다.
async function lastMemo() {
  const l = store.get('jb:last'), box = $('#last');
  if (!box || !l?.list?.length) return;
  const d = new Date(l.at), newer = ALL.week > l.week, few = l.list.slice(0, 2).map((c) => c.brand).join(', ');
  box.innerHTML = `<div class="found last">${mag(0)}<p>${d.getMonth() + 1}월 ${d.getDate()}일 메모: ${esc(few)}${l.list.length > 2 ? ` 외 ${l.list.length - 2}개` : ''}</p>
    <small id="lst2">${newer ? '그사이 새 측정이 나와 쪽지가 바뀌었어요.' : '이번 주 쪽지로 둘 다 남긴 것들이에요.'}</small><button class="txtbtn" id="open">메모 열기</button></div>`;
  $('#open').onclick = () => {
    if (l.id) { history.pushState(null, '', `/p/${l.id}`); return pairPage(l.id); }
    inside(soloView(l.solo, l.key), false);
  };
  if (!newer) return;
  try {
    const { now } = await api('/api/again', { list: l.list.map(({ key, slug }) => ({ key, slug })) });
    const t = againText(l.list, now); if (t && $('#lst2')) $('#lst2').textContent = t;
  } catch {}
}
const againText = (list, now) => {
  const known = list.filter((_, i) => now[i]), gone = list.filter((_, i) => now[i] && !now[i].n);
  if (!known.length) return '';
  return gone.length ? `새로 재 보니 ${gone.slice(0, 2).map((c) => c.brand).join(', ')}${gone.length > 2 ? ` 외 ${gone.length - 2}개` : ''}, 이번에는 추천에 없어요.` : `새로 재도 ${known.length}개 모두 추천에 있어요.`;
};

// ── 2. 내 문: 싫은 쪽지 떼기 ──────────────────────────
const S = { deck: null, items: [], byId: {}, z: 0, pass: {}, x: null, arm: false, pair: null, soloFirst: false, tries: 0 };

function setDeck(deck, pair = null) {
  const items = [];
  for (const c of deck.cards) { let it = items.find((i) => i.key === c.key); if (!it) items.push(it = { key: c.key, name: c.item, cards: [] }); it.cards.push({ ...c, v: it.cards.length, z: items.indexOf(it) }); }
  const draftKey = pair ? `jb:draft:${pair.id}` : `jb:draft:${items.map((i) => i.key).join()}:${deck.week}`;
  const d = store.get(draftKey) || {};
  const byId = Object.fromEntries(items.flatMap((i) => i.cards).map((c) => [c.id, c]));
  const known = (id) => byId[id] !== undefined;
  Object.assign(S, { deck, items, byId, pair, draftKey, arm: false, z: clamp(d.z || 0, 0, items.length - 1), pass: Object.fromEntries(Object.keys(d.pass || {}).filter(known).map((id) => [id, 1])), x: known(d.x) ? d.x : null });
}
const save = () => store.set(S.draftKey, { z: S.z, pass: S.pass, x: S.x });
const resetPicks = () => { store.del(S.draftKey); Object.assign(S, { z: 0, pass: {}, x: null, arm: false }); };
const kept = (z) => (z === undefined ? S.items.flatMap((i) => i.cards) : S.items[z].cards).filter((c) => !S.pass[c.id] && S.x !== c.id);
const overBy = (z) => kept(z).length - keepLimit(S.items[z].cards.length);
const myPicks = () => Object.fromEntries(Object.values(S.byId).map((c) => [c.id, S.x === c.id ? 'veto' : S.pass[c.id] ? 'pass' : 'like']));

const deckKeys = () => S.items.map((i) => i.key).join();
async function openDoor(keys) {
  if (!ALL) loading();
  try { await all(); } catch (e) { return failed(e, () => openDoor(keys)); }
  const items = ALL.items.filter((i) => keys.includes(i.key)).slice(0, ALL.max);
  if (!items.length) return choose();
  store.set('jb:items', items.map((i) => i.key));
  setDeck({ week: ALL.week, sample: ALL.sample, items, cards: ALL.cards.filter((c) => items.some((i) => i.key === c.key)) });
  pick();
}

function pick() {
  enter('pick');
  const { sample, week } = S.deck;
  app.innerHTML = `<section class="pick enamel ${sample ? 'has-sample' : ''}">${sampleNote(sample)}<div class="grip" aria-hidden="true"></div>
    <header class="head"><div class="toprow"><div id="where"></div><button class="token" id="token"></button></div><h1 id="t"></h1><p id="sub"></p></header>
    <div class="zones">${S.items.map((it, i) => `<div class="zone n${it.cards.length}" data-z="${i}">${i ? '<span class="seam"></span>' : ''}${it.cards.map((c) => `<div class="slot"><button class="ghost" data-g="${esc(c.id)}" hidden>다시 붙이기</button><button class="note k${c.v % 4}" data-c="${esc(c.id)}" style="--p:${PAPER[c.v % 4]};--r:${ROT[(c.v + i) % 4]}deg" aria-label="${esc(c.item)} 쪽지 ${c.v + 1}, 크게 읽기"><span class="paper"><span class="why">${masked(c.reason)}</span><small>AI ${c.aiTotal}곳 중 ${c.aiCount}곳 추천${c.t4 ? `<br>${c.fresh ? '지난 3주엔 없던 이름' : `4주 답 ${c.t4}개 중 ${c.m4}개`}` : ''}</small></span>${mag(c.v + i)}</button></div>`).join('')}</div>`).join('')}</div>
    <div class="bar"><button class="btn line sm" id="up">위 칸</button><button class="btn" id="next"></button></div>${src(week)}</section>`;
  $$('.note').forEach(wireNote);
  wireToken($('#token'));
  $('#up').onclick = () => { S.arm = false; if (S.z === 0) { history.replaceState(null, '', '/'); return choose(S.items.map((i) => i.key)); } S.z--; save(); pan(); };
  $$('.ghost').forEach((g) => { g.onclick = () => restick(g.dataset.g); });
  $('#next').onclick = next;
  pan(true);
  Object.keys(S.byId).forEach(paint);
  fit(); document.fonts?.ready.then(fit);
}
// 글이 쪽지에 들어갈 때까지 글씨를 줄인다. 그래도 넘치면 끝을 줄이고, 누르면 전부 보인다.
function fit() {
  if (scene !== 'pick') return;
  for (const p of $$('.why')) { let f = 1.4; p.classList.remove('cut'); do { p.style.setProperty('--f', f); f -= 0.07; } while (f > 0.78 && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)); if (p.scrollHeight > p.clientHeight + 1) { const lh = parseFloat(getComputedStyle(p).lineHeight); p.style.setProperty('--lines', Math.max(2, Math.floor(p.clientHeight / lh))); p.classList.add('cut'); } }
}
addEventListener('resize', () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 120); });

function pan(now) {
  const zs = $$('.zone');
  zs.forEach((z, i) => { if (now) z.style.transition = 'none'; z.style.transform = `translateY(calc(${(i - S.z) * 135}% - ${i < S.z ? 200 : 0}px))`; z.inert = i !== S.z; z.style.visibility = Math.abs(i - S.z) < 2 ? 'visible' : 'hidden'; });
  if (now) requestAnimationFrame(() => requestAnimationFrame(() => zs.forEach((z) => { z.style.transition = ''; })));
  $('#where').innerHTML = `<span class="step">${S.items.length > 1 ? `${S.items.length}칸 중 ${S.z + 1}번째 칸` : ''}</span>`;
  say(); fit();
  if (!now && !still()) $('.head').querySelectorAll('h1, p, #where').forEach((e) => e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 640 }));
}
function say() {
  const it = S.items[S.z], n = it.cards.length, lim = keepLimit(n), over = overBy(S.z), f = S.deck.items.find((i) => i.key === it.key)?.fact;
  $('#t').innerHTML = `${esc(it.name)}, <br>${n > lim ? `${NUM[lim]} 장만 남기고 떼어 주세요` : '싫으면 떼어 주세요'}`;
  const q = S.deck.items.find((i) => i.key === it.key)?.question, sa = $('.src a');
  if (sa && q) { sa.href = grQ(q); sa.textContent = `GenRank.com ${it.name} 질문`; } // 쪽지 숫자의 출처를 지금 칸의 질문 페이지로
  $('#sub').textContent = S.arm ? `거부권을 붙일 쪽지를 누르세요. 상대가 남겨도 빠져요.` : S.z && f?.t4 ? `4주 동안 AI가 이름 댄 ${f.all4}개 중 ${n}개예요.` : '쪽지를 끌어서 떼요. 누르면 크게 보여요.';
  const nx = $('#next');
  nx.classList.toggle('hold', over > 0);
  nx.textContent = over > 0 ? `${over}장 더 떼어 주세요` : S.z < S.items.length - 1 ? `아래 칸, ${S.items[S.z + 1].name}` : '다 골랐어요';
  $('#up').hidden = S.z === 0 && !!S.pair; $('#up').textContent = S.z === 0 ? '품목 바꾸기' : '위 칸';
  const tk = $('#token'), used = S.x !== null;
  tk.className = `token ${used ? 'used' : ''} ${S.arm ? 'arm' : ''}`;
  tk.innerHTML = used ? '거부권<br>씀' : '거부권<br>1장';
  tk.setAttribute('aria-pressed', S.arm); tk.disabled = used;
  tk.setAttribute('aria-label', used ? '거부권을 이미 썼어요' : '거부권 1장. 누른 뒤 쪽지를 고르면, 상대가 남겨도 빠져요');
}
function next() {
  if (overBy(S.z) > 0) {
    buzz(14);
    if (!still()) kept(S.z).forEach((c, i) => $(`[data-c="${c.id}"]`).animate([{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '-1.5deg' }, { rotate: '0deg' }], { duration: 340, delay: [0, 40, 95, 120][i] || 0 }));
    return;
  }
  S.arm = false;
  if (S.z < S.items.length - 1) { S.z++; save(); pan(); } else kitchen();
}
function paint(id) {
  const n = $(`[data-c="${id}"]`); if (!n) return;
  n.classList.toggle('off', !!S.pass[id]); n.classList.toggle('x', S.x === id); n.previousElementSibling.hidden = !S.pass[id];
}
function changed(id) { paint(id); say(); save(); }

// 종이는 공기를 받아 흔들리며 떨어지고, 자석은 바로 떨어진다. 놓을 때의 속도와 각도에서 이어진다.
function tear(id, o = { x: 0, y: 0, r: 0, vx: 0, vy: 0 }) {
  if (S.pass[id]) return;
  S.pass[id] = 1; if (S.x === id) S.x = null; buzz();
  const n = $(`[data-c="${id}"]`), r = n.parentElement.getBoundingClientRect(), g = n.cloneNode(true);
  changed(id); n.style.transform = ''; n.classList.remove('held');
  if (still()) return;
  g.removeAttribute('data-c'); g.classList.remove('off'); g.setAttribute('aria-hidden', 'true'); g.tabIndex = -1;
  Object.assign(g.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: 35, pointerEvents: 'none', transform: `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)` });
  app.append(g);
  const m = $('.mag', g), ph = o.vx >= 0 ? 1 : -1, t0 = performance.now();
  let x = o.x, y = o.y, vx = o.vx * 0.6, vy = Math.min(o.vy * 0.6, 900) - (o.vy > -200 ? 120 : 0), last = t0, my = 0, mv = -160, rot = o.r;
  const f = (t) => {
    const dt = Math.min(0.03, (t - last) / 1000), T = (t - t0) / 1000; last = t;
    vy += (1500 - vy * 1.7) * dt; vx += (-vx * 1.6 + Math.cos(T * 6) * 420 * ph) * dt; x += vx * dt; y += vy * dt; rot += (Math.sin(T * 6) * 26 * ph - rot) * dt * 5; mv += 2600 * dt; my += mv * dt;
    m.style.transform = `translateY(${Math.max(0, my - (y - o.y))}px) rotate(${T * 260}deg)`;
    g.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg) skewX(${Math.sin(T * 6 + 1) * 5}deg)`;
    if (r.top + y < innerHeight + 260 && g.isConnected) requestAnimationFrame(f); else g.remove();
  };
  requestAnimationFrame(f);
}
function restick(id) {
  delete S.pass[id];
  changed(id);
  const n = $(`[data-c="${id}"]`);
  if (!still()) n.animate([{ transform: 'translateY(60vh) rotate(24deg)' }, { transform: 'translateY(-8px) rotate(-2deg)', offset: 0.8 }, { transform: getComputedStyle(n).transform }], { duration: 460, easing: 'cubic-bezier(.23,1,.32,1)' });
}
function wireNote(n) {
  const id = n.dataset.c, base = () => parseFloat(getComputedStyle(n).getPropertyValue('--r'));
  let gx = 0, o, sp;
  drag(n, {
    start(e) { sp?.stop(); const r = n.getBoundingClientRect(); gx = (e.clientX - r.left) / r.width - 0.5; n.classList.add('held'); buzz(); },
    move(p) { o = { x: p.dx, y: p.dy, r: base() + clamp(p.dx * 0.06 - gx * p.dy * 0.09, -26, 26) }; n.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)`; },
    end(p) {
      const d = Math.hypot(p.dx, p.dy), v = Math.hypot(p.vx, p.vy), back = p.vx * p.dx + p.vy * p.dy < 0;
      if (!p.cancel && !back && (d > 86 || v > 650)) return tear(id, { ...o, vx: p.vx, vy: p.vy });
      const b = base();
      sp = spring({ from: 1, to: 0, k: 320, c: 20, on: (x) => { n.style.transform = `translate(${o.x * x}px,${o.y * x}px) rotate(${b + (o.r - b) * x}deg)`; }, done() { n.style.transform = ''; n.classList.remove('held'); } });
    },
  });
  n.onclick = () => { if (n._dragged) return; if (S.arm) return veto(id); read(id); };
}
// 거부권: 자석을 끌어다 쪽지에 붙이거나, 자석을 누르고 쪽지를 누른다.
function veto(id) { S.arm = false; const old = S.x; S.x = old === id ? null : id; delete S.pass[id]; if (old !== null) paint(old); buzz(20); changed(id); }
function wireToken(tk) {
  let sp;
  const under = (p) => { tk.style.pointerEvents = 'none'; const n = document.elementFromPoint(p.x, p.y)?.closest?.('.note'); tk.style.pointerEvents = ''; return n; };
  drag(tk, {
    start() { sp?.stop(); tk.classList.add('held'); buzz(); },
    move(p) { tk.style.transform = `translate(${p.dx}px,${p.dy}px) scale(1.12)`; const n = under(p); $$('.note.aim').forEach((e) => e !== n && e.classList.remove('aim')); n?.classList.add('aim'); },
    end(p) {
      $$('.note.aim').forEach((e) => e.classList.remove('aim'));
      const n = !p.cancel && under(p);
      const home = () => { tk.style.transform = ''; tk.classList.remove('held'); };
      if (n) { home(); return veto(n.dataset.c); }
      sp = spring({ from: 1, to: 0, k: 300, c: 22, on: (x) => { tk.style.transform = `translate(${p.dx * x}px,${p.dy * x}px)`; }, done: home });
    },
  });
  tk.onclick = () => { if (tk._dragged || S.x !== null) return; S.arm = !S.arm; say(); };
}

// 종이 한 장이 앞으로 나오는 창
function sheet(html, { from, label, onClose, paper = '#fff' }) {
  const back = document.activeElement, host = app.firstElementChild;
  const b = document.createElement('div');
  b.className = 'big';
  b.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${esc(label)}" style="--p:${paper}">${html}</div>`;
  app.append(b); host.inert = true;
  const k = $('.card', b), t = k.getBoundingClientRect(), r = from?.getBoundingClientRect();
  const start = r ? `translate(${r.left + r.width / 2 - t.left - t.width / 2}px,${r.top + r.height / 2 - t.top - t.height / 2}px) scale(${r.width / t.width},${r.height / t.height})` : 'translateY(70vh) rotate(5deg)';
  if (from) from.style.visibility = 'hidden';
  if (!still()) k.animate([{ transform: start }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' });
  let closing = false;
  const close = async (fn) => {
    if (closing) return; closing = true; removeEventListener('keydown', key);
    if (!still()) await k.animate([{ transform: 'none' }, { transform: start }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).finished;
    b.remove(); host.inert = false; if (from) from.style.visibility = '';
    fn?.(); onClose?.(); if (back?.isConnected) back.focus({ preventScroll: true });
  };
  const key = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', key);
  b.onclick = (e) => { if (e.target === b) close(); };
  return { el: k, close };
}
function read(id) {
  const c = S.byId[id], n = $(`[data-c="${id}"]`), used = S.x !== null && S.x !== id, mine = S.x === id;
  const { el, close } = sheet(`${mag(c.v + c.z)}<p>${masked(c.reason)}</p>
    <div class="meta">${esc(c.ai)}의 답이에요. AI ${c.aiTotal}곳 중 ${c.aiCount}곳이 추천했고, ${c.t4 ? (c.fresh ? '지난 3주에는 한 번도 안 나온 이름이에요. ' : `최근 4주로 보면 답 ${c.t4}개 중 ${c.m4}개예요. `) : ''}브랜드는 다 고른 뒤에 보여요. <a href="${grQ(c.questionSlug)}" target="_blank" rel="noopener">GenRank.com에서 이 질문 보기</a></div>
    <div class="r"><button class="btn" id="off">떼어 버리기</button><button class="btn k" id="keep">붙여 두기</button><button class="v" id="veto" ${used ? 'disabled' : ''}>${mine ? '거부권 거두기' : used ? '거부권은 이미 썼어요' : '거부권 1장 쓰기. 상대가 남겨도 빠져요'}</button></div>`, { from: n, label: `${c.item} 쪽지`, paper: PAPER[c.v % 4] });
  $('#keep', el).focus({ preventScroll: true });
  $('#keep', el).onclick = () => close();
  $('#off', el).onclick = () => close(() => tear(id));
  $('#veto', el).onclick = () => close(() => veto(id));
}

// ── 3. 부엌: 두 사람의 문 ─────────────────────────────
const minis = (cols) => cols.slice(0, 9).map((v, i) => `<i class="mn" style="left:${8 + (i % 3) * 29}%;top:${15 + Math.floor(i / 3) * 17}%;background:${PAPER[v % 4]};transform:rotate(${((i * 7) % 5) - 2}deg)"></i>`).join('');
const colors = (n) => Array.from({ length: n }, (_, i) => (i * 3 + 1) % 4);
let ang = 0;
function setDoor(a) {
  ang = a;
  const l = $('.door.l'), r = $('.door.r'); if (!l) return;
  l.style.transform = `translateZ(2px) rotateY(${-a}deg)`; r.style.transform = `translateZ(2px) rotateY(${a}deg)`;
  $('.in').style.filter = `brightness(${0.22 + Math.min(1, a / 55) * 0.78})`;
  $('.txt').style.opacity = 1 - clamp((a - 14) / 26, 0, 1);
}
function room({ t, p, left, right, l = [], r = [], col = '', week }) {
  const el = document.createElement('section');
  el.className = 'room';
  el.innerHTML = `<div class="txt" aria-live="polite"><h1 id="t">${esc(t)}</h1><p id="p">${esc(p)}</p></div>
    <div class="space"><div class="fr" id="fr"><div class="box"><div class="in"></div></div>
      <div class="door l"><div class="ft enamel"><b>${esc(left)}</b><span>${minis(l)}</span><span class="g"></span></div><div class="bk"><i></i><i></i><i></i></div></div>
      <div class="door r"><div class="ft enamel"><b>${esc(right)}</b><span id="ys">${minis(r)}</span><span class="g"></span></div><div class="bk"><i></i><i></i><i></i></div></div></div></div>
    <div class="bar" id="col">${col}</div>${src(week)}`;
  return el;
}
const text = (t, p) => { $('#t').textContent = t; $('#p').textContent = p; };

async function kitchen() {
  const old = $('.pick'), k = kept();
  enter('kitchen');
  const any = k.length > 0;
  const el = room({
    t: any ? `내 문에 ${k.length}장 남았어요` : '남긴 쪽지가 없어요', p: any ? (S.pair ? `보내면 ${plain(S.pair.you) ? S.pair.you : `${S.pair.you}님`}의 쪽지와 맞춰 봐요.` : '상대도 다 고르면 서로의 쪽지가 보여요.') : '한 장이라도 남겨야 상대와 맞춰 볼 수 있어요.',
    left: '나', right: S.pair ? S.pair.you : '상대', l: k.map((c) => c.v), week: S.deck.week,
    col: !any ? '<button class="btn main" id="re">다시 고르기</button>'
      : S.pair ? '<button class="btn main" id="send">이대로 보내기</button><button class="btn line" id="re">다시 고르기</button>'
        : S.soloFirst ? '<button class="btn main" id="solo">가상 상대와 혼자 해 보기</button><button class="btn line" id="send">상대에게 링크 보내기</button>'
          : '<button class="btn main" id="send">상대에게 링크 보내기</button><button class="btn line" id="solo">가상 상대와 혼자 해 보기</button>',
  });
  app.prepend(el); setDoor(0);
  // 카메라가 뒤로 물러난다: 화면을 채우던 문이 냉장고 왼쪽 문이 된다
  if (old && !still()) {
    const d = $('.door.l .ft').getBoundingClientRect(), end = `translate(${d.left}px,${d.top}px) scale(${d.width / innerWidth},${d.height / innerHeight})`;
    old.inert = true; old.style.transformOrigin = '0 0'; old.style.zIndex = 5;
    await old.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 1, offset: 0.86, easing: 'linear' }, { transform: end, opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.77,0,.175,1)', fill: 'forwards' }).finished;
  }
  old?.remove();
  const re = $('#re'), send = $('#send'), so = $('#solo');
  if (re) re.onclick = () => { S.z = 0; pick(); };
  if (so) so.onclick = solo;
  if (send) send.onclick = () => (S.pair ? submitPair() : nameSheet());
}

function soloView(r, key) {
  const view = { ...r, mode: 'solo', key, me: '나', you: '가상 상대', yours: r.result.likedB, checks: store.get(key) || {} };
  view.onCheck = async (id, on) => { if (on) view.checks[id] = 'a'; else delete view.checks[id]; store.set(key, view.checks); };
  return view;
}
async function solo() {
  $('#col').innerHTML = ''; text('가상 상대도 쪽지를 떼는 중', '품목마다 두 장까지, 같은 규칙으로 골라요.');
  try {
    const [r] = await Promise.all([api('/api/solo', { i: deckKeys(), w: S.deck.week, picks: myPicks(), n: S.tries }), wait(900)]);
    store.del(S.draftKey); // 다음에 열면 첫 칸부터 새로 시작한다
    if (scene === 'kitchen') ready(soloView(r, `jb:solo:${deckKeys()}:${r.week}:${S.tries}`));
  } catch (e) { failed(e, () => kitchen()); }
}

// 상대 문에도 쪽지가 붙고, 문을 당겨 열 수 있게 된다
async function ready(view) {
  const cs = view.result.matched, n = cs.length;
  $('.in').innerHTML = cs.slice(0, 9).map((c, i) => icon(c.icon || c.item, i)).join('');
  $('#ys').innerHTML = minis(colors(view.yours));
  if (!still()) $$('#ys .mn').forEach((m, i) => m.animate([{ transform: 'scale(1.7) rotate(12deg)', opacity: 0 }, { transform: getComputedStyle(m).transform, opacity: 1 }], { duration: 240, delay: [0, 90, 150, 260, 310, 430, 470, 560][i] ?? 600, fill: 'backwards', easing: 'cubic-bezier(.23,1,.32,1)' }));
  await wait(750);
  if (!$('#ys')) return;
  text('문을 당겨 열어 보세요', n ? `둘 다 남긴 ${n}개가 안에 있어요.` : '이번에는 겹친 쪽지가 없어요.');
  $('#col').innerHTML = '<button class="btn main" id="op">냉장고 열기</button>';
  let swung = false, hint;
  // 닫힌 문은 안으로 꺾이지 않는다. 안쪽으로 밀면 냉장고가 손가락 쪽으로 조금 밀렸다가 돌아온다
  const shut = (a) => setDoor(Math.max(0, a));
  const nudge = (x) => { $('#fr').style.transform = x ? `translateX(calc(-50% + ${x.toFixed(1)}px))` : ''; };
  const swing = (v) => {
    if (swung) return; swung = true; hint?.stop(); $('#col').innerHTML = ''; buzz(14);
    spring({ from: ang, to: 112, v: clamp(v, 140, 420), k: 52, c: 12.5, on: setDoor });
    if (!still()) $('.in').animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 420, delay: 180 });
    setTimeout(() => stepIn(view), still() ? 0 : 900);
  };
  $('#op').onclick = () => swing(0);
  const sp = $('.space');
  sp.style.touchAction = 'none';
  let a0 = 0, side = 1, grab = null, push = 0;
  drag(sp, {
    start(e) { if (grab !== null) return; grab = e.pointerId; hint?.stop(); a0 = ang; const r = $('#fr').getBoundingClientRect(); side = e.clientX < r.left + r.width / 2 ? -1 : 1; },
    move(p) {
      if (swung || p.id !== grab) return;
      const a = a0 + p.dx * side * 0.75;
      shut(a > 112 ? 112 + rubber(a - 112, 40) : a);
      push = a < 0 && !still() ? rubber(a, 14) * side : 0; nudge(push);
    },
    end(p) {
      if (p.id !== grab) return; grab = null;
      if (push) { spring({ from: push, to: 0, k: 320, c: 26, on: nudge }); push = 0; }
      if (swung) return;
      const v = p.vx * side * 0.75;
      if ((ang > 38 && v > -150) || (ang > 0 && v > 220)) swing(v); else hint = spring({ from: ang, to: 0, v: ang > 0 ? v : 0, k: 180, c: 22, on: shut });
    },
  });
  if (!still()) hint = spring({ from: 0, to: 0, v: 70, k: 120, c: 9, on: shut });
}
async function stepIn(view) {
  const el = $('.room');
  if (el && !still()) {
    const r = $('.in').getBoundingClientRect(), s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.05, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    el.style.transformOrigin = `${cx}px ${cy}px`;
    await el.animate([{ transform: 'none' }, { transform: `translate(${innerWidth / 2 - cx}px,${innerHeight / 2 - cy}px) scale(${s})` }], { duration: 620, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished;
  }
  if (view.mode === 'pair') store.set(`jb:open:${view.id}`, 1);
  inside(view, true);
}

// ── 4. 냉장고 안: 결과이자 장보기 메모 ────────────────
function inside(v, first) {
  enter('inside');
  const r = v.result, m = r.matched, looking = v.mode === 'view';
  if (m.length && !looking) store.set('jb:last', { at: Date.now(), week: v.week, id: v.mode === 'pair' ? v.id : null, key: v.key, solo: v.mode === 'solo' ? { week: v.week, sample: v.sample, items: v.items, names: v.names, result: r } : null, list: m.map((c) => ({ key: c.key, item: c.item, brand: brandName(c), slug: c.entitySlug })) });
  const mute = v.items.filter((i) => i.fact && i.fact.price <= 1 && m.some((c) => c.key === i.key));
  const whoA = v.names.a, whoB = v.names.b;
  const one = [...r.onlyA.map((c) => ({ ...c, who: `${plain(whoA) ? whoA : `${whoA}님`}만 남김` })), ...r.onlyB.map((c) => ({ ...c, who: `${plain(whoB) ? whoB : `${whoB}님`}만 남김` })), ...r.vetoed.map((c) => ({ ...c, who: c.by === 'both' ? '둘 다 거부권' : `${subj(c.by === 'a' ? whoA : whoB)} 거부권` }))];
  app.innerHTML = `<section class="inside"><div class="lamp" aria-hidden="true"></div><div class="w">${sampleNote(v.sample)}
    <p class="kick">${v.mode === 'solo' ? '내' : '우리'} 장보기 메모</p>
    <h1>${m.length ? `둘 다 남긴 ${m.length}개` : '냉장고가 비었어요'}</h1><p class="lead" id="cnt" role="status"></p>
    <ul class="shelves">${m.map((c, i) => `<li><button class="it" data-w="${esc(c.id)}" ${looking ? 'disabled' : ''}>${icon(c.icon || c.item, i, 'out')}${icon(c.icon || c.item, i, 'full')}</button><div class="rail"><span>${esc(c.item)}</span><b>${esc(brandName(c))}</b><small>AI ${c.aiTotal}곳 중 ${c.aiCount}곳 추천</small><span class="gr">GenRank.com <a href="${grQ(c.questionSlug)}" target="_blank" rel="noopener">질문</a> · <a href="${grE(c.entitySlug)}" target="_blank" rel="noopener">제품</a></span><em class="by"></em></div></li>`).join('')}</ul>
    ${mute.length ? `<p class="tip">${esc(mute.map((i) => i.item).join(', '))} 값은 매장에서 비교해 보세요. AI 답 ${mute[0].fact.a}개 중 금액을 말한 답이 ${mute.some((i) => i.fact.price) ? '하나 이하였어요' : '없었어요'}.</p>` : ''}
    ${one.length ? `<details ${m.length ? '' : 'open'}><summary>메모에 못 오른 쪽지 ${one.length}장<i></i></summary><ul>${one.map((c) => `<li><span>${esc(c.item)}, <a href="${grE(c.entitySlug)}" target="_blank" rel="noopener">${esc(brandName(c))}</a> <a class="q" href="${grQ(c.questionSlug)}" target="_blank" rel="noopener">GenRank.com 질문</a></span><span>${esc(c.who)}</span></li>`).join('')}</ul></details>` : ''}
    <p class="more">${m.length ? '<button class="txtbtn" id="copy">메모를 글로 복사</button>' : ''}${v.mode === 'solo' ? '<button class="txtbtn" id="again">진짜 상대와 해 보기</button>' : ''}</p>
    ${src(v.week)}</div>
    <div class="bar"><button class="btn line" id="re">${looking ? '우리도 해 보기' : '새로 고르기'}</button><button class="btn main" id="sh">${v.mode === 'pair' ? `${esc(to(v.you))} 결과 보내기` : '결과 보내기'}</button></div></section>`;
  const paintAll = () => {
    const d = m.filter((c) => v.checks[c.id]).length;
    $('#cnt').textContent = !m.length ? '한 명만 남긴 쪽지를 보고 이야기해 보세요.' : d === m.length ? '다 채웠어요. 장보기 끝!' : d ? `${d}개 채웠어요. ${m.length - d}개 남았어요.` : looking ? '아직 산 물건이 없어요.' : '마트에서 산 물건을 누르면 칸이 채워져요.';
    for (const b of $$('.it')) {
      const c = m.find((x) => x.id === b.dataset.w), by = v.checks[c.id];
      b.setAttribute('aria-pressed', !!by); b.setAttribute('aria-label', `${c.item} ${brandName(c)}, ${by ? '샀어요' : '아직 안 샀어요'}`);
      $('.by', b.parentElement).textContent = by && v.mode !== 'solo' ? `${subj(by === 'b' ? whoB : whoA)} 담음` : '';
    }
  };
  const fall = (b) => { if (still()) return; const f = $('.full', b); f.style.transformOrigin = '50% 100%'; f.animate([{ transform: 'translateY(-120px) rotate(-7deg)', opacity: 0 }, { transform: 'translateY(0) rotate(0)', opacity: 1, offset: 0.5, easing: 'ease-out' }, { transform: 'scale(1.09,.88)', offset: 0.64 }, { transform: 'scale(.97,1.04)', offset: 0.82 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.5,0,.9,.7)' }); };
  paintAll();
  let busy = 0;
  for (const b of $$('.it')) b.onclick = async () => {
    const id = b.dataset.w, was = v.checks[id], on = !was;
    if (on) { v.checks[id] = v.seat || 'a'; fall(b); } else delete v.checks[id];
    buzz(); paintAll(); busy++;
    try { await v.onCheck(id, on); } catch (e) { if (was) v.checks[id] = was; else delete v.checks[id]; paintAll(); toast(e.message); } finally { busy--; }
  };
  // 새로 고르기는 품목 화면부터, 진짜 상대와 해 보기는 같은 품목으로 첫 칸부터 다시 시작한다.
  $('#re').onclick = () => { S.tries++; Object.assign(S, { deck: null, pair: null, soloFirst: false }); history.pushState(null, '', '/'); choose(looking ? null : v.items.map((i) => i.key)); };
  if ($('#again')) $('#again').onclick = () => { S.tries++; S.soloFirst = false; resetPicks(); pick(); };
  $('#sh').onclick = () => share({ title: 'AI 장보기 매칭', text: memoText(v), url: v.mode === 'solo' ? location.origin : `${location.origin}/p/${v.id}` });
  if ($('#copy')) $('#copy').onclick = () => copy(`${memoText(v)}\n출처: GenRank.com (${v.week} 주 측정)`);
  if (first && !still()) $$('.rail').forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 60 + i * 45, fill: 'backwards' }));
  // 상대가 매장에서 담은 것이 몇 초 안에 내 화면에도 채워진다
  if (v.poll) every(async () => {
    if (busy) return;
    try {
      const n = await v.poll(); if (busy || scene !== 'inside') return;
      const fresh = Object.keys(n).filter((id) => !v.checks[id]);
      if (JSON.stringify(n) === JSON.stringify(v.checks)) return;
      v.checks = n; paintAll(); fresh.forEach((id) => { const b = $(`[data-w="${id}"]`); if (b) fall(b); });
    } catch {}
  }, 4000);
}
// GenRank 이름 끝의 구분용 괄호(예: "잘풀리는집 (화장지 브랜드)")는 화면에서 뺀다.
const brandName = (c) => String(c.brand).replace(/\s*\([^)]*브랜드\)$/, '');
const memoText = (v) => `장보기 메모, 둘 다 남긴 ${v.result.matched.length}개\n${v.result.matched.map((c) => `${v.checks[c.id] ? '[v]' : '[ ]'} ${c.item}: ${brandName(c)}`).join('\n')}`;

// ── 둘이 고르기 ───────────────────────────────────────
function nameSheet(join) {
  const { el, close } = sheet(`${mag(1)}<form id="nf"><label for="nm">${join ? '내 이름을 적어 주세요' : '상대에게 보일 내 이름'}</label><input id="nm" name="name" maxlength="12" autocomplete="nickname" enterkeyhint="done" placeholder="안 적어도 돼요">
    <div class="meta">${join ? '가입 없이 바로 골라요.' : '상대는 앱 설치나 가입 없이 링크로 바로 골라요.'}</div><div class="r one"><button class="btn k" id="go">${join ? '내 문 열기' : '초대 링크 만들기'}</button></div></form>`, { label: '이름 적기', paper: '#FFE36B' });
  el.classList.add('high');
  const nm = $('#nm', el); nm.value = store.get('jb:name') || ''; nm.focus({ preventScroll: true });
  $('#nf', el).onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#go', el), name = nm.value.trim(); store.set('jb:name', name);
    go.disabled = true; go.textContent = join ? '여는 중' : '링크 만드는 중';
    try {
      if (join) {
        const r = await api(`/api/pairs/${join}/join`, { name });
        store.set(`jb:${join}`, { token: r.token, seat: r.seat });
        return close(() => pairPage(join));
      }
      const r = await api('/api/pairs', { i: deckKeys(), w: S.deck.week, name });
      await api(`/api/pairs/${r.id}/picks`, { t: r.token, picks: myPicks() });
      store.set(`jb:${r.id}`, { token: r.token, seat: r.seat, kept: kept().map((c) => c.v) });
      store.del(S.draftKey);
      history.pushState(null, '', `/p/${r.id}`);
      close(() => pairPage(r.id));
    } catch (err) {
      go.disabled = false; go.textContent = '다시 시도'; toast(err.message);
      if (err.code === 'taken') close(() => pairPage(join));
    }
  };
}
async function submitPair() {
  const { id, token } = S.pair;
  $('#col').innerHTML = ''; text('쪽지를 보내는 중', '');
  try {
    await api(`/api/pairs/${id}/picks`, { t: token, picks: myPicks() });
    store.set(`jb:${id}`, { ...store.get(`jb:${id}`), kept: kept().map((c) => c.v) });
    store.del(S.draftKey);
    pairPage(id);
  } catch (e) { failed(e, submitAgain); }
}
const submitAgain = () => kitchen();

async function pairPage(id) {
  const mine = store.get(`jb:${id}`), q = mine ? `?t=${encodeURIComponent(mine.token)}` : '';
  const path = `/api/pairs/${encodeURIComponent(id)}`;
  if (scene !== 'kitchen') loading(); // 부엌에서 이어질 때는 빨간 화면으로 번쩍이지 않게 그대로 둔다
  let v;
  try { v = await api(path + q); } catch (e) { return failed(e, () => pairPage(id)); }
  const seat = v.seat, me = seat ? v.names[seat] : null, you = seat ? v.names[seat === 'a' ? 'b' : 'a'] : null;
  if (!seat && !v.joined) return invited(v);
  if (!seat && !v.result) return notice('두 사람이 고르고 있는 링크예요', '둘 다 고르면 이 링크에서 결과를 볼 수 있어요.', '<a class="btn k" href="/">우리도 해 보기</a>');
  const view = (n) => ({ ...n, mode: seat ? 'pair' : 'view', me, you, yours: n.result[seat === 'a' ? 'likedB' : 'likedA'],
    onCheck: async (cid, on) => { await api(`${path}/check`, { t: mine.token, cardId: cid, checked: on }); },
    poll: async () => (await api(path + q)).checks });
  if (!seat) return inside(view(v), false);
  if (!v.done[seat]) {
    try { setDeck(await api(`/api/cards?i=${encodeURIComponent(v.items.map((i) => i.key).join())}&w=${encodeURIComponent(v.week)}`), { id, token: mine.token, you }); } catch (e) { return failed(e, () => pairPage(id)); }
    return pick();
  }
  if (v.result && store.get(`jb:open:${id}`)) return inside(view(v), false);
  waiting(v, view, { path: path + q, mine, me, you });
}

function invited(v) {
  enter('kitchen');
  const a = v.names.a;
  app.replaceChildren(room({
    t: `${plain(a) ? '상대가' : `${a}님이`} 같이 고르재요`, p: `${names(v.items)}. 이유만 보고 고르면 둘 다 남긴 것만 메모에 올라가요.`,
    left: '나', right: plain(a) ? '상대' : a, r: colors(8), week: v.week, col: '<button class="btn main" id="join">내 문에서 고르기</button>',
  }));
  setDoor(0);
  $('#join').onclick = () => nameSheet(v.id);
}

function waiting(v, view, { path, mine, you }) {
  enter('kitchen');
  const link = `${location.origin}/p/${v.id}`, first = v.seat === 'a' && !v.joined;
  const el = room({
    t: v.result ? `${subj(you)} 다 골랐어요` : first ? '이제 링크를 보내세요' : `${subj(you)} 고르는 중`,
    p: v.result ? '' : first ? '상대가 다 고르면 오른쪽 문에 쪽지가 붙어요.' : '다 고르면 이 화면이 바뀌어요. 창을 닫아도 같은 링크로 다시 볼 수 있어요.',
    left: '나', right: you, l: mine.kept || colors(8), week: v.week,
    col: v.result ? '' : '<button class="btn main" id="share">초대 링크 보내기</button><button class="btn line" id="copy">링크 복사</button>',
  });
  app.replaceChildren(el); setDoor(0);
  if (v.result) return ready(view(v));
  const msg = `${names(v.items)} 같이 고르자. AI가 추천한 이유만 보고 싫은 쪽지를 떼면, 둘 다 남긴 것만 장보기 메모가 돼.`;
  $('#share').onclick = () => share({ title: 'AI 장보기 매칭', text: msg, url: link });
  $('#copy').onclick = () => copy(link);
  let joined = v.joined;
  every(async () => {
    try {
      const n = await api(path); if (scene !== 'kitchen') return;
      if (n.result) { enter('kitchen'); const name = n.names[n.seat === 'a' ? 'b' : 'a']; $('.door.r b').textContent = name; text(`${subj(name)} 다 골랐어요`, ''); $('#col').innerHTML = ''; ready({ ...view(n), you: name }); }
      else if (n.joined && !joined) { joined = true; const name = n.names[n.seat === 'a' ? 'b' : 'a']; $('.door.r b').textContent = name; text(`${subj(name)} 고르는 중`, '다 고르면 오른쪽 문에 쪽지가 붙어요.'); }
    } catch {}
  }, 4000);
}

async function share(d) {
  if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(`${d.text}\n${d.url}`);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('복사했어요. 대화창에 붙여 넣으세요.'); }
  catch { const { el } = sheet('<textarea readonly rows="7" id="ta"></textarea><div class="meta">길게 눌러 복사하세요.</div>', { label: '복사할 글' }); const ta = $('#ta', el); ta.value = t; ta.focus(); ta.select(); }
}

// ── 불러오는 중, 오류 ─────────────────────────────────
function loading() {
  enter('loading');
  app.innerHTML = `<section class="pick enamel load"><div class="grip" aria-hidden="true"></div><header class="head"><div class="toprow"></div><h1>쪽지를 붙이는 중</h1><p id="slow" role="status"></p></header><div class="zones"><div class="zone" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<div class="slot"><span class="blank" style="--p:${PAPER[i]};--r:${ROT[i]}deg"></span></div>`).join('')}</div></div></section>`;
  later(() => { const s = $('#slow'); if (s) s.textContent = '조금 오래 걸리고 있어요. 잠시만 기다려 주세요.'; }, 4000);
}
function notice(title, body, buttons) {
  enter('notice');
  app.innerHTML = `<section class="pick enamel only"><div class="card still" style="--p:#FFE36B" role="alert">${mag(0)}<p>${esc(title)}</p><div class="meta">${esc(body)}</div><div class="r one">${buttons}</div></div>${src()}</section>`;
}
function failed(err, retry) {
  console.error(err);
  notice(err.message, err.status === 404 ? '주소가 맞는지 보거나 처음부터 다시 골라 주세요.' : '고르던 쪽지는 이 기기에 그대로 있어요.', '<button class="btn k" id="retry">다시 시도</button><a class="btn" href="/">처음으로</a>');
  $('#retry').onclick = retry;
}

// ── 주소에 따라 장면 열기 ─────────────────────────────
function route() {
  const p = location.pathname, pair = p.match(/^\/p\/([a-z0-9]{10})\/?$/);
  if (pair) return pairPage(pair[1]);
  const q = new URLSearchParams(location.search), list = (k) => (q.get(k) || '').split(',').filter(Boolean);
  if (q.has('solo')) S.soloFirst = true;
  if (list('i').length) return openDoor(list('i'));
  // 품목 페이지에서 넘어오면 그 품목을 고르던 목록에 더한다. /s/{묶음}이면 그 묶음이 담긴 채로 연다.
  const m = p.match(/^\/s\/([a-z]+)\/?$/), preset = m && ALL?.presets.find((x) => x.id === m[1])?.items;
  choose(list('add').length ? [...list('add'), ...(store.get('jb:items') || [])] : preset);
}
try { ALL = JSON.parse($('#boot').textContent); } catch {}
addEventListener('popstate', () => { S.deck = null; S.pair = null; route(); });
route();
}
