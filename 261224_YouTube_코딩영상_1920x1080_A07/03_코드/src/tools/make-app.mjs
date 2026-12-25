// 앱(claude.ai) 페이지용 한 파일 만들기: dist/index_앱용.html
// 앱 페이지는 importmap·여러 모듈을 못 쓰므로(검게 나옴) main.js와 모든 모듈을 esbuild로 스크립트 하나로 묶어 html에 넣는다(A05·A06 tools/make-app.mjs와 같은 방법).
// 배경음은 없다(사용자가 곡을 주면 A05처럼 MP3 이름 인자를 더할 것).
// 쓰기 (03_코드/src에서): ESBUILD=<esbuild 실행 파일> node tools/make-app.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const esb = process.env.ESBUILD || 'esbuild';
const SEARCH = '화면 가운데에 가만히 떠 있는 블랙홀 뒤로 은하수 띠와 십자 모양 별이 오른쪽에서 왼쪽으로 흘러가는 32비트풍 도트 애니메이션입니다. '
  + '블랙홀 가까이 지나는 별빛은 일반상대론 빛 경로 계산대로 휘어 고리(아인슈타인 고리)로 늘어났다가 펴지고, 블랙홀 뒤를 지나는 별은 두 개의 상으로 갈라지며 밝아집니다. '
  + '블랙홀은 검은 그림자, 1도트 광자 고리, 주황 다섯 단계로만 칠한 강착원반(뒤쪽 원반이 그림자 위로 휘어 보임)으로 그렸고, 원반 바깥 끝은 듬성한 도트들이 모여들며 원반을 이루고, 화면 밖에서 공전하며 들어온 소행성이 카메라 곁을 크게 스쳐 멀어지며 작아지고(원근법), 이따금 날아온 돌과 부딪쳐 번쩍이며 모난 조각으로 갈라지며, 원반 바깥에서 부서지면 가느다란 흰 실(조석 꼬리)이 되어 원반을 한 바퀴 넘게 감으며 빨려 듭니다. '
  + '그림을 손가락이나 마우스로 끌면 블랙홀 둘레를 돌며 다른 각도에서 볼 수 있습니다. 640x360 도트를 3배로 키운 1920x1080 화면(휴대폰 세로 화면에서는 같은 도트 크기의 세로 그림 360x640)이 '
  + '240초마다 이음매 없이 반복되고, 아래 콘솔에 그 프레임을 만든 값이 표시됩니다.';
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
