// 앱(claude.ai) 페이지용 한 파일 만들기: dist/index_앱용.html
// 앱 페이지는 importmap·여러 모듈을 못 쓰므로(검게 나옴) main.js와 모든 모듈을 esbuild로 스크립트 하나로 묶어 html에 넣는다(A05 tools/make-app.mjs와 같은 방법).
// 배경음은 아직 없다(사용자가 곡을 주면 A05처럼 MP3 이름 인자를 더할 것).
// 쓰기 (03_코드/src에서): ESBUILD=<esbuild 실행 파일> node tools/make-app.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const esb = process.env.ESBUILD || 'esbuild';
const SEARCH = '해가 진 직후 어두운 청회색 하늘을, 안에서 빛나는 듯한 살구빛·산호빛·장밋빛 뭉게구름이 천천히 흘러가는 16비트풍 도트 애니메이션입니다. '
  + '높은 새털구름, 큰 뭉게구름, 낮은 조각구름이 서로 다른 빠르기로 오른쪽으로 가고, 앞에는 신호등 기둥과 전봇대, 전선, 나무가 거의 검은 실루엣으로 서 있으며 '
  + '오른쪽 노란 신호등 하나가 1초마다 깜빡이며 상자에 빛을 비춥니다. 480x270 도트를 4배로 키운 1920x1080 화면이 240초마다 이음매 없이 반복됩니다. '
  + '그림은 얇은 필름 테두리의 컷 하나에 한 장씩 보이고(가로 화면 16:9, 세로 화면 9:16), 휴대폰 세로 화면에서는 같은 도트 크기의 세로 그림(270x480)을 따로 그려 '
  + '전봇대·신호등·구름이 모두 보이며, 재생·배속 같은 조작은 필름 가장자리에 찍힌 글자처럼 놓여 있습니다.';
const bundle = execFileSync(esb, ['main.js', '--bundle', '--format=esm', '--target=es2022', '--legal-comments=none'], { maxBuffer: 64 << 20 }).toString();
const MIT = readFileSync('engine/LICENSE', 'utf8').trim();
let s = readFileSync('index.html', 'utf8');
const title = /<title>([^<]*)<\/title>/.exec(s)?.[1] ?? '';
const one = (/** @type {string} */ a, /** @type {string} */ b) => { if (s.split(a).length !== 2) throw new Error('하나로 찾지 못함: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
one('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<!--\n${title} — 앱(claude.ai)용 한 파일. dist/index.html과 같은 코드를 스크립트 하나로 묶은 것.\n이 파일에는 pixelcore 엔진(https://github.com/xikhar/pixelcore, 커밋 d6ed15e)이 들어 있고, 엔진은 아래 MIT 라이선스를 따른다.\n\n${MIT}\n-->\n`);
// 앱 페이지 썸네일: 앱 페이지에 thumb.png(1200×630)를 같이 올린다 → 이 줄이 빠지면 썸네일이 안 보임(파일 첫 8 KB 안)
one('</title>\n', `</title>\n<meta name="claude:search" content="${SEARCH}">\n<link rel="artifact-thumbnail" href="thumb.png">\n`);
one('<script type="module" src="main.js"></script>', '<script type="module">\n' + bundle + '</script>');
writeFileSync('dist/index_앱용.html', s);
console.log(`dist/index_앱용.html ${(s.length / 1e6).toFixed(2)} MB`);
