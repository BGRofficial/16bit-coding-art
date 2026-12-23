// 앱(claude.ai) 페이지용 한 파일 만들기: dist/index_앱용.html
// 앱 페이지는 importmap·여러 모듈을 못 쓰므로(검게 나옴) main.js와 모든 모듈을 esbuild로 스크립트 하나로 묶어 index.html에 넣는다.
// (A05 크리스마스 트리의 tools/make-app.mjs와 같은 방법)
// v1.5: 배경음은 앱 페이지에 함께 올리는 MP3 파일 이름으로 바꾼다(m4a는 앱 페이지 공개 검토가 안 됨, 캐시를 피하려 이름에 버전).
// 앱 페이지에는 thumb.png(썸네일, 2026-12-23)도 같이 올라가 있다 → 이 파일 첫 8 KB 안에 artifact-thumbnail 줄을 넣는다(빠지면 썸네일이 안 보임).
// 쓰기 (03_코드/src_pixelcore에서): ESBUILD=<esbuild 실행 파일> node tools/make-app.mjs bgm_v1.5_261223.mp3
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const mp3 = process.argv[2];
if (!mp3) { console.error('쓰기: node tools/make-app.mjs <앱용 mp3 이름>'); process.exit(1); }
const esb = process.env.ESBUILD || 'esbuild';
const bundle = execFileSync(esb, ['main.js', '--bundle', '--format=esm', '--target=es2022', '--legal-comments=none'], { maxBuffer: 64 << 20 }).toString();
if (/<\/script/i.test(bundle)) throw new Error('묶음 안에 </script 가 있어 페이지가 깨짐');
const MIT = readFileSync('engine/LICENSE', 'utf8').trim();
let s = readFileSync('index.html', 'utf8');
const title = /<title>([^<]*)<\/title>/.exec(s)?.[1] ?? '';
const one = (/** @type {string} */ a, /** @type {string} */ b) => { if (s.split(a).length !== 2) throw new Error('하나로 찾지 못함: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
one('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<!--\n${title} — 앱(claude.ai)용 한 파일. dist/index.html과 같은 코드를 스크립트 하나로 묶은 것.\n이 파일에는 pixelcore 엔진(https://github.com/xikhar/pixelcore, 커밋 d6ed15e)이 들어 있고, 엔진은 아래 MIT 라이선스를 따른다.\n\n${MIT}\n-->\n`);
one('</title>\n', '</title>\n<meta name="claude:search" content="노을 진 강변 길을 초록 오토바이가 달리고 라이더의 검은 판초가 바람에 펄럭이는 16비트 도트 애니메이션입니다. 화면 모양에 맞춰 하늘·강·풀 둑을 더 그려 검은 여백 없이 꽉 채우고, 도트는 정수 배로 키워 보여 주며 3분마다 이음매 없이 처음으로 돌아갑니다. 어쿠스틱 포크 곡과 달리는 바람·노면·작은 엔진 소리가 함께 흐르고 바퀴가 도로 이음매를 넘을 때마다 덜컹 소리가 납니다. 아래 콘솔에 그 프레임을 만든 함수와 값이 표시되고, 재생·배속·시간 막대로 조작하는 레트로 게임 화면 같은 코딩 아트입니다.">\n<link rel="artifact-thumbnail" href="thumb.png">\n');
one(/src="\.\.\/\.\.\/06_사운드\/[^"]+"/.exec(s)?.[0] ?? '@@', `src="${mp3}"`);
one('<script type="module" src="main.js"></script>', '<script type="module">\n' + bundle + '</script>');
writeFileSync('dist/index_앱용.html', s);
console.log(`dist/index_앱용.html ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB (배경음 ${mp3})`);
