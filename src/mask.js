// AI 답변 원문에서 한 브랜드를 추천한 이유 문장을 골라 브랜드명을 가린다.
// 카드에는 "가린 이유 문장"만 보여 주고, 고른 뒤에야 브랜드명과 GenRank 링크를 연다.

export const MASK = '○○';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 마크다운 표시와 목록 기호를 걷어 낸다.
export function plain(text) {
  return String(text)
    .replace(/\r/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [글](링크) → 글
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>]+/g, '')
    .replace(/^\s*(?:[-•·]|\d+[.)])\s+/gm, '')
    .replace(/[ \t]+/g, ' ');
}

// 문장 단위로 자른다. 줄바꿈과 마침표·물음표·느낌표 뒤 공백에서 끊는다.
export function sentences(text) {
  return plain(text)
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// 제품명 entity("LG 트롬 AI 워시콤보 25/21kg")를 낱말로 나눠 브랜드·제품 라인 이름("LG", "트롬", "워시콤보")을 뽑는다.
// 답변은 entity 이름과 똑같이 쓰지 않는 일이 많아서(제품명 대신 브랜드만, 다른 모델명 등) 낱말 단위로도 가린다.
// 품목을 뜻하는 일반 낱말(세탁기, 매트리스 등)은 가리면 문장이 망가지므로 빼고, 질문 문장에 나온 낱말도 뺀다.
const GENERIC = new Set(('인버터 벽걸이 대용량 오븐형 시리즈 프리미엄 스텐 올스텐 슬림 미니 플러스 스탠다드 신제품 무선 로봇 올인원 저당 고농축 ' +
  '실내건조 가성비 국내 해외 정품 세트 제품 브랜드 모델 라인 일체형 인용 냉온 직수 얼음 무라벨 시그니처 오리지널 베이직 기본형 컬렉션 ' +
  '세탁기 건조기 냉장고 매트리스 토퍼 침구 이불 베개 커버 식기세척기 정수기 청소기 로봇청소기 공기청정기 라면 컵라면 볶음면 세제 세탁세제 ' +
  '섬유유연제 생수 화장지 휴지 키친타월 이사 포장이사 이삿짐센터 스프링 독립스프링 메모리폼 하이브리드 순면 구스 호텔 스팀 콤보 물걸레 ' +
  'AI PB 3겹 1등급 미네랄워터 워터').split(/\s+/));
export function nameTokens(names, generic = new Set()) {
  const out = new Set();
  for (const n of names) {
    for (const t of String(n ?? '').split(/[\s()[\]/+,·&]+/)) {
      const w = t.trim();
      if (w.length < 2 || /\d/.test(w) || GENERIC.has(w) || generic.has(w) || w === n) continue;
      out.add(w);
    }
  }
  return [...out];
}
export const brandStems = (names) => nameTokens(names).slice(0, 1); // 예전 이름(테스트 호환)

function nameRe(names) {
  const list = [...new Set(names.filter((n) => n && n.length >= 2))].sort((a, b) => b.length - a.length);
  return list.length ? new RegExp(list.map(escapeRe).join('|'), 'gi') : null;
}
const CODE = /\b[A-Z]{1,6}[0-9][A-Z0-9-]{3,}\b/g; // DUE4BGL1E 같은 모델 코드
const ENDING = /(다|요|죠|음|함|임|됨|세요)[.!?。"'”’)]*$/; // 이유가 문장으로 끝나야 한다(이름만 있는 줄은 버림)

// names: 이 제품의 이름들, others: 같은 답변에 나온 다른 후보 이름들(같이 가린다), generic: 가리지 않을 낱말(질문 문장 낱말 등)
export function maskReason(text, names, others = [], { min = 12, max = 120, generic } = {}) {
  const gen = generic instanceof Set ? generic : new Set(generic ?? []);
  const ownAll = [...names, ...nameTokens(names, gen)];
  const mine = nameRe(ownAll);
  if (!mine) return null;
  const lower = new Set(ownAll.map((n) => n.toLowerCase()));
  // 다른 후보는 전체 이름과 첫 낱말(브랜드)만 가린다. 낱말을 다 가리면 '매운맛'·'건조' 같은 말까지 지워진다.
  // 같은 브랜드의 다른 제품이면 라인 이름(트롬, 오브제컬렉션 등)도 다 가린다.
  const myBrand = nameTokens(names, gen)[0]?.toLowerCase();
  const otherAll = [...others, ...others.flatMap((o) => { const t = nameTokens([o], gen); return t[0]?.toLowerCase() === myBrand ? t : t.slice(0, 1); })]
    .filter((o) => o && !lower.has(o.toLowerCase()));
  const other = nameRe(otherAll);
  const ss = sentences(text);
  const scored = [];
  for (let i = 0; i < ss.length; i++) {
    mine.lastIndex = 0;
    if (!mine.test(ss[i])) continue;
    mine.lastIndex = 0;
    let s = ss[i].replace(/\s*\[\d+\](?:\s*\[\d+\])*/g, '').trim();
    other && (other.lastIndex = 0);
    const mentionsOther = other ? other.test(s) : false;
    let masked = s.replace(mine, MASK);
    if (other) masked = masked.replace(other, MASK);
    masked = masked
      .replace(new RegExp(`${MASK}\\s*\\([^)]{1,30}\\)`, 'g'), MASK) // ○○ (CROWN GOOSE) → ○○
      .replace(new RegExp(`[^\\s(]{2,}\\s*\\(${MASK}\\)`, 'g'), MASK) // 프레떼(○○) → ○○
      .replace(CODE, MASK).replace(new RegExp(`${MASK}(?:[\\s·,/]*${MASK})+`, 'g'), MASK).replace(/\s+/g, ' ').trim();
    // "○○ (이마트 PB) 특징: 설명", "~인 경우: ○○이 ~" 처럼 콜론이 있으면 뒤쪽 설명이 충분할 때 뒤만 쓴다.
    const colon = masked.lastIndexOf(':') >= 0 ? masked.lastIndexOf(':') : masked.lastIndexOf('：');
    if (colon >= 0) {
      const after = masked.slice(colon + 1).trim();
      if (after.replaceAll(MASK, '').replace(/[\s,.]/g, '').length >= min) masked = after;
    }
    masked = masked.replace(/^[-–—)\]\s]+/, '').trim();
    const len = masked.length;
    const bare = masked.replaceAll(MASK, '').replace(/[\s,.:·()-]/g, '');
    const masks = masked.split(MASK).length - 1;
    if (len < min || bare.length < min - 2 || masks > 2 || /[|｜]/.test(masked) || !ENDING.test(masked)) continue;
    let score = 0;
    if (!mentionsOther) score += 4;
    if (masks === 1) score += 1;
    if (len <= max) score += 3; else score -= Math.ceil((len - max) / 40);
    if (/때문|좋|편|강점|장점|특히|적합|추천|인기|가성비|오래|조용|튼튼|저렴|만족|무난|비교|쉬워|쉽|넉넉/.test(masked)) score += 2;
    scored.push({ score, i, text: len > max ? cut(masked, max) : masked });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored[0].text;
}

function cut(s, max) {
  const t = s.slice(0, max);
  const at = Math.max(t.lastIndexOf(', '), t.lastIndexOf(' '));
  return `${t.slice(0, at > max * 0.6 ? at : max).replace(/[,\s]+$/, '')}…`;
}
