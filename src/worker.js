// 정적 화면(public/)은 Workers 자산이 바로 내주고, /api/*만 여기서 처리한다.
// 후보 데이터: 매주 예약 실행(scheduled)이 GenRank에서 받아 D1 datasets 표에 저장한다.
// D1에 아직 없으면 빌드 때 구운 대체 데이터(src/generated/candidates.json, 지금은 가짜)를 쓴다.
import bundled from './generated/candidates.json';
import { cleanPicks, match, virtualPicks } from './match.js';
import { buildDataset, VERSION } from './build.js';
import { BY_QUESTION, GROUPS, ITEM, ITEMS, MAX_ITEMS, PRESETS, spread } from './items.js';
import { gr } from './genrank.js';
import { cardFact, countFacts, FACTS_V, publicFact, summary, usable } from './facts.js';
import { homeBody } from './home.js';
import { icon } from './icons.js';
import { withMeta, homeMeta, presetMeta, itemPage, sitemap, homeLd } from './pages.js';

// 예전 모양(상황별 카드)으로 저장된 주도 읽는다. 질문 주소로 품목을 찾아 새 모양으로 바꾼다.
function modern(d) {
  if (!d.situations) return d;
  const n = {}, candidates = [];
  for (const { situation, item, icon, categoryKey, ...c } of d.candidates) {
    const it = BY_QUESTION.get(c.questionSlug);
    if (it) candidates.push({ ...c, key: it.key, id: `${it.key}-${(n[it.key] = (n[it.key] ?? 0) + 1)}` });
  }
  return { week: d.week, sample: d.sample, builtAt: d.builtAt, tried: Object.keys(n), candidates, skipped: d.skipped ?? [] };
}
// 카드가 두 장 이상 나온 품목만 고를 수 있다(한 장이면 고를 게 없다).
const wrap = (raw, source, facts) => {
  const data = modern(raw), byKey = new Map();
  for (const c of data.candidates) if (ITEM.has(c.key)) byKey.set(c.key, [...(byKey.get(c.key) ?? []), c]);
  for (const [k, v] of byKey) if (v.length < 2) byKey.delete(k);
  return { data, source, byKey, facts: facts ?? {}, items: ITEMS.filter((i) => byKey.has(i.key)) };
};
const BUNDLED = wrap(bundled, 'bundle');
const memo = { at: 0, latest: null, weeks: new Map() };

// need(고른 품목)가 기억해 둔 데이터에 없으면 다시 읽는다. 주중에 품목이 보태지기 때문이다.
async function getDataset(env, week, need) {
  if (!env.DB) return BUNDLED;
  const hit = week && memo.weeks.get(week);
  if (hit && !String(need ?? '').split(',').some((k) => ITEM.has(k) && !hit.byKey.has(k))) return hit;
  if (!week && memo.latest && Date.now() - memo.at < 5 * 60e3) return memo.latest;
  const read = () => (week
    ? env.DB.prepare('SELECT week, json FROM datasets WHERE week = ?').bind(week)
    : env.DB.prepare('SELECT week, json FROM datasets ORDER BY week DESC LIMIT 1')).first();
  // 배포 직후 첫 요청이 가끔 실패해서 한 번 더 읽는다. 그래도 안 되면 가짜 데이터로 때우지 않고 오류 화면을 보인다.
  const row = await read().catch(async (e) => { console.error('dataset', e); await ensureSchema(env.DB); return read(); });
  if (row) {
    const facts = await readMeta(env.DB, factsKey(row.week)).catch(() => null); // 센 숫자가 없어도 쪽지는 그대로 보인다
    const ds = wrap(JSON.parse(row.json), 'genrank', facts?.items);
    memo.weeks.set(row.week, ds);
    if (!week) { memo.latest = ds; memo.at = Date.now(); }
    return ds;
  }
  return week && bundled.week !== week ? getDataset(env) : BUNDLED;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (req.method === 'GET' || req.method === 'HEAD') {
        const page = await pages(req, env, url);
        if (page && url.pathname === '/') ctx.waitUntil(topUp(env));
        if (page) return page;
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      console.error(e);
      return json({ error: '잠깐 문제가 생겼어요. 다시 시도해 주세요.', code: 'server' }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refresh(env).then((r) => console.log('refresh', JSON.stringify(r))).catch((e) => console.error('refresh', e.message)));
  },
};

