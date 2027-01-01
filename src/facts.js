// 이번 주 AI 답변에서 센 숫자. 화면의 "답 n개 중 금액을 말한 답은 m개" 같은 문장이 모두 여기서 나온다.
// 답변 원문은 저장하지 않고, 센 결과만 D1 meta 표에 둔다(키는 facts:{측정 주}).
export const FACTS_V = 1;

// "2,980원", "11만 원대", "1만 2천원"처럼 숫자로 말한 금액. "50만원 이하"처럼 예산·조건으로 쓴 금액은 값으로 치지 않는다.
const AMOUNT = /(\d[\d,.]*\s*(?:만|천)?(?:\s*\d[\d,]*\s*천?)?\s*원)(?![료래칙형목두산인단])(?:\s*대)?(\s*(?:이하|이내|미만|이상|아래|안쪽|예산|안에서|안으로|선에서))?/g;
export function amounts(text) {
  return [...String(text).matchAll(AMOUNT)].filter((m) => !m[2]).map((m) => m[1].replace(/\s+/g, ' ').trim());
}
const WORDS = { review: /후기|리뷰|평점|별점/, con: /단점|아쉬운|아쉽|아쉬워/, shop: /이마트|홈플러스|롯데마트|코스트코|쿠팡|다이소|올리브영|컬리|편의점|트레이더스/ };

// 질문 하나의 결과 → { a: 답한 AI 수, price: 금액을 말한 답 수, names: 이름 나온 제품 수,
//   t4: 최근 4주 답 수, all4: 최근 4주에 이름 나온 제품 수, once: 4주 가운데 이번 주에만 나온 제품 수, ents: {slug: [이번 주 추천한 AI 수, 최근 4주 추천 횟수]} }
export function countFacts(res) {
  const ok = (res.responses ?? []).filter((r) => r.status === 'ok' && r.response_text);
  const out = { a: ok.length, price: 0, review: 0, con: 0, shop: 0, names: 0, amt: [], ents: {} };
  const byId = new Map();
  for (const r of ok) {
    const won = amounts(r.response_text);
    if (won.length) { out.price++; out.amt.push(...won.slice(0, 3)); }
    for (const [k, re] of Object.entries(WORDS)) if (re.test(r.response_text)) out[k]++;
    for (const e of r.entities ?? []) {
      const b = byId.get(e.id) ?? { slug: e.slug, ais: new Set() };
      b.ais.add(r.model_id); byId.set(e.id, b);
    }
  }
  out.names = byId.size;
  const four = last4w(res.cells_4w);
  out.t4 = four.trials; out.all4 = four.by.size;
  for (const [id, b] of byId) out.ents[b.slug] = [b.ais.size, four.by.get(id) ?? 0];
  out.once = Object.values(out.ents).filter(([n, m]) => m === n).length;
  return out;
}

// cells_4w: 최근 4주 동안 (제품, AI)마다 몇 번 물어(trials) 몇 번 추천했는지(mentions).
// by: 제품별 추천 횟수, trials: 4주 동안 이 질문에 받은 답 수(AI마다 가장 큰 trials를 더한다).
function last4w(c) {
  const by = new Map(), t = new Map();
  for (const x of c?.cells ?? []) {
    t.set(x.model_id, Math.max(t.get(x.model_id) ?? 0, Number(x.trials) || 0));
    if (Number(x.mentions)) by.set(x.entity_id, (by.get(x.entity_id) ?? 0) + Number(x.mentions));
  }
  return { by, trials: [...t.values()].reduce((a, b) => a + b, 0) };
}
