// @ts-check
// A05 크리스마스 카드판의 인트로: 검은 화면 → 눈 내리는 밤하늘이 서서히 밝아짐(별이 하나씩 돋고 눈이 세 겹으로 내림, 아래는 쌓인 눈)
// → 금박 손글씨 Merry / Christmas가 0.5초 페이드 인, 잠시 머물다 0.5초 페이드 아웃
// → 트리 아이콘(사용자가 준 트리 그림을 48줄로 줄여 다시 찍은 것)이 0.5초 페이드 인, 장식 점이 조명처럼 번갈아 깜빡이며 누르기를 기다림
// → 트리를 누르면 장식 점이 다 켜지고 트리 한가운데로 들어감(도트가 커지는 확대, 가까이 갈수록 솔잎 결이 보임, 장식 점·눈이 옆으로 지나감)
// → 화면이 다 솔잎이 되면 솔잎 사이가 가운데부터 벌어지며 기본 화면(볼 오너먼트 트리)이 드러남
// (v-1.9. v-1.6~1.8은 트리 먼저 → 누르면 글씨 → 밤하늘이 흐려지며 기본 화면, v-1.5~1.7은 밤하늘 대신 종이 질감).
// 그림은 도트 하나 = 기기 픽셀 k개(정수)인 작은 캔버스에 직접 찍고 CSS로 키운다(image-rendering: pixelated). 엔진(pixelcore)은 쓰지 않는다.
// 모든 그림은 시각 t(초)의 함수: 같은 t면 같은 그림(캡처·시험용 ?introt=). 눈송이도 상태 없이 t로 자리를 셈.
import { clamp, hash, rng, mix } from './period.js';

/** 카드판 버전. 카드 화면(card.html·card.js·card_intro.js, 카드에서 보이는 그림)을 고칠 때만 올린다(v-1.5 → v-1.6 …). 기본 트리 판(v1.x)만 고치면 그대로.
 * v-1.7: 휴대폰 세로면 기본 화면이 세로로 다시 짠 트리 그림(tree.js *_PORT, 가로 그림은 그대로)
 * v-1.8: 인트로 바탕이 종이 → 눈 내리는 밤하늘, 글씨가 금박 손글씨(Norican), 트리 아이콘 64 → 48줄
 * v-1.9: 순서가 글씨 → 트리, 트리를 누르면 트리 안으로 들어간 뒤 솔잎 사이로 기본 화면(볼 오너먼트)
 * v-1.10: 트리 아이콘(과 들어갈 때 솔잎 속) 초록을 기본 화면 솔잎 색(올리브 초록)으로 */
export const CARD_VERSION = 'v-1.10';

// ---- 트리 아이콘 (48줄): 사용자 그림(투명 바탕)의 불투명 부분을 48줄로 줄여 반을 넘게 덮은 칸 + 장식 구멍은 메움.
// '#' 초록, '=' 흰 띠(원본의 가는 흰 줄, 줄인 띠 몫이 위아래보다 큰 칸 1도트), '*' 별(작아서 뭉개지므로 손으로 찍음), '.' 빈칸
const TREE_ROWS = [
  '................**................',
  '................**................',
  '.............********.............',
  '..............******..............',
  '...............****...............',
  '..............**..**..............',
  '..............*....*..............',
  '................##................',
  '................##................',
  '...............####...............',
  '...............####...............',
  '..............######..............',
  '.............#######..............',
  '............#######==.............',
  '............######=###............',
  '..........#######=######..........',
  '..........#####==#######..........',
  '...........====######==...........',
  '...........############...........',
  '...........#=##########...........',
  '..........###=##########..........',
  '.........#####==#########.........',
  '........########=#########........',
  '.......##########===#######.......',
  '.........==#########=====.........',
  '.........################.........',
  '.........#############=##.........',
  '........############==####........',
  '.......############=#######.......',
  '......###########==#########......',
  '....###########==#############....',
  '....########===###############....',
  '......======##############=#......',
  '.......##################=#.......',
  '......#################==###......',
  '.....################==######.....',
  '....###############==#########....',
  '...#############===############...',
  '..#=============################..',
  '##################################',
  '##################################',
  '........######..##..######........',
  '........####...####...####........',
  '...............####...............',
  '...............####...............',
  '...............####...............',
  '...............####...............',
  '...........############...........',
];
export const TREE = { w: 34, h: 48, star: 7, ray: { y: 2, l: 13, r: 20, top: 0, c0: 16, c1: 17 } };   // ray: 별 빛줄기 자리 (별 가장 넓은 줄 y의 왼쪽·오른쪽 끝, 맨 위 줄 top의 두 칸 c0·c1)
/** 장식 점 7개 (원본 구멍 자리를 48줄로 줄인 것): 중심, 반지름(도트), 무리(0·1이 번갈아 켜짐) */
export const BULBS = [
  { x: 15.3, y: 13.2, r: 0.62, g: 0 }, { x: 20.2, y: 20.3, r: 0.60, g: 1 }, { x: 12.3, y: 27.4, r: 0.92, g: 0 }, { x: 22.8, y: 29.7, r: 0.91, g: 1 },
  { x: 16.5, y: 33.7, r: 0.60, g: 0 }, { x: 9.2, y: 36.3, r: 0.91, g: 1 }, { x: 25.7, y: 37.1, r: 0.62, g: 0 },
];

