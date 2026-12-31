// Worker용 GenRank 호출(서버에서만, 매주 예약 실행 때만 부른다). 키는 Worker 비밀 변수 GENRANK_API_KEY.
const BASE = 'https://www.genrank.com/api/v2';

export async function gr(key, path, params = {}) {
  const url = new URL(BASE + path);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
    if (res.status === 429) {
      const body = await res.json().catch(() => ({}));
      if (body.code === 'QUOTA_EXCEEDED') throw Object.assign(new Error('GenRank 쿼터 소진'), { code: 'QUOTA_EXCEEDED', remaining: Number(res.headers.get('x-quota-remaining') ?? 0), retryAfter: Number(res.headers.get('retry-after') ?? 3600) });
      const wait = Math.min(Number(res.headers.get('retry-after') ?? 10), 30);
      await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`GenRank ${res.status} ${path}: ${(await res.text()).slice(0, 200).split(key).join('***')}`);
    return res.json();
  }
  throw new Error(`GenRank ${path} 재시도 초과`);
}
