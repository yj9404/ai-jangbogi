// 첫 화면(품목 고르기)의 HTML. 서버(src/worker.js)가 처음 그려 보내고, 브라우저(public/app.js)가 같은 함수로 다시 그린다.
// 빌드 때 함수 글자를 그대로 public/icons.js에 옮기므로, 바깥 변수를 쓰지 않는다.
export function homeBody(d, { icon, seed, ssr } = {}) {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const [, m, day] = String(d.week).split('-'), week = `${+m}월 ${+day}일 주`;
  const nx = new Date(`${d.week}T00:00:00Z`); nx.setUTCDate(nx.getUTCDate() + 7);
  const next = `${nx.getUTCMonth() + 1}월 ${nx.getUTCDate()}일`;
  const p0 = d.presets.find((p) => p.id === seed) ?? d.presets[0], on = p0?.items ?? [];
  const GR = 'https://www.genrank.com/ko-kr', s = d.sum;
  const name = new Map(d.items.map((i) => [i.key, i.item]));
  const why = new Map();
  for (const c of d.cards) if (!why.has(c.key)) why.set(c.key, c.reason);
  const count = (f) => (f?.t4 ? `최근 4주 동안 AI가 이름 댄 제품·브랜드 ${f.all4}개. 이번 주 답 ${f.a}개 중 금액을 말한 답 ${f.price}개.` : f ? `이번 주 AI가 이름 댄 제품·브랜드 ${f.names}개. 답 ${f.a}개 중 금액을 말한 답 ${f.price}개.` : '');
  const found = s ? `<div class="found"><svg class="mag" viewBox="0 0 40 40" aria-hidden="true"><path d="M4 22C4 10 14 5 22 7c5 1 8 0 11 2 2 2 1 5 2 8 2 10-6 19-17 18C10 34 4 30 4 22z" fill="#FFD91A"/><path d="M11 17q3-6 10-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>
    <p>이번 주 AI가 추천한 제품·브랜드 ${s.names}개 중 <b>${s.once}개</b>는 지난 3주에 없던 이름이에요.</p>
    <small>이름은 매주 바뀌어서, 이름을 가리고 이유만 붙였어요.</small>${d.demo ? `
    <p class="demo"><a href="/p/${esc(d.demo)}">시연용 예시: 두 사람이 다 고른 뒤 나오는 장보기 메모 보기</a></p>` : ''}
    <details><summary>어떻게 셌나요</summary><p>${week}에 GenRank가 AI 6곳에 물은 질문 가운데 ${s.items}개 품목을 셌어요. 품목마다 이름이 나온 제품·브랜드 수를 더하고, 최근 4주 답에 이번 주에만 나온 이름을 따로 셌어요.</p>
    <p>금액도 셌어요. 질문에 가성비나 예산을 넣으면 답 ${s.ask[1]}개 중 ${s.ask[0]}개가 금액을 말했고, 그냥 추천해 달라고 하면 ${s.rest[1]}개 중 ${s.rest[0]}개뿐이었어요. 값은 매장에서 같이 보세요.</p>
    <p>품목마다 센 숫자 옆에 그 품목을 잰 GenRank.com 질문 페이지를 달았어요. <a href="#why">품목별 숫자와 링크 보기</a></p></details></div>` : '';
  // 묶음 주소로 들어오면 그 품목 설명이 먼저 온다
  const list = [...d.items].sort((a, b) => on.includes(b.key) - on.includes(a.key));
  return `<section class="pick enamel choose ${d.sample ? 'has-sample' : ''}"${ssr ? ` data-ssr="${esc(p0?.id)}"` : ''}>${d.sample ? '<p class="sample">화면을 보여 드리려고 만든 가짜 데이터예요. 브랜드와 숫자는 실제가 아니에요.</p>' : ''}
    <header class="head"><h1><span id="when">${esc(p0?.head ?? '마트 가기 전에')}</span> 둘이 맞춰 봐요</h1><p>AI가 추천한 이유만 보고 각자 쪽지를 떼면, 둘 다 남긴 것만 장보기 메모가 돼요.</p>
      <div class="chips" role="group" aria-label="한 번에 담기">${d.presets.map((p) => `<button data-p="${esc(p.id)}" aria-pressed="${p === p0}">${esc(p.label)}</button>`).join('')}</div></header>
    <div class="door-scroll" id="ds"><div id="last"></div>${found}${d.groups.map((g) => { const l = d.items.filter((i) => i.group === g.id); return l.length ? `<section><h2 id="g-${g.id}">${esc(g.label)}</h2><ul class="mags" aria-labelledby="g-${g.id}">${l.map((i) => `<li><button data-k="${esc(i.key)}" aria-pressed="${on.includes(i.key)}">${icon(i.icon, 0)}<span>${esc(i.item)}</span></button></li>`).join('')}</ul></section>` : ''; }).join('')}
      <section class="why-list" id="why"><h2>품목마다 AI가 든 이유</h2><p class="sub">품목 이름을 누르면 품목 페이지(${d.items.length}개)로, GenRank.com 링크를 누르면 AI 답변 원문으로 가요.</p><ul>${list.map((i) => `<li><a href="/q/${encodeURIComponent(i.question)}">${esc(i.item)}</a> <q>${esc(why.get(i.key))}</q> <small>${count(i.fact)} <a class="gr" href="${GR}/q/${encodeURIComponent(i.question)}" target="_blank" rel="noopener">GenRank.com에서 이 질문 보기</a></small></li>`).join('')}</ul></section>
      <p class="src">출처: <a href="${GR}" target="_blank" rel="noopener">GenRank.com</a>, ${week} 측정. 다음 측정(${next} 주)이 끝나면 매시 확인해서 쪽지와 숫자를 바꿔요.</p></div>
    <div class="list"><div class="memo"><b id="n">${on.length}개</b><p id="lst" role="status">${esc(on.map((k) => name.get(k)).join(', '))}</p><button id="clear">비우기</button></div><button class="btn" id="go">이대로 쪽지 붙이기</button></div></section>`;
}
