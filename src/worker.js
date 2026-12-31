// 정적 화면(public/)은 Workers 자산이 바로 내주고, /api/*만 여기서 처리한다.
// 후보 데이터: 매주 예약 실행(scheduled)이 GenRank에서 받아 D1 datasets 표에 저장한다.
// D1에 아직 없으면 빌드 때 구운 대체 데이터(src/generated/candidates.json, 지금은 가짜)를 쓴다.
import bundled from './generated/candidates.json';
import { cleanPicks, match, virtualPicks } from './match.js';
import { buildDataset } from './build.js';
import { QUESTION_SLUGS } from './situations.js';
import { gr } from './genrank.js';
import { withMeta, homeMeta, situationMeta, itemPage, sitemap } from './pages.js';

const wrap = (data, source) => ({
  data, source,
  situations: new Map(data.situations.map((s) => [s.id, s])),
  bySituation: new Map(data.situations.map((s) => [s.id, data.candidates.filter((c) => c.situation === s.id)])),
});
const BUNDLED = wrap(bundled, 'bundle');
const memo = { at: 0, latest: null, weeks: new Map() };

async function getDataset(env, week) {
  if (!env.DB) return BUNDLED;
  if (week && memo.weeks.has(week)) return memo.weeks.get(week);
  if (!week && memo.latest && Date.now() - memo.at < 5 * 60e3) return memo.latest;
  try {
    await ensureSchema(env.DB);
    const row = week
      ? await env.DB.prepare('SELECT week, json FROM datasets WHERE week = ?').bind(week).first()
      : await env.DB.prepare('SELECT week, json FROM datasets ORDER BY week DESC LIMIT 1').first();
    if (row) {
      const ds = wrap(JSON.parse(row.json), 'genrank');
      memo.weeks.set(row.week, ds);
      if (!week) { memo.latest = ds; memo.at = Date.now(); }
      return ds;
    }
  } catch (e) { console.error('dataset', e); }
  if (!week) { memo.latest = BUNDLED; memo.at = Date.now(); }
  return week ? (bundled.week === week ? BUNDLED : await getDataset(env)) : BUNDLED;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (req.method === 'GET' || req.method === 'HEAD') {
        const page = await pages(req, env, url);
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
  const app = async (boot) => {
    const r = await env.ASSETS.fetch(new Request(`${origin}/`));
    const h = new Headers(r.headers);
    h.delete('etag'); h.delete('last-modified'); h.set('cache-control', 'no-cache');
    const res = new Response(r.body, { status: r.status, headers: h });
    if (!boot) return res;
    // 첫 화면 카드를 HTML에 같이 실어, 불러오는 화면 없이 바로 쪽지가 보이게 한다(브랜드명은 넣지 않는다).
    return new HTMLRewriter().on('#boot', { element(el) { el.setInnerContent(JSON.stringify(boot).replace(/</g, '\\u003c'), { html: true }); } }).transform(res);
  };
  if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /p/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (p === '/sitemap.xml') return new Response(sitemap(await getDataset(env), origin), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  if (p === '/') return withMeta(await app(bootFor(await getDataset(env), 'weekly')), { ...homeMeta(), url: `${origin}/`, image });
  let m = p.match(/^\/s\/([a-z]+)$/);
  if (m) {
    const ds = await getDataset(env);
    const s = ds.situations.get(m[1]);
    if (!s) return null;
    return withMeta(await app(bootFor(ds, s.id)), { ...situationMeta(s, ds.bySituation.get(s.id).length), url: `${origin}/s/${s.id}`, image });
  }
  m = p.match(/^\/q\/([^/]+)$/);
  if (m) {
    const ds = await getDataset(env);
    let slug = m[1];
    try { slug = decodeURIComponent(slug); } catch {}
    const page = itemPage(ds, slug, origin);
    if (!page) { const r = await app(); return new Response(r.body, { status: 404, headers: r.headers }); }
    return withMeta(html(page.html), { title: page.title, desc: page.desc, url: page.url, image });
  }
  m = p.match(/^\/p\/([a-z0-9]{10})$/);
  if (m) {
    let title = '같이 고르자는 초대가 왔어요 · AI 장보기 매칭';
    let desc = 'AI가 추천한 이유만 보고 브랜드는 가린 채 각자 고르면, 둘 다 남긴 것만 장보기 메모가 됩니다.';
    try {
      if (env.DB) {
        await ensureSchema(env.DB);
        const row = await env.DB.prepare('SELECT situation, a_name, b_token FROM pairs WHERE id = ?').bind(m[1]).first();
        const s = row && (await getDataset(env)).situations.get(row.situation);
        if (row && s) {
          const who = row.a_name ? `${row.a_name.slice(0, 12)}님이` : '상대가';
          title = `${who} ${s.label} 같이 고르자고 해요`;
          desc = `${s.items.join(', ')}. AI가 추천한 이유만 보고 싫은 쪽지를 떼면, 둘 다 남긴 것만 장보기 메모가 돼요.`;
        }
      }
    } catch (e) { console.error('pair meta', e); }
    return withMeta(await app(), { title, desc, url: `${origin}${p}`, image, noindex: true });
  }
  return null;
}

const listSituations = (ds) => ds.data.situations.map((s) => ({ ...s, count: ds.bySituation.get(s.id).length })).filter((s) => s.count);
const deckOf = (ds, s) => ({ week: ds.data.week, sample: !!ds.data.sample, situation: s, cards: ds.bySituation.get(s.id).map(publicCard) });
function bootFor(ds, id) {
  const situations = listSituations(ds);
  const s = situations.find((x) => x.id === id) ?? situations[0];
  return s ? { situations, deck: deckOf(ds, ds.situations.get(s.id)) } : null;
}

// 매시 15분 예약 실행. 이번 주(일요일 시작) 데이터가 있으면 GenRank를 부르지 않는다.
// 없으면 /runs로 새 측정 주가 끝났는지 보고(6시간에 한 번까지), 끝났으면 질문 12개 결과를 한 번에 받는다.
async function refresh(env) {
  const key = env.GENRANK_API_KEY;
  if (!key || !env.DB) return { status: 'no_key' };
  const db = env.DB;
  await ensureSchema(db);
  const latest = (await db.prepare('SELECT week FROM datasets ORDER BY week DESC LIMIT 1').first())?.week ?? null;
  if (latest && latest >= lastSundayKST()) return { status: 'fresh', week: latest };
  const lastCheck = Number((await db.prepare("SELECT v FROM meta WHERE k = 'last_check'").first())?.v ?? 0);
  if (latest && Date.now() - lastCheck < 6 * 3600e3) return { status: 'throttled', week: latest };
  await setMeta(db, 'last_check', String(Date.now()));
  try {
    const runs = await gr(key, '/runs', { scope: 'national', weeks: 2 });
    const week = (runs.runs ?? []).filter((r) => r.status === 'completed').map((r) => r.week_start).sort().pop();
    if (!week || (latest && week <= latest)) return { status: 'no_new', week: latest };
    const res = await gr(key, '/questions/results', { slugs: QUESTION_SLUGS.join(',') });
    const results = {};
    for (const r of res.results ?? []) results[r.question?.slug] = r;
    const ds = buildDataset(results, { week: Object.values(results)[0]?.week_start ?? week });
    if (ds.candidates.length < 8) throw new Error(`후보가 ${ds.candidates.length}장뿐이라 저장하지 않음 (${ds.skipped.join('; ')})`);
    await db.prepare('INSERT OR REPLACE INTO datasets (week, built_at, json) VALUES (?, ?, ?)').bind(ds.week, Date.now(), JSON.stringify(ds)).run();
    await db.prepare('DELETE FROM datasets WHERE week NOT IN (SELECT week FROM datasets ORDER BY week DESC LIMIT 4)').run();
    const summary = { status: "updated", week: ds.week, at: new Date().toISOString(), cards: ds.candidates.length, skipped: ds.skipped, missing: res.missing ?? [] };
    await setMeta(db, 'last_result', JSON.stringify(summary));
    memo.at = 0; memo.latest = null;
    return summary;
  } catch (e) {
    const summary = { status: 'error', at: new Date().toISOString(), error: String(e.message).slice(0, 300), code: e.code };
    await setMeta(db, 'last_result', JSON.stringify(summary));
    return summary;
  }
}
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
    return json({ week: ds.data.week, sample: !!ds.data.sample, source: ds.source, cards: ds.data.candidates.length, hasKey: !!env.GENRANK_API_KEY, last });
  }

  // 예약 실행을 기다리지 않고 갱신해 볼 때 쓴다. 이번 주 데이터가 있거나 6시간 안에 확인했으면 GenRank를 부르지 않는다.
  if (m === 'POST' && parts[1] === 'refresh') return json(await refresh(env));

  if (m === 'GET' && parts[1] === 'situations') {
    const ds = await getDataset(env);
    return json({ week: ds.data.week, sample: !!ds.data.sample, situations: listSituations(ds) }, 200, 60);
  }

  if (m === 'GET' && parts[1] === 'cards') {
    const ds = await getDataset(env, url.searchParams.get('w') || undefined);
    const s = situation(ds, url.searchParams.get('s'));
    return json(deckOf(ds, s), 200, 60);
  }

  if (m === 'POST' && parts[1] === 'solo') {
    const body = await readBody(req);
    const ds = await getDataset(env, body.w || undefined);
    const s = situation(ds, body.s);
    const cards = ds.bySituation.get(s.id);
    const mine = cleanPicks(body.picks, cards.map((c) => c.id));
    const partner = virtualPicks(cards, `${s.id}:${Number(body.n) || 0}`);
    return json({ week: ds.data.week, sample: !!ds.data.sample, situation: s, names: { a: '나', b: '가상 상대' }, result: reveal(match(cards, mine, partner)) });
  }

  if (parts[1] === 'pairs') {
    const db = env.DB;
    if (!db) throw new HttpError(503, 'no_db', '둘이 고르기는 준비 중이에요. 지금은 혼자 해 보기로 먼저 써 보세요.');
    await ensureSchema(db);
    if (m === 'POST' && parts.length === 2) {
      const body = await readBody(req);
      const ds = await getDataset(env, body.w || undefined); // 고른 카드와 같은 주로 만든다
      const s = situation(ds, body.s);
      const id = randomId(10), token = randomId(24);
      await db.prepare('INSERT INTO pairs (id, situation, week, created_at, a_token, a_name) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, s.id, ds.data.week, Date.now(), token, name(body.name, '나')).run();
      return json({ id, token, seat: 'a' }, 201);
    }
    const id = parts[2];
    if (!id || !/^[a-z0-9]{10}$/.test(id)) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const row = await db.prepare('SELECT * FROM pairs WHERE id = ?').bind(id).first();
    if (!row) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const action = parts[3];
    const ds = await getDataset(env, row.week);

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
      const cards = ds.bySituation.get(row.situation) ?? [];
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
  const s = ds.situations.get(row.situation);
  const view = {
    id: row.id, week: ds.data.week, sample: !!ds.data.sample, situation: s, seat,
    names: { a: row.a_name || '나', b: row.b_name || '상대' },
    joined: !!row.b_token, done: { a: !!a, b: !!b },
    checks: parse(row.checks) ?? {},
  };
  if (a && b) view.result = reveal(match(ds.bySituation.get(row.situation) ?? [], a, b));
  return view;
}

// 결과에서만 브랜드명과 GenRank 링크 재료를 연다.
const revealCard = (c) => ({ ...publicCard(c), brand: c.brand, entitySlug: c.entitySlug, categoryKey: c.categoryKey });
function reveal(r) {
  return { matched: r.matched.map(revealCard), onlyA: r.onlyA.map(revealCard), onlyB: r.onlyB.map(revealCard), vetoed: r.vetoed.map((c) => ({ ...revealCard(c), by: c.by })), likedA: r.likedA, likedB: r.likedB };
}
function publicCard(c) {
  return { id: c.id, item: c.item, icon: c.icon, reason: c.reason, ai: c.ai, aiCount: c.aiCount, aiTotal: c.aiTotal, questionSlug: c.questionSlug, questionText: c.questionText };
}

function situation(ds, id) {
  const s = ds.situations.get(id);
  if (!s) throw new HttpError(400, 'bad_situation', '상황을 다시 골라 주세요.');
  if (!ds.bySituation.get(id)?.length) throw new HttpError(404, 'empty', '이번 주 측정에서는 이 상황의 후보가 없어요. 다른 상황을 골라 주세요.');
  return s;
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
