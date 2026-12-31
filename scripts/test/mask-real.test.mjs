// 12/31 실제 응답에서 보인 모양을 본떠 만든 문장(원문 아님)으로 가리기 규칙을 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { maskReason } from '../../src/mask.js';

const names = ['LG 트롬 AI 워시콤보 25/21kg', 'LG 트롬 오브제컬렉션 워시콤보', '삼성 AI 세탁기 + 건조기 세트 (Bespoke AI 콤보)', 'Bespoke AI 콤보 25/20kg'];
const gen = new Set(['세탁기', '건조기', '일체형', '제품', '추천해', '세탁건조기']);

test('제품 라인 이름(트롬, 워시콤보, 오브제컬렉션)까지 가린다', () => {
  const t = '일체형을 찾으신다면 2026년형 LG 트롬 AI 오브제컬렉션 워시콤보 25/21kg를 우선 추천해요.';
  const r = maskReason(t, [names[0]], names, { generic: gen });
  assert.ok(r, 'null');
  assert.ok(!/LG|트롬|워시콤보|오브제/.test(r), r);
});

test('이름만 있는 줄과 모델 코드 줄은 버린다', () => {
  assert.equal(maskReason('삼성 BESPOKE AI 12인용 (DW80F71Y1UEWS)', ['삼성 BESPOKE AI 12인용 DW80F71Y1UEWS'], []), null);
  assert.equal(maskReason('크라운구스 (CROWN GOOSE)', ['크라운구스'], []), null);
});

test('콜론 뒤 설명만 쓰고 각주 번호를 지운다', () => {
  const t = '노브랜드 (이마트 PB) 특징: 대표적인 가성비 끝판왕 브랜드 중 하나입니다.[2] [5]';
  assert.equal(maskReason(t, ['노브랜드'], ['코멧']), '대표적인 가성비 끝판왕 브랜드 중 하나입니다.');
});

test('품목 낱말(세탁기·건조기)은 가리지 않는다', () => {
  const t = '삼성 비스포크 AI 콤보는 세탁기와 건조기를 한 대로 쓸 수 있어 편리해요.';
  const r = maskReason(t, [names[2]], names, { generic: gen });
  assert.ok(r && r.includes('세탁기') && r.includes('건조기') && !r.includes('삼성'), r);
});