// 검색·공유용 주소. 앱 화면은 public/index.html 그대로이고 머리 태그만 바꾼다(src/pages.js).
async function pages(req, env, url) {
  const origin = url.origin;
  const image = `${origin}/og.png`;
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const html = (body, maxAge = 300) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${maxAge}` } });
  // 브라우저의 If-None-Match를 넘기면 바뀐 카드 대신 304가 갈 수 있어서 새 요청으로 받고, 검증값도 지운다.
  // seed: 처음 담아 둘 묶음. 주면 품목 고르기 화면을 서버에서 그려 보낸다(스크립트 없이도 읽힌다).
  const app = async (boot, seed) => {
    const r = await env.ASSETS.fetch(new Request(`${origin}/`));
    const h = new Headers(r.headers);
    h.delete('etag'); h.delete('last-modified'); h.set('cache-control', 'no-cache');
    const res = new Response(r.body, { status: r.status, headers: h });
    if (!boot) return res;
    // 첫 화면 카드를 HTML에 같이 실어, 불러오는 화면 없이 바로 쪽지가 보이게 한다(브랜드명은 넣지 않는다).
    const rw = new HTMLRewriter();
    if (seed && boot.items.length) rw.on('#app', { element(el) { el.setInnerContent(homeBody(boot, { icon, seed: seed.id, ssr: true }), { html: true }); } }).on('head', { element(el) { el.append(homeLd(boot, `${origin}${p}`), { html: true }); } });
    return rw.on('#boot', { element(el) { el.setInnerContent(JSON.stringify(boot).replace(/</g, '\\u003c'), { html: true }); } }).transform(res);
  };
  if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /p/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (p === '/sitemap.xml') return new Response(sitemap(await getDataset(env), origin), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  // 카드를 못 읽으면 앱이 /api/cards를 다시 불러 오류 화면과 [다시 시도]를 보인다.
  if (p === '/') return withMeta(await app(...await getDataset(env).then((ds) => [allCards(ds), !url.searchParams.has('i') && presets(ds)[0]]).catch(() => [null])), { ...homeMeta(), url: `${origin}/`, image });
  let m = p.match(/^\/s\/([a-z]+)$/);
  if (m) {
    const ds = await getDataset(env);
    const s = presets(ds).find((x) => x.id === m[1]);
    if (!s) return null;
    return withMeta(await app(allCards(ds), s), { ...presetMeta(s), url: `${origin}/s/${s.id}`, image });
  }
  m = p.match(/^\/q\/([^/]+)$/);
  if (m) {
    const ds = await getDataset(env);
    let slug = m[1];
    try { slug = decodeURIComponent(slug); } catch {}
    const page = itemPage(ds, slug, origin);
    if (!page) { const r = await app(); return new Response(r.body, { status: 404, headers: r.headers }); }
    return withMeta(html(page.html), { title: page.title, desc: page.desc, url: page.url, image: `${origin}/og/${page.key}.png`, alt: page.alt });
  }
  m = p.match(/^\/p\/([a-z0-9]{10})$/);
  if (m) {
    let title = '같이 고르자는 초대가 왔어요 · AI 장보기 매칭';
    let desc = 'AI가 추천한 이유만 보고 브랜드는 가린 채 각자 고르면, 둘 다 남긴 것만 장보기 메모가 됩니다.';
    try {
      if (env.DB) {
        await ensureSchema(env.DB);
        const row = await env.DB.prepare('SELECT situation, a_name FROM pairs WHERE id = ?').bind(m[1]).first();
        if (row) {
          title = `${row.a_name && row.a_name !== '나' ? `${row.a_name.slice(0, 12)}님이` : '상대가'} 장보기 같이 고르자고 해요`;
          desc = `${chosen(await getDataset(env), row.situation).map((i) => i.item).join(', ')}. AI가 추천한 이유만 보고 싫은 쪽지를 떼면, 둘 다 남긴 것만 장보기 메모가 돼요.`;
        }
      }
    } catch (e) { console.error('pair meta', e); }
    return withMeta(await app(), { title, desc, url: `${origin}${p}`, image, noindex: true });
  }
  return null;
}

// 고른 품목은 'ramen,water'처럼 key를 쉼표로 이어 주고받는다(묶음 id도 된다). 순서는 늘 품목표 순서다.
function chosen(ds, spec) {
  const keys = new Set((PRESETS.find((p) => p.id === spec)?.items ?? String(spec ?? '').split(',')).map((k) => k.trim()));
  return ds.items.filter((i) => keys.has(i.key)).slice(0, MAX_ITEMS);
}
function mustChoose(ds, spec) {
  const items = chosen(ds, spec);
  if (!items.length) throw new HttpError(400, 'no_items', '이번 주에 고를 수 있는 품목이 아니에요. 품목을 다시 골라 주세요.');
  return items;
}
const presets = (ds) => PRESETS.map((p) => ({ ...p, items: p.items.filter((k) => ds.byKey.has(k)) })).filter((p) => p.items.length);
const publicItem = (ds) => ({ key, item, icon, group, question }) => ({ key, item, icon, group, question, fact: publicFact(ds.facts[key]) });
const cardsOf = (ds, items) => items.flatMap((i) => ds.byKey.get(i.key));
const deckOf = (ds, items) => ({ week: ds.data.week, sample: !!ds.data.sample, items: items.map(publicItem(ds)), cards: cardsOf(ds, items).map((c) => publicCard(ds, c)) });
// 시연용 예시 페어(12월 27일 주 카드, 매운 라면·세탁세제). 지어낸 이름으로 개발에 쓴 AI가 브라우저에서 두 역할을 끝까지 진행했다. 토큰 없이 열면 결과와 장보기 메모를 보기만 한다.
const DEMO_PAIR = 'i54m4sm6uk';
const allCards = (ds) => {
  const d = deckOf(ds, ds.items);
  return { ...d, demo: ds.data.sample ? null : DEMO_PAIR, sum: summary(d.items.map((i) => ({ fact: i.fact, question: ds.byKey.get(i.key)[0].questionText }))), groups: GROUPS, presets: presets(ds), max: MAX_ITEMS };
};

// 매시 15분 예약 실행. 이번 주(일요일 시작) 카드가 다 있으면 GenRank를 부르지 않는다.
// 새 측정 주가 끝났으면 전 품목을 한 번에 받고, 이번 주에 아직 못 받은 품목이 있으면 그 품목만 받아 보탠다.
const NEXT_TRY = `next_try_v${VERSION}`; // 카드 만드는 방식을 바꾸면 기다리지 않고 바로 다시 받는다
async function refresh(env) {
  const key = env.GENRANK_API_KEY;
  if (!key || !env.DB) return { status: 'no_key' };
  const db = env.DB;
  await ensureSchema(db);
  const row = await db.prepare('SELECT week, json FROM datasets ORDER BY week DESC LIMIT 1').first();
  const cur = row ? modern(JSON.parse(row.json)) : null;
  const thisWeek = !!cur && cur.week >= lastSundayKST();
  if (cur && cur.v !== VERSION) cur.tried = []; // 카드 만드는 방식이 바뀌었으면 다시 받는다(그동안은 있던 카드를 그대로 쓴다)
  const missing = spread(ITEMS.filter((i) => !thisWeek || !cur.tried.includes(i.key)));
  const shown = new Set(cur?.candidates.map((c) => c.key));
  missing.sort((a, b) => shown.has(a.key) - shown.has(b.key)); // 아직 카드가 없는 품목부터
  if (!missing.length) return { status: 'fresh', week: cur.week };
  const now = Date.now(), nextTry = Number((await db.prepare('SELECT v FROM meta WHERE k = ?').bind(NEXT_TRY).first())?.v ?? 0);
  if (now < nextTry) return { status: 'throttled', week: cur?.week, missing: missing.length, nextTry: new Date(nextTry).toISOString() };
  await setMeta(db, NEXT_TRY, String(now + 6 * 3600e3));
  try {
    let week = cur?.week;
    if (!thisWeek) {
      const runs = await gr(key, '/runs', { scope: 'national', weeks: 2 });
      const done = (runs.runs ?? []).filter((r) => r.status === 'completed').map((r) => r.week_start).sort().pop();
      if (!done || (week && done <= week)) return { status: 'no_new', week };
      week = done;
    }
    // 한도가 모자라면 요청 전체가 거절되고 차감되지 않는다. 이번 주에 보태는 중이면 남은 만큼만 다시 받는다.
    const ask = (list) => gr(key, '/questions/results', { slugs: list.map((i) => i.question).join(',') });
    let asked = missing, res;
    try { res = await ask(asked); } catch (e) {
      if (e.code !== 'QUOTA_EXCEEDED' || !thisWeek || !(e.remaining > 0)) throw e;
      asked = missing.slice(0, e.remaining);
      res = await ask(asked);
    }
    const results = {};
    for (const r of res.results ?? []) if (r.week_start === week) results[r.question?.slug] = r;
    const add = buildDataset(results, { week });
    if (!thisWeek && add.candidates.length < 8) throw new Error(`카드가 ${add.candidates.length}장뿐이라 저장하지 않음 (${add.skipped.join('; ')})`);
    // 물어봤는데 결과가 없는 품목도 이번 주에는 다시 묻지 않는다.
    const tried = asked.map((i) => i.key);
    const n = (list, k) => list.filter((c) => c.key === k).length;
    const fresh = new Set(tried.filter((k) => n(add.candidates, k) >= Math.min(2, n(cur?.candidates ?? [], k)))); // 새로 만든 카드가 모자라면 있던 카드를 둔다
    const ds = thisWeek
      ? { ...cur, v: VERSION, builtAt: add.builtAt, tried: [...cur.tried, ...tried], candidates: [...cur.candidates.filter((c) => !fresh.has(c.key)), ...add.candidates.filter((c) => fresh.has(c.key))], skipped: [...cur.skipped, ...add.skipped] }
      : { ...add, tried };
    await db.prepare('INSERT OR REPLACE INTO datasets (week, built_at, json) VALUES (?, ?, ?)').bind(week, now, JSON.stringify(ds)).run();
    await saveFacts(db, week, results);
    await db.prepare('DELETE FROM datasets WHERE week NOT IN (SELECT week FROM datasets ORDER BY week DESC LIMIT 4)').run();
    const left = missing.length - asked.length;
    if (left) await setMeta(db, NEXT_TRY, String(nextMidnightKST()));
    const summary = { status: 'updated', week, at: new Date().toISOString(), added: add.tried, cards: ds.candidates.length, left, skipped: add.skipped, missing: res.missing ?? [] };
    await setMeta(db, 'last_result', JSON.stringify(summary));
    memo.at = 0; memo.latest = null; memo.weeks.delete(week);
    return summary;
  } catch (e) {
    if (e.code === 'QUOTA_EXCEEDED') await setMeta(db, NEXT_TRY, String(now + Math.min(e.retryAfter || 3600, 86400) * 1000));
    const summary = { status: 'error', at: new Date().toISOString(), error: String(e.message).slice(0, 300), code: e.code };
    await setMeta(db, 'last_result', JSON.stringify(summary));
    return summary;
  }
}
// 답변에서 센 숫자(src/facts.js)가 아직 없는 품목만 받아 보탠다. 카드를 새로 받는 주에는 refresh가 같은 응답으로 함께 센다.
const FACTS_TRY = `facts_try_v${FACTS_V}`;
const factsKey = (week) => `facts:${week}`;
const readMeta = async (db, k) => JSON.parse((await db.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first())?.v ?? 'null');
async function saveFacts(db, week, results) {
  const old = await readMeta(db, factsKey(week));
  const items = old?.v === FACTS_V ? old.items : {};
  for (const r of Object.values(results)) { const it = BY_QUESTION.get(r.question?.slug); if (it) items[it.key] = countFacts(r); }
  await setMeta(db, factsKey(week), JSON.stringify({ v: FACTS_V, week, items }));
  return items;
}
async function refreshFacts(env) {
  const key = env.GENRANK_API_KEY, db = env.DB;
  if (!key || !db) return { status: 'no_key' };
  await ensureSchema(db);
  const row = await db.prepare('SELECT week FROM datasets ORDER BY week DESC LIMIT 1').first();
  if (!row || row.week < lastSundayKST()) return { status: 'no_week' };
  const old = await readMeta(db, factsKey(row.week)), have = old?.v === FACTS_V ? old.items : {};
  const first = new Set(PRESETS.flatMap((p) => p.items));
  const missing = spread(ITEMS.filter((i) => !usable(have[i.key]))).sort((a, b) => first.has(b.key) - first.has(a.key)); // 묶음에 든 품목부터
  if (!missing.length) return { status: 'fresh', week: row.week };
  const now = Date.now(), nextTry = (await readMeta(db, FACTS_TRY)) ?? 0;
  if (now < nextTry) return { status: 'throttled', left: missing.length, nextTry: new Date(nextTry).toISOString() };
  await setMeta(db, FACTS_TRY, String(now + 3600e3));
  try {
    const ask = (list) => gr(key, '/questions/results', { slugs: list.map((i) => i.question).join(',') });
    let asked = missing, res;
    try { res = await ask(asked); } catch (e) {
      if (e.code !== 'QUOTA_EXCEEDED' || !(e.remaining > 0)) throw e;
      asked = asked.slice(0, e.remaining); res = await ask(asked);
    }
    const ok = (res.results ?? []).filter((r) => r.week_start === row.week);
    const items = await saveFacts(db, row.week, ok);
    const left = ITEMS.filter((i) => !usable(items[i.key])).length;
    await setMeta(db, FACTS_TRY, String(left ? now + 60e3 : 0));
    memo.at = 0; memo.latest = null; memo.weeks.delete(row.week);
    const done = { status: 'updated', got: ok.length, left };
    await setMeta(db, 'facts_last', JSON.stringify(done));
    return done;
  } catch (e) {
    await setMeta(db, FACTS_TRY, String(e.code === 'QUOTA_EXCEEDED' ? Math.min(nextMidnightKST(), now + (e.retryAfter || 3600) * 1000) : now + 3600e3));
    const bad = { status: 'error', error: String(e.message).slice(0, 200), code: e.code };
    await setMeta(db, 'facts_last', JSON.stringify(bad));
    return bad;
  }
}
// 이번 주에 못 받은 품목이 남아 있으면, 예약 실행을 기다리지 않고 첫 화면이 열릴 때 뒤에서 마저 받는다(1분에 한 번까지 확인하고, 실제로 부를지는 D1에 적힌 다음 시각이 정한다).
let topUpAt = 0;
async function topUp(env) {
  if (!env.GENRANK_API_KEY || Date.now() - topUpAt < 60e3) return;
  topUpAt = Date.now();
  await refresh(env).catch((e) => console.error('topUp', e.message));
  await refreshFacts(env).catch((e) => console.error('facts', e.message));
}
const nextMidnightKST = () => (Math.floor((Date.now() + 9 * 3600e3) / 86400e3) + 1) * 86400e3 - 9 * 3600e3 + 60e3;
const setMeta = (db, k, v) => db.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)').bind(k, v).run();
function lastSundayKST() {
  const d = new Date(Date.now() + 9 * 3600e3);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

async function api(req, env, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const m = req.method;

  if (m === 'GET' && parts[1] === 'status') {
    const ds = await getDataset(env);
    let last = null;
    try { if (env.DB) last = JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k = 'last_result'").first())?.v ?? 'null'); } catch {}
    return json({ week: ds.data.week, sample: !!ds.data.sample, source: ds.source, items: ds.items.map((i) => i.key), waiting: ITEMS.filter((i) => ds.data.v !== VERSION || !ds.data.tried?.includes(i.key)).map((i) => i.key), cards: ds.data.candidates.length, hasKey: !!env.GENRANK_API_KEY, last });
  }

  // 화면에 나오는 숫자의 바탕. 품목마다 센 값만 주고, 제품 이름은 넣지 않는다.
  if (m === 'GET' && parts[1] === 'facts') {
    const ds = await getDataset(env);
    const f = env.DB ? await readMeta(env.DB, factsKey(ds.data.week)) : null;
    return json({ week: ds.data.week, last: env.DB ? await readMeta(env.DB, 'facts_last') : null, items: Object.fromEntries(Object.entries(f?.items ?? {}).map(([k, { ents, ...x }]) => [k, { ...x, four: Object.values(ents) }])) });
  }

  // 예약 실행을 기다리지 않고 갱신해 볼 때 쓴다. 이번 주 데이터가 있거나 6시간 안에 확인했으면 GenRank를 부르지 않는다.
  if (m === 'POST' && parts[1] === 'refresh') return json(await refresh(env));

  // i가 없으면 고를 수 있는 품목 전부를 준다(첫 화면이 HTML에 실어 보내는 것과 같다).
  if (m === 'GET' && parts[1] === 'cards') {
    const spec = url.searchParams.get('i');
    const ds = await getDataset(env, url.searchParams.get('w') || undefined, spec);
    return json(spec ? deckOf(ds, mustChoose(ds, spec)) : allCards(ds), 200, 60);
  }

  // 지난 장보기 메모에 오른 제품이 이번 주에도 추천에 있는지. 이름은 이미 결과에서 본 사람이 보낸다.
  if (m === 'POST' && parts[1] === 'again') {
    const body = await readBody(req), ds = await getDataset(env);
    const list = (Array.isArray(body.list) ? body.list : []).slice(0, 40);
    return json({ week: ds.data.week, now: list.map(({ key, slug } = {}) => { const f = ds.facts[key]; return usable(f) ? { n: f.ents[slug]?.[0] ?? 0, a: f.a } : null; }) });
  }

  if (m === 'POST' && parts[1] === 'solo') {
    const body = await readBody(req);
    const ds = await getDataset(env, body.w || undefined, body.i);
    const items = mustChoose(ds, body.i);
    const cards = cardsOf(ds, items);
    const mine = cleanPicks(body.picks, cards.map((c) => c.id));
    const partner = virtualPicks(cards, `${items.map((i) => i.key)}:${Number(body.n) || 0}`);
    return json({ week: ds.data.week, sample: !!ds.data.sample, items: items.map(publicItem(ds)), names: { a: '나', b: '가상 상대' }, result: reveal(ds, match(cards, mine, partner)) });
  }

  if (parts[1] === 'pairs') {
    const db = env.DB;
    if (!db) throw new HttpError(503, 'no_db', '둘이 고르기는 준비 중이에요. 지금은 혼자 해 보기로 먼저 써 보세요.');
    await ensureSchema(db);
    if (m === 'POST' && parts.length === 2) {
      const body = await readBody(req);
      const ds = await getDataset(env, body.w || undefined, body.i); // 고른 카드와 같은 주로 만든다
      const items = mustChoose(ds, body.i);
      const id = randomId(10), token = randomId(24);
      await db.prepare('INSERT INTO pairs (id, situation, week, created_at, a_token, a_name) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, items.map((i) => i.key).join(), ds.data.week, Date.now(), token, name(body.name, '나')).run();
      return json({ id, token, seat: 'a' }, 201);
    }
    const id = parts[2];
    if (!id || !/^[a-z0-9]{10}$/.test(id)) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const row = await db.prepare('SELECT * FROM pairs WHERE id = ?').bind(id).first();
    if (!row) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const action = parts[3];
    const ds = await getDataset(env, row.week, row.situation);

    if (m === 'GET' && !action) return json(pairView(ds, row, seatOf(row, url.searchParams.get('t'))));

    const body = await readBody(req);
    if (m === 'POST' && action === 'join') {
      if (row.b_token) throw new HttpError(409, 'taken', '이미 두 사람이 모두 들어온 링크예요.');
      const token = randomId(24);
      const r = await db.prepare('UPDATE pairs SET b_token = ?, b_name = ? WHERE id = ? AND b_token IS NULL').bind(token, name(body.name, '상대'), id).run();
      if (!r.meta?.changes) throw new HttpError(409, 'taken', '이미 두 사람이 모두 들어온 링크예요.');
      return json({ id, token, seat: 'b' });
    }
    const seat = seatOf(row, body.t);
    if (!seat) throw new HttpError(403, 'forbidden', '이 링크에서 고를 수 있는 사람이 아니에요.');

    if (m === 'POST' && action === 'picks') {
      const cards = cardsOf(ds, chosen(ds, row.situation));
      const picks = cleanPicks(body.picks, cards.map((c) => c.id));
      if (!Object.keys(picks).length) throw new HttpError(400, 'empty', '고른 카드가 없어요.');
      await db.prepare(`UPDATE pairs SET ${seat}_picks = ? WHERE id = ?`).bind(JSON.stringify(picks), id).run();
      return json(pairView(ds, { ...row, [`${seat}_picks`]: JSON.stringify(picks) }, seat));
    }
    if (m === 'POST' && action === 'check') {
      const checks = parse(row.checks) ?? {};
      if (typeof body.cardId !== 'string') throw new HttpError(400, 'bad', '잘못된 요청이에요.');
      if (body.checked) checks[body.cardId] = seat; else delete checks[body.cardId];
      await db.prepare('UPDATE pairs SET checks = ? WHERE id = ?').bind(JSON.stringify(checks), id).run();
      return json({ checks });
    }
  }
  throw new HttpError(404, 'not_found', '없는 주소예요.');
}

// 원격 D1에 마이그레이션을 따로 돌리지 않아도 되게, Worker가 처음 한 번 테이블을 만든다.
// migrations/0001_init.sql과 같은 내용이다.
let schemaReady = null;
function ensureSchema(db) {
  // situation 칸에는 두 사람이 같이 고를 품목 목록을 넣는다(예: 'ramen,water').
  schemaReady ??= db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS pairs (
    id TEXT PRIMARY KEY, situation TEXT NOT NULL, week TEXT NOT NULL, created_at INTEGER NOT NULL,
    a_token TEXT NOT NULL, a_name TEXT NOT NULL DEFAULT '', a_picks TEXT,
    b_token TEXT, b_name TEXT NOT NULL DEFAULT '', b_picks TEXT, checks TEXT NOT NULL DEFAULT '{}')`),
    db.prepare('CREATE TABLE IF NOT EXISTS datasets (week TEXT PRIMARY KEY, built_at INTEGER NOT NULL, json TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
  ])
    .catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

