{
// AI 장보기 매칭 화면. 프레임워크 없이 화면 하나씩 그린다. 서버 값은 모두 esc()를 거쳐 넣는다.
const $app = document.getElementById('app');
const GR = 'https://www.genrank.com/ko-kr';
const grQ = (s) => `${GR}/q/${encodeURIComponent(s)}`;
const grE = (s) => `${GR}/e/${encodeURIComponent(s)}`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
let timers = [];
const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
const every = (fn, ms) => { const t = setInterval(() => { if (!document.hidden) fn(); }, ms); timers.push(t); };
function clearTimers() { for (const t of timers) { clearTimeout(t); clearInterval(t); } timers = []; }

function render(html) { clearTimers(); $app.innerHTML = html; window.scrollTo(0, 0); }
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg; el.setAttribute('role', 'status');
  document.body.append(el); setTimeout(() => el.remove(), 2400);
}
const srcLine = (week) => `<p class="src">출처: <a href="${GR}" target="_blank" rel="noopener">GenRank.com</a>${week ? ` (${esc(week)} 주 측정, AI 6종의 실제 답변)` : ''}</p>`;
const sampleNote = (sample) => (sample ? '<p class="sample">지금은 화면을 보여 드리려고 만든 가짜 데이터예요. 브랜드와 숫자는 실제가 아닙니다.</p>' : '');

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

// 불러오는 동안: 카드 자리 그림, 4초가 넘으면 안내 한 줄
function loading(title) {
  render(`<section class="screen"><header class="top"><span class="logo">AI 장보기 매칭</span></header>
    <p class="note">${esc(title)}</p><div class="skel" aria-hidden="true"></div><p class="note" id="slow" hidden>조금 오래 걸리고 있어요. 잠시만 기다려 주세요.</p></section>`);
  later(() => { const s = document.getElementById('slow'); if (s) s.hidden = false; }, 4000);
}
function failed(err, retry, extra = '') {
  render(`<section class="screen"><header class="top"><span class="logo">AI 장보기 매칭</span></header>
    <div class="err" role="alert"><p><b>${esc(err.message)}</b></p>${extra}
    <button class="btn btn-main" id="retry">다시 시도</button><a class="btn btn-line" href="/">처음으로</a></div>${srcLine()}</section>`);
  document.getElementById('retry').onclick = retry;
}

// ── 첫 화면 ───────────────────────────────────────────
let meta = null; // { week, sample, situations }
let chosen = store.get('jb:s') || 'newlywed';

async function home() {
  if (!meta) {
    loading('상황을 불러오는 중이에요.');
    try { meta = await api('/api/situations'); } catch (e) { return failed(e, home); }
  }
  if (!meta.situations.length) return failed(new Error('이번 주 측정에서 쓸 수 있는 후보가 없어요. 다음 주에 다시 와 주세요.'), home);
  if (!meta.situations.some((s) => s.id === chosen)) chosen = meta.situations[0].id;
  const s = meta.situations.find((x) => x.id === chosen);
  const hero = s.items.slice(0, 4).map((it, i) => ({ it, ic: (s.icons || [])[i] || it }));
  const tags = ['<span class="tag">브랜드 ?</span>', '<span>둘 다 담음</span>', '<span class="tag">브랜드 ?</span>', '<span>한 명만</span>'];
  render(`<section class="screen home">
    <header class="top"><span class="logo">AI 장보기 매칭</span><span>${esc(meta.week)} 주 AI 답변</span></header>
    ${sampleNote(meta.sample)}
    <div class="hero" aria-hidden="true">${hero.map((h, i) => `<div class="tile">${icon(h.ic)}<span class="name"><b>${esc(h.it)}</b>${tags[i]}</span></div>`).join('')}</div>
    <h1>둘 다 담은 것만<br>장바구니로</h1>
    <p class="lead">AI가 추천한 이유만 보고 각자 담거나 빼요. 브랜드는 다 고른 뒤 공개.</p>
    <div class="grow"></div>
    <div class="stack">
      <div class="seg" role="group" aria-label="어떤 장보기인가요">${meta.situations.map((x) => `<button type="button" data-s="${esc(x.id)}" aria-pressed="${x.id === chosen}">${esc(x.label)}</button>`).join('')}</div>
      <p class="items">${s.items.map((it, i) => (s.qs?.[i] ? `<a href="/q/${encodeURIComponent(s.qs[i])}">${esc(it)}</a>` : esc(it))).join(' · ')}, 후보 ${s.count}장</p>
      <button class="btn btn-main" id="pair">${esc(s.label)} 둘이 고르기</button>
      <button class="btn btn-text" id="solo">혼자 해 보기 · 가상 상대와 맞춰 봐요</button>
    </div>
    ${srcLine(meta.week)}
  </section>`);
  for (const b of $app.querySelectorAll('.seg button')) b.onclick = () => { chosen = b.dataset.s; store.set('jb:s', chosen); history.replaceState(null, '', `/s/${chosen}`); home(); };
  document.getElementById('pair').onclick = () => nameSheet(s);
  document.getElementById('solo').onclick = () => solo(s.id);
}

