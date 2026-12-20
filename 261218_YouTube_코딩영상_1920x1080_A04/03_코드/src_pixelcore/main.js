// @ts-check
// A04 라이딩 (pixelcore판): 노을 강변 길을 달리는 초록 커브형 오토바이와 펄럭이는 판초우의. 180초 루프.
// 층 세 장(뒤 풍경 back · 오토바이 play · 앞 억새 fore)을 매 프레임 정수 도트로 다시 놓고, 빛은 엔진이 도트마다 계산한다.
// 모든 움직임은 tick(0 … 10799)만의 함수라 끝과 처음이 같은 그림이다.
import { createApp, setFrame, withUrlEnv, registerPalette, mergeEnv } from './engine/pixelcore.js';
import { W, H, T, TICKS } from './period.js';
import { createWorld } from './world.js';
import { createBike } from './bike.js';
import { ENV as BASE } from './light.js';
import { COLORS } from './palette.js';

setFrame(W, H);
registerPalette('riding', COLORS);
const ENV = withUrlEnv({ ...BASE, palette: new URLSearchParams(location.search).has('nosnap') ? null : 'riding' });
const world = createWorld(), bike = createBike();

/** @param {any} app */
const scene = (app) => {
  let tick = 0, drawn = -1;
  const paint = () => {
    if (drawn === tick) return false;
    const tau = tick / TICKS;
    world.draw(tau); bike.draw(tau); bike.shadow(world.back);
    drawn = tick; return true;
  };
  return {
    camera: { x: 0, y: 0 },
    enter() {
      paint();
      app.renderer.setEnvironment(ENV);
      if (ENV.palette) app.renderer.preloadPalette('riding');
      app.setLayers([world.back.toLayer('back', 0.8, [0.5, 0.5]), bike.play.toLayer('play', 0.4, [1, 1]), world.fore.toLayer('fore', 0.24, [1.1, 1.1])]);
    },
    update() { tick = (tick + 1) % TICKS; },
    /** @param {number} t */
    time(t) { tick = ((Math.round(t * 60) % TICKS) + TICKS) % TICKS; },
    /** @param {any} r */
    render(r) {
      if (!paint()) return;
      r.updateLayerRect('back', 0, 0, W, H); r.updateLayerRect('play', 100, 60, 180, 140); r.updateLayerRect('fore', 0, 130, W, H - 130);
    },
    inspect: () => ({ warnings: [], loop: T, tick, poncho: { ...bike.stat } }),
    boxes: () => [{ name: 'rider', x: 118, y: 76, w: 100, h: 104 }, { name: 'bike', x: 113, y: 100, w: 148, h: 95 }],
  };
};

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main' });
app.start();
