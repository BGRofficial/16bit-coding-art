// @ts-check
// A06 도화운(桃花雲) (pixelcore): 해가 진 직후, 어두운 청회색 하늘을 안에서 빛나는 듯한 분홍 뭉게구름이 천천히 흘러간다.
// 구름은 살구빛 속에서 산호 → 장밋빛으로 바깥과 아래로 갈수록 바뀌고, 밑은 하늘에 번지듯 풀린다. 앞에는 신호등 기둥·가로대·전봇대·
// 전선·나무가 거의 검은 실루엣으로 서 있고, 오른쪽의 노란 신호등 하나가 1초마다 깜빡인다.
// 층 2개: sky (z 1, 빛 계산 없음 — 하늘과 구름의 빛은 sky.js·clouds.js가 구울 때 계산) · play (z 0.42, 앞 실루엣, 엔진이 빛을 계산).
// 구름 띠 3개(높은 새털구름·뭉게구름·낮은 조각구름)가 속도를 달리해(15 · 30 · 60도트/초, v1.2) 오른쪽으로 간다. 그림 한 바퀴 240초,
// 띠마다 한 바퀴에 띠 너비의 정수 배만큼 가서 0초와 240초가 같은 그림이다(period.js BANDS).
// 하늘 층은 구름이 한 도트 옮길 때만 그 띠가 걸친 줄을 다시 칠해 올린다(updateLayerRect).
import './frame.js';
import { createApp, withUrlEnv, registerPalette, hexToLinear, createEmitterSwitch, PixelBuf } from './engine/pixelcore.js';
import { W, H, T, FRAMES, SIGNAL, fract, PORT, wantPort } from './period.js';
import { bakeSky, bakeClouds, paintSky, bandShift, bandRows } from './sky.js';
import { bakeFore } from './fore.js';
import { ENV as BASE, LAMP_COLOR, LAMP } from './light.js';
import { COLORS, AMBER } from './palette.js';
import { createUI } from './ui.js';

registerPalette('dohwa', COLORS);
const q = new URLSearchParams(location.search);
const ENV = withUrlEnv({ ...BASE, palette: q.has('nosnap') ? null : 'dohwa' });
const LAMP_LIN = hexToLinear(LAMP_COLOR);

// ---- 굽기 (처음 한 번) ----
const t0 = performance.now();
const skyCols = bakeSky(), clouds = bakeClouds(), rows = bandRows(clouds), fore = bakeFore();
const sky = new PixelBuf(W, H);
sky.brush({ z: 1, occ: 0 }).rect(0, 0, W, H, 0);                 // z 1 = 하늘(빛 계산·안개 없음). 색은 아래 paintSky가 칠함
let shift = bandShift(0);
paintSky(sky.albedo, skyCols, clouds, shift);
const bakeMs = Math.round(performance.now() - t0);

/** 신호등 밝기 0~1 (1초마다: 0초부터 켜짐 → 0.5초에 0.08초 동안 꺼짐 → 꺼짐 → 끝 0.08초 동안 다시 켜짐). 0초 화면은 켜진 모습 @param {number} sec */
export function signalLevel(sec) {
  const p = fract(sec / SIGNAL.period), f = SIGNAL.fade / SIGNAL.period, on = SIGNAL.on / SIGNAL.period;
  if (p < on) return 1;
  if (p < on + f) return 1 - (p - on) / f;
  if (p < 1 - f) return 0;
  return (p - (1 - f)) / f;
}

// 그림 칸을 꽉 채운다(A05 v1.1과 같음): 덮는 배율 s를 바로 위 정수 r로 올려도 더 잘리는 몫이 10 % 이하면 r(도트 크기가 고름)
const view = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
let fitW = 0, fitH = 0;
/** @param {any} rd 렌더러 */
function fitCover(rd) {
  if (view.width === fitW && view.height === fitH) return;
  fitW = view.width; fitH = view.height;
  const s = Math.max(fitW / W, fitH / H), r = Math.ceil(s);
  rd.setScale((r - s) / r <= 0.1 ? r : s);
}

// v1.3: 화면을 돌려 그림 방향(가로·세로)이 바뀌면 다시 열 때, 장면 시각·배속을 이어받는다(5초 안에 다시 열렸을 때만, A07 v1.7과 같음)
const TURN_KEY = 'dohwa-turn';
/** @type {{ sec: number, speed: number, at: number } | null} */ let carried = null;
try {
  const j = sessionStorage.getItem(TURN_KEY);
  if (j) { sessionStorage.removeItem(TURN_KEY); const o = JSON.parse(j); if (Date.now() - o.at < 5000) carried = o; }
} catch (e) { /* 저장소를 못 쓰는 틀(샌드박스)에서는 처음부터 */ }