function nameSheet(s) {
  render(`<section class="screen">
    <header class="top"><button class="undo" id="back">← 뒤로</button><span>${esc(s.label)}</span></header>
    <h1 class="display" style="font-size:32px">상대에게 보일<br>이름을 적어 주세요</h1>
    <p class="lead">내가 다 고르면 초대 링크가 나와요. 상대는 앱 설치나 가입 없이 링크로 바로 골라요.</p>
    <label class="field">내 이름 (안 적으면 '나')<input id="nm" maxlength="12" autocomplete="nickname" placeholder="예: 지민"></label>
    <div class="grow"></div>
    <button class="btn btn-main" id="go">내 카드 ${s.count}장 고르기</button>
  </section>`);
  document.getElementById('back').onclick = home;
  document.getElementById('go').onclick = async (ev) => {
    ev.target.disabled = true; ev.target.textContent = '링크 만드는 중…';
    try {
      const r = await api('/api/pairs', { s: s.id, name: document.getElementById('nm').value });
      store.set(`jb:${r.id}`, { token: r.token, seat: r.seat });
      history.pushState(null, '', `/p/${r.id}`);
      pairPage(r.id);
    } catch (e) {
      if (e.code === 'no_db') return failed(e, () => solo(s.id), '<p>혼자 해 보기는 지금도 끝까지 써 볼 수 있어요.</p>');
      failed(e, () => nameSheet(s));
    }
  };
}

