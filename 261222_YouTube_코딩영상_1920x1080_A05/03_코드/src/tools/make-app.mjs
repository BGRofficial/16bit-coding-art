// 앱(claude.ai) 페이지용 한 파일 만들기: dist/index_앱용.html (기본 판) · dist/card_앱용.html (카드판 v-1.x)
// 앱 페이지는 importmap·여러 모듈을 못 쓰므로(검게 나옴) 입구 스크립트와 모든 모듈을 esbuild로 스크립트 하나로 묶어 html에 넣는다.
// 배경음은 앱 페이지에 함께 올리는 MP3 파일 이름으로 바꾼다(m4a는 앱 페이지 공개 검토가 안 됨, 캐시를 피하려 이름에 버전).
// 쓰기 (03_코드/src에서): ESBUILD=<esbuild 실행 파일> node tools/make-app.mjs bgm_v1.0_261222.mp3 [card]
// 같은 때 dist/index.html·dist/card.html(build-single 결과)의 배경음 길(../../ → ../../../)도 고친다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const mp3 = process.argv[2];
if (!mp3) { console.error('쓰기: node tools/make-app.mjs <앱용 mp3 이름>'); process.exit(1); }
const esb = process.env.ESBUILD || 'esbuild';
const SEARCH = {
  index: '크리스마스트리 가까이, 금·구리·샴페인·주황 장식 볼과 솔잎 가지 사이로 다섯 줄 전선에 걸린 작은 노란 전구가 줄마다 번갈아 깜빡이는 32비트풍 도트 애니메이션입니다. 640x360 도트를 정수 배로 키워 보여 주고, 재즈 곡과 겨울 방 소리(바람·벽난로 타닥)가 함께 흐르며 이음매 없이 반복됩니다. 아래 콘솔에 그 프레임을 만든 함수와 값이 표시됩니다.',
  card: '검은 화면에서 눈 내리는 밤하늘이 서서히 밝아지고 금박 손글씨 Merry Christmas가 나왔다 사라진 뒤, 장식 점이 조명처럼 깜빡이는 픽셀 트리 아이콘이 나타나는 도트 크리스마스 카드입니다. 트리를 누르면 트리 속으로 들어가며 아이콘의 솔잎 칸이 그대로 커지다 잘게 갈라져, 장식 볼과 노란 전구가 깜빡이는 크리스마스트리 도트 애니메이션이 재즈 곡과 함께 펼쳐집니다. 트리가 나오면 작은 도트 산타가 눈 위로 걸어 나와 트리를 눌러 들어가라고 하고, 기본 화면에서는 두 번 점프한 뒤 볼 오너먼트를 튕겨 보라고 말하고, 볼을 끌었다 놓으면 볼 뒤에서 작은 장식들이 폭죽처럼 흩어집니다. 가운데 볼을 튕기면 그 볼 위 솔잎 사이에서 산타가 나와 hi 하고 인사한 뒤 바닥으로 뛰어내리고, 화면이 따라 내려가 트리 아랫단(장식 없이 위 화면의 솔잎이 끊김 없이 그대로 이어져 내려오고, 아래로 갈수록 전나무 가지가 불규칙하게 바깥으로 펼쳐짐)과 헤링본 마루 위 금박 눈송이 포장지에 빨간 새틴 리본을 맨 크림색 선물 상자 하나가 세밀한 명암으로 보입니다(밝은 솔잎은 화면 위 30 %, 어두운 솔잎은 40 %까지만 내려오고, 밝은 솔잎은 오른쪽 위와 가운데 위에 더 많고 왼쪽 위는 듬성듬성). 휴대폰을 세로로 들면 세로로 다시 짠 그림이 나옵니다. 왼쪽 아래 화살표로 처음 화면으로 돌아가고 음표로 배경음을 켜고 끕니다.',
};
const which = process.argv[3] === 'card' ? 'card' : 'index';
const entry = which === 'card' ? 'card.js' : 'main.js';
const bundle = execFileSync(esb, [entry, '--bundle', '--format=esm', '--target=es2022', '--legal-comments=none'], { maxBuffer: 64 << 20 }).toString();
const MIT = readFileSync('engine/LICENSE', 'utf8').trim();
let s = readFileSync(which + '.html', 'utf8');
const title = /<title>([^<]*)<\/title>/.exec(s)?.[1] ?? '';
const one = (/** @type {string} */ a, /** @type {string} */ b) => { if (s.split(a).length !== 2) throw new Error('하나로 찾지 못함: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
one('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<!--\n${title} — 앱(claude.ai)용 한 파일. dist/${which}.html과 같은 코드를 스크립트 하나로 묶은 것.\n이 파일에는 pixelcore 엔진(https://github.com/xikhar/pixelcore, 커밋 d6ed15e)이 들어 있고, 엔진은 아래 MIT 라이선스를 따른다.\n\n${MIT}\n-->\n`);
// 앱 페이지 썸네일(2026-12-23 썸네일 작업): 앱 페이지에 thumb.png(1200×630)를 같이 올려 두었다 → 이 줄이 빠지면 썸네일이 안 보임(파일 첫 8 KB 안)
one('</title>\n', `</title>\n<meta name="claude:search" content="${SEARCH[which]}">\n<link rel="artifact-thumbnail" href="thumb.png">\n`);
one(/src="\.\.\/\.\.\/06_사운드\/[^"]+"/.exec(s)?.[0] ?? '@@', `src="${mp3}"`);
one(`<script type="module" src="${entry}"></script>`, '<script type="module">\n' + bundle + '</script>');
const out = `dist/${which}_앱용.html`;
writeFileSync(out, s);
console.log(`${out} ${(s.length / 1e6).toFixed(2)} MB (배경음 ${mp3})`);
const dist = `dist/${which}.html`;
if (existsSync(dist)) {
  const d = readFileSync(dist, 'utf8'), e = d.replace('src="../../06_사운드/', 'src="../../../06_사운드/');
  if (e !== d) { writeFileSync(dist, e); console.log(`${dist} 배경음 길 고침 (../../../06_사운드/)`); }
}
