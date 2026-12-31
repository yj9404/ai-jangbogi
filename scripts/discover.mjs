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

const runs = await g.runs({ scope: 'national', weeks: 3 });
say('runs', (runs.runs ?? []).map((r) => `${r.week_start} ${r.status} ${r.questions_completed}/${r.questions_total}`));

const cats = (await g.categories({ limit: 1000 })).categories ?? [];
const WORDS = ['냉장고', '세탁기', '건조기', '매트리스', '침대', '프라이팬', '냄비', '정수기', '청소기', '공기청정기', '식기세척기', '밥솥', '전자레인지', '에어프라이어', '커피', '라면', '우유', '생수', '세제', '휴지', '키친타월', '물티슈', '샴푸', '치약', '가전', '주방', '생활용품', '식품', '침구', '가구', '소파', '이사', '마트'];
const hit = cats.filter((c) => WORDS.some((w) => (c.name_ko ?? '').includes(w)));
say(`categories total=${cats.length} matched=${hit.length}`, hit.slice(0, 60).map((c) => `${c.key} | ${c.name_ko} | L${c.level} ${c.geo_mode} | q=${c.questions} b=${c.brands} | ${(c.leaders ?? []).map((l) => l.name).join(', ')}`));

// 전국 질문이 있는 잎 카테고리 위주로 12개만 질문을 본다.
const pickCats = hit.filter((c) => c.questions > 0 && c.geo_mode === 'country').sort((a, b) => b.level - a.level).slice(0, 12);
const chosen = [];
for (const c of pickCats) {
  try {
    const q = await g.categoryQuestions(c.key, { limit: 5 });
    const qs = (q.questions ?? []).filter((x) => x.status === 'active');
    say(`questions ${c.key}`, qs.map((x) => `${x.slug} | ${x.text} | ${x.intent} | pub=${x.gate?.published} ent=${x.gate?.entities} w=${x.weeks_measured}`));
    const best = qs.find((x) => x.gate?.published) ?? qs[0];
    if (best) chosen.push({ cat: c, q: best });
  } catch (e) { say(`questions ${c.key} 실패`, [e.message]); }
}

if (chosen.length) {
  const res = await g.results(chosen.map((x) => x.q.slug));
  for (const r of res.results ?? []) {
    const ok = (r.responses ?? []).filter((x) => x.status === 'ok' && x.response_text);
    const names = [...new Set(ok.flatMap((x) => (x.entities ?? []).map((e) => e.name)))];
    const samples = [];
    for (const x of ok) {
      for (const e of (x.entities ?? []).slice(0, 2)) {
        const m = maskReason(x.response_text, [e.name], names);
        if (m && samples.length < 3) samples.push(`${e.name} ← ${m}`);
      }
    }
    say(`results ${r.question?.slug}`, [
      `text=${r.question?.text} week=${r.week_start} models=${(r.models ?? []).length} ok=${ok.length}`,
      `entities(${names.length}): ${names.slice(0, 12).join(', ')}`,
      `roles: ${[...new Set(ok.flatMap((x) => (x.entities ?? []).map((e) => e.role)))].join(',')}`,
      ...samples,
    ]);
  }
  if (res.missing?.length) say('missing', res.missing);
}
say('quota', [`calls=${g.used} quota=${JSON.stringify(g.quota)}`]);
