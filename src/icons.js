// 품목별 그림(서버 페이지와 화면이 같이 쓴다. public/icons.js는 빌드 때 이 파일로 만든다)(64×64). 선은 currentColor, 면은 --fill. 사진 대신 직접 그린 그림을 쓴다.
export const ICONS = {
  냉장고: '<rect x="18" y="5" width="28" height="54" rx="4" class="f"/><path d="M18 25h28"/><rect x="22" y="11" width="3" height="9" rx="1.5" class="k"/><rect x="22" y="30" width="3" height="13" rx="1.5" class="k"/>',
  세탁기: '<rect x="12" y="7" width="40" height="50" rx="5" class="f"/><path d="M12 18h40"/><circle cx="32" cy="37" r="13" class="w"/><circle cx="32" cy="37" r="7.5" class="f"/><circle cx="19" cy="12.5" r="1.6" class="k"/><circle cx="25" cy="12.5" r="1.6" class="k"/>',
  매트리스: '<rect x="10" y="18" width="17" height="9" rx="4" class="w"/><rect x="5" y="26" width="54" height="20" rx="6" class="f"/><path d="M5 36h54M19 26v20M33 26v20M47 26v20" class="t"/><path d="M10 46v5M54 46v5"/>',
  프라이팬: '<circle cx="25" cy="32" r="16" class="f"/><circle cx="25" cy="32" r="10" class="w t"/><rect x="40" y="29" width="20" height="6" rx="3" class="k"/>',
  정수기: '<rect x="18" y="6" width="28" height="52" rx="5" class="f"/><rect x="23" y="14" width="18" height="10" rx="2" class="w"/><path d="M29 30h6v5h-6z" class="k"/><path d="M32 35v6"/><rect x="22" y="44" width="20" height="4" rx="2" class="k"/>',
  로봇청소기: '<circle cx="32" cy="34" r="22" class="f"/><circle cx="32" cy="34" r="13" class="w"/><circle cx="32" cy="22" r="3" class="k"/><path d="M14 46l-4 4M50 46l4 4"/>',
  공기청정기: '<rect x="17" y="6" width="30" height="52" rx="8" class="f"/><path d="M23 18h18M23 24h18M23 30h18M23 36h18" class="t"/><circle cx="32" cy="48" r="3" class="k"/>',
  라면: '<path d="M10 28h44l-5 24a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3z" class="f"/><path d="M18 28c2-6 6-6 8 0M28 28c2-7 7-7 9 0M39 28c2-6 6-6 8 0"/><path d="M42 8l-10 18M50 10L36 26"/>',
  우유: '<path d="M22 14h20v40a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3z" class="f"/><path d="M22 14l4-8h12l4 8"/><rect x="26" y="28" width="12" height="14" rx="2" class="w"/>',
  세탁세제: '<path d="M18 16h28l2 8v30a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V24z" class="f"/><rect x="24" y="6" width="12" height="10" rx="2" class="k"/><path d="M40 10h6v6"/><rect x="22" y="30" width="20" height="14" rx="3" class="w"/>',
  키친타월: '<ellipse cx="32" cy="12" rx="14" ry="5" class="w"/><path d="M18 12v40c0 3 6 5 14 5s14-2 14-5V12" class="f"/><ellipse cx="32" cy="12" rx="4" ry="1.5" class="k"/><path d="M46 30v20" class="t"/>',
  침구: '<rect x="6" y="30" width="52" height="20" rx="5" class="f"/><path d="M6 40h52" class="t"/><rect x="10" y="18" width="20" height="13" rx="5" class="w"/><rect x="34" y="18" width="20" height="13" rx="5" class="w"/><path d="M10 50v4M54 50v4"/>',
  식기세척기: '<rect x="12" y="6" width="40" height="52" rx="5" class="f"/><path d="M12 16h40"/><circle cx="19" cy="11" r="1.6" class="k"/><rect x="38" y="9" width="9" height="4" rx="2" class="k"/><path d="M20 34h24M20 42h24" class="t"/><rect x="18" y="24" width="28" height="26" rx="3" class="w t"/>',
  이사: '<rect x="4" y="18" width="34" height="28" rx="3" class="f"/><path d="M38 26h12l8 10v10H38z" class="w"/><circle cx="16" cy="48" r="5" class="w"/><circle cx="48" cy="48" r="5" class="w"/><path d="M12 28h16M12 34h12" class="t"/>',
  생수: '<path d="M26 6h12v6l4 6v38a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3V18l4-6z" class="f"/><path d="M26 12h12"/><path d="M22 28h20M22 44h20" class="t"/><path d="M32 33c-3 4-3 6 0 7 3-1 3-3 0-7z" class="k"/>',
  _기본: '<path d="M14 22h36l-3 32H17z" class="f"/><path d="M24 22c0-8 16-8 16 0"/>',
};

export function icon(item, cls) {
  const b = ICONS[item] || ICONS._기본;
  return `<svg class="ico ${cls || ''}" viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
}