// ---- 손글씨 ----
/** 손글씨 두 줄 (tools/card_script_text.py가 만든 것, 글씨체 Norican · OFL). m = Merry, c = Christmas, '.' = 빈칸 */
const SCRIPT = {
  S: { w: 111, h: 39, rows: ['39.2m5.1m64.','38.3m4.2m64.','37.3m4.3m64.','37.3m4.3m64.','36.4m3.4m64.','36.1m1.2m3.4m64.','36.1m1.2m2.1m1.2m11.2m4.2m46.','35.1m2.2m2.1m1.2m5.4m2.2m4.2m4.2m3.1m36.','35.1m2.2m1.1m2.2m4.2m2.1m2.4m2.4m2.2m2.2m36.','34.1m3.3m3.2m3.2m3.1m3.3m3.3m1.2m3.2m36.','34.1m3.3m2.3m3.6m2.3m3.3m2.2m3.2m36.','33.1m4.2m3.3m3.2m1.1m3.1m1.2m2.1m1.2m2.2m3.1m2.1m34.','33.1m4.2m3.3m2.3m4.1m2.1m2.1m2.1m2.3m2.2m1.1m35.','32.1m5.1m4.8m2.2m2.2m1.1m2.7m1.4m36.','31.2m5.1m4.4m2.5m3.3m3.3m1.4m1.2m37.','11.4c14.3m12.1m26.3m37.','8.9c7.2c2.3m38.4m38.','6.4c4.4c5.3c2.1m39.2m1.2m38.','5.3c7.3c5.3c42.1m2.1m39.','4.3c8.4c4.3c20.2c20.3m40.','3.3c9.4c3.4c19.4c13.3c46.','3.3c9.3c4.3c20.3c13.3c47.','2.3c9.2c6.3c36.3c47.','1.3c8.3c6.4c35.4c47.','1.3c6.3c8.3c10.2c24.3c48.','1.3c17.3c4.2c3.3c16.4c4.3c12.1c6.1c11.2c7.4c4.','1.3c17.3c2.5c2.3c7.3c4.5c3.9c1.2c3.4c3.4c7.7c4.5c4.','4c16.4c1.6c2.7c3.3c4.4c5.3c5.3c2.5c2.5c5.3c2.3c4.4c6.','4c16.3c1.2c1.3c5.5c2.3c4.4c6.3c5.3c1.2c1.3c1.2c1.3c4.3c3.3c4.3c7.','4c16.4c3.3c4.5c3.3c4.4c6.3c4.6c2.5c2.3c3.3c4.3c4.4c6.','4c16.4c3.3c3.2c1.3c3.3c5.4c4.4c4.5c3.4c3.3c2.3c5.3c4.5c5.','4c15.4c4.2c3.2c1.3c4.3c4.6c3.3c5.4c3.4c4.3c2.3c5.2c5.6c4.','4c14.4c5.2c2.2c2.3c3.3c4.2c1.5c2.3c5.4c3.4c4.3c1.4c4.3c4.7c2.2c','1.4c12.5c5.2c1.2c3.2c3.4c3.2c3.9c4.4c4.4c3.3c2.3c5.3c3.2c2.4c1.2c1.','1.5c9.7c4.6c2.3c2.5c2.2c4.9c2.6c3.4c4.3c1.5c3.4c2.2c4.5c2.','2.5c6.4c1.3c5.5c3.3c1.2c1.3c1.3c5.3c1.4c1.6c4.4c4.9c2.8c5.4c3.','3.12c3.3c5.4c4.5c2.7c4.3c2.6c2.3c4.3c4.5c1.7c1.4c1.2c4.3c4.','4.10c4.3c5.2c6.3c4.3c3.6c5.4c3.3c4.3c4.3c4.4c3.3c3.6c6.','5.6c100.'] },
  L: { w: 190, h: 67, rows: ['68.1m10.2m109.','66.3m8.4m109.','65.4m7.5m109.','64.5m7.4m110.','64.5m6.5m110.','63.6m6.5m110.','63.6m5.6m110.','62.7m5.1m1.4m110.','62.7m4.2m1.4m110.','61.2m1.5m4.1m2.3m111.','61.2m1.5m3.2m1.4m20.1m10.1m79.','60.2m2.5m3.1m2.4m18.4m7.3m79.','60.2m2.4m3.2m2.4m10.4m4.3m7.4m79.','59.2m3.4m3.1m3.4m8.8m2.3m7.4m7.3m5.3m61.','59.2m3.4m2.2m3.4m7.3m3.3m2.8m3.7m3.3m5.3m61.','58.3m3.4m1.2m3.4m7.3m4.3m4.5m5.6m2.4m4.4m61.','58.2m4.4m1.1m4.4m6.4m4.3m3.6m5.5m3.3m5.3m62.','58.2m4.6m4.4m6.4m4.2m3.6m5.6m3.3m5.3m62.','57.2m5.5m5.4m5.10m3.2m1.4m4.2m1.3m3.4m5.3m62.','57.2m5.5m5.4m5.4m2.2m5.1m2.3m4.2m2.3m3.4m4.3m4.1m58.','56.2m6.4m6.4m4.4m9.2m2.3m3.2m2.3m3.4m5.3m2.3m58.','56.2m6.4m6.4m3.5m8.2m2.3m3.2m3.3m2.5m5.3m1.3m59.','55.2m7.3m7.4m2.7m5.3m3.3m2.2m3.4m1.6m3.8m60.','54.3m7.3m7.7m2.4m4.3m4.6m4.20m62.','53.3m8.2m8.6m4.8m6.5m5.5m2.7m1.4m63.','51.4m9.2m8.5m6.6m7.3m7.4m4.4m3.3m64.','20.4c25.5m21.2m44.5m64.','15.12c21.5m67.6m64.','13.15c13.4c3.4m66.3m2.2m65.','11.8c4.6c11.5c3.3m66.3m2.3m65.','10.6c8.6c9.6c71.3m3.2m66.','9.5c11.6c8.5c72.2m3.2m67.','8.5c12.6c8.5c36.1c35.3m1.2m68.','7.5c13.7c6.6c34.5c34.4m69.','6.5c15.6c6.6c33.6c24.4c79.','5.5c16.6c6.5c34.6c23.4c80.','4.5c17.5c7.5c34.6c22.5c80.','4.5c16.5c7.6c34.5c23.5c80.','3.5c15.5c9.6c35.2c24.5c81.','3.5c13.5c11.5c62.5c81.','2.5c12.5c13.5c61.6c81.','2.5c11.5c13.6c17.3c41.5c82.','1.6c10.4c15.5c17.4c41.5c82.','1.5c11.2c17.5c16.5c28.5c7.6c70.5c7.','1.5c30.5c5.6c4.6c25.8c6.14c11.5c8.5c14.9c9.8c6.','1.5c29.6c4.7c4.5c13.5c7.9c4.15c2.5c4.6c6.7c12.11c8.8c7.','6c29.5c3.9c5.7c1.3c6.4c7.8c8.6c8.5c4.8c4.9c9.5c3.5c7.8c8.','6c29.5c2.10c5.11c5.5c7.5c11.6c8.5c3.9c3.10c8.5c4.5c6.5c12.','6c28.6c1.11c7.9c5.5c6.6c11.5c8.6c2.10c2.11c6.5c6.5c6.5c12.','6c28.9c4.5c8.7c5.6c6.6c11.5c8.5c2.3c3.4c2.3c3.6c5.5c7.4c7.6c11.','6c28.8c5.4c8.8c5.5c7.7c9.6c8.5c1.3c4.4c1.3c5.5c5.5c6.5c7.7c10.','6c28.7c6.4c7.9c5.5c8.7c8.6c7.9c4.5c1.2c6.4c5.5c7.5c7.7c10.','6c27.7c6.5c6.3c1.5c6.5c8.8c7.5c8.8c5.8c5.5c4.5c8.5c8.8c8.','6c27.6c7.4c6.3c2.5c5.5c8.10c6.5c8.7c6.7c6.5c4.5c8.4c8.10c7.','7c26.6c7.4c5.3c2.5c6.5c8.11c4.6c8.7c6.6c7.5c3.5c8.5c7.11c6.1c','1.6c25.6c8.4c4.3c3.5c6.5c7.3c1.8c4.6c7.7c6.7c6.5c4.5c8.5c6.3c1.9c4.2c','1.6c24.7c8.3c4.3c3.5c6.6c6.3c3.7c3.6c8.7c6.7c6.5c3.6c8.5c5.3c3.8c3.3c','1.7c21.9c7.4c3.3c4.5c4.7c6.3c4.7c2.7c7.8c6.6c7.5c2.7c8.5c4.3c5.7c1.4c1.','1.8c19.9c8.4c2.3c5.4c4.8c5.3c6.15c5.9c6.7c6.5c2.8c7.6c3.3c7.5c1.4c2.','2.8c16.5c1.5c8.4c1.4c4.5c3.9c4.3c7.15c4.10c6.6c7.5c1.9c6.7c2.4c7.9c3.','2.9c13.5c2.6c7.9c5.5c2.4c1.5c3.4c8.7c1.6c3.10c7.6c7.15c5.13c9.7c4.','3.10c8.7c3.5c8.8c6.5c1.4c2.5c1.6c8.6c2.12c1.6c7.6c6.9c1.7c2.3c1.12c8.5c6.','4.22c5.5c8.7c7.8c4.8c1.4c7.4c4.11c2.6c6.6c7.7c3.11c2.8c1.3c8.4c7.','5.20c6.5c8.6c8.7c5.7c2.5c5.4c6.8c4.5c7.6c7.6c5.9c3.7c2.5c4.5c8.','6.17c7.5c9.4c10.6c6.6c4.11c8.7c5.5c7.6c7.5c6.8c4.5c5.11c10.','8.13c23.3c12.3c9.3c8.7c11.4c33.2c9.5c7.3c8.7c12.','11.6c173.'] },
};

