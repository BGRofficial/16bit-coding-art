// @ts-check
// A05 크리스마스 카드판의 인트로: 검은 화면 → 눈 내리는 밤하늘이 서서히 밝아짐(별이 하나씩 돋고 눈이 세 겹으로 내림, 아래는 쌓인 눈)
// → 금박 손글씨 Merry / Christmas가 0.5초 페이드 인, 잠시 머물다 0.5초 페이드 아웃
// → 트리 아이콘(사용자가 준 트리 그림을 48줄로 줄여 다시 찍은 것)이 0.5초 페이드 인, 장식 점이 조명처럼 번갈아 깜빡이며 누르기를 기다림
// → 트리를 누르면 장식 점이 다 켜지고 트리 아래쪽 몸통으로 들어감(도트가 커지는 확대). 아이콘 솔잎 한 칸 한 칸이 기본 화면의 같은 자리 솔잎 색이라
//   (v-1.11, 열 때 엔진이 그려 둔 기본 화면 한 장을 읽음) 그 칸이 그대로 커지다가 네 조각씩 잘게 갈라지며(16비트 모자이크) 기본 화면 그림이 되고,
//   흰 띠·장식 점은 점점이 사라짐 → 끝에 화면 = 기본 화면(인트로 도트) → 0.5초에 걸쳐 아래 진짜 기본 화면(더 고운 도트)으로 넘어감
// (v-1.9~1.10은 트리 한가운데로 깊이 들어가 지어낸 솔잎 결 → 솔잎 사이가 벌어지며 기본 화면. v-1.6~1.8은 트리 먼저 → 누르면 글씨, v-1.5~1.7은 종이 질감).
// 그림은 도트 하나 = 기기 픽셀 k개(정수)인 작은 캔버스에 직접 찍고 CSS로 키운다(image-rendering: pixelated). 엔진(pixelcore)은 쓰지 않는다.
// 모든 그림은 시각 t(초)의 함수: 같은 t면 같은 그림(캡처·시험용 ?introt=). 눈송이도 상태 없이 t로 자리를 셈.
import { clamp, hash, rng, mix } from './period.js';
import { COLORS } from './palette.js';