// ── 카드 고르기 ────────────────────────────────────────
function pick(deck, onDone) {
  const { cards, situation } = deck;
  let i = 0, vetoUsed = false;
  const picks = {}, trail = [];
  const draw = () => {
    if (i >= cards.length) { document.onkeydown = null; return onDone(picks); }
    const c = cards[i];
    const html = esc(c.reason).replaceAll('○○', '<span class="mask" aria-label="가린 브랜드">○○</span>');
    render(`<section class="screen">
      <header class="top"><span class="logo" style="font-size:19px">${esc(situation.label)}</span>
        <span class="bar" role="img" aria-label="${cards.length}장 중 ${i + 1}번째">${cards.map((_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</span></header>
      <article class="card" id="card">
        <div class="pic">${icon(c.icon || c.item)}<span class="tag">${esc(c.item)}</span><span class="ai">${c.aiCount}<small>/${c.aiTotal} AI</small></span>
          <span class="stamp like" id="st-like">담기</span><span class="stamp pass" id="st-pass">빼기</span></div>
        <div class="body">
          <p class="reason">${html}</p>
          <p class="from">${esc(c.ai)}의 답변에서 · AI ${c.aiTotal}종 중 ${c.aiCount}종이 이 제품을 추천 · <a href="${grQ(c.questionSlug)}" target="_blank" rel="noopener">질문 보기</a></p>
          <div class="hidebrand"><span>브랜드</span><i aria-label="고른 뒤 공개"></i></div>
        </div>
      </article>
      <div class="row2"><button class="btn btn-line" id="no">빼기</button><button class="btn btn-main" id="yes">담기</button></div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <button class="undo" id="undo" ${trail.length ? '' : 'hidden'}>← 되돌리기</button>
        <button class="veto" id="veto" ${vetoUsed ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 18.4L18.4 5.6"/></svg>${vetoUsed ? '거부권 다 씀' : '거부권 1장 · 상대가 담아도 빼요'}</button>
      </div>
    </section>`);
    const card = document.getElementById('card');
    let busy = false;
    const decide = (v) => {
      if (busy) return;
      busy = true;
      if (v === 'veto') vetoUsed = true;
      picks[c.id] = v; trail.push(c.id); i++;
      card.style.transform = `translateX(${v === 'like' ? 120 : -120}%) rotate(${v === 'like' ? 12 : -12}deg)`; card.style.opacity = '0';
      later(draw, 180);
    };
    document.getElementById('yes').onclick = () => decide('like');
    document.getElementById('no').onclick = () => decide('pass');
    document.getElementById('veto').onclick = () => { if (!vetoUsed) decide('veto'); };
    document.getElementById('undo').onclick = () => { const id = trail.pop(); if (picks[id] === 'veto') vetoUsed = false; delete picks[id]; i--; draw(); };
    swipe(card, decide);
    document.onkeydown = (e) => { if (e.key === 'ArrowRight') decide('like'); if (e.key === 'ArrowLeft') decide('pass'); };
  };
  draw();
}

function swipe(card, decide) {
  let x0 = null, dx = 0;
  const sl = document.getElementById('st-like'), sp = document.getElementById('st-pass');
  card.onpointerdown = (e) => { if (e.target.closest('a')) return; x0 = e.clientX; dx = 0; card.classList.add('drag'); card.setPointerCapture(e.pointerId); };
  card.onpointermove = (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    sl.style.opacity = Math.max(0, Math.min(1, dx / 90)); sp.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  };
  const end = () => {
    if (x0 === null) return;
    x0 = null; card.classList.remove('drag');
    if (Math.abs(dx) > 90) decide(dx > 0 ? 'like' : 'pass');
    else { card.style.transform = ''; sl.style.opacity = 0; sp.style.opacity = 0; }
  };
  card.onpointerup = end; card.onpointercancel = end;
}

async function deckFor(sid, week) { return api(`/api/cards?s=${encodeURIComponent(sid)}${week ? `&w=${encodeURIComponent(week)}` : ''}`); }

// ── 혼자 체험 ──────────────────────────────────────────
async function solo(sid) {
  loading('후보 카드를 불러오는 중이에요.');
  let deck;
  try { deck = await deckFor(sid); } catch (e) { return failed(e, () => solo(sid)); }
  pick(deck, async (picks) => {
    loading('가상 상대도 고르는 중이에요.');
    try {
      const r = await api('/api/solo', { s: sid, w: deck.week, picks });
      const key = `jb:solo:${sid}`;
      const view = { ...r, mode: 'solo', checks: store.get(key) || {} };
      view.onCheck = (id, on) => { if (on) view.checks[id] = 'a'; else delete view.checks[id]; store.set(key, view.checks); };
      result(view);
    } catch (e) { failed(e, () => solo(sid)); }
  });
}

