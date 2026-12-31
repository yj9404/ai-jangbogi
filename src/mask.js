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
  'AI PB 3겹 1등급 미네랄워터 워터 ' +
  '김치 포기김치 배추김치 전라도 별미 쌀 백미 현미 커피 믹스 스틱 모카 라떼 아메리카노 디카페인 블랙 연유 감자칩 과자 요거트 그릭 플레인 무가당 ' +
  '즉석밥 아이스크림 파인트 초콜릿 바닐라 그래놀라 시리얼 견과 하루 하루견과 주방세제 식기 맨손 욕실 세정제 청소 곰팡이 샴푸 치약 미백 화이트닝 ' +
  '선크림 선스크린 무기자차 수분 장벽 진정 보습 피부 마일드 그린 저자극 약산성 순한 바디워시 바디 크림 수분크림 젤 로션 생리대 유기농 천연 순면커버 ' +
  '중형 대형 소형 기저귀 팬티 팬티형 밴드 물티슈 아기 캡형 리필 엠보싱 도톰한 사료 강아지 고양이 모래 벤토나이트 두부모래 먼지없는 ' +
  '샤워부스 스테인리스 타일 줄눈 물때 세라마이드 히알루론산 피스타치오 브라우니 어니언 머스크 딸기 녹차').split(/\s+/));
