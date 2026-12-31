// Workers Builds가 배포 전에 부르는 빌드 단계(wrangler.jsonc의 build.command).
// 실제 GenRank 데이터는 Worker 예약 실행이 받아 D1에 둔다(DECISIONS.md). 빌드는 키를 쓰지 않고,
// D1이 비었을 때 보여 줄 대체 데이터(가짜)와 브라우저용 그림 파일만 만든다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/util.mjs';

const run = (f) => execFileSync(process.execPath, [path.join(ROOT, 'scripts', f)], { stdio: 'inherit' });
if (!fs.existsSync(path.join(ROOT, 'data-cache/genrank/latest.json'))) run('make-sample.mjs');
run('build-candidates.mjs');
run('build-icons.mjs');