// ── 둘이 모드 ──────────────────────────────────────────
async function pairPage(id) {
  const mine = store.get(`jb:${id}`);
  loading('링크를 여는 중이에요.');
  let v;
  try { v = await api(`/api/pairs/${encodeURIComponent(id)}${mine ? `?t=${encodeURIComponent(mine.token)}` : ''}`); }
  catch (e) { return failed(e, () => pairPage(id)); }
  const seat = v.seat;
  if (!seat) {
    if (!v.joined) return inviteLanding(v);
    if (v.result) return result({ ...v, mode: 'view' });
    return render(`<section class="screen"><header class="top"><span class="logo">AI 장보기 매칭</span></header>
      <div class="empty"><b>이미 두 사람이 고르고 있는 링크예요.</b><span>두 사람이 다 고르면 이 링크에서 결과를 볼 수 있어요.</span></div>
      <a class="btn btn-main" href="/">우리도 새로 시작하기</a>${srcLine(v.week)}</section>`);
  }
  if (!v.done[seat]) {
    let deck;
    try { deck = await deckFor(v.situation.id, v.week); } catch (e) { return failed(e, () => pairPage(id)); }
    return pick(deck, async (picks) => {
      loading('고른 카드를 보내는 중이에요.');
      try { await api(`/api/pairs/${id}/picks`, { t: mine.token, picks }); pairPage(id); }
      catch (e) { failed(e, () => pairPage(id)); }
    });
  }
  if (!v.result) return waiting(v, mine);
  const view = { ...v, mode: 'pair' };
  view.onCheck = async (cid, on) => {
    try { const r = await api(`/api/pairs/${id}/check`, { t: mine.token, cardId: cid, checked: on }); view.checks = r.checks; }
    catch (e) { toast(e.message); }
  };
  result(view);
  every(async () => {
    try { const n = await api(`/api/pairs/${id}?t=${encodeURIComponent(mine.token)}`); if (JSON.stringify(n.checks) !== JSON.stringify(view.checks)) { view.checks = n.checks; (view.redraw || (() => {}))(); } } catch {}
  }, 5000);
}

function inviteLanding(v) {
  const a = v.names.a;
  render(`<section class="screen">
    <header class="top"><span class="logo">AI 장보기 매칭</span><span>${esc(v.week)} 주 AI 답변</span></header>
    ${sampleNote(v.sample)}
    <div class="invite">
      <span style="font-size:13px;font-weight:700;color:var(--muted)">${esc(v.situation.label)} · ${esc(v.situation.items.join(' · '))}</span>
      <h1 class="display">${esc(a)}님이 같이<br>장보기를 고르재요</h1>
      <p style="margin:0;font-size:15px">AI가 추천한 이유만 보고 담거나 빼세요. 브랜드는 가려져 있고, 둘 다 담은 것만 공유 장보기 메모가 돼요.</p>
      <p style="margin:0;font-size:13px;color:var(--muted)">${esc(a)}님은 이미 다 골랐어요. 무엇을 골랐는지는 끝나고 공개돼요.</p>
    </div>
    <label class="field">내 이름 (안 적으면 '상대')<input id="nm" maxlength="12" autocomplete="nickname" placeholder="예: 서준"></label>
    <div class="grow"></div>
    <button class="btn btn-main" id="join">나도 고르기</button>
    ${srcLine(v.week)}
  </section>`);
  document.getElementById('join').onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      const r = await api(`/api/pairs/${v.id}/join`, { name: document.getElementById('nm').value });
      store.set(`jb:${v.id}`, { token: r.token, seat: r.seat });
      pairPage(v.id);
    } catch (e) { failed(e, () => pairPage(v.id)); }
  };
}

