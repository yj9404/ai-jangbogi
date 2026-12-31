// 품목별 물건 그림(100×122, 바닥은 y=120). 서버 화면(src/pages.js)과 앱이 같이 쓴다.
// public/icons.js는 빌드 때 이 파일로 만든다. {k}는 후보마다 다른 색이고, 외곽선 없이 빛과 그늘로만 그린다.
const sh = 'fill="#0000001f"'; // 그늘
const hi = 'fill="#ffffff66"'; // 빛

export const COLORS = {
  _: ['#2F6BF2', '#14A892', '#7A52E0', '#FF7FB8'],
  라면: ['#E8402A', '#B9202E', '#FF8A1F', '#FF9DB4'],
  생수: ['#2F6BF2', '#14A892', '#E8402A', '#17233F'],
  키친타월: ['#FF9DB4', '#7CC45A', '#7A52E0', '#2F6BF2'],
  이사: ['#FF8A1F', '#2F6BF2', '#14A892', '#E8402A'],
  매트리스: ['#7A52E0', '#2F6BF2', '#FF9DB4', '#14A892'],
};

export const ICONS = {
  라면: `<path d="M18 14h64v106H18z" fill="{k}"/><path d="M18 14h64v9H18zM18 111h64v9H18z" ${sh}/><path d="M70 23h12v88H70z" ${sh}/><path d="M24 28h6v76h-6z" ${hi}/><circle cx="50" cy="70" r="23" fill="#fff"/><path d="M34 72h32a16 16 0 0 1-32 0z" fill="{k}"/><path d="M37 71q0-9 5 0 1-9 5 0 1-9 5 0 1-9 5 0 1-9 5 0" fill="none" stroke="#F2B418" stroke-width="3"/>`,
  세탁세제: `<path d="M38 8h22v16H38z" fill="#fff"/><path d="M52 8h8v16h-8z" ${sh}/><path d="M32 22h32c13 0 18 11 18 22v68c0 5-4 8-8 8H26c-4 0-8-3-8-8V40c0-10 6-18 14-18z" fill="{k}"/><path d="M61 38c7 0 9 5 9 12v14c0 5-9 5-9 0z" fill="#DDEEF3"/><path d="M72 30c7 4 10 9 10 16v66c0 5-4 8-8 8h-4z" ${sh}/><path d="M26 72h48v32H26z" fill="#fff"/><path d="M34 90q8-9 16 0t16 0" fill="none" stroke="{k}" stroke-width="4" stroke-linecap="round"/>`,
  생수: `<path d="M40 4h20v11H40z" fill="{k}"/><path d="M40 15h20c1 10 15 11 15 26v72c0 4-3 7-7 7H32c-4 0-7-3-7-7V41c0-15 14-16 15-26z" fill="#BFE6F7"/><path d="M25 62h50v26H25z" fill="{k}"/><path d="M32 40h5v72h-5z" ${hi}/><path d="M66 32c6 3 9 6 9 12v69c0 4-3 7-7 7h-2z" ${sh}/><path d="M50 66c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z" fill="#fff"/>`,
  키친타월: `<path d="M16 34v74c0 7 15 12 34 12s34-5 34-12V34z" fill="#fff"/><path d="M66 45c11-2 18-6 18-11v74c0 5-7 9-18 11z" ${sh}/><ellipse cx="50" cy="34" rx="34" ry="13" fill="#F3F8FA"/><ellipse cx="50" cy="34" rx="11" ry="4.4" fill="#9DB6BE"/><path d="M16 80c8 8 60 8 68 0v18c-8 8-60 8-68 0z" fill="{k}"/>`,
  세탁기: `<path d="M20 20h60a6 6 0 0 1 6 6v88a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z" fill="{k}"/><path d="M20 20h60a6 6 0 0 1 6 6v14H14V26a6 6 0 0 1 6-6z" ${sh}/><path d="M76 40h10v74a6 6 0 0 1-6 6h-4z" ${sh}/><circle cx="26" cy="30" r="4.5" fill="#fff"/><path d="M52 26h24v8H52z" fill="#fff"/><circle cx="48" cy="79" r="28" fill="#fff"/><circle cx="48" cy="79" r="20" fill="#BFE6F7"/><path d="M28.5 83q10-8 19.5 0t19.5 0a20 20 0 0 1-39 0z" fill="#6DBDE3"/><path d="M36 67a17 17 0 0 1 11-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  식기세척기: `<path d="M20 20h60a6 6 0 0 1 6 6v88a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z" fill="{k}"/><path d="M20 20h60a6 6 0 0 1 6 6v12H14V26a6 6 0 0 1 6-6z" fill="#fff"/><path d="M76 38h10v76a6 6 0 0 1-6 6h-4z" ${sh}/><path d="M22 26h20v5H22z" fill="{k}"/><circle cx="76" cy="29" r="3.5" fill="{k}"/><path d="M24 50h48v54H24z" fill="#DDF1F7"/><path d="M24 92h48v12H24z" fill="#9FD0E2"/><circle cx="37" cy="78" r="12" fill="#fff"/><circle cx="37" cy="78" r="6" fill="#DDF1F7"/><circle cx="56" cy="80" r="10" fill="#fff"/><circle cx="56" cy="80" r="5" fill="#DDF1F7"/><path d="M28 54h5v34h-5z" ${hi}/>`,
  매트리스: `<path d="M8 50c0-6 4-10 10-10h64c6 0 10 4 10 10v44H8z" fill="{k}"/><path d="M8 50c0-6 4-10 10-10h64c6 0 10 4 10 10v44H8z" ${sh}/><path d="M18 62h28v18H18zM54 62h28v18H54z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M4 82h92v24a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="#fff"/><path d="M4 90h92v16a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="{k}"/><path d="M80 90h16v16a5 5 0 0 1-5 5H80z" ${sh}/><path d="M10 111h8v9h-8zM82 111h8v9h-8z" fill="#5B4636"/>`,
  침구: `<path d="M20 28h60a12 12 0 0 1 0 28H20a12 12 0 0 1 0-28z" fill="#fff"/><path d="M68 28h12a12 12 0 0 1 0 28H68z" ${sh}/><path d="M16 56h68a10 10 0 0 1 0 30H16a10 10 0 0 1 0-30z" fill="{k}"/><path d="M72 56h12a10 10 0 0 1 0 30H72z" ${sh}/><path d="M14 71h58" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><path d="M14 86h72a10 10 0 0 1 0 34H14a10 10 0 0 1 0-34z" fill="#fff"/><path d="M74 86h12a10 10 0 0 1 0 34H74z" ${sh}/><path d="M10 103h64" stroke="{k}" stroke-width="5"/>`,
  이사: `<path d="M4 46h58v60H4z" fill="{k}"/><path d="M52 46h10v60H52z" ${sh}/><path d="M12 62h32v26H12z" fill="#fff"/><path d="M28 66l11 9h-3v9H20v-9h-3z" fill="{k}"/><path d="M62 62h18l16 20v24H62z" fill="#fff"/><path d="M68 68h9l11 14H68z" fill="#9FD0E2"/><path d="M4 100h92v7H4z" fill="#3A4650"/><circle cx="24" cy="108" r="12" fill="#241310"/><circle cx="24" cy="108" r="5" fill="#C8CFD2"/><circle cx="77" cy="108" r="12" fill="#241310"/><circle cx="77" cy="108" r="5" fill="#C8CFD2"/>`,
  정수기: `<path d="M34 10h34a8 8 0 0 1 8 8v102H26V18a8 8 0 0 1 8-8z" fill="{k}"/><path d="M66 10h2a8 8 0 0 1 8 8v102H66z" ${sh}/><path d="M32 46h34v60H32z" fill="#DDF1F7"/><path d="M44 46h10v9H44z" fill="#5F7480"/><path d="M47.5 55h3v24h-3z" fill="#6DBDE3"/><path d="M39 78h20l-3 24H42z" fill="#fff"/><path d="M40.5 88h17L56 102H42z" fill="#6DBDE3"/><circle cx="40" cy="28" r="4" fill="#fff"/><circle cx="52" cy="28" r="4" fill="#fff" fill-opacity=".5"/><path d="M32 106h34v5H32z" fill="#5F7480"/>`,
  로봇청소기: `<path d="M30 22h40a6 6 0 0 1 6 6v76H24V28a6 6 0 0 1 6-6z" fill="#fff"/><path d="M66 22h4a6 6 0 0 1 6 6v76H66z" ${sh}/><path d="M34 32h24v5H34z" fill="{k}"/><path d="M34 48h32v30H34z" fill="#DDF1F7"/><path d="M34 62h32v16H34z" fill="#6DBDE3"/><path d="M8 100v8c0 7 19 12 42 12s42-5 42-12v-8z" fill="{k}"/><path d="M8 100v8c0 7 19 12 42 12s42-5 42-12v-8z" ${sh}/><ellipse cx="50" cy="100" rx="42" ry="13" fill="{k}"/><ellipse cx="50" cy="98" rx="15" ry="5" fill="#fff"/><path d="M18 97q8-6 20-7" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>`,
  공기청정기: `<path d="M24 26v84c0 6 12 10 26 10s26-4 26-10V26z" fill="{k}"/><path d="M62 34c9-2 14-5 14-8v84c0 4-6 7-14 9z" ${sh}/><path d="M30 60h32M30 70h32M30 80h32M30 90h32M30 100h32" stroke="#fff" stroke-opacity=".75" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="26" rx="26" ry="10" fill="#fff"/><ellipse cx="50" cy="26" rx="16" ry="5.5" fill="#5F7480"/><circle cx="46" cy="47" r="4" fill="#fff"/><path d="M36 12q6-6 0-11M50 10q6-6 0-10M64 12q6-6 0-11" fill="none" stroke="#9FD0E2" stroke-width="3.5" stroke-linecap="round"/>`,
  _기본: `<path d="M18 40h64l-5 80H23z" fill="{k}"/><path d="M70 40h12l-5 80h-9z" ${sh}/><path d="M34 40c0-24 32-24 32 0" fill="none" stroke="{k}" stroke-width="6"/>`,
};

export function icon(item, v = 0, cls = '') {
  const c = COLORS[item] || COLORS._;
  return `<svg class="ico ${cls}" viewBox="0 0 100 122" aria-hidden="true">${(ICONS[item] || ICONS._기본).replaceAll('{k}', c[v % c.length])}</svg>`;
}
