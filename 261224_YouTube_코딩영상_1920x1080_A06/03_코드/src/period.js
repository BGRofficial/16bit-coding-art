// @ts-check
// 공통: 그림 크기, 루프 길이, 구름이 한 도트씩 옮겨 가는 박자, 항상 같은 값이 나오는 난수.
// 모든 움직임은 장면 시계(초)의 함수이고, 한 바퀴(T초)에 정수 번 돈다 → 0초와 T초가 같은 그림(이음매 없음).
export const W = 480, H = 270;                 // 그림 크기(도트). ×4 = 1920×1080 (도트 1개 = 4픽셀, 짝수 배율이라 영상에서 색이 안 번짐)
export const FPS = 60;                         // 엔진 틱 (1/60초)
export const T = 240;                          // 그림 한 바퀴 240초 = 4분
export const FRAMES = T * FPS;                 // 14400틱

// 구름 띠 3개: 한 도트 옮기는 데 걸리는 틱(HOLD, 60·30fps 모두 정수 프레임)과 한 바퀴 동안 가는 거리(WRAP = FRAMES / HOLD).
// 멀수록 느리다. 구름은 띠 너비(WRAP)를 넘어가면 반대편에서 다시 들어온다 → T초 뒤 정확히 제자리.
export const BANDS = {
  far:  { hold: 30, wrap: FRAMES / 30 },       // 높은 새털구름: 2도트/초, 480 (화면 너비와 같아 띠가 이어 붙음)
  mid:  { hold: 16, wrap: FRAMES / 16 },       // 큰 뭉게구름 2개: 3.75도트/초, 900
  near: { hold: 10, wrap: FRAMES / 10 },       // 낮은 조각구름: 6도트/초, 1440
};

// 신호등: 노란 점멸 (한 번 1초 = 켜짐 0.5초 + 꺼짐 0.5초, 켜지고 꺼질 때 0.08초 계단). 한 바퀴에 240번
export const SIGNAL = { period: 1, on: 0.5, fade: 0.08 };

export const TAU = Math.PI * 2;
export const fract = (/** @type {number} */ x) => x - Math.floor(x);
export const clamp = (/** @type {number} */ x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
export const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + (b - a) * k;
export const sstep = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 정수 → 0~1 @param {number} i @param {number} seed */
export function hash(i, seed) {
  let h = Math.imul((i | 0) ^ Math.imul(seed | 0, 0x9E3779B1), 0x85EBCA6B);
  h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** 두 정수 → 0~1 @param {number} x @param {number} y @param {number} seed */
export const hash2 = (x, y, seed) => hash(Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663), seed);
/** 씨앗 난수 @param {number} seed */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 부드러운 값 잡음 1차원 (정수 격자 사이를 코사인으로) @param {number} x @param {number} seed */
export function noise1(x, seed) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i, seed), hash(i + 1, seed), u);
}
/** 부드러운 값 잡음 2차원 @param {number} x @param {number} y @param {number} seed */
export function noise2(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j, seed), hash2(i + 1, j, seed), u), lerp(hash2(i, j + 1, seed), hash2(i + 1, j + 1, seed), u), v);
}
/** 여러 겹 잡음 (0~1) @param {number} x @param {number} y @param {number} seed @param {number} oct */
export function fbm(x, y, seed, oct = 3) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise2(x, y, seed + o * 101); n += a; x *= 2.03; y *= 2.03; a *= 0.5; }
  return s / n;
}

// 4×4 바이어 행렬: 두 색 사이를 점무늬로 섞을 때 쓰는 문턱(0~1). 16비트 게임기 시절의 디더링
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** @param {number} x @param {number} y */
export const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

/**
 * 램프(어두움 → 밝음 색 목록)에서 q(0 … n−1, 실수) 자리의 색. 두 단계 사이는 바이어 점무늬로 섞되,
 * 가운데 몫(1/squeeze, 기본 약 38 %)만 섞고 나머지는 한 색으로 둔다(띠가 또렷하고 점무늬는 이음매에만 → 16비트 하늘·구름 느낌).
 * @param {number[]} ramp @param {number} q @param {number} x @param {number} y @param {number} squeeze
 */
export function rampPick(ramp, q, x, y, squeeze = 2.6) {
  const n = ramp.length;
  if (q <= 0) return ramp[0];
  if (q >= n - 1) return ramp[n - 1];
  const i = Math.floor(q);
  const f = clamp((q - i - 0.5) * squeeze + 0.5);
  return ramp[f > bayer(x, y) ? i + 1 : i];
}
