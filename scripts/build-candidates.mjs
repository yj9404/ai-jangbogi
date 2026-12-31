// data-cache/genrank/{week}/results/*.json → src/generated/candidates.json
// 카드 한 장 = (상황, 품목, 브랜드). 브랜드를 가린 이유 문장과, 공개 후 보여 줄 브랜드명·GenRank 링크 재료를 담는다.
// 결과물도 GenRank 데이터를 가공한 것이라 저장소에 커밋하지 않는다(.gitignore).
import path from 'node:path';
import { ROOT, readJson, writeJson, log } from './lib/util.mjs';
import { SITUATIONS, modelName } from './lib/situations.mjs';
import { maskReason } from './lib/mask.mjs';

const DIR = path.join(ROOT, 'data-cache/genrank');
const { week } = await readJson(path.join(DIR, 'latest.json'));
const meta = await readJson(path.join(DIR, week, 'meta.json'), {});
const PER_ITEM = 4; // 품목당 최대 카드 수

const out = { week, sample: !!meta.sample, builtAt: new Date().toISOString(), situations: [], candidates: [] };
const skipped = [];
for (const s of SITUATIONS) {
  const items = [];
  let n = 0;
  for (const it of s.items) {
    const res = await readJson(path.join(DIR, week, 'results', `${it.question}.json`), null);
    if (!res) { skipped.push(`${it.question}: 결과 없음`); continue; }
    const ok = (res.responses ?? []).filter((r) => r.status === 'ok' && r.response_text);
    const allNames = [...new Set(ok.flatMap((r) => (r.entities ?? []).map((e) => e.name)))];
    // 브랜드별: 추천한 AI 수, 평균 순위, 가장 좋은 이유 문장
    const by = new Map();
    for (const r of ok) {
      for (const e of r.entities ?? []) {
        if (e.role && e.role !== 'recommended') continue;
        const b = by.get(e.id) ?? { e, ais: new Set(), ranks: [], reasons: [] };
        b.ais.add(r.model_id);
        b.ranks.push(e.rank ?? 9);
        const reason = maskReason(r.response_text, [e.name, ...(e.aliases ?? [])], allNames);
        if (reason) b.reasons.push({ text: reason, model: r.model_id, rank: e.rank ?? 9 });
        by.set(e.id, b);
      }
    }
    const ranked = [...by.values()]
      .filter((b) => b.reasons.length)
      .sort((a, b) => b.ais.size - a.ais.size || avg(a.ranks) - avg(b.ranks))
      .slice(0, PER_ITEM);
    if (!ranked.length) { skipped.push(`${it.question}: 이유 문장을 못 뽑음`); continue; }
    for (const b of ranked) {
      n++;
      const best = b.reasons.sort((x, y) => x.rank - y.rank)[0];
      out.candidates.push({
        id: `${s.id}-${n}`,
        situation: s.id, item: it.item,
        reason: best.text, ai: modelName(best.model, res.models),
        aiCount: b.ais.size, aiTotal: ok.length,
        brand: b.e.name, entitySlug: b.e.slug,
        questionSlug: res.question?.slug ?? it.question, questionText: res.question?.text ?? '',
        categoryKey: res.question?.category_key ?? it.category,
      });
    }
    items.push(it.item);
  }
  out.situations.push({ id: s.id, label: s.label, who: s.who, items });
}
await writeJson(path.join(ROOT, 'src/generated/candidates.json'), out, true);
log(`${week} 주 후보 ${out.candidates.length}장${out.sample ? ' (가짜 데이터)' : ''}`);
for (const m of skipped) log('건너뜀', m);

function avg(a) { return a.reduce((x, y) => x + y, 0) / a.length; }