// 이름 속 네 자리 숫자("○○ 3100"의 3100)도 가린다. 용량과 연도로 흔히 쓰는 숫자는 뺀다.
const MODEL_NO = /^(?!1000$|1500$|2000$|20[23]\d$)\d{4}$/;
export function nameTokens(names, generic = new Set()) {
  const out = new Set();
  for (const n of names) {
    for (const t of String(n ?? '').split(/[\s()[\]/+,·&]+/)) {
      const w = t.trim();
      if (w.length < 2 || (/\d/.test(w) && !MODEL_NO.test(w)) || GENERIC.has(w) || generic.has(w) || w === n) continue;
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
export function reasons(text, names, others = [], { min = 12, max = 120, generic } = {}) {
  const gen = generic instanceof Set ? generic : new Set(generic ?? []);
  const ownAll = [...names, ...nameTokens(names, gen)];
  const mine = nameRe(ownAll);
  if (!mine) return [];
  const lower = new Set(ownAll.map((n) => n.toLowerCase()));
  // 다른 후보는 전체 이름과 첫 낱말(브랜드)만 가린다. 낱말을 다 가리면 '매운맛'·'건조' 같은 말까지 지워진다.
  // 같은 브랜드의 다른 제품이면 라인 이름(트롬, 오브제컬렉션 등)도 다 가린다.
  const myBrand = nameTokens(names, gen)[0]?.toLowerCase();
  const otherAll = [...others, ...others.flatMap((o) => { const t = nameTokens([o], gen); return t[0]?.toLowerCase() === myBrand ? t : t.slice(0, 1); })]
    .filter((o) => o && !lower.has(o.toLowerCase()));
  const other = nameRe(otherAll);
  const ss = sentences(text);
  const hasOther = (t) => { if (other) other.lastIndex = 0; return other ? other.test(t) : false; };
  const scored = [];
  const consider = (raw, i, under) => {
    let s = raw.replace(/\s*\[\d+\](?:\s*\[\d+\])*/g, '').trim();
    const mentionsOther = hasOther(s);
    let masked = s.replace(mine, MASK);
    if (other) masked = masked.replace(other, MASK);
    masked = masked
      .replace(new RegExp(`${MASK}\\s*\\([^)]{1,30}\\)`, 'g'), MASK) // ○○ (CROWN GOOSE) → ○○
      .replace(new RegExp(`[^\\s(]{2,}\\s*\\(${MASK}\\)`, 'g'), MASK) // 프레떼(○○) → ○○
      .replace(CODE, MASK).replace(new RegExp(`${MASK}(?:[\\s·,/]*${MASK})+`, 'g'), MASK).replace(/\s+/g, ' ').trim();
    const body = (t) => t.replaceAll(MASK, '').replace(/[\s,.]/g, '').length;
    // "○○ (이마트 PB) 특징: 설명", "~인 경우: ○○이 ~" 처럼 콜론이 있으면 뒤쪽 설명이 충분할 때 뒤만 쓴다. "농협○○ — 설명"도 같다.
    const colon = Math.max(masked.lastIndexOf(':'), masked.lastIndexOf('：'));
    if (colon >= 0 && body(masked.slice(colon + 1)) >= min) masked = masked.slice(colon + 1).trim();
    const dash = masked.search(/\s[—–-]\s/);
    if (dash >= 0 && dash <= 30 && body(masked.slice(dash + 3)) >= min) masked = masked.slice(dash + 3).trim();
    masked = masked.replace(/^[-–—)\]\s]+/, '').trim();
    const len = masked.length;
    const bare = masked.replaceAll(MASK, '').replace(/[\s,.:·()-]/g, '');
    const masks = masked.split(MASK).length - 1;
    if (len < min || bare.length < min - 2 || masks > 2 || /[|｜]/.test(masked) || !ENDING.test(masked)) return;
    let score = 0;
    if (!mentionsOther) score += 4;
    if (masks === 1) score += 1;
    if (len <= max) score += 3; else score -= Math.ceil((len - max) / 40);
    if (/때문|좋|편|강점|장점|특히|적합|가성비|오래|조용|튼튼|저렴|만족|쉬워|쉽|넉넉|부드러|진하|깊|순하|자극|향|맛|식감|두껍|도톰|흡수/.test(masked)) score += 2;
    if (len >= 18 && len <= 75) score += 1;
    // 고를 거리가 없는 문장: 추천한다는 말뿐이거나, 여러 브랜드를 늘어놓거나, 안내 문구인 것
    let rest = bare;
    for (const w of gen) rest = rest.replaceAll(w, '');
    if (rest.replace(FILLER, '').length < 8) score -= 8;
    if (LISTING.test(masked)) score -= 7;
    if (/^["“'‘]/.test(masked)) score -= 6; // 영상 자막이나 남의 말을 그대로 옮긴 문장
    if (/^\(/.test(masked) || /^[^(]*\)/.test(masked)) score -= 8; // 괄호 중간에서 잘린 문장
    if (/^다만|^하지만|^참고로|비싼|아쉽|단점|거칠|않다는|빠져 있/.test(masked)) score -= 4;
    if (MAKER.test(masked) || /[A-Z][a-z]{2,}/.test(masked) || /[가-힣]○○|○○[A-Z\d]|○○ \d{4}/.test(masked) || PARTIAL.test(masked)) score -= 8; // 가려도 티가 나는 문장
    scored.push({ score, i, under, text: len > max ? cut(masked, max) : masked });
  };
  const has = (t) => { mine.lastIndex = 0; return mine.test(t); };
  for (let i = 0; i < ss.length; i++) {
    if (!has(ss[i])) continue;
    consider(ss[i], i, false);
    // 이름만 있는 제목 줄이면, 다음 제목이나 다른 후보가 나오기 전까지의 설명도 이 제품 이야기다.
    if (ENDING.test(ss[i]) || ss[i].length > 45 || hasOther(ss[i])) continue;
    for (let j = i + 1; j < Math.min(ss.length, i + 5); j++) {
      if (hasOther(ss[j]) || has(ss[j]) || (!ENDING.test(ss[j]) && !/[:：]/.test(ss[j]) && ss[j].length < 45)) break;
      consider(ss[j], j, true);
    }
  }
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored;
}
export const maskReason = (...args) => reasons(...args)[0]?.text ?? null;
export const WEAK = 5; // 이 점수보다 낮은 문장은 고를 거리가 약하다

const FILLER = /하나만|고르라면|고르면|고른다면|원하면|원할때|우선|먼저|추천해요|추천합니다|추천할게요|추천드려요|추천|후보예요|후보|무난한|무난|데일리|언급됩니다|언급|꼽힙니다|꼽|인기|브랜드|제품|대표|가장|자주|많이|으로는|로는|등이|에요|예요|입니다|합니다|해요|있어요|있습니다|국내|한국에서/g;
const LISTING = /AI 분석|AI 서비스|질문에는|개 브랜드|브랜드별|각기 다른|대표 제품들|라이벌|신청합니다|여러 브랜드|각 브랜드|다양한 브랜드|브랜드로는|브랜드마다|등이 (?:자주|많이|언급|꼽)|등이 |등 다양한|정리해|기준으로 추천|추천해 드|비교해 보|비교해보|함께 비교|공식 ?(?:몰|페이지|홈페이지)|확인할 수|확인하세요|회원권|참고로|리뷰 사이트|품종에 따라|신중/;
// 이름을 가려도 회사 이름이 남으면 바로 알아챈다
const MAKER = /깨끗한나라|유한킴벌리|농협|제일제당|생활건강|아모레|애경|대상 |풀무원|동원|오뚜기|농심|삼양|롯데|이마트|코스트코|쿠팡|홈플러스|다이소|올리브영|컬리|삼성|LG|엘지|임플란트|이사방|로켓배송|투움바|화이트솝|AI 콤보/;
// "○○리 향"처럼 이름이 반만 가려진 문장. ○○ 바로 뒤에는 조사만 올 수 있다.
const PARTIAL = /○○(?!이|가|은|는|을|를|의|도|와|과|로|으로|나|에|보다|처럼|만|라|답|같|까지|부터|맛|표)[가-힣]/;

function cut(s, max) {
  const t = s.slice(0, max);
  const at = Math.max(t.lastIndexOf(', '), t.lastIndexOf(' '));
  return `${t.slice(0, at > max * 0.6 ? at : max).replace(/[,\s]+$/, '')}…`;
}
