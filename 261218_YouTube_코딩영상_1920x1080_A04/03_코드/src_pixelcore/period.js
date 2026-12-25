// @ts-check
// 공통: 루프 시계와 항상 같은 값이 나오는 난수. 모든 움직임은 tick(0 … 10799, 초당 60)의 함수이고 한 바퀴에 정수 번 돈다.
export const W = 384, H = 216, T = 180, TICKS = T * 60, TAU = Math.PI * 2;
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
