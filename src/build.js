// GenRank 질문 결과 → 후보 카드 데이터셋. 빌드 스크립트(가짜 데이터)와 Worker(매주 실제 데이터)가 같이 쓴다.
// 카드 한 장 = (품목, 제품/브랜드 하나). 브랜드를 가린 이유 문장과, 결과에서 공개할 이름·GenRank 링크 재료를 담는다.
import { ITEMS, modelName } from './items.js';
import { reasons, WEAK } from './mask.js';

// 카드 만드는 방식을 바꾸면 올린다. 이번 주에 이미 받은 품목도 새 방식으로 다시 받는다.
export const VERSION = 3;
const PER_ITEM = 4; // 품목당 최대 카드 수

// results: { [questionSlug]: /questions/{slug}/results 응답 }. 결과가 없는 품목은 건너뛴다.
// tried에는 이번 주에 받아 본 품목을 남겨, 카드를 못 만든 품목을 매번 다시 받지 않게 한다.
export function buildDataset(results, { week, sample = false } = {}) {
  const out = { v: VERSION, week, sample, builtAt: new Date().toISOString(), tried: [], candidates: [], skipped: [] };
  for (const it of ITEMS) {
    const res = results[it.question];
    if (!res) continue;
    out.tried.push(it.key);
    const ok = (res.responses ?? []).filter((r) => r.status === 'ok' && r.response_text);
    const allNames = [...new Set(ok.flatMap((r) => (r.entities ?? []).map((e) => e.name)))];
    // 질문 문장과 품목 이름에 나온 낱말은 브랜드가 아니라 품목이라 가리지 않는다.
    const generic = new Set(`${res.question?.text ?? ''} ${it.item}`.split(/[\s,.?!]+/).flatMap((w) => [w, w.replace(/(을|를|이|가|은|는|에|의|로|으로|도|만)$/, '')]).filter((w) => w.length >= 2));
    const by = new Map();
    for (const r of ok) {
      for (const e of r.entities ?? []) {
        if (e.role && /neg|avoid|warn|not_rec/i.test(e.role)) continue; // 실제 role 값은 점검 결과를 보고 정함
        const b = by.get(e.id) ?? { e, ais: new Set(), ranks: [], reasons: [] };
        b.ais.add(r.model_id);
        b.ranks.push(e.rank ?? 9);
        for (const x of reasons(r.response_text, [e.name, ...(e.aliases ?? [])], allNames, { generic })) b.reasons.push({ text: x.text, score: x.score, model: r.model_id, rank: e.rank ?? 9 });
        by.set(e.id, b);
      }
    }
    const ranked = [...by.values()].filter((b) => b.reasons.length)
      .sort((a, b) => b.ais.size - a.ais.size || avg(a.ranks) - avg(b.ranks));
    for (const b of ranked) b.reasons.sort((x, y) => y.score - x.score || x.rank - y.rank || x.text.length - y.text.length);
    // 같은 문장이 두 제품을 함께 추천하면 두 카드가 같은 글이 된다 → 이미 쓴 문장은 건너뛴다.
    // 고를 거리가 있는 문장이 나온 제품부터 채우고, 모자랄 때만 약한 문장을 쓴다.
    const used = new Set(), picked = [], same = (t) => t.replace(/[○\s,.·&]/g, '').slice(0, 24);
    for (const floor of [WEAK, -Infinity]) for (const b of ranked) {
      if (picked.length >= PER_ITEM || (floor < WEAK && picked.length >= 3)) break;
      if (picked.some((p) => p.b === b)) continue;
      const best = b.reasons.find((r) => r.score >= floor && !used.has(same(r.text)));
      if (!best) continue;
      used.add(same(best.text)); picked.push({ b, best });
    }
    picked.sort((a, b) => ranked.indexOf(a.b) - ranked.indexOf(b.b));
    if (!picked.length) { out.skipped.push(`${it.question}: 이유 문장을 못 뽑음`); continue; }
    picked.forEach(({ b, best }, n) => out.candidates.push({
      id: `${it.key}-${n + 1}`, key: it.key,
      reason: best.text, ai: modelName(best.model, res.models),
      aiCount: b.ais.size, aiTotal: ok.length,
      brand: b.e.name, entitySlug: b.e.slug,
      questionSlug: res.question?.slug ?? it.question, questionText: res.question?.text ?? '',
    }));
  }
  return out;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
