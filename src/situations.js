// 상황별로 쓰는 GenRank 질문(2026-12-31 discover로 실제 질문 목록을 보고 고름). 질문 하나 = 품목 하나.
// 질문 수가 곧 주간 쿼터 사용량이다(현재 키: 하루 100회, 한 달 1,000회). 12개면 한 주에 13회 정도.
export const SITUATIONS = [
  { id: 'newlywed', label: '신혼 살림', who: '신혼부부', items: [
    { item: '세탁건조기', icon: '세탁기', category: 'products-home-appliances-major', question: 'home-appliances-major-best-washing-machine' },
    { item: '퀸 매트리스', icon: '매트리스', category: 'products-home-mattresses', question: 'home-mattresses-transactional-memory-foam' },
    { item: '호텔식 침구', icon: '침구', category: 'products-home-bedding', question: 'home-bedding-best-hotel-bedding' },
    { item: '식기세척기', icon: '식기세척기', category: 'products-home-appliances-major', question: 'home-appliances-major-best-dishwasher' },
  ] },
  { id: 'moving', label: '이사 준비', who: '같이 이사하는 두 사람', items: [
    { item: '포장이사 업체', icon: '이사', category: 'services-logistics', question: 'logistics-moving-transactional-packing-moving' },
    { item: '직수형 정수기', icon: '정수기', category: 'products-home-water-purifiers', question: 'home-water-purifiers-best-general-3' },
    { item: '로봇청소기', icon: '로봇청소기', category: 'products-home-vacuums', question: 'home-vacuums-best-robot-vacuum' },
    { item: '공기청정기', icon: '공기청정기', category: 'products-home-air', question: 'air-purifiers-offer-value-money-ko' },
  ] },
  { id: 'weekly', label: '주간 장보기', who: '같이 사는 사람', items: [
    { item: '매운 라면', icon: '라면', category: 'products-food-instant', question: 'food-instant-best-spicy-ramen' },
    { item: '세탁세제', icon: '세탁세제', category: 'products-home-cleaning', question: 'home-cleaning-transactional-laundry-detergent' },
    { item: '생수', icon: '생수', category: 'products-food-water', question: 'food-water-transactional-general' },
    { item: '화장지', icon: '키친타월', category: 'products-home-paper', question: 'home-paper-transactional-general' },
  ] },
];

export const QUESTION_SLUGS = SITUATIONS.flatMap((s) => s.items.map((i) => i.question));

// AI 이름 한국어 표기. GenRank model_id는 'serpapi/naver-ai-overview'처럼 앞에 경로가 붙기도 한다.
const MODEL_KO = {
  'naver-ai-overview': '네이버 AI 브리핑', 'naver-ai-mode': '네이버 AI 모드', 'google-ai-overview': '구글 AI 개요',
};
export function modelName(id, models = []) {
  const short = String(id).split('/').pop();
  if (MODEL_KO[short]) return MODEL_KO[short];
  const m = models.find((x) => (x.model_id ?? x.id) === id);
  if (m?.name) return m.name;
  if (/claude/i.test(short)) return 'Claude';
  if (/gpt|openai/i.test(short)) return 'ChatGPT';
  if (/gemini/i.test(short)) return 'Gemini';
  return short;
}