// 장면 시계: sec(0 … T초). 조작 막대가 배속(speed)과 위치를 바꾸고, 시간 막대를 끄는 동안(hold)은 멈춘다
export const ctl = { sec: carried ? carried.sec : 0, speed: carried ? carried.speed : 1, hold: false };
/** @type {{ painted: () => void } | null} */ let ui = null;
const stat = { skyUploads: 0, lastRows: 0, level: 1 };

/** @param {any} app */
const scene = (app) => {
  /** @type {any} */ let lampSw = null;
  let drawnTick = -1;
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.renderer.setEnvironment(ENV);
      app.renderer.setPassEnabled('gi', false);
      if (ENV.palette) app.renderer.preloadPalette('dohwa');
      const layers = [sky.toLayer('sky', 1, [1, 1]), fore.play.toLayer('play', 0.42, [1, 1])];
      app.setLayers(layers);
      const L = fore.lamp;
      lampSw = createEmitterSwitch(app.renderer, layers[1], [{ x: L.x - L.r - 1, y: L.y - L.r - 1, w: L.r * 2 + 3, h: L.r * 2 + 3 }], { steps: 4, off: AMBER.off, start: 1 });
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
      const tick = Math.round(ctl.sec * 60) % FRAMES;
      if (tick !== drawnTick) {
        drawnTick = tick;
        // 구름: 띠마다 옮겨 간 도트가 바뀌었으면 그 띠가 걸친 줄만 다시 칠해 올린다
        const s = bandShift(tick);
        let y0 = H, y1 = 0;
        for (const b of /** @type {const} */ (['far', 'mid', 'near'])) if (s[b] !== shift[b]) { y0 = Math.min(y0, rows[b][0]); y1 = Math.max(y1, rows[b][1]); }
        if (y1 > y0) {
          shift = s;
          paintSky(sky.albedo, skyCols, clouds, shift, y0, y1);
          app.renderer.updateLayerRect('sky', 0, y0, W, y1 - y0);
          stat.skyUploads++; stat.lastRows = y1 - y0;
        }
        stat.level = signalLevel(ctl.sec);
        lampSw.set(0, stat.level);
        if (ui) ui.painted();
      }
      const k = lampSw.level(0);
      if (k > 0.01) r.addLight({ x: fore.lamp.x + 0.5, y: fore.lamp.y + 0.5, color: LAMP_LIN, intensity: LAMP.intensity * k, radius: LAMP.radius, kind: 'point', gi: 0, name: 'signal' });
    },
    inspect: () => ({ warnings: [], loop: T, sec: ctl.sec, shift, bakeMs, uploads: stat.skyUploads }),
    boxes: () => [],
  };
};

// ?cap=1: 캡처 도구용 느린 시계(화면을 0.4초마다 한 번만 그린다). 소프트웨어 렌더(클라우드 점검)에서만 쓴다. 그림 자체는 같다
const clock = q.has('cap') ? { raf: (/** @type {(t: number) => void} */ f) => setTimeout(() => f(performance.now()), 400), caf: (/** @type {any} */ h) => clearTimeout(h) } : undefined;
const app = await createApp({ canvas: view, width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main', clock });
ui = createUI({ app, ctl, clouds, shiftNow: () => shift, level: () => stat.level, colors: COLORS.length, bakeMs, stat });
new ResizeObserver(() => requestAnimationFrame(() => { fitCover(app.renderer); if (app.loop.paused) app.loop.step(0); })).observe(view);
/** @type {any} */ (globalThis).__dohwa = { ctl, app, clouds, fore, stat, signalLevel, bandShift, port: PORT, wh: [W, H] };
app.start();

// v1.3: 열어 둔 채 화면을 돌려 그림 칸 방향이 바뀌면 그 방향 그림으로 다시 연다(A05 v1.7·A07 v1.7과 같음).
// 사파리 주소창처럼 조금 바뀌는 것은 방향이 그대로라 다시 열지 않는다
let turnTimer = 0;
const stageEl = document.getElementById('stage');
if (stageEl) new ResizeObserver(() => {
  clearTimeout(turnTimer);
  turnTimer = /** @type {any} */ (setTimeout(() => {
    if (wantPort() === PORT) return;
    try { sessionStorage.setItem(TURN_KEY, JSON.stringify({ sec: ctl.sec, speed: ctl.speed, at: Date.now() })); } catch (e) { /* 없어도 됨 */ }
    location.reload();
  }, 500));
}).observe(stageEl);
