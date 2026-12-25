// @ts-check
// A05 크리스마스 트리 (pixelcore): 맨 앞의 장식 볼 4개와 눈송이 3개, 빽빽한 솔잎 가지, 층층이 걸린 전선 5줄의 노란 전구가 줄마다 번갈아 깜빡인다. 볼은 끌었다 놓으면 걸린 가지와 함께 튕긴다(v1.4). 솔방울 4개·캔디케인 5개가 무작위 자리에 걸려 있다(v1.5).
// 그림 한 바퀴 57.871초 = 배경음 한 바퀴의 1/3 (period.js). ?nosnap 은 팔레트 없이(색 단계 없음) — tools/make-palette.mjs 용.
// 그림은 처음에 한 번 굽고, 매 틱엔 전구의 빛 세기(emissive)만 바꾼다(createEmitterSwitch). 전구 빛이 볼·솔잎에 비치는 것은 엔진이 계산한다.
// v1.4: 볼을 끌었다 놓으면 볼과 걸린 가지가 튕긴다(orn.js). 볼·걸린 가지·그 가지의 눈송이는 따로 'orn' 층에 있고 움직일 때만 다시 찍는다.
// v1.5: 솔방울 4개·캔디케인 5개를 앞 가지에 무작위(씨앗 고정)로 건다(tree.js placeDeco). 볼이 걸린 가지에 걸린 것은 볼과 같이 움직인다.
// v1.6: 볼을 끌었다 놓아 튕기면 그 볼 뒤에서 장식들의 작은 판(볼·눈송이·솔방울·캔디케인)과 금빛 불꽃이 폭죽처럼 사방으로 흩어진다
//       (카드판 v-1.12에서 만든 card_burst.js를 그대로 씀, 아래 createBurst). 카드판은 card.js가 같은 것을 따로 만들어 넣으므로 여기선 기본 판에서만.
// 카드판(card.html, <body class="card">, v-1.5): 같은 그림을 막대·콘솔 없이 쓰고, 인트로(card.js)에서 트리를 누를 때까지 그림과 배경음을 멈춰 둔다.
// 카드판 v-1.12: 카드만 더 그리는 것(산타·말풍선, 볼을 튕기면 장식 폭죽)은 card.js가 extras에 넣는다. 기본 판(index.html)은 v1.6부터 장식 폭죽 하나만 넣는다(튕기기 전 그림은 그대로).
// 카드판 v-1.14: 그림 아래에 붙는 층(addLayers)과 화면을 아래로 옮기는 카메라(extras의 camY)도 카드만 쓴다. 기본 판은 카메라 늘 0, 층 4개 그대로.
// v1.7: 기본 판도 그림 칸이 세로면(필름 틀의 휴대폰 세로 화면) 카드판 v-1.7의 세로 그림(폭 360, period.js PORT)을 쓴다 — 가로 그림을 덮어 키우면 볼 하나가 컷을 채웠음.
//       그림은 열 때 한 번 굽으므로 화면을 돌려 칸 방향이 바뀌면 다시 연다(아래, card.js와 같은 방법).
import { createApp, setFrame, withUrlEnv, registerPalette, hexToLinear, createEmitterSwitch } from './engine/pixelcore.js';
import { W, H, PORT, T, fract, tierLevel, wantPort } from './period.js';
import { bakeTree, TIERS, tierPath, DECO } from './tree.js';
import { createSwing } from './orn.js';
import { createBurst } from './card_burst.js';
import { ENV as BASE, LAMP_COLOR } from './light.js';
import { createUI } from './ui.js';
import { COLORS } from './palette.js';

setFrame(W, H);
if (COLORS.length) registerPalette('xmas', COLORS);
const q = new URLSearchParams(location.search);
const CARD = document.body.classList.contains('card');
const ENV = withUrlEnv({ ...BASE, palette: COLORS.length && !q.has('nosnap') ? 'xmas' : null });
// 솔방울·캔디케인 자리의 씨앗 (v1.5): 기본은 고른 값(DECO.seed). ?deco=<수>로 다른 무작위 배치, ?deco=random이면 열 때마다 새로
const qDeco = q.get('deco');
if (qDeco) DECO.seed = qDeco === 'random' ? 1 + Math.floor(Math.random() * 1e6) : Math.floor(Number(qDeco)) || DECO.seed;
const baked = bakeTree();
const LAMP = hexToLinear(LAMP_COLOR);

