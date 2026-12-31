// Workers Builds가 배포 전에 부르는 빌드 단계(wrangler.jsonc의 build.command).
// GenRank 키가 있으면 받아 오고(아직 미구현), 없으면 가짜 데이터로 후보 JSON을 만든다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, log } from './lib/util.mjs';

const run = (f) => execFileSync(process.execPath, [path.join(ROOT, 'scripts', f)], { stdio: 'inherit' });
const cached = fs.existsSync(path.join(ROOT, 'data-cache/genrank/latest.json'));
if (process.env.GENRANK_API_KEY) log('GENRANK_API_KEY 있음: 실제 데이터 받기는 키 확인 후 연결 예정, 지금은 받아 둔 데이터나 가짜 데이터로 빌드');
if (!cached) run('make-sample.mjs');
run('build-candidates.mjs');
