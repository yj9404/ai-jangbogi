// 키 없이 화면을 개발하려고 만드는 가짜 GenRank 응답(data-cache/). 실제 배포에는 쓰지 않는다.
// 브랜드는 모두 지어낸 이름이다. 실제 브랜드를 쓰면 GenRank의 측정 결과처럼 보일 수 있어서다.
import path from 'node:path';
import { ROOT, writeJson } from './lib/util.mjs';
import { SITUATIONS } from './lib/situations.mjs';

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const week = '2026-12-20';
const models = [
  ['claude-haiku-5.5', 'Claude'], ['gpt-6-luna', 'ChatGPT'], ['gemini-3.5-flash-lite', 'Gemini'],
  ['naver-ai-overview', '네이버 AI 브리핑'], ['google-ai-overview', '구글 AI 개요'], ['naver-ai-mode', '네이버 AI 모드'],
];

// 품목별 가짜 브랜드와 AI가 말할 법한 이유들
const BRANDS = {
  냉장고: [['가람전자', '문 색을 고를 수 있어 주방 분위기에 맞추기 좋고, 밤에도 소음이 적은 편이에요.'], ['누리가전', '같은 용량이면 가격이 가장 낮은 축이라 첫 살림 예산을 아끼기 좋습니다.'], ['소담일렉', '냉동실이 넓어서 장을 한 번에 몰아 보는 집에 잘 맞습니다.'], ['한빛테크', '전기료 1등급 모델이 많고 AS 기사 방문이 빠르다는 평이 많아요.']],
  세탁기: [['가람전자', '건조기와 위아래로 쌓기 쉬운 크기라 좁은 다용도실에 들어갑니다.'], ['물결', '통세척 알림이 있어 관리가 귀찮은 사람에게 편합니다.'], ['한빛테크', '탈수할 때 진동이 적어서 아파트 저층 소음 걱정이 덜해요.']],
  매트리스: [['포근잠', '100일 안에 반품할 수 있어 둘이 누워 보고 결정하기 좋습니다.'], ['단잠공방', '한쪽이 뒤척여도 옆 사람에게 덜 전해지는 독립 스프링이에요.'], ['숲베드', '라텍스라 더위를 많이 타는 사람에게 시원하다는 후기가 많습니다.'], ['모아슬립', '퀸 사이즈 가격이 다른 곳 싱글 정도라 가성비로 자주 꼽혀요.']],
  프라이팬: [['단단쿡', '코팅이 오래가서 1년 넘게 써도 달걀이 잘 안 붙어요.'], ['무쇠집', '무쇠라 처음에 길들여야 하지만 평생 쓴다는 말이 나옵니다.'], ['키친온', '손잡이를 떼면 오븐과 식기세척기에 넣을 수 있어 수납이 편합니다.']],
  정수기: [['맑은샘', '필터 교체를 방문 없이 택배로 받아 직접 갈 수 있어 집을 비우는 집에 맞습니다.'], ['한빛테크', '직수형이라 물탱크 위생 걱정이 없고 크기가 작아요.'], ['청수', '렌털 대신 구매하면 3년 기준 총비용이 가장 낮게 나옵니다.']],
  로봇청소기: [['돌돌이', '물걸레를 스스로 빨고 말려서 손이 거의 안 갑니다.'], ['가람전자', '문턱 2cm까지 넘어서 방마다 턱이 있는 구축 아파트에 맞아요.'], ['스윕봇', '같은 기능 대비 가격이 낮아 처음 써 보는 집에 자주 추천됩니다.']],
  공기청정기: [['숨결', '필터 값이 싸서 1년 유지비가 적게 듭니다.'], ['누리가전', '소음이 도서관 수준이라 침실에 두기 좋아요.'], ['한빛테크', '거실 넓이 기준으로 정화 속도가 빠른 편입니다.']],
  라면: [['면가', '국물이 진한데 덜 짜다는 평이 많아 자주 먹는 집에 맞습니다.'], ['보글', '면이 쫄깃해서 오래 끓여도 덜 퍼져요.'], ['한솥면', '5개 묶음 가격이 낮아 쟁여 두기 좋습니다.'], ['매콤당', '맵기가 확실해서 매운 걸 좋아하는 사람에게 꼽힙니다.']],
  우유: [['푸른목장', '목장 원유만 써서 고소하다는 말이 많고 유통기한이 짧은 대신 신선해요.'], ['해밀우유', '락토프리 제품이 있어 우유 먹고 배가 불편한 사람도 마실 수 있습니다.'], ['초원', '대용량 가격이 낮아 라테를 자주 만드는 집에 맞아요.']],
  세탁세제: [['맑음', '향이 거의 없어 피부가 예민한 사람에게 추천됩니다.'], ['보송', '찬물에서도 잘 녹아 겨울철 빨래에 좋아요.'], ['한결', '리필 파우치가 있어 같은 양 기준 가격이 낮습니다.']],
  키친타월: [['도톰', '두께가 있어 한 장으로 기름을 다 닦을 수 있어요.'], ['순결', '형광증백제를 안 써서 음식에 직접 닿아도 마음이 편합니다.'], ['알뜰한', '롤당 매수가 많아 자주 사지 않아도 됩니다.']],
};

for (const s of SITUATIONS) {
  for (const it of s.items) {
    const brands = BRANDS[it.item];
    const ents = brands.map(([name], i) => ({ id: `e-${it.category}-${i}`, slug: `sample-${name}`, name }));
    const responses = models.map(([model_id]) => {
      const picked = ents.filter(() => rnd() < 0.7);
      if (!picked.length) picked.push(ents[0]);
      const lines = picked.map((e, r) => `${r + 1}. **${e.name}**: ${brands.find(([n]) => n === e.name)[1]}`);
      return {
        model_id, status: 'ok',
        response_text: `${s.label}으로 ${it.item}를 고르신다면 아래를 많이 봅니다.\n\n${lines.join('\n')}\n\n예산과 공간을 먼저 정하면 고르기 쉬워요.`,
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
}
await writeJson(path.join(ROOT, 'data-cache/genrank', week, 'meta.json'), { week, complete: true, sample: true });
await writeJson(path.join(ROOT, 'data-cache/genrank/latest.json'), { week });
console.log('가짜 GenRank 응답을 data-cache/에 만들었어요(배포용 아님).');
