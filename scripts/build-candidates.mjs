// data-cache/genrank/{week}/results/*.json → src/generated/candidates.json
// 배포에 굽는 이 파일은 D1에 실제 데이터가 아직 없을 때만 쓰는 대체 데이터다(지금은 가짜 데이터).
// 결과물도 GenRank 데이터를 가공한 것이라 저장소에 커밋하지 않는다(.gitignore).
import path from 'node:path';
import { ROOT, readJson, writeJson, log } from './lib/util.mjs';
import { QUESTION_SLUGS } from '../src/situations.js';
import { buildDataset } from '../src/build.js';

const DIR = path.join(ROOT, 'data-cache/genrank');
const { week } = await readJson(path.join(DIR, 'latest.json'));
const meta = await readJson(path.join(DIR, week, 'meta.json'), {});
const results = {};
for (const slug of QUESTION_SLUGS) {
  const r = await readJson(path.join(DIR, week, 'results', `${slug}.json`), null);
  if (r) results[slug] = r;
}
const out = buildDataset(results, { week, sample: !!meta.sample });
await writeJson(path.join(ROOT, 'src/generated/candidates.json'), out, true);
log(`${week} 주 후보 ${out.candidates.length}장${out.sample ? ' (가짜 데이터)' : ''}`);
for (const m of out.skipped) log('건너뜀', m);