function waiting(v, mine) {
  const link = `${location.origin}/p/${v.id}`;
  const other = v.seat === 'a' ? v.names.b : v.names.a;
  const first = v.seat === 'a' && !v.joined;
  render(`<section class="screen">
    <header class="top"><span class="logo">AI 장보기 매칭</span><span>${esc(v.situation.label)}</span></header>
    <div class="invite">
      <h1 class="display">${first ? '다 골랐어요.<br>이제 링크를 보내세요' : `${esc(other)}님이<br>고르는 중이에요`}</h1>
      <p style="margin:0;font-size:15px">${first ? '상대는 앱 설치나 가입 없이 이 링크로 바로 골라요. 둘 다 끝나면 겹친 것만 장보기 메모가 됩니다.' : '다 고르면 이 화면이 결과로 바뀌어요. 창을 닫아도 같은 링크로 다시 볼 수 있어요.'}</p>
      <div class="link"><span style="flex:1">${esc(link)}</span></div>
    </div>
    <div class="wait"><span class="dot" aria-hidden="true"></span>${v.joined ? `${esc(other)}님 차례를 기다리는 중` : '상대가 링크를 열기를 기다리는 중'}</div>
    <div class="grow"></div>
    <button class="btn btn-main" id="share">초대 링크 보내기</button>
    <button class="btn btn-text" id="copy">링크 복사</button>
    ${srcLine(v.week)}
  </section>`);
  const text = `${v.names.a}님이 ${v.situation.label} 장보기를 같이 고르재요. AI가 추천한 이유만 보고 담거나 빼면, 둘 다 담은 것만 장보기 메모가 돼요.`;
  document.getElementById('share').onclick = () => share({ title: 'AI 장보기 매칭', text, url: link });
  document.getElementById('copy').onclick = () => copy(link);
  every(async () => {
    try { const n = await api(`/api/pairs/${v.id}?t=${encodeURIComponent(mine.token)}`); if (n.result || n.joined !== v.joined) pairPage(v.id); } catch {}
  }, 5000);
}

// ── 결과와 장보기 메모 ─────────────────────────────────
function result(v) {
  const r = v.result, n = v.names, s = v.situation;
  const editable = v.mode !== 'view';
  const draw = () => {
    const total = r.matched.length;
    const tile = (c) => `<label class="tile ${v.checks[c.id] ? 'done' : ''}">
      ${editable ? `<input type="checkbox" data-id="${esc(c.id)}" ${v.checks[c.id] ? 'checked' : ''} aria-label="${esc(c.item)} ${esc(c.brand)} 샀어요">` : ''}
      ${icon(c.icon || c.item)}<span class="item">${esc(c.item)} · AI ${c.aiCount}/${c.aiTotal}</span><span class="brand">${esc(c.brand)}</span>
      <span class="links"><a href="${grE(c.entitySlug)}" target="_blank" rel="noopener">GenRank 제품</a><a href="${grQ(c.questionSlug)}" target="_blank" rel="noopener">AI 답변</a></span></label>`;
    const one = [...r.onlyA.map((c) => ({ ...c, who: n.a })), ...r.onlyB.map((c) => ({ ...c, who: n.b })), ...r.vetoed.map((c) => ({ ...c, who: `${c.by === 'a' ? n.a : c.by === 'b' ? n.b : '둘 다'} 거부권` }))];
    render(`<section class="screen">
      <header class="top"><span class="logo">AI 장보기 매칭</span><span>${esc(s.label)}</span></header>
      ${sampleNote(v.sample)}
      <div><p class="note">${esc(n.a)} ${r.likedA}장, ${esc(n.b)} ${r.likedB}장 담음</p>
      <h1 style="font-size:36px">${total ? `둘 다 담은 ${total}개,<br>이제 장보러 가요` : '이번엔 겹친 게<br>하나도 없어요'}</h1></div>
      ${total ? `<div class="grid">${r.matched.map(tile).join('')}</div>` : `<div class="empty"><b>둘의 취향이 꽤 다르네요.</b><span>아래에서 한 명만 담은 후보를 보고 이야기해 보거나, 다른 상황으로 다시 골라 보세요.</span></div>`}
      ${one.length ? `<details class="more"><summary>한 명만 담았거나 거부권으로 뺀 ${one.length}개</summary><ul>${one.map((c) => `<li><a href="${grE(c.entitySlug)}" target="_blank" rel="noopener">${esc(c.item)} · ${esc(c.brand)}</a><span>${esc(c.who)}</span></li>`).join('')}</ul></details>` : ''}
      <div class="grow"></div>
      <div class="row2">
        <button class="btn btn-line" id="send">${v.mode === 'solo' ? '결과 보내기' : `${esc(v.seat === 'b' ? n.a : n.b)}에게 보내기`}</button>
        <button class="btn btn-main" id="memo" ${total ? '' : 'disabled'}>장보기 메모 열기</button>
      </div>
      ${v.mode === 'solo' ? '<a class="btn btn-text" href="/">진짜 상대와 다시 해 보기</a>' : ''}
      ${srcLine(v.week)}
    </section>`);
    for (const cb of $app.querySelectorAll('input[data-id]')) cb.onchange = () => { v.onCheck(cb.dataset.id, cb.checked); if (cb.checked) v.checks[cb.dataset.id] = v.seat || 'a'; else delete v.checks[cb.dataset.id]; cb.closest('.tile').classList.toggle('done', cb.checked); };
    document.getElementById('send').onclick = () => sendResult(v);
    document.getElementById('memo').onclick = () => memo(v);
  };
  v.redraw = draw;
  draw();
}