// 그림 칸을 꽉 채운다(v1.1, 검은 여백 없음): 엔진 기본은 '들어가는 가장 큰 정수 배 + 남는 곳 검게'라서, 캔버스를 덮는 배율을 직접 준다.
// 칸이 16:9면 자르는 곳 없이 딱 맞고, 칸이 더 넓거나 높으면 가운데를 두고 바깥을 조금 자른다.
// 도트 그림은 정수 배일 때 도트 크기가 고르다 → 덮는 배율 s를 바로 위 정수 r로 올려도 더 잘리는 몫이 10 % 이하면 r을 쓴다
// (예: 아이폰 세로 1179px 폭 = 1.84배 → 2배, 양옆 4 %씩 더 잘림). 그보다 많이 잘리면 s 그대로(경계 1px만 섞이는 sharp 보간)
const view = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
let fitW = 0, fitH = 0;
/** @param {any} rd 렌더러 */
function fitCover(rd) {
  if (view.width === fitW && view.height === fitH) return;
  fitW = view.width; fitH = view.height;
  const s = Math.max(fitW / W, fitH / H), r = Math.ceil(s);
  rd.setScale((r - s) / r <= 0.1 ? r : s);
}

// 줄마다 점 조명 3개 (왼쪽·가운데·오른쪽): 그 줄 전구가 켜진 만큼 볼과 솔잎에 노란 빛이 내린다. 3 × 5 = 15개 (엔진 한도 16)
// 세로 그림(카드판 v-1.7)은 줄이 최대 8개라 줄마다 2개(왼쪽·오른쪽) → 최대 16개
const LIGHTS = [];
for (let i = 0; i < TIERS; i++) {
  const P = tierPath(i);
  for (const fx of PORT ? [0.25, 0.75] : [0.17, 0.5, 0.83]) {
    // 볼(빛을 막는 덩어리) 위에 놓이면 빛이 갇힌다 → 그 x에서 가장 가까운, 볼 밖의 전선 점
    const free = P.filter((p) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + 3 + dy, i = (y * W + x) * 4 + 3; if (x < 0 || x >= W || y < 0 || y >= H || baked.play.albedo[i] >= 128 || baked.orn.albedo[i] >= 128) return false; } return true; });
    let best = free[0]; for (const p of free) if (Math.abs(p.x - fx * W) < Math.abs(best.x - fx * W)) best = p;
    LIGHTS.push({ tier: i, x: best.x, y: best.y + 3, name: `t${i}-${fx}` });
  }
}

// 장면 시계: sec(0 … T초). 조작 막대가 배속(speed)과 위치를 바꾸고, 시간 막대를 끄는 동안(hold)은 멈춘다. 배경음이 1배속으로 재생 중이면 소리 시각을 따라간다(ui.js)
export const ctl = { sec: 0, speed: 1, hold: false };
/** 그림 위에 더 그리는 것: 카드판(v-1.12, card.js가 넣음) · 기본 판의 장식 폭죽(v1.6): render(r, now) · drawUi(ui) · camY() = 카메라 y (v-1.14, 세계 도트)
 * @type {{ render?: (r: any, now: number) => void, drawUi?: (ui: any) => void, camY?: () => number }[]} */
export const extras = [];
/** 지금 카메라 y: extras 중 가장 큰 값 (기본 판 0) */
function camY() { let y = 0; for (const e of extras) if (e.camY) y = Math.max(y, e.camY()); return y; }
/** @type {any[]} */ let ownLayers = [];
/** 트리 층 4개 뒤에 층을 더 붙임 (카드판 v-1.14 아래 장면: 세계 좌표 y H에 놓인 층들) @param {any[]} more */
function addLayers(more) { app.setLayers([...ownLayers, ...more]); }
/** @type {{ painted: () => void, setPlaying: (play: boolean) => void } | null} */ let ui = null;

