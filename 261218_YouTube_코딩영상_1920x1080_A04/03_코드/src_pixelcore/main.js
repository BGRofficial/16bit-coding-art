// @ts-check
// A04 라이딩 (pixelcore판): 노을 강변 길을 달리는 초록 커브형 오토바이와 펄럭이는 판초우의. 180초 루프.
// 층 세 장(뒤 풍경 back · 오토바이 play · 앞 억새 fore)을 매 프레임 정수 도트로 다시 놓고, 빛은 엔진이 도트마다 계산한다.
// 모든 움직임은 tick(0 … 10799)만의 함수라 끝과 처음이 같은 그림이다. v1.2: 아래에 조작 막대와 콘솔 (ui.js)
// v1.3: 그림 칸을 검은 여백 없이 꽉 채운다. 칸 크기로 프레임(정수 배 도트)을 정하고(period.js fitFrame), 원래 그림(384×216) 밖은
// 풍경을 더 그린다(world.js). 1920×1080이면 프레임 = 원래 그림이라 v1.2와 같은 화면. 칸 크기가 바뀌면 장면을 새 프레임으로 다시 만든다
import { createApp, setFrame, withUrlEnv, registerPalette } from './engine/pixelcore.js';
import { W, H, T, TICKS, fitFrame } from './period.js';
import { createWorld, ZEN_COLORS } from './world.js';
import { createBike } from './bike.js';
import { ENV as BASE } from './light.js';
import { COLORS } from './palette.js';
import { createUI } from './ui.js';

const q = new URLSearchParams(location.search);
registerPalette('riding', COLORS);
registerPalette('riding_sky', [...COLORS, ...ZEN_COLORS]);   // v1.3: 원래 그림 위로 하늘을 더 그린 프레임 (세로로 긴 화면)
const ENV = withUrlEnv({ ...BASE, palette: q.has('nosnap') ? null : 'riding' });
const UNIT = Math.min(W, H) / 360;                 // 엔진의 크기 단위(번짐·빛 반경)는 원래 그림 기준으로 고정 (프레임이 바뀌어도 같게)
const bike = createBike();                         // 오토바이는 원래 그림 좌표 그대로 (play 층을 프레임 안 제자리에 놓는다)

// 장면 시계: tick(0 … 10799). 조작 막대가 배속(speed)과 위치를 바꾸고, 시간 막대를 끄는 동안(hold)은 멈춘다.
// 배속 1이면 한 step에 정확히 1 tick → 녹화(record.mjs)와 ?t= 는 v1.1과 같은 그림
const ctl = { tick: 0, speed: 1, hold: false };
/** @type {{ painted: () => void } | null} */ let ui = null;

const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
/** 그림 칸 크기 (기기 px). ?fit=1920x1080 이면 그 크기로 친다 (녹화·시험용) */
function stageSize() {
  const m = /^(\d+)x(\d+)$/.exec(q.get('fit') || '');
  if (m) return [+m[1], +m[2]];
  const r = stage.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  return [Math.round(r.width * d), Math.round(r.height * d)];
}

/**
 * 캔버스(기기 px)를 덮는 배율: 프레임이 이 캔버스에 맞춰 만들어졌으면 정수 s 그대로, 아니면(크기가 바뀐 직후) 덮는 소수 배율.
 * 크리스마스 트리(A05 fitCover)와 같은 규칙: 덮는 배율 c를 올린 정수가 10 % 안이면 정수
 * @param {HTMLCanvasElement} cv 엔진이 그리는 캔버스 (버퍼 크기) @param {{ w: number, h: number }} fr
 */
function coverScale(cv, fr) {
  const bw = cv.width, bh = cv.height;
  if (!(bw > 0 && bh > 0)) return 0;
  const c = Math.max(bw / fr.w, bh / fr.h), up = Math.ceil(c - 1e-9);
  return (up - c) / up <= 0.1 ? up : c;
}

/** @typedef {{ app: any, world: ReturnType<typeof createWorld>, fit: ReturnType<typeof fitFrame>, canvas: HTMLCanvasElement, scale: number }} Cur */
/** @type {Cur | null} */ let cur = null;

