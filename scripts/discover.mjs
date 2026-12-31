// 키가 들어온 뒤 GenRank 응답 모양과 카드 품질을 확인한다(GitHub Actions에서 실행).
// 3회차: 실제로 쓸 질문 12개를 받아 Worker와 같은 buildDataset으로 카드를 만들어 보고 요약만 남긴다.
// 원본 응답 전문은 찍지 않는다. 결과는 ::notice 주석(단계당 10개 제한)으로도 남겨 체크런 주석에서 읽는다.
import { GenRank } from './lib/genrank.mjs';
import { requireEnv } from './lib/util.mjs';
import { QUESTION_SLUGS } from '../src/situations.js';
import { buildDataset } from '../src/build.js';

const g = new GenRank(requireEnv('GENRANK_API_KEY'), { minGapMs: 6500 }); // 사이트 발급 키: 분당 10회, 하루 100회
let notices = 0;
const say = (title, lines) => {
  const text = lines.join('\n');
  console.log(`## ${title}\n${text}`);
  if (notices++ < 9) console.log(`::notice title=${title}::${text.slice(0, 3800).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A')}`);
};
const pack = (title, lines) => { let buf = [], part = 1; for (const l of lines) { if ((buf.join('\n') + l).length > 3500) { say(`${title} ${part++}`, buf); buf = []; } buf.push(l); } if (buf.length) say(`${title} ${part}`, buf); };

const res = await g.results(QUESTION_SLUGS);
const results = {};
for (const r of res.results ?? []) results[r.question?.slug] = r;
const week = Object.values(results)[0]?.week_start;
const ds = buildDataset(results, { week });
const roles = {};
for (const r of Object.values(results)) for (const x of r.responses ?? []) for (const e of x.entities ?? []) roles[e.role] = (roles[e.role] ?? 0) + 1;
const lines = [`roles=${JSON.stringify(roles)}`, `week=${week} cards=${ds.candidates.length} missing=${(res.missing ?? []).join(',') || '-'} skipped=${ds.skipped.join('; ') || '-'}`];
for (const c of ds.candidates) lines.push(`${c.id} ${c.item} | ${c.brand} | ${c.aiCount}/${c.aiTotal} ${c.ai} | ${c.reason}`);
pack('cards', lines);
say('quota', [`calls=${g.used} quota=${JSON.stringify(g.quota)}`]);
