// 정적 화면(public/)은 Workers 자산이 바로 내주고, /api/*만 여기서 처리한다.
// GenRank는 여기서 부르지 않는다. 빌드 때 만든 후보 JSON(src/generated/candidates.json)만 쓴다.
import data from './generated/candidates.json';
import { cleanPicks, match, virtualPicks } from './match.js';

const SITUATIONS = new Map(data.situations.map((s) => [s.id, s]));
const BY_SITUATION = new Map(data.situations.map((s) => [s.id, data.candidates.filter((c) => c.situation === s.id)]));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      console.error(e);
      return json({ error: '잠깐 문제가 생겼어요. 다시 시도해 주세요.', code: 'server' }, 500);
    }
  },
};

async function api(req, env, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const m = req.method;

  if (m === 'GET' && parts[1] === 'situations') {
    const list = data.situations.map((s) => ({ ...s, count: BY_SITUATION.get(s.id).length })).filter((s) => s.count);
    return json({ week: data.week, sample: data.sample, situations: list }, 200, 300);
  }

  if (m === 'GET' && parts[1] === 'cards') {
    const s = situation(url.searchParams.get('s'));
    return json({ week: data.week, sample: data.sample, situation: s, cards: BY_SITUATION.get(s.id).map(publicCard) }, 200, 300);
  }

  if (m === 'POST' && parts[1] === 'solo') {
    const body = await readBody(req);
    const s = situation(body.s);
    const cards = BY_SITUATION.get(s.id);
    const mine = cleanPicks(body.picks, cards.map((c) => c.id));
    const partner = virtualPicks(cards, s.id);
    return json({ week: data.week, sample: data.sample, situation: s, names: { a: '나', b: '가상 상대' }, result: reveal(match(cards, mine, partner)) });
  }

  if (parts[1] === 'pairs') {
    const db = env.DB;
    if (!db) throw new HttpError(503, 'no_db', '둘이 고르기는 준비 중이에요. 지금은 혼자 해 보기로 먼저 써 보세요.');
    await ensureSchema(db);
    if (m === 'POST' && parts.length === 2) {
      const body = await readBody(req);
      const s = situation(body.s);
      const id = randomId(10), token = randomId(24);
      await db.prepare('INSERT INTO pairs (id, situation, week, created_at, a_token, a_name) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, s.id, data.week, Date.now(), token, name(body.name, '나')).run();
      return json({ id, token, seat: 'a' }, 201);
    }
    const id = parts[2];
    if (!id || !/^[a-z0-9]{10}$/.test(id)) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const row = await db.prepare('SELECT * FROM pairs WHERE id = ?').bind(id).first();
    if (!row) throw new HttpError(404, 'not_found', '없는 링크예요. 링크를 다시 확인해 주세요.');
    const action = parts[3];

    if (m === 'GET' && !action) return json(pairView(row, seatOf(row, url.searchParams.get('t'))));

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
      const cards = BY_SITUATION.get(row.situation) ?? [];
      const picks = cleanPicks(body.picks, cards.map((c) => c.id));
      if (!Object.keys(picks).length) throw new HttpError(400, 'empty', '고른 카드가 없어요.');
      await db.prepare(`UPDATE pairs SET ${seat}_picks = ? WHERE id = ?`).bind(JSON.stringify(picks), id).run();
      return json(pairView({ ...row, [`${seat}_picks`]: JSON.stringify(picks) }, seat));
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
  schemaReady ??= db.prepare(`CREATE TABLE IF NOT EXISTS pairs (
    id TEXT PRIMARY KEY, situation TEXT NOT NULL, week TEXT NOT NULL, created_at INTEGER NOT NULL,
    a_token TEXT NOT NULL, a_name TEXT NOT NULL DEFAULT '', a_picks TEXT,
    b_token TEXT, b_name TEXT NOT NULL DEFAULT '', b_picks TEXT, checks TEXT NOT NULL DEFAULT '{}')`).run()
    .catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

function pairView(row, seat) {
  const a = parse(row.a_picks), b = parse(row.b_picks);
  const s = SITUATIONS.get(row.situation);
  const view = {
    id: row.id, week: data.week, sample: data.sample, situation: s, seat,
    names: { a: row.a_name || '나', b: row.b_name || '상대' },
    joined: !!row.b_token, done: { a: !!a, b: !!b },
    checks: parse(row.checks) ?? {},
  };
  if (a && b) view.result = reveal(match(BY_SITUATION.get(row.situation) ?? [], a, b));
  return view;
}

// 결과에서만 브랜드명과 GenRank 링크 재료를 연다.
const revealCard = (c) => ({ ...publicCard(c), brand: c.brand, entitySlug: c.entitySlug, categoryKey: c.categoryKey });
function reveal(r) {
  return { matched: r.matched.map(revealCard), onlyA: r.onlyA.map(revealCard), onlyB: r.onlyB.map(revealCard), vetoed: r.vetoed.map((c) => ({ ...revealCard(c), by: c.by })), likedA: r.likedA, likedB: r.likedB };
}
function publicCard(c) {
  return { id: c.id, item: c.item, reason: c.reason, ai: c.ai, aiCount: c.aiCount, aiTotal: c.aiTotal, questionSlug: c.questionSlug, questionText: c.questionText };
}

function situation(id) {
  const s = SITUATIONS.get(id);
  if (!s) throw new HttpError(400, 'bad_situation', '상황을 다시 골라 주세요.');
  if (!BY_SITUATION.get(id)?.length) throw new HttpError(404, 'empty', '이번 주 측정에서는 이 상황의 후보가 없어요. 다른 상황을 골라 주세요.');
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
