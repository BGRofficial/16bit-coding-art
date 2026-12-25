// @ts-check
// 빛: 왼쪽 낮은 노을 해(따뜻함) 하나 + 하늘에서 오는 차가운 채움빛. 정면을 보는 면의 빛이 거의 1이 되게 맞춰,
// 재질 색이 기준 그림의 색과 같아지고 왼쪽을 보는 면은 살구색으로 밝아지고 오른쪽 면은 청회색으로 가라앉는다.
const FILL = [0.50, 0.545, 0.66];
export const ENV = {
  palette: null, loop: 180,
  grade: { dither: 0, shoulder: 0.94 },
  ambient: { near: FILL, far: FILL, bg1: FILL, bg2: FILL, bg3: FILL, form: 0 },
  sun: { enabled: true, dir: [0.94, 0.34], color: [1, 0.66, 0.36], intensity: 1.22, face: 0.40, wrap: 0.95, shadowLength: 0, farShadow: 0,
    shadowStrength: 0, cast: { dist: 0, casterDist: 0, actorDist: 0 } },
  fgLight: 1, litClamp: 1,
  fog: { density: 0, near: [0, 0, 0], far: [0, 0, 0] },
  occlusion: { fill: 0.45, key: 0.8 },
  gi: { intensity: 0, sky: [0, 0, 0] },
  rim: { plane: true, minThick: 7, solid: 0.35, dir: [1, 0], width: 1, color: [1, 0.62, 0.34], gain: 1.0, fg: false },
  bloom: { threshold: 0.95, intensity: 1.2, radius: 9, halo: 0.1, sky: 0, glow: { gain: 0 } },
  emissiveGain: 0.5, lights: { dither: 0, breath: 0 },
};
