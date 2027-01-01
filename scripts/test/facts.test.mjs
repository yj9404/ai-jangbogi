import test from 'node:test';
import assert from 'node:assert/strict';
import { amounts, countFacts } from '../../src/facts.js';

test('숫자로 말한 금액만 센다. 예산·조건으로 쓴 금액과 원료는 빼고', () => {
  assert.deepEqual(amounts('정가 11,000원(100g), 할인하면 9,900원대예요.'), ['11,000원', '9,900원']);
  assert.deepEqual(amounts('판매처에서 11만 원대가 확인됩니다. 80~95만원대로 높은 편이에요.'), ['11만 원', '95만원']);
  assert.deepEqual(amounts('1만 2천원이면 살 수 있어요.'), ['1만 2천원']);
  assert.deepEqual(amounts('50만원 이하 매트리스, 가격이 20만 원 이하라면, 3만 원 이상 무료배송'), []);
  assert.deepEqual(amounts('9가지 원료, 100원료, 가성비가 좋아요, 5원칙'), []);
});
test('답 수, 금액을 말한 답 수, 제품 수, 4주 추천 횟수를 센다', () => {
  const f = countFacts({
    responses: [
      { model_id: 'a', status: 'ok', response_text: '가온은 3,000원이에요.', entities: [{ id: 1, slug: 'g' }, { id: 2, slug: 'n' }] },
      { model_id: 'b', status: 'ok', response_text: '가온 후기가 좋아요.', entities: [{ id: 1, slug: 'g' }] },
      { model_id: 'c', status: 'error', response_text: '' },
    ],
    cells_4w: { cells: [{ entity_id: 1, model_id: 'a', trials: 4, mentions: 4 }, { entity_id: 1, model_id: 'b', trials: 3, mentions: 2 }, { entity_id: 2, model_id: 'a', trials: 4, mentions: 1 }, { entity_id: 9, model_id: 'a', trials: 4, mentions: 2 }] },
  });
  assert.equal(f.a, 2); assert.equal(f.price, 1); assert.equal(f.review, 1); assert.equal(f.names, 2);
  assert.equal(f.t4, 7); assert.equal(f.all4, 3); assert.equal(f.once, 1);
  assert.deepEqual(f.ents, { g: [2, 6], n: [1, 1] });
});
