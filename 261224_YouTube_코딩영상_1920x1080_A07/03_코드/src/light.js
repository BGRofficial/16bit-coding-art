// @ts-check
// 빛: 이 작품의 모든 빛(별·은하수·원반)은 render.js가 빛의 길을 따라가 계산한 색이고, 그림은 엔진의 '하늘 층'(빛 계산 없는 층)에
// 그대로 올라간다. 원반 둘레의 빛 번짐도 render.js가 직접 계산해 팔레트 점무늬로 맞춘다 (엔진 번짐은 그림자 안을 회색 판으로 덮어 끔).
// 해(태양 빛)·점 조명·안개·그림자는 쓰지 않는다 (우주 공간, 원반 자체가 빛을 낸다).
import { mergeEnv } from './engine/pixelcore.js';
import { T } from './period.js';

export const ENV = mergeEnv({
  palette: null, loop: T,
  grade: { dither: 0, shoulder: 0.96 },
  ambient: { near: [1, 1, 1], far: [1, 1, 1], bg1: [1, 1, 1], bg2: [1, 1, 1], bg3: [1, 1, 1], form: 0 },
  sun: { enabled: false, intensity: 0, shadowStrength: 0, shadowLength: 0, farShadow: 0, cast: { dist: 0, casterDist: 0, actorDist: 0 } },
  fgLight: 1, litClamp: 1,
  fog: { density: 0, near: [0, 0, 0], far: [0, 0, 0] },
  occlusion: { fill: 0, key: 0 },
  gi: { intensity: 0, sky: [0, 0, 0] },
  bloom: { enabled: false, sky: 0, glow: { gain: 0 } },
  emissiveGain: 0.5,
  lights: { dither: 0, breath: 0, budget: 0 },
});
