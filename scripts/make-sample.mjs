// 키 없이 화면을 개발하려고 만드는 가짜 GenRank 응답(data-cache/). 실제 배포에는 쓰지 않는다.
// 브랜드는 모두 지어낸 이름이다. 실제 브랜드를 쓰면 GenRank의 측정 결과처럼 보일 수 있어서다.
import path from 'node:path';
import { ROOT, writeJson } from './lib/util.mjs';
import { ITEMS } from '../src/items.js';

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const week = '2026-12-20';
const models = [
  ['claude-haiku-5.5', 'Claude'], ['gpt-6-luna', 'ChatGPT'], ['gemini-3.5-flash-lite', 'Gemini'],
  ['naver-ai-overview', '네이버 AI 브리핑'], ['google-ai-overview', '구글 AI 개요'], ['naver-ai-mode', '네이버 AI 모드'],
];

// 품목별 가짜 브랜드와 AI가 말할 법한 이유들
const BRANDS = {
  식기세척기: [['가람전자', '12인용인데 폭이 좁아 싱크대 하부장에 들어갑니다.'], ['누리가전', '불림 코스가 있어 애벌 설거지를 안 해도 된다는 후기가 많아요.'], ['한빛테크', '소음이 적어서 밤에 돌려도 거슬리지 않아요.']],
  세탁건조기: [['가람전자', '건조기와 위아래로 쌓기 쉬운 크기라 좁은 다용도실에 들어갑니다.'], ['물결', '통세척 알림이 있어 관리가 귀찮은 사람에게 편합니다.'], ['한빛테크', '탈수할 때 진동이 적어서 아파트 저층 소음 걱정이 덜해요.']],
  '퀸 매트리스': [['포근잠', '100일 안에 반품할 수 있어 둘이 누워 보고 결정하기 좋습니다.'], ['단잠공방', '한쪽이 뒤척여도 옆 사람에게 덜 전해지는 독립 스프링이에요.'], ['숲베드', '라텍스라 더위를 많이 타는 사람에게 시원하다는 후기가 많습니다.'], ['모아슬립', '퀸 사이즈 가격이 다른 곳 싱글 정도라 가성비로 자주 꼽혀요.']],
  '호텔식 침구': [['포근잠', '촘촘한 면이라 오래 빨아도 보풀이 적다는 평이 많아요.'], ['구름결', '구스 충전재가 가벼워서 겨울에도 덮기 편합니다.'], ['단잠공방', '사계절용 세트 구성이라 따로 사 모을 필요가 없어요.']],
  '포장이사 업체': [['이삿날', '견적을 세 곳에서 한 번에 받아 비교할 수 있어요.'], ['짐꾼', '파손 보상 기준을 미리 적어 줘서 분쟁이 적다는 후기가 있습니다.'], ['바른이사', '원룸 포장이사도 반나절에 끝난다는 평이 많아요.']],
  '직수형 정수기': [['맑은샘', '필터를 택배로 받아 직접 갈 수 있어 집을 자주 비우는 집에 맞습니다.'], ['청수', '물탱크 없이 바로 걸러 나와 위생 걱정이 적어요.'], ['한빛테크', '폭이 좁아 싱크대 옆 좁은 자리에도 들어갑니다.']],
  로봇청소기: [['돌돌이', '물걸레를 스스로 빨고 말려서 손이 거의 안 갑니다.'], ['가람전자', '문턱 2cm까지 넘어서 방마다 턱이 있는 구축 아파트에 맞아요.'], ['스윕봇', '같은 기능 대비 가격이 낮아 처음 써 보는 집에 자주 추천됩니다.']],
  공기청정기: [['숨결', '필터 값이 싸서 1년 유지비가 적게 듭니다.'], ['누리가전', '소음이 도서관 수준이라 침실에 두기 좋아요.'], ['한빛테크', '거실 넓이 기준으로 정화 속도가 빠른 편입니다.']],
  '매운 라면': [['면가', '국물이 진한데 덜 짜다는 평이 많아 자주 먹는 집에 맞습니다.'], ['보글', '면이 쫄깃해서 오래 끓여도 덜 퍼져요.'], ['한솥면', '5개 묶음 가격이 낮아 쟁여 두기 좋습니다.'], ['매콤당', '맵기가 확실해서 매운 걸 좋아하는 사람에게 꼽힙니다.']],
  생수: [['맑은샘물', '2L 묶음 가격이 낮아 정기배송으로 쟁여 두기 좋아요.'], ['한라수', '물맛이 깔끔해서 커피나 차에 쓰기 좋다는 평이 많습니다.'], ['청정수', '라벨 없는 병이라 분리배출이 편해요.']],
  세탁세제: [['맑음', '향이 거의 없어 피부가 예민한 사람에게 추천됩니다.'], ['보송', '찬물에서도 잘 녹아 겨울철 빨래에 좋아요.'], ['한결', '리필 파우치가 있어 같은 양 기준 가격이 낮습니다.']],
  화장지: [['도톰', '두께가 있어 한 장으로 기름을 다 닦을 수 있어요.'], ['순결', '형광증백제를 안 써서 음식에 직접 닿아도 마음이 편합니다.'], ['알뜰한', '롤당 매수가 많아 자주 사지 않아도 됩니다.']],
};

// 위에 없는 품목은 이 네 가지를 돌려 쓴다.
const COMMON = [['가나상회', '후기가 많고 다시 산다는 사람이 많다고 소개돼요.'], ['나루', '묶음으로 사면 하나 값이 낮아 쟁여 두기 좋습니다.'], ['다온', '순한 편이라 처음 써 보는 집에 자주 추천돼요.'], ['라온', '가까운 마트에서 쉽게 살 수 있어 급할 때 편합니다.']];

for (const it of ITEMS) {
  const brands = BRANDS[it.item] ?? COMMON;
  const ents = brands.map(([name], i) => ({ id: `e-${it.key}-${i}`, slug: `sample-${name}`, name }));
  const responses = models.map(([model_id]) => {
    const picked = ents.filter(() => rnd() < 0.7);
    if (!picked.length) picked.push(ents[0]);
    const lines = picked.map((e, r) => `${r + 1}. **${e.name}**: ${brands.find(([n]) => n === e.name)[1]}`);
    return {
      model_id, status: 'ok',
      response_text: `${it.item}를 고르신다면 아래를 많이 봅니다.\n\n${lines.join('\n')}\n\n예산을 먼저 정하면 고르기 쉬워요.`,
      entities: picked.map((e, r) => ({ ...e, rank: r + 1, role: 'recommended' })),
      citations: [],
    };
  });
  await writeJson(path.join(ROOT, 'data-cache/genrank', week, 'results', `${it.question}.json`), {
    question: { slug: it.question, text: `${it.item} 추천해 줘`, category_key: it.category },
    week_start: week,
    models: models.map(([model_id, name]) => ({ model_id, name })),
    responses, entities: ents,
  });
}
await writeJson(path.join(ROOT, 'data-cache/genrank', week, 'meta.json'), { week, complete: true, sample: true });
await writeJson(path.join(ROOT, 'data-cache/genrank/latest.json'), { week });
console.log('가짜 GenRank 응답을 data-cache/에 만들었어요(배포용 아님).');
