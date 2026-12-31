import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPicks, match, virtualPicks } from '../../src/match.js';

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
