// 검색·공유용 서버 화면.
// - /, /s/{상황}: 화면은 그대로 public/index.html(앱)이고, 제목·설명·공유 썸네일 태그만 상황에 맞게 바꾼다.
// - /q/{질문}: 품목별 페이지. 그 품목에 AI가 든 추천 이유(브랜드 가림)를 서버에서 바로 그려 보여 준다.
// - /p/{페어}: 초대 링크. 메신저 미리보기에 "누가 무엇을 같이 고르자고 하는지"가 뜨게 하고, 검색에는 안 잡히게 한다.
import { icon } from './icons.js';

const GR = 'https://www.genrank.com/ko-kr';
const grQ = (s) => `${GR}/q/${encodeURIComponent(s)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SITE = 'AI 장보기 매칭';

// 받침에 따라 조사를 고른다(을/를, 와/과).
export function josa(word, withFinal, without) {
  const c = String(word).trim().slice(-1).charCodeAt(0);
  const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false;
  return `${word}${has ? withFinal : without}`;
}
const DESC = 'AI 6종이 추천한 이유만 보고 브랜드는 가린 채 둘이 각자 고르면, 둘 다 담은 것만 공유 장보기 메모가 됩니다. 신혼 살림, 이사 준비, 주간 장보기. 출처: GenRank.com';

// 상황별 첫 화면 문구
export function situationMeta(s, count) {
  return {
    title: `${s.label} 둘이 고르기 · ${SITE}`,
    desc: `${josa(s.who, '과', '와')} ${josa(s.items.join(', '), '을', '를')} 고를 때. AI가 추천한 이유 ${count}개를 브랜드를 가린 채 각자 담고 빼면, 둘 다 담은 것만 장보기 메모가 됩니다. 출처: GenRank.com`,
  };
}
export const homeMeta = () => ({ title: `${SITE} · 둘 다 담은 것만 장바구니로`, desc: DESC });

// index.html의 머리 태그를 바꾼다. 몸통(앱)은 손대지 않는다.
export function withMeta(res, { title, desc, url, image, noindex }) {
  const set = (attr) => ({ element(el) { el.setAttribute('content', attr); } });
  return new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('head', {
      element(el) {
        el.append(`<link rel="canonical" href="${esc(url)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="${SITE}">
<meta property="og:locale" content="ko_KR">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="둘이 각자 고른 장보기 후보 중 둘 다 담은 것만 장보기 메모로 가는 화면">
<meta name="twitter:card" content="summary_large_image">${noindex ? '\n<meta name="robots" content="noindex">' : ''}`, { html: true });
      },
    })
    .transform(res);
}

// 품목 페이지(/q/{질문 slug})
export function itemPage(ds, slug, origin) {
  for (const s of ds.data.situations) {
    const i = (s.qs ?? []).indexOf(slug);
    if (i < 0) continue;
    const cards = ds.bySituation.get(s.id).filter((c) => c.questionSlug === slug);
    if (!cards.length) return null;
    const item = s.items[i];
    const ic = (s.icons ?? [])[i] ?? item;
    const c0 = cards[0];
    const week = ds.data.week;
    const url = `${origin}/q/${encodeURIComponent(slug)}`;
    const title = `${item} 고를 때 AI가 든 이유 ${cards.length}가지 · ${SITE}`;
    const desc = `"${c0.reason}" 외 ${cards.length - 1}개. ${week} 주에 AI ${c0.aiTotal}종이 실제로 답한 내용에서 브랜드만 가렸어요. 둘이 각자 담고 빼면 둘 다 담은 것만 장보기 메모가 됩니다. 출처: GenRank.com`;
    const others = s.items.map((it, j) => (j === i ? '' : `<a href="/q/${encodeURIComponent(s.qs[j])}">${esc(it)}</a>`)).filter(Boolean).join('');
    const ld = {
      '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url, inLanguage: 'ko',
      isBasedOn: grQ(slug), dateModified: week,
    };
    const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#3B2418">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/app.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<main id="app">
<article class="screen page">
  <header class="top"><a class="logo" href="/">AI 장보기 매칭</a><span>${esc(week)} 주 AI 답변</span></header>
  ${ds.data.sample ? '<p class="sample">지금은 화면을 보여 드리려고 만든 가짜 데이터예요. 브랜드와 숫자는 실제가 아닙니다.</p>' : ''}
  <div class="page-head">
    <div class="page-ico">${icon(ic)}</div>
    <p class="kicker">${esc(s.label)} · ${esc(josa(s.who, '과', '와'))} 고르는 품목</p>
    <h1>${esc(item)} 고를 때<br>AI가 든 이유 ${cards.length}가지</h1>
    <p class="lead">브랜드는 가렸어요. 둘이 각자 담고 빼면 둘 다 담은 것만 장보기 메모가 되고, 그때 브랜드가 공개돼요.</p>
  </div>
  <ol class="reasons">
    ${cards.map((c, k) => `<li class="tile"><span class="no">${k + 1}</span><p class="why">${esc(c.reason)}</p><p class="from">${esc(c.ai)}의 답변에서 · AI ${c.aiTotal}종 중 ${c.aiCount}종이 추천 · 브랜드 ?</p></li>`).join('\n    ')}
  </ol>
  <div class="stack">
    <a class="btn btn-main" href="/s/${esc(s.id)}">${esc(s.label)} 둘이 고르기</a>
    <a class="btn btn-text" href="/s/${esc(s.id)}?solo=1">혼자 해 보기 · 가상 상대와 맞춰 봐요</a>
  </div>
  <p class="ask">AI에게 한 질문: “${esc(c0.questionText)}” <a href="${grQ(slug)}" target="_blank" rel="noopener">GenRank.com에서 원문 보기</a></p>
  ${others ? `<nav class="others" aria-label="같은 상황의 다른 품목"><span>${esc(s.label)} 다른 품목</span>${others}</nav>` : ''}
  <p class="src">출처: <a href="${grQ(slug)}" target="_blank" rel="noopener">GenRank.com</a> (${esc(week)} 주 측정, AI ${c0.aiTotal}종의 실제 답변)</p>
</article>
</main>
</body>
</html>`;
    return { html, title, desc, url };
  }
  return null;
}

export function sitemap(ds, origin) {
  const urls = [`${origin}/`, ...ds.data.situations.map((s) => `${origin}/s/${s.id}`),
    ...ds.data.situations.flatMap((s) => (s.qs ?? []).map((q) => `${origin}/q/${encodeURIComponent(q)}`))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(u)}</loc><lastmod>${esc(ds.data.week)}</lastmod><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
}
