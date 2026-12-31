// GenRank API v2 클라이언트 (https://www.genrank.com/api/v2/docs.md)
// 브라우저·Worker 런타임에서는 부르지 않는다(CORS 없음, 키 보호). 빌드 때만 호출한다.
// yj9404/ai-dongne(MIT)의 scripts/lib/genrank.mjs를 가져와 고쳐 씀.
import { sleep, log, redact } from './util.mjs';

const BASE = 'https://www.genrank.com/api/v2';

export class GenRank {
  constructor(key, { language = 'ko', minGapMs = 2100 } = {}) {
    this.key = key;
    this.language = language;
    this.minGapMs = minGapMs; // 분당 30회 한도 → 2.1초 간격
    this.last = 0;
    this.used = 0;
    this.quota = null;
    this.stale = false;
  }

  async get(path, params = {}, { tries = 4 } = {}) {
    const url = new URL(BASE + path);
    url.searchParams.set('language', this.language);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    for (let attempt = 1; attempt <= tries; attempt++) {
      const wait = this.last + this.minGapMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.last = Date.now();
      let res;
      try {
        res = await fetch(url, { headers: { Authorization: `Bearer ${this.key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
      } catch (e) {
        if (attempt === tries) throw new Error(`GenRank ${path} 연결 실패: ${redact(e.message, this.key)}`);
        await sleep(3000 * attempt); continue;
      }
      this.used++;
      const q = res.headers.get('x-quota-remaining');
      if (q !== null) this.quota = { day: Number(q), month: Number(res.headers.get('x-quota-month-remaining') ?? NaN) };
      if (res.headers.get('x-genrank-stale')) this.stale = true;
      if (res.status === 429 || res.status === 503) {
        const body = await res.json().catch(() => ({}));
        if (body.code === 'QUOTA_EXCEEDED') throw Object.assign(new Error(`GenRank 쿼터 소진 (${path})`), { code: 'QUOTA_EXCEEDED' });
        const ra = Number(res.headers.get('retry-after') ?? 10);
        log(`GenRank ${res.status} ${path}, ${ra}s 뒤 재시도`);
        await sleep((ra + 1) * 1000); continue;
      }
      if (res.status === 301) {
        const body = await res.json().catch(() => ({}));
        return { __redirect: body.redirected_to ?? null };
      }
      if (!res.ok) {
        const body = await res.text();
        throw Object.assign(new Error(`GenRank ${res.status} ${path}: ${redact(body.slice(0, 300), this.key)}`), { status: res.status });
      }
      return res.json();
    }
    throw new Error(`GenRank ${path} 재시도 초과`);
  }

  runs(params = {}) { return this.get('/runs', params); }
  categories(params = {}) { return this.get('/categories', params); }
  categoryQuestions(key, params = {}) { return this.get(`/categories/${encodeURIComponent(key)}/questions`, params); }
  rankings(key, params = {}) { return this.get(`/categories/${encodeURIComponent(key)}/rankings`, params); }
  results(slugs) { return this.get('/questions/results', { slugs: slugs.join(',') }); }
  question(slug, week) { return this.get(`/questions/${encodeURIComponent(slug)}/results`, { week }); }
  entity(id) { return this.get(`/entities/${encodeURIComponent(id)}`); }
}