function memo(v) {
  const r = v.result, n = v.names;
  const draw = () => {
    const rows = [...r.matched].sort((a, b) => !!v.checks[a.id] - !!v.checks[b.id]);
    const left = rows.filter((c) => !v.checks[c.id]).length;
    render(`<section class="screen">
      <header class="top"><button class="undo" id="back">← 결과로</button><span>${esc(v.situation.label)} 장보기 메모</span></header>
      <h1 style="font-size:34px">${left ? `${left}개 남았어요` : '다 샀어요'}</h1>
      <div class="memo">${rows.map((c) => `<label class="${v.checks[c.id] ? 'done' : ''}">
        <input type="checkbox" data-id="${esc(c.id)}" ${v.checks[c.id] ? 'checked' : ''} ${v.mode === 'view' ? 'disabled' : ''}>
        ${icon(c.icon || c.item)}<span class="t"><b>${esc(c.brand)}</b><span>${esc(c.item)} · ${esc(c.reason)}</span></span>
        <span class="who">${v.checks[c.id] ? `${esc(v.checks[c.id] === 'b' ? n.b : n.a)} 체크` : ''}</span></label>`).join('')}</div>
      <p class="note">${v.mode === 'pair' ? '체크하면 상대 화면에도 몇 초 안에 반영돼요.' : '체크한 내용은 이 기기에 저장돼요.'}</p>
      <div class="grow"></div>
      <button class="btn btn-line" id="copytext">메모를 글로 복사</button>
      ${srcLine(v.week)}
    </section>`);
    for (const cb of $app.querySelectorAll('input[data-id]')) cb.onchange = () => { if (cb.checked) v.checks[cb.dataset.id] = v.seat || 'a'; else delete v.checks[cb.dataset.id]; v.onCheck(cb.dataset.id, cb.checked); draw(); };
    document.getElementById('back').onclick = () => result(v);
    document.getElementById('copytext').onclick = () => copy(`${v.situation.label} 장보기 메모\n${r.matched.map((c) => `${v.checks[c.id] ? '[v]' : '[ ]'} ${c.item}: ${c.brand}`).join('\n')}\n출처: GenRank.com (${v.week} 주 측정)`);
  };
  v.redraw = draw;
  draw();
}

function sendResult(v) {
  const r = v.result;
  const text = `${v.situation.label}: 둘 다 담은 ${r.matched.length}개\n${r.matched.map((c) => `- ${c.item}: ${c.brand}`).join('\n')}`;
  const url = v.mode === 'solo' ? location.origin : `${location.origin}/p/${v.id}`;
  share({ title: 'AI 장보기 매칭 결과', text, url });
}
async function share(d) {
  if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(`${d.text}\n${d.url}`);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('복사했어요'); } catch { prompt('아래 내용을 복사하세요', t); }
}

// ── 주소에 따라 화면 열기 ──────────────────────────────
function route() {
  document.onkeydown = null;
  const m = location.pathname.match(/^\/p\/([a-z0-9]{10})\/?$/);
  if (m) return pairPage(m[1]);
  const s = location.pathname.match(/^\/s\/([a-z]+)\/?$/);
  if (s) { chosen = s[1]; store.set('jb:s', chosen); }
  if (s && new URLSearchParams(location.search).has('solo')) { history.replaceState(null, '', `/s/${chosen}`); return solo(chosen); }
  home();
}
window.addEventListener('popstate', route);
route();
}
