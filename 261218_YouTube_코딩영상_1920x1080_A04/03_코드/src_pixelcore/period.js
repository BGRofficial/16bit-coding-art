// @ts-check
// 공통: 루프 시계와 항상 같은 값이 나오는 난수. 모든 움직임은 tick(0 … 10799, 초당 60)의 함수이고 한 바퀴에 정수 번 돈다.
export const W = 384, H = 216, T = 180, TICKS = T * 60, TAU = Math.PI * 2;
// v1.5 배경음: 소리 한 바퀴 샘플 수(44.1kHz)와 그 안의 그림 바퀴 수. 곡 'Tall Grass Morning'을 늘이지 않고 그대로 180초로 썼다
// (tools/bgm/scenes/riding.py fit_music). 1배속 재생 중에는 그림 시계가 소리 시각을 따라간다(ui.js follow)
export const BGM_SAMPLES = 7938000, BGM_LOOPS = 1;
// v1.3: W×H는 "원래 그림"(1920×1080에서 5배)이다. 화면에 보이는 프레임은 그림 칸에 맞춰 fitFrame이 정한다:
// 칸이 더 넓거나 높으면 바깥 풍경을 더 그리고(world.js), 더 좁으면 잘라 내되 SAFE(오토바이·라이더·그림자)는 늘 보인다.
export const SAFE = { x0: 110, x1: 272, y0: 70, y1: 200 };
/**
 * 그림 칸(기기 px)을 검은 여백 없이 덮는 프레임. 도트 배율 s는 정수(칸이 아주 작을 때만 1 미만 소수).
 * s = round(칸 높이 / 216): 1920×1080 → 5 (프레임 = 원래 그림 그대로). 프레임 = ceil(칸 / s) 도트, 1도트 미만 넘친 몫은 가운데 기준으로 잘린다.
 * ox, oy = 원래 그림의 (0, 0)이 프레임에서 놓이는 도트 자리 (음수면 그만큼 잘림)
 * @param {number} cw @param {number} ch 그림 칸 크기 (기기 px)
 */
export function fitFrame(cw, ch) {
  cw = Math.max(1, Math.round(cw)); ch = Math.max(1, Math.round(ch));
  const sw = SAFE.x1 - SAFE.x0 + 8, sh = SAFE.y1 - SAFE.y0 + 6;           // 안전 상자 + 양쪽 4·3도트
  const cap = Math.min(cw / sw, ch / sh);                                 // 이보다 크면 안전 상자가 잘린다
  let s = Math.max(1, Math.round(ch / H));
  if (s > cap) s = cap >= 1 ? Math.floor(cap) : cap;
  const w = Math.ceil(cw / s - 1e-6), h = Math.ceil(ch / s - 1e-6);
  // 가로: 원래 그림 가운데. 프레임이 좁으면 안전 상자가 다 들어가는 한에서 가운데에 가깝게
  let left = (W - w) / 2;
  if (w < W) left = w >= sw ? clamp(left, SAFE.x1 + 4 - w, SAFE.x0 - 4) : (SAFE.x0 + SAFE.x1 - w) / 2;
  // 세로: 높으면 늘어난 몫의 4분의 3을 위(하늘), 나머지를 아래(길가 풀)에. 낮으면 안전 상자가 들어가게 자른다
  let top = -(h - H) * 0.75;
  if (h < H) top = h >= sh ? clamp((H - h) / 2, SAFE.y1 + 3 - h, SAFE.y0 - 3) : (SAFE.y0 + SAFE.y1 - h) / 2;
  return { s, w, h, ox: -Math.round(left), oy: -Math.round(top), cw, ch };
}
export const PTOT = 38880;                                  // 도로 한 바퀴 길이 (바퀴 닿는 줄 기준 도트) = 초당 216도트 × 180초
export const PER = (/** @type {number} */ hz) => Math.max(1, Math.round(hz * T));   // 초당 횟수 → 한 바퀴에 들어가는 정수 횟수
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
/** 되풀이 노이즈: per 칸마다 같은 값 @param {number} x @param {number} per @param {number} seed */
export function nP(x, per, seed) {
  const i = Math.floor(x), f = x - i, v = (/** @type {number} */ k) => hash(mod(i + k, per), seed);
  const p0 = v(-1), p1 = v(0), p2 = v(1), p3 = v(2);
  return clamp(p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))));
}
/** 직접 짠 판과 같은 씨앗 난수 (산봉우리 자리를 같게) @param {number} seed */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const G = PER(1 / 12);
/** 돌풍 세기 0.70 ~ 1.35 (3분에 15번 바뀐다). 판초와 억새가 같이 받는다 @param {number} tau */
export const gustAt = (tau) => 0.70 + 0.65 * nP(fract(tau) * G, G, 31);
/** 두 색 섞기 @param {number} a @param {number} b @param {number} k */
export const mix = (a, b, k) => {
  const f = (/** @type {number} */ s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