// ---- 색 ----
// 밤하늘: 위(깊은 남색) → 아래(지평선 쪽 조금 밝은 남색) 12단, 4×4 바이어 무늬로 섞음
const SKY = [0x020309, 0x04060f, 0x060915, 0x080c1b, 0x0a0f22, 0x0c1329, 0x0f1730, 0x121b38, 0x151f40, 0x192448, 0x1d2950, 0x222f59];
// 쌓인 눈: 그늘 → 달빛 받은 윗면
const GROUND = [0x2a3452, 0x36415f, 0x435072, 0x536287, 0x66769c, 0x7d8db2, 0x98a8ca, 0xb9c6e2, 0xdde5f5];
const STAR = [0x3a4670, 0x6f7eab, 0xb3c0e6, 0xf4f7ff];
const SNOW = { far: 0x56648c, mid: 0xa3b1d6, near: 0xf0f4ff, nearEdge: 0xb8c4e2 };
// 금박: 그림자 → 빛 (마지막은 반짝)
const GOLD = [0x4a2e0c, 0x7a5418, 0xa77a26, 0xc9993a, 0xe3bb57, 0xf2d47e, 0xfbe9ae, 0xfff8e0];
const GLOW = 0x6a4a18;                              // 금박 둘레 은은한 빛
// 트리 초록, 흰 띠, 꼭대기 눈. v-1.10: 기본 화면 솔잎 색에 맞춤 — 기본 화면 캡처(가로·세로)에서 초록 칸 밝기 분위(5·35·68·85·95 %)를
// 뽑아 기본 화면 256색 팔레트(palette.js)의 가장 가까운 색으로. 3번째(몸통) = 앞 가지 솔잎의 보통 밝기 (v-1.9까지는 원본 그림의 #1B4129 청록 계열)
const GREEN = [0x131a0a, 0x212912, 0x2d3f19, 0x3d5021, 0x54662a, 0x687939];
const GARL = [0xa9a392, 0xddd6c3, 0xf7f2e4];
const SNOWCAP = [0xb8c4e2, 0xe6edfa];
const BULB_ON = [0xffd04a, 0xffe9a0, 0xfffbe6];   // 테두리 → 속
const BULB_OFF = 0xb3aa94;                          // 꺼진 전구 (원본 그림의 흰 구멍처럼 옅은 상아색)
const WARM = 0x5a4220;                              // 트리 뒤 따뜻한 빛
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bay = (/** @type {number} */ x, /** @type {number} */ y) => BAYER[(y & 3) * 4 + (x & 3)];

/** 글자·아이콘 페이드 인·아웃 길이 (초, 사용자 요청 0.5초) */
export const FADE = 0.5;
/** 때 (초) */
export const TL = {
  black: 0.5,                 // 처음 검은 화면
  sky: [0.5, 2.6],            // 밤하늘이 검정에서 밝아지는 동안
  stars: [0.8, 2.8],          // 별이 하나씩 돋는 동안
  snow: [0.9, 2.4],           // 눈이 짙어지는 동안
  text: 2.3,                  // 금박 손글씨 페이드 인 시작 (FADE초)
  shine: 3.0,                 // 글씨에 반짝 띠가 한 번 지나감 (1초)
  textOut: 4.5,               // 글씨 페이드 아웃 (FADE초)
  icon: 5.0,                  // 그다음 트리 아이콘 페이드 인 (FADE초)
  ready: 5.5,                 // 이때부터 트리를 누르면 넘어감 (그 전에 누르면 이때까지 5배로 빨리 감기)
  star: 5.5, blink: 5.8,      // 별이 반짝이기 시작, 그 뒤 장식 점이 조명처럼
  hint: 8.0,                  // 누르기 전까지 트리 뒤 빛이 숨 쉬듯
  // ↓ 누른 뒤 지난 초(enter) 기준
  zoom: 1.2,                  // 0 → zoom: 장식 점이 다 켜진 채 트리 한가운데로 들어감(천천히 → 빠르게). 끝엔 화면이 다 솔잎
  open: 0.8,                  // 그다음 이만큼: 조금 더 다가가며 솔잎 사이가 가운데부터 벌어지고 아래 기본 화면(볼 오너먼트 트리)이 드러남
  enter: 2.0,                 // 누른 뒤 인트로가 다 사라지는 때 (= zoom + open)
};
export const BLINK = { half: 1.2, fade: 0.18 };   // 장식 점: 한 무리가 켜져 있는 시간, 바뀌는 페이드
/** 들어가는 곳: 트리 한가운데(아이콘 칸 좌표) 둘레 r칸 안은 초록뿐(흰 띠·장식 점 없음, 48줄 그림에서 가장 넓은 곳) → 끝까지 들어가면 화면이 다 초록 */
export const FOCUS = { x: 16.5, y: 26.5, r: 2.4 };
/** 확대할 때 솔잎 결: 아이콘 한 칸을 D로 나눈 비스듬한 가는 획(솔잎)이 z0배부터 나타남 (멀리선 안 보이고 가까이 갈수록 더 잘게) */
const DETAIL = [{ D: 3, z0: 2, seed: 61 }, { D: 12, z0: 8, seed: 62 }, { D: 48, z0: 32, seed: 63 }];