/** @param {ReturnType<typeof createWorld>} world @param {ReturnType<typeof fitFrame>} fit */
const makeScene = (world, fit) => (/** @type {any} */ app) => {
  let drawn = -1, acc = 0;
  // 위로 6줄 넘게 더 그리면 하늘 색 반 단계가 생긴다 → 그 색이 든 팔레트 (6줄 이하는 원래 맨 위 색 그대로라 원래 팔레트)
  const R = world.rect, env = ENV.palette && fit.oy > 6 ? { ...ENV, palette: 'riding_sky' } : ENV;
  const paint = () => {
    if (drawn === ctl.tick) return false;
    const tau = ctl.tick / TICKS;
    world.draw(tau); bike.draw(tau); bike.shadow(world.back, R);
    drawn = ctl.tick; if (ui) ui.painted(); return true;
  };
  return {
    camera: { x: 0, y: 0 },
    enter() {
      paint();
      app.renderer.setEnvironment(env);
      if (env.palette) app.renderer.preloadPalette(env.palette);
      app.setLayers([world.back.toLayer('back', 0.8, [0.5, 0.5], R.x, R.y), bike.play.toLayer('play', 0.4, [1, 1], fit.ox, fit.oy),
        world.fore.toLayer('fore', 0.24, [1.1, 1.1], R.x, R.y)]);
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
      const s = cur ? coverScale(cur.canvas, fit) : 0;
      if (s > 0 && cur && s !== cur.scale) { cur.scale = s; r.setScale(s); }
      if (!paint()) return;
      r.updateLayerRect('back', 0, 0, R.w, R.h); r.updateLayerRect('play', 100, 60, 180, 140); r.updateLayerRect('fore', 0, R.h - 86, R.w, 86);
    },
    inspect: () => ({ warnings: [], loop: T, tick: ctl.tick, poncho: { ...bike.stat }, fit }),
    boxes: () => [{ name: 'rider', x: 118 + fit.ox, y: 76 + fit.oy, w: 100, h: 104 }, { name: 'bike', x: 113 + fit.ox, y: 100 + fit.oy, w: 148, h: 95 }],
  };
};

/** 장면을 이 프레임으로 (처음, 그리고 칸 크기가 크게 바뀌었을 때) @param {ReturnType<typeof fitFrame>} fit */
async function build(fit) {
  const old = cur, wasPaused = old ? !!old.app.loop.paused : false, tick = ctl.tick;
  let canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
  if (old) {                                       // 새 캔버스에 새 엔진 (헌 것은 새 그림이 준비된 뒤 치운다)
    canvas = /** @type {HTMLCanvasElement} */ (old.canvas.cloneNode(false));
    canvas.style.visibility = 'hidden'; canvas.style.position = 'absolute'; canvas.style.inset = '0';
    old.canvas.after(canvas);
  }
  setFrame(fit.w, fit.h, UNIT);
  const world = createWorld(fit);
  const app = await createApp({ canvas, width: fit.w, height: fit.h, unit: UNIT, seed: 1, scenes: { main: makeScene(world, fit) }, initial: 'main' });
  cur = { app, world, fit, canvas, scale: 0 };
  if (old) {
    ctl.tick = tick; app.releaseTime();            // ?t= 가 있어도 다시 만들 때는 보던 자리·멈춤 그대로
    app.start();
    if (wasPaused) { app.loop.pause(true); app.loop.step(0); } else app.loop.pause(false);
    canvas.style.visibility = ''; canvas.style.position = ''; canvas.style.inset = '';
    old.app.stop();
    try { old.app.renderer.dispose(); } catch { /* ignore */ }
    try { const gl = /** @type {any} */ (old.canvas.getContext('webgl2')); gl && gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
    old.canvas.remove();
    rebuilds++;
  }
  return app;
}
let rebuilds = 0;
/** @type {any} */ (globalThis).__riding = { get fit() { return cur && cur.fit; }, get scale() { return cur && cur.scale; }, get rebuilds() { return rebuilds; }, ctl };

const first = await build(fitFrame(...stageSize()));
// 조작 막대·콘솔은 한 번만 붙이고, 지금 엔진을 늘 가리키게 한다 (다시 만들어도 단추·키가 두 번 걸리지 않게)
const appRef = new Proxy({}, { get: (_, k) => { const a = /** @type {any} */ (cur).app, v = a[k]; return typeof v === 'function' ? v.bind(a) : v; } });
ui = createUI({ app: appRef, ctl, bike, colors: COLORS.length, fit: () => cur && cur.fit });
first.start();

// 칸 크기가 바뀌면(화면 회전·창 크기·주소창): 그동안은 덮는 소수 배율로 채우고, 0.4초 동안 더 안 바뀌면 새 프레임으로 다시 만든다
let pending = 0, building = false;
const refit = () => {
  clearTimeout(pending);
  pending = window.setTimeout(async () => {
    if (!cur || q.get('fit')) return;
    if (building) { refit(); return; }             // 다시 만드는 중에 또 바뀌면 끝난 뒤에 한 번 더 본다
    const f = fitFrame(...stageSize()), c = cur.fit;
    if (f.s === c.s && Math.abs(f.w - c.w) <= 2 && Math.abs(f.h - c.h) <= 2) return;   // 1–2도트 차이는 덮는 배율로 충분
    building = true;
    try { await build(f); } catch (e) { console.error(e); } finally { building = false; }
  }, 400);
};
new ResizeObserver(() => {
  if (cur && cur.app.loop.paused) requestAnimationFrame(() => cur && cur.app.loop.step(0));
  refit();
}).observe(stage);
