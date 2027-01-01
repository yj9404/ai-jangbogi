// src/icons.js와 src/home.js(서버와 공용)를 브라우저용 public/icons.js로 옮긴다.
import { writeFileSync } from 'node:fs';
import { COLORS, ICONS, icon } from '../src/icons.js';
import { homeBody } from '../src/home.js';
const out = `// 빌드 때 src/icons.js와 src/home.js에서 만든 파일입니다. 고칠 때는 src/icons.js나 src/home.js를 고치세요.
(() => {
const COLORS = ${JSON.stringify(COLORS)};
const ICONS = ${JSON.stringify(ICONS, null, 1)};
window.icon = ${icon.toString()};
window.homeBody = ${homeBody.toString()};
})();
`;
writeFileSync(new URL('../public/icons.js', import.meta.url), out);
console.log(`그림 ${Object.keys(ICONS).length}개 → public/icons.js`);
