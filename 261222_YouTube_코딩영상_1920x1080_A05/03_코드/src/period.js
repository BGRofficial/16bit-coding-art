// @ts-check
// 공통: 루프 시계와 항상 같은 값이 나오는 난수. 모든 움직임은 루프 위상 τ(0 → 1)의 함수이고 한 바퀴에 정수 번 돈다.
// 그림 루프 길이는 배경음에 맞춘다: 소리 한 바퀴(곡 "December Hearth" 반복 한 바퀴) = 그림 3바퀴.
// 그림 크기. 기본은 가로 640x360(×3 = 1920x1080). 세로 배치(카드판 v-1.7, 사용자 "핸드폰 화면에는 볼 오너먼트가 한 개만 보여,
// 지금까지 배치된 요소를 세로 비율로 반응형으로"): 카드판 그림 칸이 세로면 폭 360에 높이는 칸 비율대로(520~820, 아이폰 세로 약 760)
// 다시 짠 세로 그림을 굽는다(tree.js의 *_PORT). 정하는 것은 열 때 한 번(돌려도 다시 굽지 않고, 그때는 칸을 덮게 잘린다).
// ?layout=port|land 로 고정, ?h=<높이> 로 세로 높이 고정(예: 640 = 9:16 = 1080x1920). 노드(시험)에서는 가로
// 기본 판 v1.7(2026-12-25 사용자 "크리스마스 트리 세로버전은 크리스마스 카드 세로 버전에서 가져와서 적용해줘, 볼 오너먼트가 너무 크다"):
// 기본 판(index.html)도 그림 칸이 세로면 같은 세로 그림. 필름 틀 화면의 휴대폰 세로는 칸이 세로라 세로 그림, 가로 화면·?ui=console(칸 16:9)은 그대로 가로
const PAGE = typeof document !== 'undefined' && typeof location !== 'undefined';
const QS = PAGE ? new URLSearchParams(location.search) : null;
function pickLayout() {
  if (!PAGE || !QS) return { port: false, h: 360 };
  const st = document.getElementById('stage'), w = st?.clientWidth || innerWidth, h = st?.clientHeight || innerHeight;
  const lay = QS.get('layout');
  const port = lay ? lay === 'port' : h > w * 1.05;   // v-1.7은 카드판만, v1.7부터 기본 판도
  const want = Number(QS.get('h')) || Math.round((360 * h) / Math.max(1, w));
  return { port, h: port ? Math.min(820, Math.max(520, want)) : 360 };
}
const LAYOUT = pickLayout();
/** 세로 그림인가 */
export const PORT = LAYOUT.port;
/** 지금 그림 칸으로 다시 정하면 세로인가 (열어 둔 채 화면을 돌렸는지 볼 때, card.js·main.js). ?layout 으로 고정했으면 늘 지금 것 */
export const wantPort = () => (PAGE && QS && !QS.get('layout') ? pickLayout().port : PORT);
export const W = PORT ? 360 : 640, H = LAYOUT.h, TAU = Math.PI * 2;
export const BGM_SAMPLES = 7656359;            // 소리 한 바퀴 샘플 수 (44.1kHz, 173.614초) — tools/bgm/make_bgm.py가 알려 준 값
export const BGM_LOOPS = 3;                    // 그 안에 그림 몇 바퀴
export const T = BGM_SAMPLES / 44100 / BGM_LOOPS;   // 그림 한 바퀴 57.871초
export const fract = (/** @type {number} */ x) => x - Math.floor(x);
export const clamp = (/** @type {number} */ x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
export const sstep = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 정수 → 0~1 @param {number} i @param {number} seed */
export function hash(i, seed) {
  let h = Math.imul((i | 0) ^ Math.imul(seed | 0, 0x9E3779B1), 0x85EBCA6B);
  h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** 씨앗 난수 @param {number} seed */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 두 색 섞기 @param {number} a @param {number} b @param {number} k */
export const mix = (a, b, k) => {
  const f = (/** @type {number} */ s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

// ---- 전구 깜빡임: 두 무리(A·B)가 번갈아 켜진다 ----
// 줄(층) 0·2·4 = A, 1·3 = B. 반 박자 동안 A가 켜져 있고 다음 반 박자에 B. 바뀌는 순간은 FADE 동안 계단으로 넘어간다.
export const BLINKS = 29;                       // 그림 한 바퀴에 깜빡임 29번 → 한 번 1.996초 (A 약 1초, B 약 1초)
export const FADE = 0.075;                      // 한 번의 7.5 % = 0.15초: 켜지고 꺼지는 계단 길이
/** 무리 A의 밝기 0~1 (B = 1 − A) @param {number} tau 루프 위상 */
export function chanA(tau) {
  const p = fract(tau * BLINKS);
  if (p < FADE) return p / FADE;                 // 켜지는 중
  if (p < 0.5) return 1;
  if (p < 0.5 + FADE) return 1 - (p - 0.5) / FADE;
  return 0;
}
/** 줄 i 의 밝기 @param {number} tier @param {number} tau */
export const tierLevel = (tier, tau) => (tier % 2 === 0 ? chanA(tau) : 1 - chanA(tau));