function pairView(ds, row, seat) {
  const a = parse(row.a_picks), b = parse(row.b_picks);
  const view = {
    id: row.id, week: ds.data.week, sample: !!ds.data.sample, items: chosen(ds, row.situation).map(publicItem(ds)), seat,
    names: { a: row.a_name || '나', b: row.b_name || '상대' },
    joined: !!row.b_token, done: { a: !!a, b: !!b },
    checks: parse(row.checks) ?? {},
  };
  if (a && b) view.result = reveal(ds, match(cardsOf(ds, chosen(ds, row.situation)), a, b));
  return view;
}

// 결과에서만 브랜드명과 GenRank 링크 재료를 연다.
const revealCard = (ds) => (c) => ({ ...publicCard(ds, c), brand: c.brand, entitySlug: c.entitySlug, categoryKey: ITEM.get(c.key).category });
function reveal(ds, r) {
  const open = revealCard(ds);
  return { matched: r.matched.map(open), onlyA: r.onlyA.map(open), onlyB: r.onlyB.map(open), vetoed: r.vetoed.map((c) => ({ ...open(c), by: c.by })), likedA: r.likedA, likedB: r.likedB };
}
function publicCard(ds, c) {
  const i = ITEM.get(c.key);
  return { id: c.id, key: c.key, item: i.item, icon: i.icon, reason: c.reason, ai: c.ai, aiCount: c.aiCount, aiTotal: c.aiTotal, questionSlug: c.questionSlug, questionText: c.questionText, ...cardFact(ds.facts[c.key], c.entitySlug) };
}

function seatOf(row, t) {
  if (!t) return null;
  if (t === row.a_token) return 'a';
  if (row.b_token && t === row.b_token) return 'b';
  return null;
}
const name = (v, d) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 12) : d);
const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

async function readBody(req) {
  try { return (await req.json()) ?? {}; } catch { return {}; }
}
function randomId(n) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of bytes) s += a[b % a.length];
  return s;
}
function json(obj, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
  });
}
class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