/** @param {any} app */
const scene = (app) => {
  /** @type {any} */ let bulbSw = null, glintSw = null;
  let drawn = -1;
  const lv = new Float32Array(TIERS);
  return {
    // 카메라(그림 왼쪽 위, 세계 도트): 기본은 0. 카드판이 아래 장면으로 내려갈 때 extras의 camY()가 y를 준다(v-1.14)
    camera: { x: 0, get y() { return camY(); } },
    enter() {
      app.renderer.setEnvironment(ENV);
      app.renderer.setPassEnabled('gi', false);   // 간접광(GI) 끔: 닫힌 방의 빛은 전구 점 조명 15개와 번짐(bloom)이 맡는다. 휴대폰에서도 가볍게
      if (ENV.palette) app.renderer.preloadPalette('xmas');
      // orn = 움직이는 장식(볼 4개·걸린 가지 3개·눈송이 1개). play와 같은 깊이 무리라 도트마다 가까운 것이 앞에 온다
      const layers = [baked.back.toLayer('back', 0.93, [1, 1]), baked.mid.toLayer('mid', 0.565, [1, 1]), baked.play.toLayer('play', 0.45, [1, 1]), baked.orn.toLayer('orn', 0.45, [1, 1])];
      app.setLayers(layers); ownLayers = layers;
      bulbSw = createEmitterSwitch(app.renderer, layers[2], baked.bulbs, { steps: 6, off: 0x6a5a2c, start: 1 });
      glintSw = createEmitterSwitch(app.renderer, layers[2], baked.glintsStill, { steps: 6, start: 1 });   // 제자리 눈송이 2개의 반짝임 (볼 반사는 orn.js가 같이 찍음)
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
      const tau = ctl.sec / T, frame = Math.round(ctl.sec * 60);
      for (let i = 0; i < TIERS; i++) lv[i] = tierLevel(i, tau);
      if (drawn !== frame) {
        bulbSw.setAll((/** @type {number} */ j) => lv[baked.bulbs[j].tier]);
        glintSw.setAll((/** @type {number} */ j) => lv[baked.glintsStill[j].tier]);
        drawn = frame; if (ui) ui.painted();
      }
      if (swing) { swing.levels(lv); swing.tick(performance.now()); }   // 첫 그림은 swing이 생기기 전에 그려진다(제자리 그림이라 같음)
      const cy = camY();
      for (const l of LIGHTS) {
        if (cy > 0 && (l.y < cy - 40 || l.y > cy + H + 40)) continue;   // 화면이 아래로 내려가면(카드판) 보이는 곳 둘레의 조명만
        const k = lv[l.tier] * (swing ? swing.lit(l.x, l.y) : 1);   // 움직이는 볼이 조명을 덮으면 그 조명은 잠깐 꺼진다
        if (k > 0.01) r.addLight({ x: l.x, y: l.y, color: LAMP, intensity: 0.55 * k, radius: 64, kind: 'point', gi: 0.3, name: l.name });
      }
      if (extras.length) { const now = performance.now(); for (const e of extras) if (e.render) e.render(r, now); }
    },
    /** @param {any} ui */
    drawUi(ui) { for (const e of extras) if (e.drawUi) e.drawUi(ui); },
    inspect: () => ({ warnings: [], loop: T, sec: ctl.sec, bulbs: baked.bulbs.length, lights: LIGHTS.length }),
    boxes: () => [],
  };
};

// ?cap=1: 캡처 도구용 느린 시계(화면을 0.4초마다 한 번만 그린다). 소프트웨어 렌더(클라우드 점검)에서 한 장이 0.2초 넘게 걸려
// 도구가 페이지에 끼어들 틈이 없을 때만 쓴다. 그림 자체는 같다(시각은 도구가 정함)
const clock = q.has('cap') ? { raf: (/** @type {(t: number) => void} */ f) => setTimeout(() => f(performance.now()), 400), caf: (/** @type {any} */ h) => clearTimeout(h) } : undefined;
/** @type {any} */ let swing = null;
const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main', clock });
swing = createSwing({ app, baked, view, layer: 'orn' });
// v1.6 기본 판: 볼을 튕기면 장식 폭죽 (카드판과 같은 card_burst.js, 움직임 줄이기 설정이면 터지지 않음).
// ?burstt=<초>&ball=<0~3> 그 볼을 바로 터뜨리고 터진 뒤 그 시각에 멈춰 보여 줌 (캡처용: 0.15 막 터짐 · 0.5 퍼짐 · 1.2 떨어지는 중)
/** @type {any} */ let burst = null;
if (!CARD) {
  burst = createBurst({ swing, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches });
  swing.onFlick(burst.onFlick);
  extras.push(burst);
  if (q.has('burstt')) { burst.pop(Math.max(0, Math.min(3, Math.floor(Number(q.get('ball')) || 0)))); burst.fix(Math.max(0, Number(q.get('burstt')) || 0)); }
}
if (CARD) app.loop.pause(true);   // 카드판: 인트로 동안 멈춤 (createUI가 배경음을 바로 틀지 않게 그 전에). 트리를 누르면 card.js가 ui.setPlaying(true) + app.start()
ui = createUI({ app, ctl, baked, lights: LIGHTS.length, colors: COLORS.length, swing, burst, mode: CARD ? 'card' : 'full' });
new ResizeObserver(() => requestAnimationFrame(() => { fitCover(app.renderer); if (app.loop.paused) app.loop.step(0); })).observe(view);
/** @type {any} */ (globalThis).__xmas = { ctl, app, baked, LIGHTS, swing, burst, ui, extras, addLayers };
if (!CARD) {
  app.start();
  // v1.7: 화면을 돌려 그림 칸 방향(가로·세로)이 바뀌면 그 방향 그림으로 다시 연다(배경음은 한 번 눌러야 다시 나옴).
  // 사파리 주소창처럼 조금 바뀌는 것은 방향이 그대로라 다시 열지 않음. 카드판은 card.js가 같은 일을 한다
  let turnTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(turnTimer);
    turnTimer = setTimeout(() => { if (wantPort() !== PORT) location.reload(); }, 500);
  }).observe(/** @type {HTMLElement} */ (document.getElementById('stage')));
}
