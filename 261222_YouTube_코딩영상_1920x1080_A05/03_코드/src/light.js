// @ts-check
// 빛: 닫힌 방(하늘 없음). 왼쪽 위에서 오는 약한 따뜻한 방 불빛(key) 하나로 볼의 둥근 모양을 잡고,
// 그 위에 전구 줄마다 점 조명을 둔다(main.js). 그늘은 짙은 초록빛으로 낮게.
import { keyLight, mergeEnv } from './engine/pixelcore.js';
import { T } from './period.js';

const FILL = [0.15, 0.15, 0.12];
export const LAMP_COLOR = 0xffcf6a;            // 노란 전구 빛 (화면 색)
export const ENV = mergeEnv({
  palette: null, loop: T,
  grade: { dither: 0, shoulder: 0.9 },
  ambient: { near: FILL, far: [0.2, 0.19, 0.15], bg1: [0.9, 0.88, 0.8], bg2: [0.9, 0.88, 0.8], bg3: [0.9, 0.88, 0.8], form: 0.15 },
  sun: { enabled: true, color: [1, 0.8, 0.55], intensity: 0.9, shadowStrength: 0.6 },
  fgLight: 1, litClamp: 0.8,
  fog: { density: 0, near: [0, 0, 0], far: [0, 0, 0] },
  occlusion: { fill: 0.45, key: 0.6 },
  gi: { intensity: 0, sky: [0, 0, 0] },
  bloom: { threshold: 0.85, intensity: 2.2, radius: 11, halo: 0, sky: 0, glow: { gain: 1.0 } },
  emissiveGain: 0.65,
  lights: { dither: 0.02, breath: 0, budget: 16 },
}, keyLight({ azimuth: 140, elevation: 40 }), {
  // 그림자 던지기는 끔(방 불빛은 부드럽고 약하다): 볼 아래 어두움은 볼 자신의 둥근 면이 만든다. 휴대폰에서도 가볍게
  sun: { shadowLength: 0, farShadow: 0, shadowStrength: 0, cast: { dist: 0, casterDist: 0, actorDist: 0 } },
});
