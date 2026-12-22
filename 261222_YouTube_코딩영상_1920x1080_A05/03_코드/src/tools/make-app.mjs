// 앱(claude.ai) 페이지용 한 파일 만들기: dist/index_앱용.html
// 앱 페이지는 importmap·여러 모듈을 못 쓰므로(검게 나옴) main.js와 모든 모듈을 esbuild로 스크립트 하나로 묶어 index.html에 넣는다.
// 배경음은 앱 페이지에 함께 올리는 MP3 파일 이름으로 바꾼다(m4a는 앱 페이지 공개 검토가 안 됨, 캐시를 피하려 이름에 버전).
// 쓰기 (03_코드/src에서): ESBUILD=<esbuild 실행 파일> node tools/make-app.mjs bgm_v1.0_261222.mp3
// 같은 때 dist/index.html(build-single 결과)의 배경음 길(../../ → ../../../)도 고친다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const mp3 = process.argv[2];
if (!mp3) { console.error('쓰기: node tools/make-app.mjs <앱용 mp3 이름>'); process.exit(1); }
const esb = process.env.ESBUILD || 'esbuild';
const bundle = execFileSync(esb, ['main.js', '--bundle', '--format=esm', '--target=es2022', '--legal-comments=none'], { maxBuffer: 64 << 20 }).toString();
const MIT = readFileSync('engine/LICENSE', 'utf8').trim();
let s = readFileSync('index.html', 'utf8');
const title = /<title>([^<]*)<\/title>/.exec(s)?.[1] ?? '';
const one = (/** @type {string} */ a, /** @type {string} */ b) => { if (s.split(a).length !== 2) throw new Error('하나로 찾지 못함: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
one('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<!--\n${title} — 앱(claude.ai)용 한 파일. dist/index.html과 같은 코드를 스크립트 하나로 묶은 것.\n이 파일에는 pixelcore 엔진(https://github.com/xikhar/pixelcore, 커밋 d6ed15e)이 들어 있고, 엔진은 아래 MIT 라이선스를 따른다.\n\n${MIT}\n-->\n`);
one('</title>\n', '</title>\n<meta name="claude:search" content="크리스마스트리 가까이, 금·구리·샴페인·주황 장식 볼과 솔잎 가지 사이로 다섯 줄 전선에 걸린 작은 노란 전구가 줄마다 번갈아 깜빡이는 32비트풍 도트 애니메이션입니다. 640x360 도트를 정수 배로 키워 보여 주고, 재즈 곡과 겨울 방 소리(바람·벽난로 타닥)가 함께 흐르며 이음매 없이 반복됩니다. 아래 콘솔에 그 프레임을 만든 함수와 값이 표시됩니다.">\n');
one(/src="\.\.\/\.\.\/06_사운드\/[^"]+"/.exec(s)?.[0] ?? '@@', `src="${mp3}"`);
one('<script type="module" src="main.js"></script>', '<script type="module">\n' + bundle + '</script>');
writeFileSync('dist/index_앱용.html', s);
console.log(`dist/index_앱용.html ${(s.length / 1e6).toFixed(2)} MB (배경음 ${mp3})`);
if (existsSync('dist/index.html')) {
  const d = readFileSync('dist/index.html', 'utf8'), e = d.replace('src="../../06_사운드/', 'src="../../../06_사운드/');
  if (e !== d) { writeFileSync('dist/index.html', e); console.log('dist/index.html 배경음 길 고침 (../../../06_사운드/)'); }
}
