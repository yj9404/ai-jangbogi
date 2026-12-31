import test from 'node:test';
import assert from 'node:assert/strict';
import { maskReason, sentences, MASK } from '../../src/mask.js';

const answer = `신혼집 냉장고로는 아래를 추천해요.

1. **가람전자 비스포크9**: 문을 색깔별로 고를 수 있어 주방 분위기에 맞추기 좋고, 소음이 적은 편입니다.
2. **누리가전**: 용량 대비 가격이 합리적이에요.
3. **소담일렉** - 냉동실이 넓어 장을 한 번에 몰아 보는 집에 적합합니다. 가람전자보다 저렴합니다.

예산과 공간을 먼저 정해 보세요.`;

test('목록 머리의 브랜드명을 떼고 이유만 남긴다', () => {
  const r = maskReason(answer, ['가람전자'], ['누리가전', '소담일렉']);
  assert.ok(!r.includes('가람전자'));
  assert.match(r, /소음이 적은/);
});

test('다른 브랜드가 섞인 문장도 다른 이름까지 가린다', () => {
  const r = maskReason(answer, ['소담일렉'], ['가람전자', '누리가전']);
  assert.ok(!/가람전자|소담일렉/.test(r));
  assert.match(r, /냉동실이 넓어/);
});

test('짧은 이유는 그대로 두되 브랜드명은 남지 않는다', () => {
  const r = maskReason(answer, ['누리가전', 'NURI'], ['가람전자']);
  assert.ok(r === null || !r.includes('누리가전'));
});

test('언급이 없으면 null', () => {
  assert.equal(maskReason(answer, ['없는브랜드']), null);
});

test('영문 표기도 대소문자 상관없이 가린다', () => {
  const r = maskReason('Garam 제품은 AS 센터가 많아서 고장 나도 마음이 편해요.', ['가람전자', 'garam']);
  assert.equal(r, `${MASK} 제품은 AS 센터가 많아서 고장 나도 마음이 편해요.`);
});

test('문장 나누기는 마크다운을 걷어 낸다', () => {
  assert.deepEqual(sentences('- **a** 좋아요. 정말요!\n2) b'), ['a 좋아요.', '정말요!', 'b']);
});

test('제품명 entity의 브랜드 첫 낱말도 가린다', () => {
  const t = '캐리어는 설치비 포함 가격이 낮아서 원룸에 달기 좋다는 평이 많습니다.';
  const r = maskReason(t, ['캐리어 인버터 벽걸이'], ['LG 휘센']);
  assert.ok(r && !r.includes('캐리어'), r);
});

test('표 한 줄이나 이름만 남는 문장은 버린다', () => {
  assert.equal(maskReason('| 1순위 | 가람전자 X1 | 약 66만 원 |', ['가람전자 X1']), null);
  assert.equal(maskReason('4인 가족용 바스켓형: 가람전자 X1', ['가람전자 X1']), null);
});
