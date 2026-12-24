// @ts-check
// A07 블랙홀 (pixelcore): 은하수를 가로지르는 블랙홀. 블랙홀이 화면 왼쪽 밖에서 들어와 은하수 띠를 가로질러 오른쪽 밖으로 나가는 동안,
// 뒤의 별과 은하수가 블랙홀 둘레로 휘어 고리(아인슈타인 고리)로 늘어났다가, 지나가고 나면 제자리로 돌아온다.
// 블랙홀 자체: 검은 그림자, 그 둘레의 가는 광자 고리, 거의 옆에서 본 강착원반 — 뒤쪽 원반은 빛이 휘어 그림자 위로 아치처럼 솟고
// 아래쪽에도 원반의 상이 보인다. 다가오는 쪽(왼쪽)이 더 밝고 하얗다(도플러). 그림 한 바퀴 120초.
// 그림을 터치하고 끌면 블랙홀 둘레를 돌며 다른 각도에서 볼 수 있다(원반 모양·빛 휘어짐·뒤 은하수가 그 자리에서 다시 계산됨).
// 층 1개: space (z 1, 엔진의 빛 계산 없음 — 색은 render.js가 빛의 길을 따라가 계산). 엔진은 팔레트 맞춤·번짐·화면 맞춤·시계를 맡는다.
import './frame.js';
import { createApp, withUrlEnv, registerPalette, PixelBuf } from './engine/pixelcore.js';
import { W, H, T, FRAMES, bhAt } from './period.js';
import { buildLens } from './lens.js';
import { bakeSky } from './sky.js';
import { bakeDisk } from './disk.js';
import { makeRays, viewFrame, VIEW0, DEG } from './view.js';
import { createRenderer } from './render.js';
import { createQuant } from './quant.js';
import { COLORS } from './palette.js';
import { ENV as BASE } from './light.js';
import { createOrbit } from './orbit.js';
import { createUI } from './ui.js';

registerPalette('bh', COLORS);
const q = new URLSearchParams(location.search);
const ENV = withUrlEnv({ ...BASE, palette: q.has('nosnap') ? null : 'bh' });

// ---- 굽기 (처음 한 번) ----
const t0 = performance.now();
const lens = buildLens(), sky = bakeSky(), disk = bakeDisk(), rays = makeRays(), quant = createQuant(COLORS);
const R = createRenderer({ lens, sky, disk, rays });
const space = new PixelBuf(W, H);
space.brush({ z: 1, occ: 0 }).rect(0, 0, W, H, 0);                 // z 1 = 하늘 층(빛 계산·안개 없음). 색은 아래에서 칠함
const bakeMs = Math.round(performance.now() - t0);

// 시점: ?yaw=도&pitch=도 로 기본 시점에서 돌려 시작(캡처용)
export const view = { ...VIEW0 };
if (q.has('yaw')) view.az = VIEW0.az - Number(q.get('yaw')) * DEG;
if (q.has('pitch')) view.el = Math.max(-90, Math.min(90, VIEW0.el / DEG + Number(q.get('pitch')))) * DEG;
let viewDirty = true;

// 그림 칸을 꽉 채운다(A05 v1.1·A06과 같음): 덮는 배율 s를 바로 위 정수 r로 올려도 더 잘리는 몫이 10 % 이하면 r
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
let fitW = 0, fitH = 0;
/** @param {any} rd 렌더러 */
function fitCover(rd) {
  if (canvas.width === fitW && canvas.height === fitH) return;
  fitW = canvas.width; fitH = canvas.height;
  const s = Math.max(fitW / W, fitH / H), r = Math.ceil(s);
  rd.setScale((r - s) / r <= 0.1 ? r : s);
}

// 장면 시계: sec(0 … T초). 조작 막대가 배속(speed)과 위치를 바꾸고, 시간 막대를 끄는 동안(hold)은 멈춘다
export const ctl = { sec: 0, speed: 1, hold: false };
/** @type {{ painted: () => void } | null} */ let ui = null;
const stat = { full: 0, diskOnly: 0, uploads: 0, lastMs: 0, lastRows: 0 };

