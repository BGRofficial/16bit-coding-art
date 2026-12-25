// @ts-check
// 빛 (앞 실루엣 층에만 쓰임 — 하늘·구름 층은 빛 계산이 없는 층이라 색이 그대로 나온다).
// 해는 졌다: 보는 사람 뒤 왼쪽 낮은 곳의 노을빛(분홍 살구)이 아주 약한 열쇠 빛(key)이 되어 기둥 왼쪽 가장자리만 살짝 밝힌다.
// 그늘은 해 진 하늘의 짙은 청보라. 켜진 노란 신호등이 점 조명 하나로 신호등 상자·팔·기둥에 빛을 내린다(main.js).
import './frame.js';
import { keyLight, mergeEnv, hexToLinear } from './engine/pixelcore.js';
import { T } from './period.js';
import { FORE, TREE } from './palette.js';

export const LAMP_COLOR = 0xffa840;            // 노란 신호등이 주변에 내리는 빛 (화면 색)
export const LAMP = { intensity: 0.9, radius: 34 };
// 해 진 하늘이 실루엣에 주는 채움 빛(ambient). 앞 층의 바탕색(palette.js FORE·TREE)은 lift()로 '이 빛을 받으면 정한 색의 GAIN배
// (선형 빛 기준)가 되는 albedo'로 바꿔 엔진에 넘긴다 → 빛을 덜 받는 면은 거의 검고, 해 쪽(왼쪽) 면과 신호등 옆은 엔진이 밝힌다.
// 렌즈·노란 불처럼 FORE·TREE가 아닌 색은 그대로 넘긴다(꺼진 렌즈는 어두운 유리로 남음).
export const FILL = [0.075, 0.07, 0.1];
export const GAIN = 0.5;
const LIFT = new Set([...FORE, ...TREE]);
/** @type {Map<number, number>} */ const lifted = new Map();
const toByte = (/** @type {number} */ v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
/** 앞 층 바탕색 c(화면에 보일 색) → 엔진에 넘길 albedo @param {number} c */
export function lift(c) {
  if (!LIFT.has(c)) return c;
  let a = lifted.get(c);
  if (a === undefined) {
    const l = hexToLinear(c), ch = (/** @type {number} */ i) => toByte(Math.min(1, (l[i] * GAIN) / FILL[i]));
    a = (ch(0) << 16) | (ch(1) << 8) | ch(2);
    lifted.set(c, a);
  }
  return a;
}

export const ENV = mergeEnv({
  palette: null, loop: T,
  grade: { dither: 0, shoulder: 0.9 },
  ambient: { near: FILL, far: FILL, bg1: [1, 1, 1], bg2: [1, 1, 1], bg3: [1, 1, 1], form: 0.2 },
  sun: { enabled: true, color: [1.0, 0.62, 0.52], intensity: 0.42, shadowStrength: 0 },
  fgLight: 1, litClamp: 0.8,
  fog: { density: 0, near: [0, 0, 0], far: [0, 0, 0] },
  occlusion: { fill: 0.3, key: 0.4 },
  gi: { intensity: 0, sky: [0, 0, 0] },
  bloom: { threshold: 0.82, intensity: 2.6, radius: 12, halo: 0, sky: 0, glow: { gain: 1.0 } },
  emissiveGain: 0.65,
  lights: { dither: 0.02, breath: 0, budget: 4 },
}, keyLight({ azimuth: 165, elevation: 22 }), {
  // 그림자 던지기는 끔: 해는 이미 졌고 실루엣끼리 그림자를 드리울 만큼 센 빛이 없다
  sun: { shadowLength: 0, farShadow: 0, shadowStrength: 0, cast: { dist: 0, casterDist: 0, actorDist: 0 } },
});
