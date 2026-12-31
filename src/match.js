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

// 품목마다 문에 남길 수 있는 쪽지 수. 전부 남기면 전부 겹쳐서, 후보가 셋 이상이면 두 장까지만 남긴다.
// public/app.js의 keepLimit과 같은 규칙이다.
export const keepLimit = (n) => (n >= 3 ? 2 : 1);

// 혼자 체험 모드의 가상 상대. 사람과 같은 규칙으로 품목마다 keepLimit장을 남긴다.
// AI가 많이 추천한 후보를 조금 더 좋아하고, 씨앗 글자가 같으면 매번 같은 답을 낸다.
export function virtualPicks(cards, seedText = '') {
  const out = {}, byItem = new Map();
  for (const c of cards) byItem.set(c.item, [...(byItem.get(c.item) ?? []), c]);
  for (const group of byItem.values()) {
    const ranked = group
      .map((c) => ({ id: c.id, score: hash(`${seedText}:${c.id}`) / 0xffffffff + 0.6 * (c.aiTotal ? c.aiCount / c.aiTotal : 0.5) }))
      .sort((a, b) => b.score - a.score);
    ranked.forEach((r, i) => { out[r.id] = i < keepLimit(group.length) ? 'like' : 'pass'; });
  }
  return out;
}

// FNV-1a 뒤에 비트를 한 번 더 섞는다. 섞지 않으면 'weekly-1', 'weekly-2'처럼 끝만 다른 글자가 거의 같은 값을 낸다.
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
