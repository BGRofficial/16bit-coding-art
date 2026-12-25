// @ts-check
// A04 라이딩 (pixelcore판): 노을 강변 길을 달리는 초록 커브형 오토바이와 펄럭이는 판초우의. 180초 루프.
// 층 세 장(뒤 풍경 back · 오토바이 play · 앞 억새 fore)을 매 프레임 정수 도트로 다시 놓고, 빛은 엔진이 도트마다 계산한다.
// 모든 움직임은 tick(0 … 10799)만의 함수라 끝과 처음이 같은 그림이다. v1.2: 아래에 조작 막대와 콘솔 (ui.js)
import { createApp, setFrame, withUrlEnv, registerPalette, mergeEnv } from './engine/pixelcore.js';
import { W, H, T, TICKS } from './period.js';
import { createWorld } from './world.js';
import { createBike } from './bike.js';
import { ENV as BASE } from './light.js';
import { COLORS } from './palette.js';
import { createUI } from './ui.js';

setFrame(W, H);
registerPalette('riding', COLORS);
const ENV = withUrlEnv({ ...BASE, palette: new URLSearchParams(location.search).has('nosnap') ? null : 'riding' });
const world = createWorld(), bike = createBike();

// 장면 시계: tick(0 … 10799). 조작 막대가 배속(speed)과 위치를 바꾸고, 시간 막대를 끄는 동안(hold)은 멈춘다.
// 배속 1이면 한 step에 정확히 1 tick → 녹화(record.mjs)와 ?t= 는 v1.1과 같은 그림
const ctl = { tick: 0, speed: 1, hold: false };
/** @type {{ painted: () => void } | null} */ let ui = null;

/** @param {any} app */
const scene = (app) => {
  let drawn = -1, acc = 0;
  const paint = () => {
    if (drawn === ctl.tick) return false;
    const tau = ctl.tick / TICKS;
    world.draw(tau); bike.draw(tau); bike.shadow(world.back);
    drawn = ctl.tick; if (ui) ui.painted(); return true;
  };
  return {
    camera: { x: 0, y: 0 },
    enter() {
      paint();
      app.renderer.setEnvironment(ENV);
      if (ENV.palette) app.renderer.preloadPalette('riding');
      app.setLayers([world.back.toLayer('back', 0.8, [0.5, 0.5]), bike.play.toLayer('play', 0.4, [1, 1]), world.fore.toLayer('fore', 0.24, [1.1, 1.1])]);
    },
    update() {
      if (ctl.hold) return;
      acc += ctl.speed; const n = Math.floor(acc + 1e-9); acc -= n;
      ctl.tick = (ctl.tick + n) % TICKS;
    },
    /** @param {number} t */
    time(t) { ctl.tick = ((Math.round(t * 60) % TICKS) + TICKS) % TICKS; acc = 0; },
    /** @param {any} r */
    render(r) {
      if (!paint()) return;
      r.updateLayerRect('back', 0, 0, W, H); r.updateLayerRect('play', 100, 60, 180, 140); r.updateLayerRect('fore', 0, 130, W, H - 130);
    },
    inspect: () => ({ warnings: [], loop: T, tick: ctl.tick, poncho: { ...bike.stat } }),
    boxes: () => [{ name: 'rider', x: 118, y: 76, w: 100, h: 104 }, { name: 'bike', x: 113, y: 100, w: 148, h: 95 }],
  };
};

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main' });
ui = createUI({ app, ctl, bike, colors: COLORS.length });
app.start();
