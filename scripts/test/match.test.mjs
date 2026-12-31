import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPicks, keepLimit, match, virtualPicks } from '../../src/match.js';

const cards = ['c1', 'c2', 'c3', 'c4'].map((id) => ({ id, aiCount: 3, aiTotal: 6 }));
const ids = cards.map((c) => c.id);

test('둘 다 담은 것만 매칭, 거부권은 상대가 담아도 뺀다', () => {
  const a = { c1: 'like', c2: 'like', c3: 'veto', c4: 'pass' };
  const b = { c1: 'like', c2: 'pass', c3: 'like', c4: 'like' };
  const r = match(cards, a, b);
  assert.deepEqual(r.matched.map((c) => c.id), ['c1']);
  assert.deepEqual(r.onlyA.map((c) => c.id), ['c2']);
  assert.deepEqual(r.onlyB.map((c) => c.id), ['c4']);
  assert.deepEqual(r.vetoed.map((c) => [c.id, c.by]), [['c3', 'a']]);
});

test('거부권은 한 장만, 모르는 카드와 값은 버린다', () => {
  assert.deepEqual(cleanPicks({ c1: 'veto', c2: 'veto', zz: 'like', c3: 'love' }, ids), { c1: 'veto', c2: 'pass' });
});

test('가상 상대는 매번 같은 답을 낸다', () => {
  assert.deepEqual(virtualPicks(cards, 's'), virtualPicks(cards, 's'));
});

// 예전에는 주간 장보기에서 가상 상대가 한 장도 안 골라 늘 0개가 겹쳤다.
test('가상 상대는 품목마다 정해진 수만큼 남기고, 남긴 자리가 한쪽에 몰리지 않는다', () => {
  for (const s of ['newlywed', 'moving', 'weekly']) {
    const deck = Array.from({ length: 16 }, (_, i) => ({ id: `${s}-${i + 1}`, item: `품목${i >> 2}`, aiCount: 3, aiTotal: 6 }));
    const seen = new Set();
    for (let n = 0; n < 30; n++) {
      const p = virtualPicks(deck, `${s}:${n}`);
      for (let g = 0; g < 4; g++) assert.equal(deck.slice(g * 4, g * 4 + 4).filter((c) => p[c.id] === 'like').length, keepLimit(4));
      for (const [id, v] of Object.entries(p)) if (v === 'like') seen.add(id);
    }
    assert.equal(seen.size, 16);
  }
});

test('둘 다 품목마다 두 장씩 남기면 겹치는 게 거의 항상 있다', () => {
  const deck = Array.from({ length: 16 }, (_, i) => ({ id: `weekly-${i + 1}`, item: `품목${i >> 2}`, aiCount: 1 + (i % 4), aiTotal: 6 }));
  let zero = 0;
  for (let n = 0; n < 200; n++) if (!match(deck, virtualPicks(deck, `a${n}`), virtualPicks(deck, `b${n}`)).matched.length) zero++;
  assert.ok(zero <= 2, `겹침 0이 ${zero}번`);
});