/** 0~1 → 0~1 부드럽게 */
const ease = (/** @type {number} */ x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const rgba = (/** @type {number} */ c) => 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);   // 0xRRGGBB → 리틀엔디언 ABGR
const abgr2rgb = (/** @type {number} */ c) => ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
/** 색을 f배 (0~1) 어둡게 @param {number} c @param {number} f */
const dim = (c, f) => mix(0, c, f);

/** '<수><글자>' 반복 → 한 줄 문자열 @param {string} s */
const unrle = (s) => s.replace(/(\d+)(\D)/g, (_, n, ch) => ch.repeat(Number(n)));

/** 값 잡음 (1차원, 격자 위 해시를 부드럽게 이음) @param {number} x @param {number} seed */
function vnoise1(x, seed) {
  const xi = Math.floor(x), f = x - xi, u = f * f * (3 - 2 * f);
  return hash(xi, seed) * (1 - u) + hash(xi + 1, seed) * u;
}
/** 값 잡음 (둘레 n칸으로 감김: x와 x+n이 같음 — 각도용) @param {number} x @param {number} n @param {number} seed */
function vnoiseW(x, n, seed) {
  const xi = Math.floor(x), f = x - xi, u = f * f * (3 - 2 * f);
  return hash(((xi % n) + n) % n, seed) * (1 - u) + hash((((xi + 1) % n) + n) % n, seed) * u;
}

/**
 * 크기 lw×lh 도트의 인트로 그림을 미리 계산해 둔다 (밤하늘·쌓인 눈·별·눈송이, 글자·트리 자리)
 * @param {number} lw @param {number} lh
 */
