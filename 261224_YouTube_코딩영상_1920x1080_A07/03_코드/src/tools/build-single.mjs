// 한 파일 실행본 만들기: dist/index.html
// index.html이 부르는 main.js에서 시작해 import로 이어진 모든 모듈(엔진 포함)을 찾아, 각 모듈을 data: 주소(base64)로 바꿔
// importmap 하나에 넣는다. 모듈 안의 상대 경로('./x.js', '../y.js')는 '@app/<경로>' 이름으로 바꾼다.
// 서버 없이 파일을 더블클릭해도 열린다(브라우저가 file://에서 모듈을 막는 문제를 피함). 앱(claude.ai) 페이지용은 tools/make-app.mjs.
// 쓰기 (03_코드/src에서): node tools/build-single.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { posix } from 'node:path';

/** @type {Map<string, string>} 경로 → 고친 소스 */
const mods = new Map();
/** @type {string[]} */ const skipped = [];
// 정적 import·export … from·import '…'·동적 import('…') 의 상대 경로
const RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;

/** @param {string} path 03_코드/src 기준 경로 */
function add(path) {
  if (mods.has(path)) return;
  if (!existsSync(path)) throw new Error('모듈이 없음: ' + path);
  mods.set(path, '');
  const dir = posix.dirname(path);
  const deps = [];
  const src = readFileSync(path, 'utf8').replace(RE, (m, pre, q, rel) => {
    const to = posix.normalize(posix.join(dir, rel));
    if (!existsSync(to)) { skipped.push(`${path}: ${rel}`); return m; }   // 주석 속 예시 코드 등 (실제로 부르지 않음)
    deps.push(to);
    return `${pre}${q}@app/${to}${q}`;
  });
  mods.set(path, src);
  for (const d of deps) add(d);
}
add('main.js');

const imports = {};
for (const [p, src] of mods) imports['@app/' + p] = 'data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64');
let s = readFileSync('index.html', 'utf8');
const one = (/** @type {string} */ a, /** @type {string} */ b) => { if (s.split(a).length !== 2) throw new Error('하나로 찾지 못함: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
one('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<script type="importmap">${JSON.stringify({ imports })}</script>\n`);
one('<script type="module" src="main.js"></script>', `<script type="module">import '@app/main.js';</script>`);
if (!existsSync('dist')) mkdirSync('dist');
writeFileSync('dist/index.html', s);
console.log(`dist/index.html 모듈 ${mods.size}개, ${(s.length / 1e6).toFixed(2)} MB`);
if (skipped.length) console.log('없는 파일이라 그대로 둔 경로(주석 속 예시):', skipped.join(' · '));
