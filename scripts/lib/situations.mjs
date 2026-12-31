// 상황별로 쓸 GenRank 카테고리·질문. 실제 키는 GenRank 키가 들어온 뒤 discover로 확인해 채운다.
// 지금은 가짜 데이터(make-sample)와 같은 key를 쓴다.
export const SITUATIONS = [
  { id: 'newlywed', label: '신혼 살림', who: '신혼부부', items: [
    { item: '냉장고', category: 'sample-appliances-refrigerators', question: 'sample-신혼-냉장고-추천' },
    { item: '세탁기', category: 'sample-appliances-washers', question: 'sample-신혼-세탁기-추천' },
    { item: '매트리스', category: 'sample-furniture-mattresses', question: 'sample-신혼-매트리스-추천' },
    { item: '프라이팬', category: 'sample-kitchen-pans', question: 'sample-신혼-프라이팬-추천' },
  ] },
  { id: 'moving', label: '이사 준비', who: '같이 이사하는 두 사람', items: [
    { item: '정수기', category: 'sample-appliances-purifiers', question: 'sample-이사-정수기-추천' },
    { item: '로봇청소기', category: 'sample-appliances-robot-vacuums', question: 'sample-이사-로봇청소기-추천' },
    { item: '공기청정기', category: 'sample-appliances-air-purifiers', question: 'sample-이사-공기청정기-추천' },
  ] },
  { id: 'weekly', label: '주간 장보기', who: '같이 사는 사람', items: [
    { item: '라면', category: 'sample-food-ramen', question: 'sample-라면-추천' },
    { item: '우유', category: 'sample-food-milk', question: 'sample-우유-추천' },
    { item: '세탁세제', category: 'sample-household-detergent', question: 'sample-세탁세제-추천' },
    { item: '키친타월', category: 'sample-household-paper-towels', question: 'sample-키친타월-추천' },
  ] },
];

// AI 이름 한국어 표기 (모르는 건 GenRank models 응답의 name을 쓴다)
export const MODEL_KO = {
  'naver-ai-overview': '네이버 AI 브리핑', 'naver-ai-mode': '네이버 AI 모드', 'google-ai-overview': '구글 AI 개요',
};
export const modelName = (id, models = []) => MODEL_KO[id] ?? models.find((m) => (m.model_id ?? m.id) === id)?.name ?? id;