/** 카드판 버전. 카드 화면(card.html·card.js·card_intro.js, 카드에서 보이는 그림)을 고칠 때만 올린다(v-1.5 → v-1.6 …). 기본 트리 판(v1.x)만 고치면 그대로.
 * v-1.7: 휴대폰 세로면 기본 화면이 세로로 다시 짠 트리 그림(tree.js *_PORT, 가로 그림은 그대로)
 * v-1.8: 인트로 바탕이 종이 → 눈 내리는 밤하늘, 글씨가 금박 손글씨(Norican), 트리 아이콘 64 → 48줄
 * v-1.9: 순서가 글씨 → 트리, 트리를 누르면 트리 안으로 들어간 뒤 솔잎 사이로 기본 화면(볼 오너먼트)
 * v-1.10: 트리 아이콘(과 들어갈 때 솔잎 속) 초록을 기본 화면 솔잎 색(올리브 초록)으로
 * v-1.11: 아이콘 솔잎 칸 = 기본 화면의 같은 자리 솔잎 색, 들어갈 때 그 칸이 그대로 커지며 잘게 갈라져 기본 화면으로 이어짐
 * v-1.12: 기본 화면에 산타 안내("볼 오너먼트를 튕겨보세요")·볼 튕기면 장식 폭죽 (card_santa.js·card_burst.js)
 * v-1.13: 인트로에도 트리가 다 나온 뒤 같은 산타가 쌓인 눈 위로 걸어 나와 "트리를 눌러 들어가세요."라고 말함 (TL.guide, ground)
 * v-1.14: 기본 화면에서 가운데 볼을 튕기면 산타가 솔잎 사이에서 나와 "hi" → 바닥으로 뛰어내리고 화면이 따라 내려감 (인트로는 그대로, card_hi.js·card_below.js)
 * v-1.15: 산타가 가운데 볼 위 솔잎에서 나옴, 아래 장면을 사용자가 준 사진 구도로 (장식·헤링본 마루·크림색 상자)
 * v-1.16: 아래 장면 솔잎을 층층이 겹친 깃털 가지로(입체), 장식은 기본 화면에 있는 것만 (card_below.js)
 * v-1.17: 아래 장면 솔잎을 5층(위부터 90°·70°·40°·20°·0°, 명도 번갈아)으로, 장식·전구 줄 모두 뺌(솔잎·마루·선물 상자), 상자 리본 다듬음
 * v-1.18: 아래 장면 맨 위는 기본 화면 솔잎(가지·볼)을 자르지 않고 그대로 이어 그리고, 그 아래는 층 대신 기본 화면처럼 빈 곳마다 가지를 불규칙하게(아래로 갈수록 바깥으로 펼침).
 *         선물 상자를 더 세밀하게(색 단계 늘려 바이어로 섞음: 면 그러데이션·종이 결·모서리 테·포장지 이음·금박 눈송이·새틴 리본 명암)
 * v-1.19: 아래 장면에서 밝은 솔잎은 화면 높이 30 %, 어두운 솔잎은 40 %까지만 내려오게(휴대폰 세로·데스크톱 가로 모두, 가지 모양 그대로, 상자도 같이 올라감)
 * v-1.20: 아래 장면에서 밝은 솔잎이 양끝 위로 갈수록 많아지게(가운데 아래는 적게, 30 %·40 % 선은 그대로)
 * v-1.21: 아래 장면 밝은 솔잎을 사용자가 그린 칸대로 — 오른쪽 위 삼각형 더(+70 %, 90 %까지), 가운데 위 삼각형 더(+40 %), 왼쪽 위 덜(−30 %)
 * v-1.22: 가운데 위(파란) 삼각형 밝은 솔잎을 그 칸의 50 %까지
 * v-1.23: 산타가 가운데 볼 가지 뒤에서 솟아오름, 아래 장면 "상자를 눌러줘", 상자(홀리)를 누르면 장식·종이 카드가 터져 나와 10초 펜글씨 응원 메시지
 * v-1.24: 응원 카드 위아래 여백을 늘리고 응원글 아래 오른쪽에 서명 "From. 벌그래한 산타로부터"
 * v-1.25 (최종안): 기본 화면이 열리고 1분 뒤 사용자가 준 사진이 1초 나온 뒤 인트로로. 제목 "크리스마스 카드"
 * v-1.26: 아래 장면 헤링본 마루 널을 크게(너비 12 → 21도트, ×1.75, 길이:너비 4:1 그대로). 제목은 "크리스마스 카드" 그대로 */
export const CARD_VERSION = 'v-1.26';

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
/** 이 줄부터 아래는 줄기·화분(빈칸이 섞임): 들어가는 창은 이 위의 솔잎 몸통 안에서 찾음 */
const TRUNK = 41;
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
// 뽑아 기본 화면 256색 팔레트(palette.js)의 가장 가까운 색으로. v-1.11부터 아이콘 솔잎 칸은 기본 화면 한 장에서 직접 뽑고(setBase),
// 이 초록은 가장자리 빛·그늘을 섞을 때와 기본 화면을 아직 못 읽었을 때(대신 쓰는 바탕)만 씀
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
  guide: 5.7,                 // 산타가 오른쪽 아래에서 걸어 나오기 시작 (v-1.13, 트리가 다 나온 뒤. 걸음·말풍선 2초·들어감은 card_santa.js)
  // ↓ 누른 뒤 지난 초(enter) 기준
  zoom: 1.3,                  // 0 → zoom: 장식 점이 다 켜진 채 트리 몸통으로 들어감(천천히 → 빠르게 → 천천히). 솔잎 칸이 커지며 잘게 갈라져 끝엔 화면 = 기본 화면
  open: 0.5,                  // 그다음 이만큼: 인트로가 투명해지며 아래 진짜 기본 화면(같은 그림, 더 고운 도트)으로 넘어감
  enter: 1.8,                 // 누른 뒤 인트로가 다 사라지는 때 (= zoom + open)
};
export const BLINK = { half: 1.2, fade: 0.18 };   // 장식 점: 한 무리가 켜져 있는 시간, 바뀌는 페이드

/** 들어가는 창 (v-1.11): 아이콘 솔잎 몸통(TRUNK줄 위, 흰 띠 포함) 안에 들어가는 화면 비율(asp = 가로/세로)의 가장 큰 네모. 끝까지 들어가면 화면 = 이 창 = 기본 화면.
 * 칸 좌표로 가운데 (cx, cy)와 너비·높이 (가로 화면은 아래 11줄쯤 20칸 폭, 휴대폰 세로는 26줄쯤 12칸 폭)
 * @param {number} asp */
