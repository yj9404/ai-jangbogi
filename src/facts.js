// 이번 주 AI 답변에서 센 숫자. 화면의 "답 n개 중 금액을 말한 답은 m개" 같은 문장이 모두 여기서 나온다.
// 답변 원문은 저장하지 않고, 센 결과만 D1 meta 표에 둔다(키는 facts:{측정 주}).
export const FACTS_V = 1;

// "2,980원", "11만 원대", "1만 2천원"처럼 숫자로 말한 금액. "50만원 이하"처럼 예산·조건으로 쓴 금액은 값으로 치지 않는다.
const AMOUNT = /(\d[\d,.]*\s*(?:만|천)?(?:\s*\d[\d,]*\s*천?)?\s*원)(?![료래칙형목두산인단])(?:\s*대)?(\s*(?:이하|이내|미만|이상|아래|안쪽|예산|안에서|안으로|선에서))?/g;
export function amounts(text) {
  return [...String(text).matchAll(AMOUNT)].filter((m) => !m[2]).map((m) => m[1].replace(/\s+/g, ' ').trim());
}
const WORDS = { review: /후기|리뷰|평점|별점/, con: /단점|아쉬운|아쉽|아쉬워/, shop: /이마트|홈플러스|롯데마트|코스트코|쿠팡|다이소|올리브영|컬리|편의점|트레이더스/ };

// 질문 하나의 결과 → { a: 답한 AI 수, price: 금액을 말한 답 수, names: 이름 나온 제품 수, ents: {slug: [이번 주 추천한 AI 수, 최근 4주 추천 횟수]} }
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
  const four = mentions4w(res.cells_4w);
  for (const [id, b] of byId) out.ents[b.slug] = [b.ais.size, four?.get(id) ?? null];
  return out;
}

// cells_4w: 최근 4주 동안 AI마다 그 제품을 몇 번 추천했는지. 제품별로 더한다.
function mentions4w(c) {
  const list = Array.isArray(c) ? c : Array.isArray(c?.cells) ? c.cells : null;
  if (!list?.length) return null;
  const m = new Map();
  for (const x of list) if (x.entity_id != null) m.set(x.entity_id, (m.get(x.entity_id) ?? 0) + (Number(x.mentions) || 0));
  return m;
}
// 응답 모양 점검용. 글자는 길이만 남긴다.
export function shape(v, d = 0) {
  if (Array.isArray(v)) return v.length ? [`x${v.length}`, d < 5 ? shape(v[0], d + 1) : '…'] : [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).slice(0, 14).map(([k, x]) => [k.slice(0, 20), d < 5 ? shape(x, d + 1) : '…']));
  return typeof v === 'string' ? (/^\d{4}-\d\d-\d\d/.test(v) ? v.slice(0, 10) : `글자${v.length}`) : v;
}
