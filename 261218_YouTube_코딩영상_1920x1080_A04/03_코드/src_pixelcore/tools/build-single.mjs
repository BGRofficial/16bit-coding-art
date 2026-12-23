// 한 파일 실행본 만들기: index.html + main.js에서 이어지는 모듈 전부를 dist/index.html 하나에 넣는다.
// 모듈은 importmap의 data: 주소(base64)로 들어가고, 서로 부르는 './x.js' 는 '@app/<경로>' 로 바뀐다.
// (pixelcore의 scripts/build-single.mjs와 같은 꼴. 그 스크립트가 이 저장소에 없어 A04 v1.3에서 같은 일을 하도록 새로 씀)
// 줄 전체가 주석인 줄만 뺀다(코드 옆 주석은 그대로). 그림은 작업용 원본과 같다.
// 사용: node tools/build-single.mjs [index.html] [dist/index.html]   (src_pixelcore 폴더에서)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, process.argv[2] || 'index.html');
const out = resolve(root, process.argv[3] || 'dist/index.html');

// 고정 import/export … from './x.js', import './x.js', 그리고 동적 import('./x.js') (뒤에 '.'이 붙는 JSDoc 형 표기 import('./x.js').T 는 뺀다)
const SPEC = /(\b(?:import|export)\s[^'";]*?\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])(\.\.?\/[^'"]+)\2(?!\s*\)\.)/g;
const key = (abs) => '@app/' + relative(root, abs).split(sep).join('/');

// 줄 전체가 주석인 줄(// …, 한 줄 /* … */, 줄 처음에서 열려 줄 끝에서 닫히는 여러 줄 /* … */)만 뺀다
function stripCommentLines(text) {
  const keep = [];
  /** @type {string[] | null} */ let block = null;        // 여러 줄 주석을 모아 두었다가, 닫는 줄 뒤에 코드가 있으면 통째로 되살린다
  for (const l of text.split('\n')) {
    const t = l.trim();
    if (block) {
      block.push(l);
      if (t.includes('*/')) { if (!t.endsWith('*/')) keep.push(...block); block = null; }
      continue;
    }
    if (t.startsWith('//')) continue;
    if (t.startsWith('/*')) {
      const close = t.indexOf('*/', 2);
      if (close < 0) { block = [l]; continue; }
      if (close === t.length - 2) continue;
    }
    keep.push(l);
  }
  if (block) keep.push(...block);
  return keep.join('\n');
}

/** @type {Map<string, string>} */ const mods = new Map();
function visit(abs) {
  const k = key(abs);
  if (mods.has(k)) return;
  mods.set(k, '');                                         // 먼저 자리를 잡아 서로 부르는 모듈에서 멈춘다
  const text = stripCommentLines(readFileSync(abs, 'utf8'));
  const deps = [];
  const body = text.replace(SPEC, (_, head, q, rel) => {
    const dep = resolve(dirname(abs), rel);
    deps.push(dep);
    return head + q + key(dep) + q;
  });
  mods.set(k, body);
  for (const d of deps) visit(d);
}

const html = readFileSync(src, 'utf8');
const TAG = /<script type="module" src="([^"]+)"><\/script>/;
const m = html.match(TAG);
if (!m) throw new Error('<script type="module" src=...> 를 찾지 못함');
const entry = resolve(dirname(src), m[1]);
visit(entry);

const imports = {};
for (const [k, body] of mods) imports[k] = 'data:text/javascript;base64,' + Buffer.from(body, 'utf8').toString('base64');
const map = `<script type="importmap">${JSON.stringify({ imports })}</script>\n`;

let page = html.replace(TAG, `<script type="module">import '${key(entry)}';</script>`);
if (page.indexOf('<meta charset="utf-8">\n') < 0) throw new Error('<meta charset> 자리를 찾지 못함');
page = page.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + map);   // importmap은 모듈보다 먼저
// v1.5: <audio src="../../06_사운드/…"> 같은 상대 길을 출력 파일 자리에서 다시 잡는다 (dist/는 한 단계 깊어 ../../../06_사운드/)
page = page.replace(/(<audio\b[^>]*\bsrc=")(\.\.?\/[^"]+)"/g, (_, head, p) => {
  const abs = resolve(dirname(src), p), rel = relative(dirname(out), abs).split(sep).join('/');
  return head + (rel.startsWith('.') ? rel : './' + rel) + '"';
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`${relative(root, out)}: 모듈 ${mods.size}개, ${(Buffer.byteLength(page) / 1e6).toFixed(2)}MB`);
