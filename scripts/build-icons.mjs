// src/icons.js(서버와 공용)를 브라우저용 public/icons.js로 옮긴다.
import { writeFileSync } from 'node:fs';
import { ICONS } from '../src/icons.js';
const out = `// 빌드 때 src/icons.js에서 만든 파일입니다. 고칠 때는 src/icons.js를 고치세요.
window.ICONS = ${JSON.stringify(ICONS, null, 1)};
window.icon = function (item, cls) {
  const body = window.ICONS[item] || window.ICONS._기본;
  return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 64 64" aria-hidden="true">' + body + '</svg>';
};
`;
writeFileSync(new URL('../public/icons.js', import.meta.url), out);
console.log(`그림 ${Object.keys(ICONS).length}개 → public/icons.js`);