/** 지금 화면을 계산해 층에 칠한다. 블랙홀이 한 도트 옮겼거나 시점이 바뀌면 전체, 아니면 원반 무늬만 @param {any} rd @param {boolean} all @param {{x:number,y:number}} bh */
function paint(rd, all, bh) {
  const a = performance.now();
  if (all) {
    R.full(bh, viewFrame(view), ctl.sec);
    quant.apply(R.out, space.albedo, W, 0, H);
    rd.updateLayerRect('space', 0, 0, W, H);
    stat.full++; stat.lastRows = H;
  } else {
    R.paintDisk(ctl.sec);
    const y0 = R.stats.paintY0, y1 = R.stats.paintY1;
    if (y1 <= y0) return;
    quant.apply(R.out, space.albedo, W, y0, y1);
    rd.updateLayerRect('space', 0, y0, W, y1 - y0);
    stat.diskOnly++; stat.lastRows = y1 - y0;
  }
  stat.uploads++; stat.lastMs = performance.now() - a;
}

/** @param {any} app */
const scene = (app) => {
  let drawnStep = -1, drawnDisk = -1;
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.renderer.setEnvironment(ENV);
      app.renderer.setPassEnabled('gi', false);
      if (ENV.palette) app.renderer.preloadPalette('bh');
      // 처음 한 장을 칠해 둔 뒤 층으로 넘긴다
      const bh = bhAt(Math.round(ctl.sec * 60) % FRAMES);
      R.full(bh, viewFrame(view), ctl.sec);
      quant.apply(R.out, space.albedo, W, 0, H);
        app.setLayers([space.toLayer('space', 1, [1, 1])]);
      drawnStep = bh.step; drawnDisk = Math.round(ctl.sec * 60) >> 1; viewDirty = false;
    },
    update() {
      if (ctl.hold) return;
      ctl.sec = (ctl.sec + ctl.speed / 60) % T;
    },
    /** @param {number} t */
    time(t) { ctl.sec = ((t % T) + T) % T; },
    /** @param {any} r */
    render(r) {
      fitCover(app.renderer);
      orbit.tick(performance.now());
      const tick = Math.round(ctl.sec * 60) % FRAMES;
      const bh = bhAt(tick);
      const dk = tick >> 1;                            // 원반 무늬는 2틱(1/30초)마다
      if (bh.step !== drawnStep || viewDirty) {
        paint(app.renderer, true, bh);
        drawnStep = bh.step; drawnDisk = dk; viewDirty = false;
        if (ui) ui.painted();
      } else if (dk !== drawnDisk && R.diskPixels() > 0) {
        paint(app.renderer, false, bh);
        drawnDisk = dk;
        if (ui) ui.painted();
      }
    },
    inspect: () => ({ warnings: [], loop: T, sec: ctl.sec, bakeMs, view: { ...view } }),
    boxes: () => [],
  };
};

// 엔진은 멈춰 있어도 매 화면 render를 부르므로, 여기선 다시 그릴 표시만 한다 (여기서 바로 그리면 render → tick → changed가 맴돎)
const orbit = createOrbit(canvas, view, () => { viewDirty = true; });

// ?cap=1: 캡처 도구용 느린 시계(화면을 0.4초마다 한 번만 그린다). 소프트웨어 렌더(클라우드 점검)에서만 쓴다. 그림 자체는 같다
const clock = q.has('cap') ? { raf: (/** @type {(t: number) => void} */ f) => setTimeout(() => f(performance.now()), 400), caf: (/** @type {any} */ h) => clearTimeout(h) } : undefined;
const app = await createApp({ canvas, width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main', clock });
ui = createUI({ app, ctl, view, orbit, R, lens, sky, colors: COLORS.length, bakeMs, stat, resetView: () => orbit.reset() });
new ResizeObserver(() => requestAnimationFrame(() => { fitCover(app.renderer); if (app.loop.paused) app.loop.step(0); })).observe(canvas);
/** @type {any} */ (globalThis).__bh = { ctl, app, view, R, lens, sky, stat, orbit, bhAt, viewFrame, repaint: () => { viewDirty = true; app.loop.step(0); } };
app.start();
