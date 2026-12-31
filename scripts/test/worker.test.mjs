// Worker를 가짜 D1(node:sqlite)과 가짜 GenRank로 돌려, 품목 고르기·둘이 고르기·주간 갱신이 이어지는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { registerHooks } from 'node:module';
import { ITEMS, PRESETS, ITEM } from '../../src/items.js';
import { ICONS } from '../../src/icons.js';

// Workers 번들러처럼 JSON을 속성 없이 불러온다. 대체 데이터 대신 빈 데이터를 쓴다.
registerHooks({ load(url, ctx, next) { return url.endsWith('candidates.json') ? { format: 'module', shortCircuit: true, source: 'export default { week: "2000-01-02", sample: true, tried: [], candidates: [], skipped: [] }' } : next(url, ctx); } });
const { default: worker } = await import('../../src/worker.js');

function d1() {
  const db = new DatabaseSync(':memory:');
  const st = (sql, args = []) => ({
    bind: (...a) => st(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => ({ meta: { changes: db.prepare(sql).run(...args).changes } }),
  });
  return { prepare: (sql) => st(sql), batch: async (l) => { for (const x of l) await x.run(); } };
}
const env = { DB: d1(), GENRANK_API_KEY: 'test' };
const call = async (path, body) => (await worker.fetch(new Request(`https://x.test${path}`, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }), env, {})).json();
const sunday = (() => { const d = new Date(Date.now() + 9 * 3600e3); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.toISOString().slice(0, 10); })();

const answer = (slug) => {
  const names = ['가온', '나래', '다솜', '라임'].map((n) => `${n}${slug.length}`);
  return {
    question: { slug, text: '추천해 줘' }, week_start: sunday, models: [],
    responses: ['m1', 'm2', 'm3'].map((model_id) => ({ model_id, status: 'ok', response_text: names.map((n, i) => `${n}: ${['값이 낮고 양이 넉넉해서 자주 사는 집에 맞습니다', '향이 약해서 예민한 사람도 쓰기 편한 편입니다', '가까운 마트에서 쉽게 살 수 있어 급할 때 좋습니다', '후기가 많고 다시 산다는 사람이 많은 편입니다'][i]}.`).join('\n'), entities: names.map((n, i) => ({ id: n, slug: n, name: n, rank: i + 1 })) })),
  };
};
let left = 0, asked = [];
globalThis.fetch = async (u) => {
  const url = new URL(u);
  if (url.pathname.endsWith('/runs')) { left--; return Response.json({ runs: [{ status: 'completed', week_start: sunday }] }); }
  const slugs = url.searchParams.get('slugs').split(',');
  if (slugs.length > left) return Response.json({ code: 'QUOTA_EXCEEDED' }, { status: 429, headers: { 'x-quota-remaining': String(left), 'retry-after': '3600' } });
  left -= slugs.length; asked.push(slugs);
  return Response.json({ results: slugs.map(answer), missing: [] });
};

test('품목표: key와 질문이 겹치지 않고, 그림과 묶음이 맞는다', () => {
  assert.equal(new Set(ITEMS.map((i) => i.key)).size, ITEMS.length);
  assert.equal(new Set(ITEMS.map((i) => i.question)).size, ITEMS.length);
  assert.deepEqual(ITEMS.filter((i) => !ICONS[i.icon]).map((i) => i.icon), []);
  assert.ok(PRESETS.every((p) => p.items.every((k) => ITEM.has(k))));
});

test('이번 주에 못 받은 품목만 남은 한도만큼 보태고, 다 받으면 더 부르지 않는다', async () => {
  // 예전 모양으로 저장된 이번 주: 라면 하나만 있다
  await call('/api/refresh', {}).catch(() => {}); // 표 만들기(한도 0이라 받지 못함)
  const old = answer('food-instant-best-spicy-ramen').responses[0].entities.map((e, i) => ({ id: `weekly-${i + 1}`, situation: 'weekly', item: '매운 라면', icon: '라면', reason: `이유 ${i}`, ai: 'A', aiCount: 1, aiTotal: 3, brand: e.name, entitySlug: e.slug, questionSlug: 'food-instant-best-spicy-ramen', questionText: '', categoryKey: 'c' }));
  await env.DB.prepare('INSERT OR REPLACE INTO datasets (week, built_at, json) VALUES (?, ?, ?)').bind(sunday, 0, JSON.stringify({ week: sunday, situations: [{ id: 'weekly' }], candidates: old })).run();
  const again = () => env.DB.prepare("DELETE FROM meta WHERE k LIKE 'next_try%'").run();
  await again(); left = 10;
  const a = await call('/api/refresh', {});
  assert.equal(a.status, 'updated'); assert.equal(a.added.length, 10); assert.equal(a.left, ITEMS.length - 10);
  assert.equal((await call('/api/cards')).items.length, 11); // 새 방식으로 못 받은 라면은 있던 카드를 그대로 쓴다
  assert.equal((await call('/api/refresh', {})).status, 'throttled');
  await again(); left = 90;
  const b = await call('/api/refresh', {});
  assert.equal(b.left, 0); assert.equal(left, 90 - (ITEMS.length - 10));
  assert.equal((await call('/api/refresh', {})).status, 'fresh');
  assert.equal(new Set(asked.flat()).size, ITEMS.length);
});

test('고른 품목으로 둘이 같은 쪽지를 받고, 결과 전에는 브랜드가 나가지 않는다', async () => {
  const all = await call('/api/cards');
  assert.equal(all.items.length, ITEMS.length);
  assert.ok(all.cards.every((c) => !('brand' in c) && !('entitySlug' in c)));
  const p = await call('/api/pairs', { i: 'tissue,ramen,없는것', name: '민지' });
  const deck = await call(`/api/cards?i=ramen,tissue`);
  assert.deepEqual(deck.items.map((i) => i.key), ['ramen', 'tissue']);
  const picks = Object.fromEntries(deck.cards.map((c, i) => [c.id, i % 2 ? 'pass' : 'like']));
  await call(`/api/pairs/${p.id}/picks`, { t: p.token, picks });
  const wait = await call(`/api/pairs/${p.id}`);
  assert.deepEqual(wait.items.map((i) => i.key), ['ramen', 'tissue']); assert.equal(wait.result, undefined);
  const b = await call(`/api/pairs/${p.id}/join`, { name: '지훈' });
  const done = await call(`/api/pairs/${p.id}/picks`, { t: b.token, picks });
  assert.equal(done.result.matched.length, 4);
  assert.ok(done.result.matched.every((c) => c.brand && c.entitySlug && c.categoryKey));
  assert.equal((await call('/api/solo', { i: 'ramen,water', picks: {} })).items.length, 2);
  assert.equal((await call('/api/pairs', { i: '없는것' })).code, 'no_items');
});
