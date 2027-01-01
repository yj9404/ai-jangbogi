// 고를 수 있는 품목. 품목 하나 = GenRank 질문 하나(질문 주소와 문장은 GenRank 공개 카테고리 페이지에서 확인).
// 품목 수가 곧 한 주에 쓰는 GenRank 호출 수다(사이트 발급 키: 하루 100회, 한 달 1,000회, 자정 KST에 초기화).
// key는 카드 id와 주소에 쓰이므로 한 번 정하면 바꾸지 않는다.
export const GROUPS = [
  { id: 'food', label: '먹거리' }, { id: 'house', label: '집안 용품' }, { id: 'body', label: '씻고 바르기' },
  { id: 'baby', label: '아기' }, { id: 'pet', label: '반려동물' }, { id: 'big', label: '큰 살림과 이사' },
];
const it = (group, key, item, icon, category, question) => ({ group, key, item, icon, category, question });
export const ITEMS = [
  it('food', 'ramen', '매운 라면', '라면', 'products-food-instant', 'food-instant-best-spicy-ramen'),
  it('food', 'water', '생수', '생수', 'products-food-water', 'food-water-transactional-general'),
  it('food', 'rice', '쌀', '쌀', 'products-food-rice', 'tasty-rice-brands'),
  it('food', 'kimchi', '포기김치', '김치', 'products-food-kimchi', 'food-kimchi-best-general'),
  it('food', 'coffee', '스틱커피', '스틱커피', 'products-food-coffee', 'food-coffee-best-instant-coffee'),
  it('food', 'chips', '감자칩', '감자칩', 'products-food-snacks', 'food-snacks-best-general-3'),
  it('food', 'yogurt', '그릭요거트', '요거트', 'products-food-dairy', 'food-dairy-best-greek-yogurt'),
  it('food', 'instantrice', '즉석밥', '즉석밥', 'products-food-instant', 'food-instant-best-instant-rice'),
  it('food', 'icecream', '파인트 아이스크림', '아이스크림', 'products-food-frozen', 'food-frozen-best-premium'),
  it('food', 'granola', '그래놀라', '그래놀라', 'products-food-breakfast', 'food-breakfast-best-granola'),
  it('food', 'nuts', '하루 견과', '견과', 'products-food-snacks', 'daily-nut-packs'),
  it('house', 'detergent', '세탁세제', '세탁세제', 'products-home-cleaning', 'home-cleaning-transactional-laundry-detergent'),
  it('house', 'tissue', '화장지', '화장지', 'products-home-paper', 'home-paper-transactional-general'),
  it('house', 'softener', '섬유유연제', '섬유유연제', 'products-home-cleaning', 'home-cleaning-best-fabric-softener'),
  it('house', 'dishsoap', '주방세제', '주방세제', 'products-home-cleaning', 'home-cleaning-best-dish-soap'),
  it('house', 'towel', '키친타월', '키친타월', 'products-home-paper', 'home-paper-best-general-2'),
  it('house', 'bathclean', '욕실 세정제', '욕실세정제', 'products-home-cleaning', 'home-cleaning-best-bathroom-cleaner'),
  it('body', 'shampoo', '샴푸', '샴푸', 'products-beauty-haircare', 'beauty-haircare-best-general'),
  it('body', 'toothpaste', '미백 치약', '치약', 'products-beauty-oral', 'beauty-oral-best-whitening-toothpaste'),
  it('body', 'sunscreen', '선크림', '선크림', 'products-beauty-suncare', 'sunscreens-ko'),
  it('body', 'bodywash', '바디워시', '바디워시', 'products-beauty-bath', 'beauty-bath-best-body-wash'),
  it('body', 'cream', '수분크림', '수분크림', 'products-beauty-moisturizer', 'beauty-moisturizer-best-general'),
  it('body', 'pads', '순면 생리대', '생리대', 'products-beauty-feminine', 'beauty-feminine-best-general-2'),
  it('baby', 'diaper', '팬티형 기저귀', '기저귀', 'products-baby-diapering', 'baby-diapering-best-pant-type'),
  it('baby', 'wipes', '아기 물티슈', '물티슈', 'products-baby-diapering', 'baby-diapering-best-thick-wipes'),
  it('pet', 'dogfood', '강아지 사료', '강아지사료', 'products-pets-dog-food', 'dog-food-brands-trusted-ko'),
  it('pet', 'litter', '고양이 모래', '고양이모래', 'products-pets-beds', 'pets-beds-best-cat-litter-2'),
  it('big', 'washer', '세탁건조기', '세탁기', 'products-home-appliances-major', 'home-appliances-major-best-washing-machine'),
  it('big', 'mattress', '퀸 매트리스', '매트리스', 'products-home-mattresses', 'home-mattresses-transactional-memory-foam'),
  it('big', 'bedding', '호텔식 침구', '침구', 'products-home-bedding', 'home-bedding-best-hotel-bedding'),
  it('big', 'dishwasher', '식기세척기', '식기세척기', 'products-home-appliances-major', 'home-appliances-major-best-dishwasher'),
  it('big', 'purifier', '직수형 정수기', '정수기', 'products-home-water-purifiers', 'home-water-purifiers-best-general-3'),
  it('big', 'robot', '로봇청소기', '로봇청소기', 'products-home-vacuums', 'home-vacuums-best-robot-vacuum'),
  it('big', 'aircleaner', '공기청정기', '공기청정기', 'products-home-air', 'air-purifiers-offer-value-money-ko'),
  it('big', 'mover', '포장이사 업체', '이사', 'services-logistics', 'logistics-moving-transactional-packing-moving'),
];
export const ITEM = new Map(ITEMS.map((i) => [i.key, i]));
export const BY_QUESTION = new Map(ITEMS.map((i) => [i.question, i]));
export const MAX_ITEMS = 8; // 한 번에 고를 수 있는 품목 수(품목마다 쪽지 네 장을 읽는다)

// 한 번에 담기. 주소 /s/{id}로도 열린다.
export const PRESETS = [
  { id: 'weekly', label: '주간 장보기', head: '마트 가기 전에', who: '같이 사는 사람', items: ['ramen', 'water', 'detergent', 'tissue'] },
  { id: 'moving', label: '이사 준비', head: '이사 날 전에', who: '같이 이사하는 두 사람', items: ['mover', 'purifier', 'robot', 'aircleaner'] },
  { id: 'newlywed', label: '신혼 살림', head: '살림 들이기 전에', who: '신혼부부', items: ['washer', 'mattress', 'bedding', 'dishwasher'] },
];

// 한도가 모자라 일부만 받을 때, 한 분야에 몰리지 않게 분야마다 돌아가며 순서를 매긴다.
export function spread(items) {
  const n = {}, rank = new Map(items.map((i) => [i, (n[i.group] = (n[i.group] ?? 0) + 1)]));
  return [...items].sort((a, b) => rank.get(a) - rank.get(b));
}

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
