// 검색·공유용 서버 화면.
// - /, /s/{묶음}: 화면은 그대로 public/index.html(앱)이고, 제목·설명·공유 썸네일 태그만 묶음에 맞게 바꾼다.
// - /q/{질문}: 품목별 페이지. 그 품목에 AI가 든 추천 이유(브랜드 가림)를 서버에서 바로 그려 보여 준다.
// - /p/{페어}: 초대 링크. 메신저 미리보기에 "누가 무엇을 같이 고르자고 하는지"가 뜨게 하고, 검색에는 안 잡히게 한다.
import { BY_QUESTION, ITEM, PRESETS } from './items.js';
import { cardFact, publicFact } from './facts.js';

const GR = 'https://www.genrank.com/ko-kr';
const grQ = (s) => `${GR}/q/${encodeURIComponent(s)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PAPER = ['#FFE36B', '#fff', '#E6F4FF', '#CDEFC4'];
const weekKo = (w) => { const [, m, d] = String(w).split('-'); return `${+m}월 ${+d}일 주 측정`; };

export const SITE = 'AI 장보기 매칭';

// 받침에 따라 조사를 고른다(을/를, 와/과).
export function josa(word, withFinal, without) {
  const c = String(word).trim().slice(-1).charCodeAt(0);
  const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false;
  return `${word}${has ? withFinal : without}`;
}
const DESC = 'AI 6종이 추천한 이유만 보고 브랜드는 가린 채 둘이 각자 고르면, 둘 다 남긴 것만 공유 장보기 메모가 됩니다. 라면, 생수, 화장지부터 가전과 이사 업체까지 오늘 살 것만 골라요. 출처: GenRank.com';

// 묶음(/s/{id}) 첫 화면 문구
export function presetMeta(p) {
  const names = p.items.map((k) => ITEM.get(k).item).join(', ');
  return {
    title: `${p.label} 둘이 고르기 · ${SITE}`,
    desc: `${josa(p.who, '과', '와')} ${josa(names, '을', '를')} 고를 때. AI가 추천한 이유를 브랜드를 가린 채 각자 남기고 떼면, 둘 다 남긴 것만 장보기 메모가 됩니다. 출처: GenRank.com`,
  };
}
export const homeMeta = () => ({ title: `마트 가기 전에 둘이 맞춰 보는 장보기 · ${SITE}`, desc: DESC });
// 첫 화면 구조화 데이터: 무슨 서비스인지와 품목 페이지 목록
export function homeLd(d, url) {
  const origin = new URL(url).origin;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: SITE, url, description: DESC, inLanguage: 'ko', applicationCategory: 'ShoppingApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, isBasedOn: GR },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: '품목마다 AI가 든 추천 이유', itemListElement: d.items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: i.item, url: `${origin}/q/${encodeURIComponent(i.question)}` })) },
  ];
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}

// index.html의 머리 태그를 바꾼다. 몸통(앱)은 손대지 않는다.
export function withMeta(res, { title, desc, url, image, alt, noindex }) {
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
<meta property="og:image:alt" content="${esc(alt || '빨간 냉장고 문에 AI가 추천한 이유가 적힌 쪽지 네 장이 붙어 있는 화면')}">
<meta name="twitter:card" content="summary_large_image">${noindex ? '\n<meta name="robots" content="noindex">' : ''}`, { html: true });
      },
    })
    .transform(res);
}

