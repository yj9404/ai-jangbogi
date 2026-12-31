// 매칭 규칙(순수 함수). Worker와 테스트가 같이 쓴다.
// picks: { [cardId]: 'like' | 'pass' | 'veto' }
// 둘 다 'like'이고 누구도 'veto'를 안 쓴 카드만 매칭된다. 거부권은 한 사람당 1장.

export const VETO_LIMIT = 1;

export function cleanPicks(raw, cardIds) {
  const ids = new Set(cardIds);
  const out = {};
  let vetoes = 0;
  for (const [id, v] of Object.entries(raw ?? {})) {
    if (!ids.has(id)) continue;
    if (v === 'veto') {
      if (vetoes >= VETO_LIMIT) { out[id] = 'pass'; continue; }
      vetoes++;
    }
    if (v === 'like' || v === 'pass' || v === 'veto') out[id] = v;
  }
  return out;
}

export function match(cards, a, b) {
  const matched = [], onlyA = [], onlyB = [], vetoed = [];
  for (const c of cards) {
    const pa = a[c.id], pb = b[c.id];
    if (pa === 'veto' || pb === 'veto') { vetoed.push({ ...c, by: pa === 'veto' ? (pb === 'veto' ? 'both' : 'a') : 'b' }); continue; }
    if (pa === 'like' && pb === 'like') matched.push(c);
    else if (pa === 'like') onlyA.push(c);
    else if (pb === 'like') onlyB.push(c);
  }
  return { matched, onlyA, onlyB, vetoed, likedA: count(a, 'like'), likedB: count(b, 'like') };
}

const count = (p, v) => Object.values(p).filter((x) => x === v).length;

// 혼자 체험 모드의 가상 상대. AI가 많이 추천한 후보를 조금 더 좋아하고, 카드 id로 정해져서 매번 같다.
export function virtualPicks(cards, seedText = '') {
  const out = {};
  for (const c of cards) {
    const h = hash(`${seedText}:${c.id}`) / 0xffffffff;
    const lean = c.aiTotal ? c.aiCount / c.aiTotal : 0.5;
    out[c.id] = h < 0.25 + lean * 0.45 ? 'like' : 'pass';
  }
  return out;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
