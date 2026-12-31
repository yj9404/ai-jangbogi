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

function nameRe(names) {
  const list = [...new Set(names.filter((n) => n && n.length >= 2))].sort((a, b) => b.length - a.length);
  return list.length ? new RegExp(list.map(escapeRe).join('|'), 'gi') : null;
}

// names: 이 브랜드의 이름들(한글·영문 표기), others: 다른 후보 브랜드 이름들(같이 가린다)
export function maskReason(text, names, others = [], { min = 12, max = 120 } = {}) {
  const mine = nameRe(names);
  if (!mine) return null;
  const other = nameRe(others.filter((o) => !names.some((n) => n.toLowerCase() === o.toLowerCase())));
  const ss = sentences(text);
  const scored = [];
  for (let i = 0; i < ss.length; i++) {
    mine.lastIndex = 0;
    if (!mine.test(ss[i])) continue;
    // "브랜드: 설명" 꼴이면 이름 머리를 떼고 설명만 쓴다. 너무 짧으면 다음 문장을 붙인다.
    let s = ss[i];
    let head = false;
    const strippedHead = s.replace(new RegExp(`^(?:${mine.source})[^:：\\n]{0,30}?(?:\\s*[:：]|\\s[-–—])\\s*`, 'i'), () => { head = true; return ''; });
    s = strippedHead;
    if (s.replace(mine, '').trim().length < min && ss[i + 1]) {
      other && (other.lastIndex = 0);
      mine.lastIndex = 0;
      const next = ss[i + 1];
      if (!(other && other.test(next))) s = `${s} ${next}`.trim();
    }
    other && (other.lastIndex = 0);
    const mentionsOther = other ? other.test(s) : false;
    let masked = s.replace(mine, MASK);
    if (other) masked = masked.replace(other, MASK);
    masked = masked.replace(/\s+/g, ' ').trim();
    const len = masked.length;
    if (len < min || masked.replaceAll(MASK, '').trim().length < min - 4) continue;
    // 점수: 다른 브랜드를 안 섞은 문장, 적당한 길이, 이유가 드러나는 말을 앞에 둔다.
    let score = 0;
    if (!mentionsOther) score += 4;
    if (head) score += 1;
    if (len <= max) score += 3; else score -= Math.ceil((len - max) / 40);
    if (/때문|좋|편|강점|장점|특히|적합|추천|인기|가성비|오래|조용|튼튼|저렴|만족/.test(masked)) score += 2;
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
