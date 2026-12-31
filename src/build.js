// GenRank 질문 결과 → 후보 카드 데이터셋. 빌드 스크립트(가짜 데이터)와 Worker(매주 실제 데이터)가 같이 쓴다.
// 카드 한 장 = (상황, 품목, 제품/브랜드 하나). 브랜드를 가린 이유 문장과, 결과에서 공개할 이름·GenRank 링크 재료를 담는다.
import { SITUATIONS, modelName } from './situations.js';
import { maskReason } from './mask.js';

const PER_ITEM = 4; // 품목당 최대 카드 수

// results: { [questionSlug]: /questions/{slug}/results 응답 }
export function buildDataset(results, { week, sample = false } = {}) {
  const out = { week, sample, builtAt: new Date().toISOString(), situations: [], candidates: [], skipped: [] };
  for (const s of SITUATIONS) {
    const items = [], icons = [], qs = [];
    let n = 0;
    for (const it of s.items) {
      const res = results[it.question];
      if (!res) { out.skipped.push(`${it.question}: 결과 없음`); continue; }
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
          const reason = maskReason(r.response_text, [e.name, ...(e.aliases ?? [])], allNames, { generic });
          if (reason) b.reasons.push({ text: reason, model: r.model_id, rank: e.rank ?? 9 });
          by.set(e.id, b);
        }
      }
      const ranked = [...by.values()]
        .filter((b) => b.reasons.length)
        .sort((a, b) => b.ais.size - a.ais.size || avg(a.ranks) - avg(b.ranks));
      // 같은 문장이 두 제품을 함께 추천하면 두 카드가 같은 글이 된다 → 이미 쓴 문장은 건너뛴다.
      const used = new Set(), picked = [];
      for (const b of ranked) {
        if (picked.length >= PER_ITEM) break;
        const best = b.reasons.sort((x, y) => x.rank - y.rank || x.text.length - y.text.length).find((r) => !used.has(r.text));
        if (!best) continue;
        used.add(best.text); picked.push({ b, best });
      }
      if (!picked.length) { out.skipped.push(`${it.question}: 이유 문장을 못 뽑음`); continue; }
      for (const { b, best } of picked) {
        n++;
        out.candidates.push({
          id: `${s.id}-${n}`,
          situation: s.id, item: it.item, icon: it.icon,
          reason: best.text, ai: modelName(best.model, res.models),
          aiCount: b.ais.size, aiTotal: ok.length,
          brand: b.e.name, entitySlug: b.e.slug,
          questionSlug: res.question?.slug ?? it.question, questionText: res.question?.text ?? '',
          categoryKey: it.category,
        });
      }
      items.push(it.item); icons.push(it.icon); qs.push(res.question?.slug ?? it.question);
    }
    out.situations.push({ id: s.id, label: s.label, who: s.who, items, icons, qs });
  }
  return out;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