const four = (c) => (c.t4 ? (c.fresh ? ', 지난 3주에는 없던 이름' : `, 최근 4주 답 ${c.t4}개 중 ${c.m4}개가 추천`) : '');
// 품목 페이지(/q/{질문 slug})
export function itemPage(ds, slug, origin) {
  const it = BY_QUESTION.get(slug), cards = it && ds.byKey.get(it.key);
  if (!cards) return null;
  const item = it.item;
  const c0 = cards[0];
  const week = ds.data.week;
  const f = publicFact(ds.facts[it.key]);
  const url = `${origin}/q/${encodeURIComponent(slug)}`;
  const title = `${item} 고를 때 AI가 든 이유 ${cards.length}가지 · ${SITE}`;
  const desc = `"${c0.reason}" 외 ${cards.length - 1}개. ${week} 주에 AI ${c0.aiTotal}종이 실제로 답한 내용에서 브랜드만 가렸어요. 둘이 각자 남기고 떼면 둘 다 남긴 것만 장보기 메모가 됩니다. 출처: GenRank.com`;
  const others = ds.items.filter((x) => x.group === it.group && x !== it).map((x) => `<a href="/q/${encodeURIComponent(x.question)}">${esc(x.item)}</a>`).join('');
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
<meta name="theme-color" content="#D42B22">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gaegu:wght@700&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/app.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="doc enamel">
<main>
  <div class="crumb"><a href="/">AI 장보기 매칭</a><span>${esc(weekKo(week))}</span></div>
  ${ds.data.sample ? '<p class="sample">화면을 보여 드리려고 만든 가짜 데이터예요. 브랜드와 숫자는 실제가 아니에요.</p>' : ''}
  <h1>${esc(item)} 고를 때 AI가 든 이유 ${cards.length}가지</h1>
  <p class="lead">브랜드는 가렸어요. 둘이 각자 싫은 쪽지를 떼면, 둘 다 남긴 것만 장보기 메모에 올라가고 그때 브랜드가 보여요.</p>
  <ol>
    ${cards.map((c, k) => `<li style="--p:${PAPER[k % 4]};--r:${[-1.4, 1, 0.8, -1][k % 4]}deg"><p>${esc(c.reason)}</p><small>${esc(c.ai)}의 답. AI ${c.aiTotal}곳 중 ${c.aiCount}곳이 추천${four(cardFact(ds.facts[it.key], c.entitySlug))}</small></li>`).join('\n    ')}
  </ol>
  ${f ? `<section class="count"><h2>답변에서 센 것</h2><p>${f.t4 ? `최근 4주 동안 AI가 이름 댄 ${josa(item, '은', '는')} 모두 ${f.all4}개예요. 이번 주에 나온 ${f.names}개 중 ${f.once}개는 지난 3주에 없던 이름이에요.` : `이번 주 AI가 이름 댄 ${josa(item, '은', '는')} 모두 ${f.names}개예요.`} ${f.price <= 1 ? `금액을 말한 답은 ${f.price ? `${f.a}개 중 1개뿐이라` : '하나도 없어서'}, 값은 매장에서 비교해야 해요.` : `답 ${f.a}개 중 ${f.price}개가 금액을 말했어요. 측정 때 값이라 지금과 다를 수 있어요.`} <a href="${grQ(slug)}" target="_blank" rel="noopener">GenRank.com에서 이 답변들 보기</a></p></section>` : ''}
  <div class="go">
    <a class="btn" href="/?add=${it.key}">${esc(item)} 담고 고르기 시작</a>
    <a class="btn line" href="/?i=${it.key}&amp;solo=1">가상 상대와 혼자 해 보기</a>
  </div>
  <p>AI에게 한 질문: “${esc(c0.questionText)}” <a href="${grQ(slug)}" target="_blank" rel="noopener">GenRank.com에서 답변 전체 보기</a></p>
  <p>이 질문이 속한 분류: <a href="${GR}/c/${encodeURIComponent(it.category)}" target="_blank" rel="noopener">GenRank.com 카테고리 페이지</a></p>
  ${others ? `<nav aria-label="다른 품목">${others}</nav>` : ''}
  <p class="src">출처: <a href="${grQ(slug)}" target="_blank" rel="noopener">GenRank.com</a>, ${esc(weekKo(week))}</p>
</main>
</body>
</html>`;
  return { html, title, desc, url, key: it.key, alt: `${item} 고를 때 AI가 든 이유를 둘이 보고 고르는 AI 장보기 매칭 공유 그림` };
}

export function sitemap(ds, origin) {
  const urls = [`${origin}/`, ...PRESETS.filter((p) => p.items.some((k) => ds.byKey.has(k))).map((p) => `${origin}/s/${p.id}`),
    ...ds.items.map((i) => `${origin}/q/${encodeURIComponent(i.question)}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(u)}</loc><lastmod>${esc(ds.data.week)}</lastmod><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
}