export function findWindow(asp) {
  let best = { cx: TREE.w / 2, cy: TRUNK - 2, w: 1, h: 1 / asp };
  for (let yb = 8; yb <= TRUNK; yb++) for (let c2 = 2; c2 <= 2 * TREE.w - 2; c2++) {
    const c = c2 / 2, a = Math.ceil(c) - 1, b = Math.floor(c);      // c 왼쪽·오른쪽 칸 (c가 칸 가운데면 같은 칸)
    let half = Infinity;
    for (let n = 1; n <= yb; n++) {                                  // 아래(yb줄 위)부터 한 줄씩 위로: 줄마다 c를 품은 솔잎 칸 줄기의 양 끝
      const row = TREE_ROWS[yb - n], solid = (/** @type {number} */ x) => x >= 0 && x < TREE.w && row[x] !== '.';
      if (!solid(a) || !solid(b)) break;
      let L = a, R = b + 1;
      while (solid(L - 1)) L--;
      while (solid(R)) R++;
      half = Math.min(half, c - L, R - c);
      const h = Math.min(n, (2 * half) / asp);                       // n줄에 걸친 네모의 높이 (폭이 모자라면 낮게)
      if (h > n - 1 && h * h * asp > best.w * best.h + 1e-9) best = { cx: c, cy: yb - h / 2, w: h * asp, h };
    }
  }
  return best;
}
/** 거울 되비침: 0 … n−1 밖의 정수를 안으로 @param {number} v @param {number} n */
const mir = (v, n) => { if (v >= 0 && v < n) return v; v %= 2 * n; if (v < 0) v += 2 * n; return v < n ? v : 2 * n - 1 - v; };
// 기본 화면 256색 팔레트로 맞추기 (평균 낸 색이 팔레트 밖으로 나가지 않게). 채널마다 5비트로 묶어 한 번 찾은 것은 기억
const SNAPC = new Int32Array(32768).fill(-1);
/** @param {number} c 0xRRGGBB */
function snapC(c) {
  if (!COLORS.length) return c;
  const key = (((c >> 19) & 31) << 10) | (((c >> 11) & 31) << 5) | ((c >> 3) & 31);
  let v = SNAPC[key];
  if (v < 0) {
    const r = ((key >> 10) << 3) | 4, g = (((key >> 5) & 31) << 3) | 4, b = ((key & 31) << 3) | 4;
    let bd = Infinity;
    for (const p of COLORS) {
      const dr = ((p >> 16) & 255) - r, dg = ((p >> 8) & 255) - g, db = (p & 255) - b, d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      if (d < bd) { bd = d; v = p; }
    }
    SNAPC[key] = v;
  }
  return v;
}
/** 솔잎(초록·어두운 틈)인가: 볼·전구·캔디케인·솔방울·눈송이는 아님 @param {number} r @param {number} g @param {number} b */
const isLeaf = (r, g, b) => (g >= r * 0.85 && g >= b * 1.4) || r + g + b < 40;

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
  // 아이콘 칸 그림(위에 별 빛줄기 몫 PAD줄): 칸마다 색·불투명도·종류(0 솔잎, −1 흰 띠·눈 = 밑에 솔잎, −2 별·빛줄기 = 밑에 하늘)
  const PAD = 4, GW = TREE.w, GH = TREE.h + PAD;
  const cellC = new Int32Array(GW * GH), cellA = new Float32Array(GW * GH), cellG = new Int8Array(GW * GH);
  // ---- 들어가기 (v-1.11): 끝까지 들어가면 화면 = 들어가는 창(win) = 기본 화면. 끝 배율 zE = 화면 너비 / 창 너비 (가로 약 19, 세로 약 11) ----
  const cx = lw / 2, cy = lh / 2;
  const win = findWindow(lw / lh), zE = lw / win.w;
  // 칸을 2^ℓ로 나눈 조각(ℓ = 0 … LM)마다 기본 화면의 평균 색. 들어가는 동안 도트가 2~3개쯤 되는 조각을 골라 찍으면 칸이 커지다 네 조각씩 갈라지는 모자이크,
  // LM 다음 단계는 기본 화면을 도트마다 직접 읽음(끝 장면)
  const LM = Math.max(0, Math.floor(Math.log2(zE / 2))), LOGZ = Math.log(Math.max(1.5, zE / 2));
  /** 기본 화면 한 장과 자리: 아이콘 칸 좌표 v → 기본 화면 픽셀 b = A·v + (Bx, By) @type {{ w: number, h: number, d: Uint8Array, A: number, Bx: number, By: number } | null} */
  let base = null;
  // ℓ단계 조각 색 (0xRRGGBB), 크기 (GW·2^ℓ) × (GH·2^ℓ). grids = 그대로 평균(창 안), leafG = 솔잎만 평균(창 밖: 기본 화면 밖이라 거울로 되비친 자리라서
  // 볼·캔디케인이 반쪽씩 겹쳐 보이지 않게 솔잎만, 아이콘 칸 색도 이것의 0단계)
  /** @type {Int32Array[]} */ let grids = [];
  /** @type {Int32Array[]} */ let leafG = [];
  /** @type {Int32Array} */ let leafC = new Int32Array(GW * GH);
  /** @type {Uint32Array | null} */ let last = null;               // 끝까지 들어간 장면 (기본 화면이 바뀔 때까지 같아서 한 번만 그려 둠)

  /** 기본 화면 픽셀 (bx, by)(정수, 밖이면 거울처럼 되비침)의 색 @param {number} bx @param {number} by */
  function px(bx, by) {
    const B = /** @type {NonNullable<typeof base>} */ (base), i = (mir(bx, B.w) + mir(by, B.h) * B.w) * 4;
    return (B.d[i] << 16) | (B.d[i + 1] << 8) | B.d[i + 2];
  }
  /** 아이콘 칸 좌표 (vx, vy) 자리의 기본 화면 색 (도트 하나 몫 = 2×2 픽셀 평균, 팔레트 색으로). leaf: 솔잎이 아니면 가장 잘게 나눈 솔잎 조각 색으로
   * @param {number} vx @param {number} vy @param {boolean} leaf */
  function sampleAt(vx, vy, leaf) {
    const B = /** @type {NonNullable<typeof base>} */ (base), d = B.d;
    const x0 = Math.floor(B.A * vx + B.Bx - 0.5), y0 = Math.floor(B.A * vy + B.By - 0.5);
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = (mir(x0 + dx, B.w) + mir(y0 + dy, B.h) * B.w) * 4;
      r += d[i]; g += d[i + 1]; b += d[i + 2];
    }
    r >>= 2; g >>= 2; b >>= 2;
    if (leaf && !isLeaf(r, g, b)) { const n = 1 << LM; return leafG[LM][Math.floor((vy + PAD) * n) * GW * n + Math.floor(vx * n)]; }
    return snapC((r << 16) | (g << 8) | b);
  }
  /**
   * 기본 화면 한 장을 받는다 (card.js가 엔진의 첫 장을 읽어 줌). snap: RGBA 위 줄부터. m: 인트로 도트 X의 가운데 = 기본 화면 픽셀 ((X + 0.5)·k + ox) / sb
   * (k = 도트 하나의 기기 픽셀, sb = 기본 화면 픽셀 하나의 기기 픽셀, ox·oy = 인트로 캔버스 왼쪽 위 − 기본 화면 왼쪽 위, 기기 픽셀)
   * @param {{ width: number, height: number, data: Uint8Array | Uint8ClampedArray }} snap @param {{ k: number, sb: number, ox: number, oy: number }} m
   */
  function setBase(snap, m) {
    const A = (zE * m.k) / m.sb;
    base = { w: snap.width, h: snap.height, d: /** @type {Uint8Array} */ (snap.data), A, Bx: (cx * m.k + m.ox) / m.sb - A * win.cx, By: (cy * m.k + m.oy) / m.sb - A * win.cy };
    // 가장 잘게 나눈 조각(LM): 조각 하나 = 기본 화면 A/2^LM 픽셀 → s×s 점 평균(그대로·솔잎만 둘 다). 그 위 단계는 2×2 조각을 합침
    // (솔잎만 평균은 솔잎 무게 1, 볼·전구 같은 것 0.06)
    const n = 1 << LM, gw = GW * n, gh = GH * n, step = A / n, sN = clamp(Math.round(step / 2), 1, 4);
    let S = new Float32Array(gw * gh * 7);                          // 조각마다 [r, g, b (그대로 평균), r·w, g·w, b·w, w (솔잎 무게 합)]
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const bx0 = A * (x / n) + base.Bx, by0 = A * (y / n - PAD) + base.By, o = (y * gw + x) * 7, q = sN * sN;
      for (let sy = 0; sy < sN; sy++) for (let sx = 0; sx < sN; sx++) {
        const c = px(Math.floor(bx0 + ((sx + 0.5) / sN) * step), Math.floor(by0 + ((sy + 0.5) / sN) * step));
        const r = c >> 16, g = (c >> 8) & 255, b = c & 255, k = isLeaf(r, g, b) ? 1 : 0.06;
        S[o] += r / q; S[o + 1] += g / q; S[o + 2] += b / q; S[o + 3] += r * k; S[o + 4] += g * k; S[o + 5] += b * k; S[o + 6] += k;
      }
    }
    grids = []; leafG = [];
    const rgb = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ b) => snapC((Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b));
    /** @type {Float32Array[]} */ const sums = [];                   // 단계마다 S (솔잎만 색을 위 단계부터 메울 때 씀)
    for (let l = LM, w = gw, h = gh; l >= 0; l--) {
      const full = new Int32Array(w * h);
      for (let j = 0; j < w * h; j++) full[j] = rgb(S[j * 7], S[j * 7 + 1], S[j * 7 + 2]);
      grids[l] = full; sums[l] = S;
      if (l === 0) break;
      const w2 = w >> 1, h2 = h >> 1, S2 = new Float32Array(w2 * h2 * 7);
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
        const o = (y * w2 + x) * 7, a = (2 * y * w + 2 * x) * 7, b = a + 7, c = a + w * 7, e = c + 7;
        for (let q = 0; q < 7; q++) S2[o + q] = (S[a + q] + S[b + q] + S[c + q] + S[e + q]) * (q < 3 ? 0.25 : 1);
      }
      S = S2; w = w2; h = h2;
    }
    // 솔잎만 색: 솔잎이 적은 조각(볼에 덮인 곳)은 한 단계 위 조각의 솔잎 색으로 메움 (0단계 위는 기본 화면 전체 솔잎 평균)
    const top = sums[0];
    let tr = 0, tg = 0, tb2 = 0, tw = 0;
    for (let j = 0; j < GW * GH; j++) { tr += top[j * 7 + 3]; tg += top[j * 7 + 4]; tb2 += top[j * 7 + 5]; tw += top[j * 7 + 6]; }
    /** @type {Float32Array | null} */ let up = null;
    for (let l = 0; l <= LM; l++) {
      const m = 1 << l, w = GW * m, h = GH * m, Sl = sums[l], cnt = sN * sN * 4 ** (LM - l), mine = new Float32Array(w * h * 3), lf = new Int32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = y * w + x, o = j * 7, wt = Sl[o + 6], f = clamp((wt / cnt - 0.06) / 0.3);
        const pr = up ? up[((y >> 1) * (w >> 1) + (x >> 1)) * 3] : tr / tw, pg = up ? up[((y >> 1) * (w >> 1) + (x >> 1)) * 3 + 1] : tg / tw, pb = up ? up[((y >> 1) * (w >> 1) + (x >> 1)) * 3 + 2] : tb2 / tw;
        const r = f * (Sl[o + 3] / wt) + (1 - f) * pr, g = f * (Sl[o + 4] / wt) + (1 - f) * pg, b = f * (Sl[o + 5] / wt) + (1 - f) * pb;
        mine[j * 3] = r; mine[j * 3 + 1] = g; mine[j * 3 + 2] = b; lf[j] = rgb(r, g, b);
      }
      leafG[l] = lf; up = mine;
    }
    leafC = leafG[0];                                               // 아이콘 칸 색: 솔잎만 평균 (아이콘엔 솔잎 색만, 볼은 들어가면서 드러남)
    last = null;
  }
  /** 기본 화면을 아직 못 읽었을 때 대신 쓰는 바탕: 초록 단계를 흩뿌린 작은 그림 (화면을 덮게) */
  function fallbackBase() {
    const w = 96, h = 96, d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = hash(y * w + x, 91), c = GREEN[v < 0.2 ? 1 : v < 0.75 ? 2 : v < 0.95 ? 3 : 4], i = (y * w + x) * 4;
      d[i] = c >> 16; d[i + 1] = (c >> 8) & 255; d[i + 2] = c & 255; d[i + 3] = 255;
    }
    const sb = Math.max(lw / w, lh / h);
    setBase({ width: w, height: h, data: d }, { k: 1, sb, ox: (w * sb - lw) / -2, oy: (h * sb - lh) / -2 });
  }

  /** 글자(a)·트리 아이콘(b)이 보이는 몫(0~1): 글자 0.5초 페이드 인 → 머묾 → 글자 0.5초 페이드 아웃 → 아이콘 0.5초 페이드 인 (누른 뒤엔 사라지지 않고 확대)
   * @param {number} t */
  function alphas(t) {
    return { a: ease((t - TL.text) / FADE) * (1 - ease((t - TL.textOut) / FADE)), b: ease((t - TL.icon) / FADE) };
  }
  /** 누른 뒤 enter초의 카메라: 배율 z(1 → zE, 곱으로 늘어 같은 빠르기로 다가가는 느낌, 천천히 시작해 천천히 멈춤), 창 가운데의 화면 자리(sx, sy: 아이콘 자리 → 화면 가운데),
   * x = 들어간 몫(0~1), nearA = 가까운 눈이 보이는 몫(옆으로 날아가며 사라짐)
   * @param {number} enter @param {boolean} reduce */
  function cam(enter, reduce) {
    const s0x = tx + win.cx, s0y = ty + win.cy;
    if (enter < 0 || reduce) return { z: 1, sx: s0x, sy: s0y, x: 0, nearA: 1 };
    const x = clamp(enter / TL.zoom), p = ease(x / 0.85);
    return { z: zE ** ease(x), sx: s0x + (cx - s0x) * p, sy: s0y + (cy - s0y) * p, x, nearA: 1 - ease((x - 0.3) / 0.4) };
  }

  /**
   * t초의 그림을 buf(Uint32, lw×lh, ABGR)에 찍는다. 다 들어간 뒤엔 화면 = 기본 화면이 점점 투명해져(알파) 아래 진짜 기본 화면으로 넘어감
   * @param {Uint32Array} buf @param {number} t
   * @param {{ enter: number, full?: boolean, reduce?: boolean }} st enter: 누른 뒤 지난 초 (−1 = 아직) · full: 밤하늘이 처음부터 다 밝음 (기본 화면에서 돌아왔을 때) · reduce: 움직임 줄이기(확대 없이 점점이 사라짐)
   */
  function draw(buf, t, st) {
    const enter = st.enter, reduce = !!st.reduce;
    if (!base) fallbackBase();
    if (enter < TL.zoom) { scene(buf, t, st, cam(enter, reduce)); return; }
    const p = ease((enter - TL.zoom) / TL.open);
    if (reduce) {                                                   // 움직임 줄이기: 확대 없이 점점이 사라짐
      scene(buf, t, st, cam(enter, true));
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) if (bay(x, y) < p) buf[y * lw + x] = 0;
      return;
    }
    // 다 들어간 뒤: 화면 = 기본 화면(인트로 도트) → 같은 그림의 진짜 기본 화면이 아래에서 비쳐 올라옴(인트로가 투명해짐)
    if (!last) { last = new Uint32Array(N); scene(last, TL.ready, { enter: TL.zoom, full: true }, cam(TL.zoom, false)); }
    const al = Math.round(255 * (1 - p)) << 24;
    for (let i = 0; i < N; i++) buf[i] = al | (last[i] & 0xffffff);
  }

  /** 누르기 전·들어가는 동안의 장면 @param {Uint32Array} buf @param {number} t @param {{ enter: number, full?: boolean }} st @param {ReturnType<typeof cam>} c */
  function scene(buf, t, st, c) {
    const enter = st.enter, { a, b } = alphas(t);
    const rev = st.full ? 1 : ease((t - TL.sky[0]) / (TL.sky[1] - TL.sky[0]));
    const snowA = st.full ? 1 : ease((t - TL.snow[0]) / (TL.snow[1] - TL.snow[0]));
    const all = enter >= 0 ? 1 : 0, z = c.z;
    /** 아이콘 칸 좌표 → 화면 (z = 1이면 원래 자리와 같음) */
    const SX = (/** @type {number} */ ix) => c.sx + (ix - win.cx) * z, SY = (/** @type {number} */ iy) => c.sy + (iy - win.cy) * z;
    const fadeD = ease((c.x - 0.2) / 0.5);                         // 들어가는 동안 흰 띠·눈·별·장식 점이 점점이 사라지는 몫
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
    // 6) 트리 아이콘 (b만큼) — 칸 그림을 만든 뒤 배율 z로 찍음(가장 가까운 칸 = 도트가 커지는 확대).
    // 들어가는 동안 솔잎은 lam단계 조각(기본 화면 평균 색)으로: lam이 커질수록 칸이 네 조각씩 갈라짐(단계 사이는 바이어 점점이), LM+1 = 기본 화면을 도트마다
    const twinkle = t < TL.star ? 0 : 0.5 - 0.5 * Math.cos((t - TL.star) * Math.PI * 2 / 2.4);
    if (b > 0) {
      cells(twinkle, all);
      const X0 = Math.max(0, Math.floor(SX(0))), X1 = Math.min(lw - 1, Math.ceil(SX(GW)) - 1);
      const Y0 = Math.max(0, Math.floor(SY(-PAD))), Y1 = Math.min(lh - 1, Math.ceil(SY(TREE.h)) - 1);
      const lam = c.x > 0 ? Math.max(0, ((LM + 1) * Math.log(z / 2)) / LOGZ) : -1;
      for (let Y = Y0; Y <= Y1; Y++) {
        const vy = win.cy + (Y + 0.5 - c.sy) / z, iy = Math.floor(vy) + PAD; if (iy < 0 || iy >= GH) continue;
        for (let X = X0; X <= X1; X++) {
          const vx = win.cx + (X + 0.5 - c.sx) / z, ix = Math.floor(vx); if (ix < 0 || ix >= GW) continue;
          const j = iy * GW + ix, al = cellA[j] * b; if (al <= 0) continue;
          const kind = cellG[j], gone = kind < 0 && fadeD > 0 && bay(X, Y) < fadeD;   // 이 도트의 장식은 사라짐
          if (kind === -2 && gone) continue;                         // 별·빛줄기 밑은 하늘
          let C = cellC[j];
          if ((kind === 0 || gone) && iy - PAD < TRUNK) {            // 솔잎 (또는 장식이 사라진 자리의 솔잎). 줄기·화분 줄은 아이콘 칸 색 그대로
            let l = 0;
            if (lam > 0) { l = Math.floor(lam); if (bay(X + 2, Y + 1) < ease((lam - l - 0.5) / 0.5)) l++; }
            if (l === 0) C = kind === 0 ? cellC[j] : leafC[j];
            else {
              // 창 밖(= 기본 화면 밖, 거울 자리)은 솔잎만. 창 가장자리 바깥 1칸은 바이어 점점이로 섞음
              const out = Math.max(Math.abs(vx - win.cx) - win.w / 2, Math.abs(vy - win.cy) - win.h / 2), leaf = out > 0 && bay(X + 1, Y + 3) < out;
              if (l > LM) C = sampleAt(vx, vy, leaf);
              else { const n = 1 << l; C = (leaf ? leafG : grids)[l][Math.floor((vy + PAD) * n) * GW * n + Math.floor(vx * n)]; }
            }
          }
          const i = Y * lw + X;
          buf[i] = rgba(al >= 1 ? C : mix(abgr2rgb(buf[i]), C, al));
        }
      }
    }
    // 장식 점 = 조명: 두 무리가 번갈아 (꺼지면 옅은 상아색), 누르면 다 켜짐. 들어갈 때 커지다 점점이 사라짐
    if (b > 0) for (const bl of BULBS) {
      const X = SX(bl.x), Y = SY(bl.y);
      const lv = all ? 1 : t < TL.blink ? 0 : bulbLevel(bl.g, t - TL.blink);
      const rr = Math.max(1.3, bl.r + 0.35) * z, glow = rr + 2.2 * z;
      const g2 = glow * glow;
      for (let y = Math.max(0, Math.floor(Y - glow)); y <= Math.min(lh - 1, Y + glow); y++) for (let x = Math.max(0, Math.floor(X - glow)); x <= Math.min(lw - 1, X + glow); x++) {
        const ddx = x + 0.5 - X, ddy = y + 0.5 - Y, d2 = ddx * ddx + ddy * ddy; if (d2 >= g2 && d2 > rr * rr) continue;
        if (fadeD > 0 && bay(x, y) < fadeD) continue;                // 들어가는 동안 점점이 사라짐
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

  /** 아이콘 칸 그림: 솔잎(기본 화면의 같은 자리 솔잎 색, 위·오른쪽 가장자리 밝게), 층 끝 윗면에 눈, 흰 띠, 별은 금박 + 빛줄기 (밝을 때 세 갈래: 왼쪽·오른쪽·위)
   * @param {number} twinkle @param {number} all */
  function cells(twinkle, all) {
    cellA.fill(0); cellG.fill(-1);
    for (let y = 0; y < TREE.h; y++) for (let x = 0; x < TREE.w; x++) {
      const kind = TREE_ROWS[y][x]; if (kind === '.') continue;
      const up = kindAt(x, y - 1) === '.', right = kindAt(x + 1, y) === '.', dn = kindAt(x, y + 1) === '.', left = kindAt(x - 1, y) === '.';
      const j = (y + PAD) * GW + x;
      let C;
      if (kind === '*') { C = GOLD[clamp(3 + Math.round(twinkle * 2 + all) + (up || right ? 1 : 0) - (dn || left ? 1 : 0), 0, 6)]; cellG[j] = -2; }
      else if (kind === '=') C = GARL[1 + (up ? 1 : 0) - (dn ? 1 : 0)];
      else if (up && y > TREE.star && y < TREE.h - 8 && (kindAt(x - 1, y - 1) === '.' || kindAt(x + 1, y - 1) === '.') && (kindAt(x - 1, y) !== '.' && kindAt(x + 1, y) !== '.')) C = SNOWCAP[(x + y) % 3 ? 1 : 0];   // 가지 윗면 눈
      else {                                                         // 솔잎: 가장자리는 밝은·어두운 초록을 섞고, 줄기·화분 줄은 어둡게 (팔레트 색으로)
        const e = (up || right ? 1 : 0) - (dn || left ? 1 : 0) - (y >= TRUNK ? 1 : 0), L = leafC[j];
        C = e === 0 ? L : snapC(e > 0 ? mix(L, GREEN[5], 0.38) : mix(L, GREEN[0], Math.min(0.75, 0.42 * -e)));
        cellG[j] = 0;
      }
      cellC[j] = C; cellA[j] = 1;
    }
    if (twinkle > 0.8 || all) {
      const arm = all ? 3 : twinkle > 0.95 ? 2 : 1, r = TREE.ray;
      for (let d = 1; d <= arm; d++) {
        const C = GOLD[d < arm ? 6 : 5];
        for (const [x, y, al] of [[r.l - d, r.y, 1], [r.r + d, r.y, 1], [r.c0, r.top - d, 0.85], [r.c1, r.top - d, 0.85]]) {
          const j = (y + PAD) * GW + x; cellC[j] = C; cellA[j] = al; cellG[j] = -2;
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
  /** 쌓인 눈 윗면 줄 (인트로 도트, x는 화면 밖이면 끝 칸) — 산타 발 자리 (v-1.13) @param {number} x */
  const ground = (x) => groundY[clamp(Math.round(x), 0, lw - 1)];
  return { lw, lh, draw, setBase, ground, treeBox, textBox: tb, zEnd: zE, win, levels: LM + 1, count: { text: text.length, stars: stars.length, snow: snow.far.length + snow.mid.length + snow.near.length, script: S === SCRIPT.L ? 'L' : 'S' } };
}
/** 무리 g의 밝기 0~1 (s = 깜빡이기 시작한 뒤 초) @param {number} g @param {number} s */
export function bulbLevel(g, s) {
  const p = (s / BLINK.half + g) % 2, f = BLINK.fade / BLINK.half;   // 0~1: 켜짐, 1~2: 꺼짐
  if (p < f) return p / f;
  if (p < 1) return 1;
  if (p < 1 + f) return 1 - (p - 1) / f;
  return 0;
}