export function createPainter(lw, lh) {
  const N = lw * lh;
  // ---- 쌓인 눈: 화면 아래 낮은 언덕 (높이 6~7 %) ----
  const gh = Math.max(5, Math.round(lh * 0.065)), amp = Math.max(2, lh * 0.022);
  const groundY = new Int16Array(lw);
  for (let x = 0; x < lw; x++) groundY[x] = Math.round(lh - gh - amp * ((vnoise1(x / 46, 31) - 0.5) * 2 + 0.45 * (vnoise1(x / 13, 32) - 0.5)));
  // ---- 다 밝은 바탕(하늘 + 쌓인 눈)을 한 번 찍어 둠 ----
  const full = new Uint32Array(N);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const i = y * lw + x, g = groundY[x];
    let c;
    if (y < g) {
      const v = y / Math.max(1, g);                                 // 0 위 → 1 지평선
      const lv = 1.2 + 7.2 * v ** 1.6 + 2.2 * Math.max(0, v - 0.78) / 0.22 + 0.7 * (vnoise1(x / 37 + y / 61, 33) - 0.5);
      c = SKY[clamp(Math.floor(lv + bay(x, y)), 0, SKY.length - 1)];
    } else {
      const d = y - g;                                              // 윗면에서 깊이
      const lv = d === 0 ? 8 : d === 1 ? 7 : 6.4 - 4.8 * Math.min(1, (d - 2) / Math.max(1, lh - g - 2)) + 0.8 * (vnoise1(x / 9, 34) - 0.5);
      c = GROUND[clamp(Math.floor(lv + (d > 1 ? bay(x, y) : 0)), 0, GROUND.length - 1)];
    }
    full[i] = rgba(c);
  }
  // ---- 별: 하늘 위쪽에 더 많이, 몇 개만 밝음 ----
  const R = rng(1225);
  /** @type {{x:number,y:number,lv:number,w:number,ph:number,t0:number}[]} */ const stars = [];
  const nStar = Math.round(N / 300);
  for (let s = 0; s < nStar * 3 && stars.length < nStar; s++) {
    const x = Math.floor(R() * lw), y = Math.floor(R() * lh), r = R();
    if (y >= groundY[x] - 3 || R() > 1 - 0.75 * y / lh) continue;   // 아래로 갈수록 드묾
    stars.push({ x, y, lv: r < 0.06 ? 3 : r < 0.3 ? 2 : r < 0.65 ? 1 : 0, w: 0.8 + R() * 2.6, ph: R() * 6.283, t0: TL.stars[0] + R() * (TL.stars[1] - TL.stars[0]) });
  }
  // ---- 눈송이: 세 겹 (먼 것 1도트 어둡고 느림, 가운데 1도트, 가까운 것 2×2 빠름·글씨·트리 앞) ----
  const layer = (/** @type {number} */ n, /** @type {number} */ v0, /** @type {number} */ v1, /** @type {number} */ a0, /** @type {number} */ a1, /** @type {number} */ seed) => {
    const r = rng(seed);
    return Array.from({ length: n }, () => ({ x: r() * lw, y: r() * (lh + 6), v: v0 + r() * (v1 - v0), a: a0 + r() * (a1 - a0), w: 0.4 + r() * 0.9, ph: r() * 6.283 }));
  };
  const snow = { far: layer(Math.round(N / 190), 4, 7, 0.6, 1.6, 41), mid: layer(Math.round(N / 420), 8, 13, 1.5, 3.2, 42), near: layer(Math.max(6, Math.round(N / 1500)), 15, 22, 2.5, 5, 43) };

  // ---- 손글씨: 화면이 넓으면 큰 것(L), 좁으면 작은 것(S). 화면 가운데(조금 위) ----
  const S = lw >= 200 && lh >= 120 ? SCRIPT.L : SCRIPT.S;
  const sx0 = Math.round((lw - S.w) / 2), sy0 = Math.max(2, Math.round((lh - S.h) / 2 - lh * 0.04));
  /** @type {{x:number,y:number,v:number,edge:number,grain:number,glint:number}[]} */ const text = [];
  const isText = new Uint8Array(N);
  const rowsS = S.rows.map(unrle);
  // 줄마다 위·아래 끝 (그러데이션은 줄마다 따로)
  const span = { m: [1e9, -1], c: [1e9, -1] };
  rowsS.forEach((row, y) => { for (const ch of row) if (ch !== '.') { const s = span[/** @type {'m'|'c'} */ (ch)]; s[0] = Math.min(s[0], y); s[1] = Math.max(s[1], y); } });
  rowsS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]; if (ch === '.') continue;
      const X = sx0 + x, Y = sy0 + y; if (X < 0 || X >= lw || Y < 0 || Y >= lh) continue;
      const sp = span[/** @type {'m'|'c'} */ (ch)];
      text.push({ x: X, y: Y, v: (y - sp[0]) / Math.max(1, sp[1] - sp[0]), edge: 0, grain: hash(Y * lw + X, 51), glint: hash(Y * lw + X, 52) });
      isText[Y * lw + X] = 1;
    }
  });
  const tb = { x0: sx0, y0: sy0, x1: sx0 + S.w, y1: sy0 + S.h };
  for (const p of text) {                                           // 위·오른쪽 가장자리 밝게, 아래·왼쪽 어둡게 → 도톰한 금박
    const i = p.y * lw + p.x;
    const up = p.y > 0 && !isText[i - lw], right = p.x < lw - 1 && !isText[i + 1];
    const dn = p.y < lh - 1 && !isText[i + lw], left = p.x > 0 && !isText[i - 1];
    p.edge = (up || right ? 1 : 0) - (dn || left ? 1 : 0);
  }
  // 금박 둘레 빛: 글자에서 1·2도트 떨어진 칸
  /** @type {{i:number,k:number}[]} */ const halo = [];
  for (let y = Math.max(0, tb.y0 - 2); y < Math.min(lh, tb.y1 + 2); y++) for (let x = Math.max(0, tb.x0 - 2); x < Math.min(lw, tb.x1 + 2); x++) {
    const i = y * lw + x; if (isText[i]) continue;
    let d = 9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= lw || Y >= lh || !isText[Y * lw + X]) continue;
      d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
    }
    if (d <= 2) halo.push({ i, k: d === 1 ? 0.38 : 0.16 });
  }
  const sparkR = rng(77), tops = text.filter((p) => p.edge > 0);
  const sparks = Array.from({ length: 24 }, () => tops[Math.floor(sparkR() * tops.length)]);   // 금박 위 반짝임 자리 (윗면)

  // ---- 트리 아이콘 ----
  const tx = Math.round((lw - TREE.w) / 2), ty = Math.max(2, Math.round((lh - TREE.h) / 2 - lh * 0.04));
  const kindAt = (/** @type {number} */ x, /** @type {number} */ y) => (x < 0 || y < 0 || x >= TREE.w || y >= TREE.h ? '.' : TREE_ROWS[y][x]);
  const treeBox = { x0: tx - 4, y0: ty - 4, x1: tx + TREE.w + 4, y1: ty + TREE.h + 4, cx: tx + TREE.w / 2, cy: ty + TREE.h * 0.55 };
  // 아이콘 칸 그림(위에 별 빛줄기 몫 PAD줄): 칸마다 색·불투명도, 초록 칸은 초록 단계(확대할 때 솔잎 결·그늘을 이 단계에서 더함, 아니면 −1)
  const PAD = 4, GW = TREE.w, GH = TREE.h + PAD;
  const cellC = new Int32Array(GW * GH), cellA = new Float32Array(GW * GH), cellG = new Int8Array(GW * GH);
  // ---- 들어가기: 화면 가운데, 끝 배율(초록뿐인 둘레가 화면 대각선 반을 넉넉히 덮게) ----
  const cx = lw / 2, cy = lh / 2, Rd = Math.hypot(cx, cy);
  const ZMAX = (Rd / FOCUS.r) * 1.12;
  /** @type {Uint32Array | null} */ let inside = null;            // 끝까지 들어간 장면 (늘 같아서 한 번만 그려 둠)
  // 확대 곡선: 천천히 시작해 빨라지고, 끝에서도 멈추지 않음(솔잎이 벌어지는 동안 그 빠르기로 조금 더 다가가다 서서히 멈춤)
  const zoomU = (/** @type {number} */ x) => 0.5 * x * x * (3 - 2 * x) + 0.5 * x * x;
  const RATE = Math.log(ZMAX) / TL.zoom, TAU = 0.22;                 // 끝 무렵 배율이 늘어나는 빠르기(로그/초, zoomU'(1) = 1) · 그 뒤 줄어드는 시간

  /** 글자(a)·트리 아이콘(b)이 보이는 몫(0~1): 글자 0.5초 페이드 인 → 머묾 → 글자 0.5초 페이드 아웃 → 아이콘 0.5초 페이드 인 (누른 뒤엔 사라지지 않고 확대)
   * @param {number} t */
  function alphas(t) {
    return { a: ease((t - TL.text) / FADE) * (1 - ease((t - TL.textOut) / FADE)), b: ease((t - TL.icon) / FADE) };
  }
  /** 누른 뒤 enter초의 카메라: 배율 z(1 → ZMAX, 곱으로 늘어 같은 빠르기로 다가가는 느낌), 들어가는 곳의 화면 자리(sx, sy: 아이콘 자리 → 화면 가운데),
   * dk = 안쪽 그늘(끝 무렵 초록이 한 단계 어두워짐), nearA = 가까운 눈이 보이는 몫(옆으로 날아가며 사라짐)
   * @param {number} enter @param {boolean} reduce */
  function cam(enter, reduce) {
    const s0x = tx + FOCUS.x, s0y = ty + FOCUS.y;
    if (enter < 0 || reduce) return { z: 1, sx: s0x, sy: s0y, dk: 0, nearA: 1 };
    const x = clamp(enter / TL.zoom), u = zoomU(x), p = ease(x / 0.85);
    return { z: ZMAX ** u, sx: s0x + (cx - s0x) * p, sy: s0y + (cy - s0y) * p, dk: ease((x - 0.55) / 0.45), nearA: 1 - ease((x - 0.3) / 0.4) };
  }

  /**
   * t초의 그림을 buf(Uint32, lw×lh, ABGR)에 찍는다. 누른 뒤 솔잎 사이가 벌어지는 동안은 벌어진 곳이 투명(알파 0)이라 아래 기본 화면이 보임
   * @param {Uint32Array} buf @param {number} t
   * @param {{ enter: number, full?: boolean, reduce?: boolean }} st enter: 누른 뒤 지난 초 (−1 = 아직) · full: 밤하늘이 처음부터 다 밝음 (기본 화면에서 돌아왔을 때) · reduce: 움직임 줄이기(확대 없이 점점이 사라짐)
   */
  function draw(buf, t, st) {
    const enter = st.enter, reduce = !!st.reduce;
    if (enter < TL.zoom) { scene(buf, t, st, cam(enter, reduce)); return; }
    const p = ease((enter - TL.zoom) / TL.open);
    if (reduce) {                                                   // 움직임 줄이기: 확대 없이 점점이 사라짐
      scene(buf, t, st, cam(enter, true));
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) if (bay(x, y) < p) buf[y * lw + x] = 0;
      return;
    }
    // 다 들어간 뒤: 그 장면을 s배로 조금 더 키우며(다가가던 빠르기가 TAU초에 걸쳐 줄어듦) 솔잎 사이가 화면 가운데부터 벌어짐
    // (가장자리는 솔잎 끝처럼 들쭉날쭉, 벌어진 둘레는 어두운 그늘)
    if (!inside) { inside = new Uint32Array(N); scene(inside, TL.ready, { enter: TL.zoom, full: true }, cam(TL.zoom, false)); }
    const s = Math.exp(RATE * TAU * (1 - Math.exp(-(enter - TL.zoom) / TAU)));
    for (let y = 0; y < lh; y++) {
      const row = clamp(Math.floor(cy + (y + 0.5 - cy) / s), 0, lh - 1) * lw;
      for (let x = 0; x < lw; x++) buf[y * lw + x] = inside[row + clamp(Math.floor(cx + (x + 0.5 - cx) / s), 0, lw - 1)];
    }
    const R1 = clamp((enter - TL.zoom) / TL.open) ** 0.8 * 1.3 - 0.06;   // 벌어진 반지름(화면 대각선 반 = 1): 처음에 조금 빠르게, 1.24면 가장 먼 구석(솔잎 끝 몫 포함)까지 다 벌어짐
    const rim = 0.035, dark = rgba(GREEN[0]), jagK = clamp(R1 / 0.35, 0.3, 1);   // 처음 작은 구멍은 솔잎 끝을 덜 삐죽하게(별 모양 방지)
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy) / Rd;
      if (d > R1 + rim + 0.01) continue;                            // 아직 덮인 곳 (빠른 길)
      if (d + 0.17 < R1) { buf[y * lw + x] = 0; continue; }         // 이미 다 벌어진 곳 (빠른 길)
      const ang = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
      const n1 = vnoiseW(ang * 40, 40, 71), n2 = vnoiseW(ang * 130, 130, 72);
      const v = d + (0.11 * n1 * n1 + 0.05 * n2) * jagK + (bay(x, y) - 0.5) * 0.02;   // 솔잎 끝이 안쪽으로 삐죽
      const i = y * lw + x;
      if (v < R1) buf[i] = 0;
      else if (v < R1 + rim) buf[i] = dark;
    }
  }

  /** 누르기 전·들어가는 동안의 장면 @param {Uint32Array} buf @param {number} t @param {{ enter: number, full?: boolean }} st @param {ReturnType<typeof cam>} c */
  function scene(buf, t, st, c) {
    const enter = st.enter, { a, b } = alphas(t);
    const rev = st.full ? 1 : ease((t - TL.sky[0]) / (TL.sky[1] - TL.sky[0]));
    const snowA = st.full ? 1 : ease((t - TL.snow[0]) / (TL.snow[1] - TL.snow[0]));
    const all = enter >= 0 ? 1 : 0, z = c.z;
    /** 아이콘 칸 좌표 → 화면 (z = 1이면 원래 자리와 같음) */
    const SX = (/** @type {number} */ ix) => c.sx + (ix - FOCUS.x) * z, SY = (/** @type {number} */ iy) => c.sy + (iy - FOCUS.y) * z;
    // 1) 바탕: 다 밝으면 그대로 복사, 밝아지는 중이면 바이어로 흔들며 어둡게
    if (rev >= 1) buf.set(full);
    else for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const i = y * lw + x, f = clamp((y >= groundY[x] ? rev * rev : rev) + (bay(x, y) - 0.5) * 0.14);   // 쌓인 눈은 조금 늦게
      buf[i] = f <= 0 ? 0xff000000 : rgba(dim(abgr2rgb(full[i]), f));
    }
    // 2) 트리 뒤 따뜻한 빛 (아이콘과 같이, 누르기 전엔 숨 쉬듯, 누르면 잠깐 밝게. 들어갈 때는 트리와 같이 커짐)
    const hintK = t > TL.hint && enter < 0 ? 0.5 - 0.5 * Math.cos(((t - TL.hint) / 2.4) * Math.PI * 2) : 0;
    // (들어가는 동안엔 처음 0.3초쯤 지나 서서히 꺼짐: 트리가 화면을 덮어 가므로 — 전체 화면을 칠하는 일을 줄임)
    const glowK = (0.42 + 0.30 * hintK + 0.45 * all * ease(enter / 0.3)) * b * rev * (1 - ease((enter / TL.zoom - 0.25) / 0.35));
    if (glowK > 0.01) {
      const gx = SX(TREE.w / 2), gy = SY(TREE.h * 0.55), rx = TREE.h * 0.95 * z;
      const x0 = Math.max(0, Math.floor(gx - rx)), x1 = Math.min(lw - 1, Math.ceil(gx + rx));
      const y0 = Math.max(0, Math.floor(gy - rx)), y1 = Math.min(lh - 1, Math.ceil(gy + rx));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - gx, (y - gy) * 0.85) / rx; if (d >= 1) continue;
        const k = glowK * (1 - d) ** 2 * 0.9, i = y * lw + x;
        if (k > bay(x, y) * 0.12) buf[i] = rgba(mix(abgr2rgb(buf[i]), WARM, Math.min(0.85, k)));
      }
    }
    // 3) 별: 하나씩 돋아 반짝임 (밝은 별 몇 개는 가장 밝을 때 열십자)
    for (const s of stars) {
      const on = st.full ? 1 : ease((t - s.t0) / 0.35); if (on <= 0) continue;
      const tw = 0.62 + 0.38 * Math.sin(t * s.w + s.ph), k = on * rev * tw;
      put(buf, s.x, s.y, STAR[s.lv], k);
      if (s.lv === 3 && tw > 0.9) { const cc = STAR[1], kk = k * (tw - 0.9) * 10; put(buf, s.x + 1, s.y, cc, kk); put(buf, s.x - 1, s.y, cc, kk); put(buf, s.x, s.y + 1, cc, kk); put(buf, s.x, s.y - 1, cc, kk); }
    }
    // 4) 먼·가운데 눈 (쌓인 눈 속으로 들어가면 안 보임. 들어갈 때 가운데 눈은 조금 바깥으로 밀려남)
    if (snowA > 0) { flakes(buf, t, snow.far, SNOW.far, snowA * rev, 0, false, c, 1); flakes(buf, t, snow.mid, SNOW.mid, snowA * rev, 0.4, false, c, z ** 0.3); }
    // 5) 금박 손글씨 (a만큼): 둘레 빛 → 글자. 줄마다 위가 밝은 금, 가장자리, 금가루 결, 반짝이는 낱알, 비스듬한 반짝 띠
    if (a > 0) {
      for (const h of halo) buf[h.i] = rgba(mix(abgr2rgb(buf[h.i]), GLOW, h.k * a));
      const shineP = a < 1 ? -1 : (t - TL.shine) / 1.0;
      for (const p of text) {
        const i = p.y * lw + p.x;
        let g = 5.2 - p.v * 3.2;                                     // 5.2(위) → 2.0(아래)
        g = Math.floor(g + bay(p.x, p.y)) + p.edge;
        if (p.grain < 0.13) g -= 1; else if (p.grain > 0.9) g += 1;   // 금가루 결
        if (p.glint > 0.93 && Math.sin(t * (2 + p.glint * 30) + p.grain * 40) > 0.75) g = 7;   // 반짝이는 낱알
        if (shineP >= 0 && shineP <= 1.4) {                          // 반짝 띠가 왼쪽 → 오른쪽
          const u = (p.x - tb.x0) / (tb.x1 - tb.x0) + (p.y - tb.y0) / (tb.y1 - tb.y0) * 0.22 - (shineP * 1.3 - 0.15);
          if (Math.abs(u) < 0.022) g = 7; else if (Math.abs(u) < 0.065) g += 2;
        }
        const G = GOLD[clamp(g, 0, 7)];
        buf[i] = rgba(a >= 0.999 ? G : mix(abgr2rgb(buf[i]), G, a));
      }
      // 금박 위 작은 반짝임 (+ 모양, 0.55초마다 한 곳) — 글자가 다 보일 때만
      const sp0 = TL.text + FADE;
      if (t > sp0 && a >= 1 && sparks.length) {
        const n = Math.floor((t - sp0) / 0.55), ph = ((t - sp0) % 0.55) / 0.45;
        if (ph < 1) {
          const s = sparks[n % sparks.length], v = Math.sin(ph * Math.PI), arm = v > 0.66 ? 2 : v > 0.25 ? 1 : 0;
          put(buf, s.x, s.y, GOLD[7], 1);
          for (let d = 1; d <= arm; d++) { const cc = GOLD[d === arm ? 5 : 6]; put(buf, s.x + d, s.y, cc, 1); put(buf, s.x - d, s.y, cc, 1); put(buf, s.x, s.y + d, cc, 1); put(buf, s.x, s.y - d, cc, 1); }
        }
      }
    }
    // 6) 트리 아이콘 (b만큼) — 칸 그림을 만든 뒤 배율 z로 찍음(가장 가까운 칸 = 도트가 커지는 확대)
    const twinkle = t < TL.star ? 0 : 0.5 - 0.5 * Math.cos((t - TL.star) * Math.PI * 2 / 2.4);
    if (b > 0) {
      cells(twinkle, all);
      const X0 = Math.max(0, Math.floor(SX(0))), X1 = Math.min(lw - 1, Math.ceil(SX(GW)) - 1);
      const Y0 = Math.max(0, Math.floor(SY(-PAD))), Y1 = Math.min(lh - 1, Math.ceil(SY(TREE.h)) - 1);
      const w = DETAIL.map((o) => clamp(Math.log(z / o.z0) / Math.log(4)));   // 잔무늬 몫 (z가 z0보다 작으면 0)
      for (let Y = Y0; Y <= Y1; Y++) {
        const vy = FOCUS.y + (Y + 0.5 - c.sy) / z, iy = Math.floor(vy) + PAD; if (iy < 0 || iy >= GH) continue;
        for (let X = X0; X <= X1; X++) {
          const vx = FOCUS.x + (X + 0.5 - c.sx) / z, ix = Math.floor(vx); if (ix < 0 || ix >= GW) continue;
          const j = iy * GW + ix, al = cellA[j] * b; if (al <= 0) continue;
          let C = cellC[j];
          const g = cellG[j];
          if (g >= 0 && (w[0] > 0 || c.dk > 0)) {                    // 확대 중인 초록: 잔무늬(가까이 갈수록 잘게) + 안쪽 그늘
            let lv = g;
            for (let o = 0; o < DETAIL.length; o++) {
              if (w[o] <= 0) break;
              // 솔잎 한 획 = 비스듬히 길쭉한 칸(길이 3 × 폭 1). 기울기는 조금 큰 칸마다 왼쪽·오른쪽 번갈아(가지마다 솔잎 방향이 다름)
              const D = DETAIL[o].D, sd = DETAIL[o].seed, a = vx * D, bb = vy * D;
              const lean = hash((Math.floor(a / 4) + 2048) * 65536 + Math.floor(bb / 4) + 2048, sd + 10) < 0.5 ? 1 : -1;
              const along = Math.floor((a * lean + bb) / 3), across = Math.floor(a - bb * lean);
              const h = hash((along + 4096) * 65536 + across + 4096, sd);
              if (h < 0.24 * w[o]) lv--; else if (h > 1 - 0.26 * w[o]) lv++;
            }
            if (bay(X, Y) < c.dk) lv--;
            C = GREEN[clamp(lv, 0, GREEN.length - 1)];
          }
          const i = Y * lw + X;
          buf[i] = rgba(al >= 1 ? C : mix(abgr2rgb(buf[i]), C, al));
        }
      }
    }
    // 장식 점 = 조명: 두 무리가 번갈아 (꺼지면 옅은 상아색), 누르면 다 켜짐. 들어갈 때 커지며 옆으로 지나감
    if (b > 0) for (const bl of BULBS) {
      const X = SX(bl.x), Y = SY(bl.y);
      const lv = all ? 1 : t < TL.blink ? 0 : bulbLevel(bl.g, t - TL.blink);
      const rr = Math.max(1.3, bl.r + 0.35) * z, glow = rr + 2.2 * z;
      const g2 = glow * glow;
      for (let y = Math.max(0, Math.floor(Y - glow)); y <= Math.min(lh - 1, Y + glow); y++) for (let x = Math.max(0, Math.floor(X - glow)); x <= Math.min(lw - 1, X + glow); x++) {
        const ddx = x + 0.5 - X, ddy = y + 0.5 - Y, d2 = ddx * ddx + ddy * ddy; if (d2 >= g2 && d2 > rr * rr) continue;
        const d = Math.sqrt(d2), i = y * lw + x;
        if (d <= rr) {
          const cc = lv <= 0.02 ? BULB_OFF : mix(BULB_OFF, BULB_ON[d < rr * 0.55 ? 2 : d < rr * 0.85 ? 1 : 0], lv);
          buf[i] = rgba(mix(abgr2rgb(buf[i]), cc, b));
        } else if (lv > 0.05 && d < glow) {                          // 둘레 빛 번짐: 바이어로 섞음
          const k = lv * b * (1 - (d - rr) / (glow - rr)) * 0.55;
          if (k > bay(x, y) * 0.55) buf[i] = rgba(mix(abgr2rgb(buf[i]), 0xffd36a, k));
        }
      }
    }
    // 7) 가까운 눈 (글씨·트리 앞. 들어갈 때 바깥으로 빠르게 날아가며 사라짐)
    if (snowA > 0 && c.nearA > 0) flakes(buf, t, snow.near, SNOW.near, snowA * rev * c.nearA, 1.2, true, c, z ** 0.55);
  }

  /** 아이콘 칸 그림: 초록(위·오른쪽 가장자리 밝게), 층 끝 윗면에 눈, 흰 띠, 별은 금박 + 빛줄기 (밝을 때 세 갈래: 왼쪽·오른쪽·위)
   * @param {number} twinkle @param {number} all */
  function cells(twinkle, all) {
    cellA.fill(0); cellG.fill(-1);
    for (let y = 0; y < TREE.h; y++) for (let x = 0; x < TREE.w; x++) {
      const kind = TREE_ROWS[y][x]; if (kind === '.') continue;
      const up = kindAt(x, y - 1) === '.', right = kindAt(x + 1, y) === '.', dn = kindAt(x, y + 1) === '.', left = kindAt(x - 1, y) === '.';
      const j = (y + PAD) * GW + x;
      let C;
      if (kind === '*') C = GOLD[clamp(3 + Math.round(twinkle * 2 + all) + (up || right ? 1 : 0) - (dn || left ? 1 : 0), 0, 6)];
      else if (kind === '=') C = GARL[1 + (up ? 1 : 0) - (dn ? 1 : 0)];
      else if (up && y > TREE.star && y < TREE.h - 8 && (kindAt(x - 1, y - 1) === '.' || kindAt(x + 1, y - 1) === '.') && (kindAt(x - 1, y) !== '.' && kindAt(x + 1, y) !== '.')) C = SNOWCAP[(x + y) % 3 ? 1 : 0];   // 가지 윗면 눈
      else { const g = 2 + (up || right ? 1 : 0) - (dn || left ? 1 : 0) + (y >= TREE.h - 7 ? -1 : 0); C = GREEN[g]; cellG[j] = g; }
      cellC[j] = C; cellA[j] = 1;
    }
    if (twinkle > 0.8 || all) {
      const arm = all ? 3 : twinkle > 0.95 ? 2 : 1, r = TREE.ray;
      for (let d = 1; d <= arm; d++) {
        const C = GOLD[d < arm ? 6 : 5];
        for (const [x, y, al] of [[r.l - d, r.y, 1], [r.r + d, r.y, 1], [r.c0, r.top - d, 0.85], [r.c1, r.top - d, 0.85]]) {
          const j = (y + PAD) * GW + x; cellC[j] = C; cellA[j] = al; cellG[j] = -1;
        }
      }
    }
  }

  /** 눈송이 한 겹 (t로 자리를 셈: 아래로 v도트/초, 좌우로 a도트 흔들림, 바람 wind도트/초). 들어가는 동안은 화면 자리를 들어가는 곳에서 s배 바깥으로
   * @param {Uint32Array} buf @param {number} t @param {{x:number,y:number,v:number,a:number,w:number,ph:number}[]} L @param {number} c @param {number} al @param {number} wind @param {boolean} big
   * @param {ReturnType<typeof cam>} cm @param {number} s */
  function flakes(buf, t, L, c, al, wind, big, cm, s) {
    const H = lh + 6;
    for (const f of L) {
      let y = Math.floor(((f.y + f.v * t) % H + H) % H) - 3;
      let x = Math.floor((((f.x + wind * t + f.a * Math.sin(t * f.w + f.ph)) % lw) + lw) % lw);
      if (y >= groundY[x] + (big ? 1 : 0)) continue;                // 쌓인 눈 속 (가까운 눈은 윗면까지)
      if (s > 1) { x = Math.floor(cm.sx + (x - cm.sx) * s); y = Math.floor(cm.sy + (y - cm.sy) * s); }
      if (!big) { if (y >= 0) put(buf, x, y, c, al); continue; }
      const sz = s > 1 ? Math.min(6, 2 + Math.floor((s - 1) * 0.6)) : 2;
      for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) {
        const edge = dx === sz - 1 || dy === sz - 1;
        put(buf, x + dx, y + dy, dx === sz - 1 && dy === sz - 1 ? SNOW.far : edge ? SNOW.nearEdge : c, al * (dx === sz - 1 && dy === sz - 1 ? 0.7 : edge ? 0.85 : 1));
      }
    }
  }
  /** (x, y)에 색 c를 al만큼 @param {Uint32Array} buf @param {number} x @param {number} y @param {number} c @param {number} al */
  function put(buf, x, y, c, al) { if (al > 0 && x >= 0 && y >= 0 && x < lw && y < lh) { const i = y * lw + x; buf[i] = rgba(al >= 1 ? c : mix(abgr2rgb(buf[i]), c, al)); } }
  return { lw, lh, draw, treeBox, textBox: tb, zmax: ZMAX, count: { text: text.length, stars: stars.length, snow: snow.far.length + snow.mid.length + snow.near.length, script: S === SCRIPT.L ? 'L' : 'S' } };
}
/** 무리 g의 밝기 0~1 (s = 깜빡이기 시작한 뒤 초) @param {number} g @param {number} s */
export function bulbLevel(g, s) {
  const p = (s / BLINK.half + g) % 2, f = BLINK.fade / BLINK.half;   // 0~1: 켜짐, 1~2: 꺼짐
  if (p < f) return p / f;
  if (p < 1) return 1;
  if (p < 1 + f) return 1 - (p - 1) / f;
  return 0;
}
