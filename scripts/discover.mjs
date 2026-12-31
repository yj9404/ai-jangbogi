// 키가 들어온 뒤 GenRank 응답 모양과 쓸 만한 카테고리를 확인한다(GitHub Actions에서 실행).
// 요약만 남긴다: 카테고리 key·이름, 질문 slug·문장, 제품 이름 몇 개, 가린 이유 문장 예시. 원본 응답 전문은 찍지 않는다.
// 결과는 ::notice 주석으로도 남겨서 체크런 주석으로 읽을 수 있게 한다.
import { GenRank } from './lib/genrank.mjs';
import { maskReason } from './lib/mask.mjs';
import { requireEnv } from './lib/util.mjs';

const g = new GenRank(requireEnv('GENRANK_API_KEY'), { minGapMs: 6500 }); // 사이트 발급 키 기준 분당 10회
const out = [];
const say = (title, lines) => {
  const text = lines.join('\n').slice(0, 3800);
  out.push(`## ${title}\n${text}`);
  console.log(`::notice title=${title}::${text.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A')}`);
};

// 1회차(12/31)에 카테고리 목록은 확인했다. 이번엔 상황별 후보 카테고리의 질문과 대표 질문 결과만 본다.
const CATS = ['products-home-appliances-major', 'products-home-mattresses', 'products-home-bedding', 'products-home-appliances-small',
  'products-home-water-purifiers', 'products-home-vacuums', 'products-home-air', 'services-logistics',
  'products-food-instant', 'products-home-cleaning', 'products-food-water', 'products-home-paper'];
const qLines = [];
const chosen = [];
for (const key of CATS) {
  try {
    const q = await g.categoryQuestions(key, { limit: 30 });
    const qs = (q.questions ?? []).filter((x) => x.status === 'active');
    qLines.push(`[${key}] ${qs.length}개`);
    for (const x of qs) qLines.push(`- ${x.slug} | ${x.text} | ${x.intent} | pub=${x.gate?.published} ent=${x.gate?.entities} r=${Math.round((x.rank?.score ?? 0) * 100) / 100}`);
    const best = qs.filter((x) => x.gate?.published !== false).sort((a, b) => (b.rank?.score ?? 0) - (a.rank?.score ?? 0))[0];
    if (best) chosen.push(best.slug);
  } catch (e) { qLines.push(`[${key}] 실패 ${e.message}`); }
}
const resLines = [];
if (chosen.length) {
  const res = await g.results(chosen);
  for (const r of res.results ?? []) {
    const ok = (r.responses ?? []).filter((x) => x.status === 'ok' && x.response_text);
    const names = [...new Set(ok.flatMap((x) => (x.entities ?? []).map((e) => e.name)))];
    resLines.push(`[${r.question?.slug}] ${r.question?.text} week=${r.week_start} models=${(r.models ?? []).map((m) => m.model_id).join(',')} ok=${ok.length}`);
    resLines.push(`  entities(${names.length}): ${names.slice(0, 10).join(', ')}`);
    let n = 0;
    for (const x of ok) for (const e of (x.entities ?? []).slice(0, 2)) {
      const m = maskReason(x.response_text, [e.name], names);
      if (m && n < 2) { resLines.push(`  ${e.name} ← ${m}`); n++; }
    }
  }
  if (res.missing?.length) resLines.push(`missing: ${res.missing.join(',')}`);
}
// 주석은 한 단계에 10개까지라 묶어서 남긴다.
const pack = (title, lines) => { let buf = [], part = 1; for (const l of lines) { if ((buf.join('\n') + l).length > 3500) { say(`${title} ${part++}`, buf); buf = []; } buf.push(l); } if (buf.length) say(`${title} ${part}`, buf); };
pack('questions', qLines);
pack('results', resLines);
say('quota', [`calls=${g.used} quota=${JSON.stringify(g.quota)}`]);
