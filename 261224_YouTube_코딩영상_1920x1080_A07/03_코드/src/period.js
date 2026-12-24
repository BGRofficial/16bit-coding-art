// @ts-check
// 공통: 그림 크기, 루프 길이, 블랙홀이 지나가는 길, 항상 같은 값이 나오는 난수.
// 모든 움직임은 장면 시계(초)의 함수이고, 한 바퀴(T초)에 정수 번 돈다 → 0초와 T초가 같은 그림(이음매 없음).
export const W = 480, H = 270;                 // 그림 크기(도트). ×4 = 1920×1080 (도트 1개 = 4픽셀)
export const FPS = 60;                         // 엔진 틱 (1/60초)
export const T = 120;                          // 그림 한 바퀴 120초 = 블랙홀이 화면을 한 번 가로지름
export const FRAMES = T * FPS;                 // 7200틱

// 블랙홀이 지나가는 길: 화면 밖 왼쪽(빛 휘어짐이 화면에 전혀 닿지 않는 곳)에서 들어와 오른쪽 밖으로 나간다.
// 한 도트씩 옮기며(HOLD틱마다 1도트, 60·30fps 모두 정수 프레임), 한 바퀴에 FRAMES / HOLD = 900도트를 간다.
// 세로는 가로를 따라 조금씩 내려간다(도트 선처럼 계단). x0 −210 → x1 +690 사이 어디서나 휘어짐이 닿는 범위(CUT_PX)
// 밖이면 0초 그림 = 휘어짐 없는 은하수 그대로 = T초 그림.
export const PATH = { hold: 8, x0: -210, y0: 150, slope: -40 / 900 };
export const STEPS = FRAMES / PATH.hold;       // 900
if (!Number.isInteger(STEPS)) throw new Error('블랙홀 길: 한 바퀴 걸음 수가 정수가 아님');

/** 틱 → 블랙홀 중심(화면 도트, 정수). 0틱과 FRAMES틱은 같은 자리 @param {number} tick */
export function bhAt(tick) {
  const k = Math.floor((((tick % FRAMES) + FRAMES) % FRAMES) / PATH.hold);
  return { x: PATH.x0 + k, y: Math.round(PATH.y0 + PATH.slope * k), step: k };
}

// 강착원반 회전: 안쪽일수록 빠르다(케플러 회전, 각속도 ∝ r^−1.5). 원반을 고리 여러 줄로 나눠 고리마다 한 바퀴(T초)에
// 정수 번 돌게 한다 → 0초와 T초에 원반 무늬가 같은 자리. 고리 사이 경계는 원반 결(동심 줄무늬) 사이에 숨는다.
export const SPIN = { turnsInner: 24 };        // 가장 안쪽 고리(ISCO, r = 6M)가 한 바퀴(120초)에 24바퀴 = 5초에 한 바퀴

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
/** 씨앗 난수 @param {number} seed */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 3차원 값 잡음 (0~1, 정수 격자 사이를 부드럽게) — 하늘 구 위에서 이음매 없는 무늬용 @param {number} x @param {number} y @param {number} z @param {number} seed */
export function noise3(x, y, z, seed) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => hash(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791), seed);
  const x00 = lerp(h(i, j, k), h(i + 1, j, k), u), x10 = lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u);
  const x01 = lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), x11 = lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}
/** 여러 겹 3차원 잡음 (0~1) @param {number} x @param {number} y @param {number} z @param {number} seed @param {number} oct */
export function fbm3(x, y, z, seed, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise3(x, y, z, seed + o * 101); n += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return s / n;
}

// 4×4 바이어 행렬: 두 색 사이를 점무늬로 섞을 때 쓰는 문턱(0~1). 16비트 게임기 시절의 디더링
export const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** @param {number} x @param {number} y */
export const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
