// @ts-check
// 카드판 v-1.14 (사용자: "가운데 볼 오너먼트를 튕기면 솔잎사이에서 산타가 나와서 "hi"라 인사한 후에 가운데 바닥으로 점프해서 내려가고
// 화면을 보는 시청자가 보는 화면도 같이 내려가는 모션을 이어서 보여주고 거기엔 위에서 내려다보는 트리의 아랫부분과 함께 선물 박스가 하나 있도록")
// 가운데 볼(샴페인)을 끌었다 놓아 튕기면 (튕긴 뒤 초):
//   0.45  볼 바로 위, 볼 걸이가 달린 가지의 솔잎 사이에서 산타가 고개부터 올라옴 (0.55초, 솔잎 부스러기가 튐. v-1.15 사용자 "산타의 위치를
//         가운데 있는 볼 오너먼트 위 솔잎에서 나오는 걸로", v-1.14는 볼 왼쪽 아래). 볼이 아직 출렁이면 산타도 가지와 같이 출렁임. 발 줄 아래는 안 그리고, 그 줄을 따라
//         앞 솔잎 끝을 한 겹 덧그려(fringe) 솔잎 다발 뒤에서 올라오는 것처럼. (깊이만으로 솔잎 뒤에 두면 앞 솔잎이 몸 절반을 가려 산타로 안 읽혀서)
//   1.00  앞으로 톡 튀어나옴 (0.25초) → 말풍선 "hi" + 두 번 점프 1초 + 손 흔들며 2초 (v-1.13 말풍선 규칙과 같게)
//   4.25  웅크렸다가 가운데 아래로 뛰어내림 (1.5초): 화면(엔진 카메라)이 산타를 따라 그림 높이만큼 아래로 내려가 '아래 장면'(card_below.js)이 됨
//   5.87  마루에 내려서 한 번 통 튐(먼지) → 앞을 보고 서 있다가 4초마다 손 흔들기. 1.2초 뒤 화면 위 가운데에 위로 가는 작은 화살표가 깜빡임
//   아래 장면을 누르면(또는 ↑·Enter) 1초에 걸쳐 화면이 다시 트리로 올라가고 처음 상태로. 움직임 줄이기면 올라오기·점프·화면 미끄러짐 없이 바로 바뀜
import { makeStyle, Z, hexToLinear, createEmitterSwitch } from './engine/pixelcore.js';
import { W, H, PORT, T, tierLevel, hash } from './period.js';
import { SPR, SANTA, textBits, drawBubble } from './card_santa.js';
import { BALLS } from './tree.js';
import { bakeBelow } from './card_below.js';
import { LAMP_COLOR } from './light.js';

/** 시간(초)·높이(도트) */
export const HI = { delay: 0.45, rise: 0.55, pop: 0.25, popH: 6, hop: 1, hops: 2, hopH: 8, say: 2, crouch: 0.12, air: 1.5, arc: 34, land: 0.25, landH: 5, idleWave: 4, hint: 1.2, back: 1.0 };
const T_OUT = HI.delay + HI.rise, T_POP = T_OUT + HI.pop, T_JUMP = T_POP + HI.hop + HI.say, T_AIR = T_JUMP + HI.crouch, T_LAND = T_AIR + HI.air, T_IDLE = T_LAND + HI.land;
export const HI_T = { out: T_OUT, pop: T_POP, jump: T_JUMP, air: T_AIR, land: T_LAND, idle: T_IDLE };
/** 산타가 나오는 곳 = 발 디딜 줄 (기본 화면 도트): 가운데(샴페인) 볼 걸이 철사가 가지에 닿는 곳 (tree.js paintBall과 같은 셈) */
const OUT = (() => {
  const b = BALLS[2], cw = Math.round(b.r * 0.3), ch = Math.max(5, Math.round(b.r * 0.13));
  const capTop = Math.round(b.y - b.r * Math.sqrt(1 - Math.pow(cw / b.r, 2))) - ch + 2;
  return { x: Math.round(b.x), y: capTop - 1 - b.hook + 2 };                        // 철사 끝보다 2줄 아래 (발이 솔잎에 조금 묻힘)
})();
const LINES = [textBits('hi')];
const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 36, emisGI: null, outline: null, shade: 'flat' });
const S_BIT = makeStyle({ z: Z.ACTOR, occ: 0, emis: 14, emisGI: null, outline: null, shade: 'flat' });
const S_SHADOW = makeStyle({ z: 0.9, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });   // 마루(.92) 바로 앞
const NEEDLE_BITS = [0x2c4828, 0x385632, 0x48663c, 0x5c7a4c, 0xb3bc9e];
const DUST = [0xd7cbb2, 0xb7a47e, 0xe4cda5];
const LAMP = hexToLinear(LAMP_COLOR);
const ease = (/** @type {number} */ x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ u) => a + (b - a) * u;

/**
 * @param {{ app: any, view: HTMLCanvasElement, reduce: boolean, ctl: { sec: number }, addLayers: (l: any[]) => void, swing?: { state: () => { D: number[] } } }} o
 */
export function createHi({ app, view, reduce, ctl, addLayers, swing }) {
  /** 가운데 볼이 지금 내려간 도트 (가지도 같은 만큼) → 산타가 그 가지 위에서 같이 출렁임. 캡처 고정(fix) 중엔 0 */
  const bob = () => (swing && fixed < 0 ? Math.round(swing.state().D[2] || 0) : 0);
  /** @type {ReturnType<typeof bakeBelow> | null} */ let below = null;
  /** @type {any} */ let bulbSw = null;
  let t0 = -1, tUp = -1, fixed = -1;
  /** @type {{ w: number, h: number, runs: number[][], ax: number } | null} */ let spr = null;
  const st = { phase: 'idle', x: 0, y: 0, lift: 0, cam: 0, clip: -1, say: false, sayT: 0, vis: { x0: 0, y0: 0, x1: W, y1: H } };

  /** 아래 장면을 굽고 층을 붙임 (한 번). 카드가 열린 뒤 쉬는 틈에 부름, 그 전에 튕기면 그때 */
  function prepare() {
    if (below) return below;
    below = bakeBelow();
    addLayers(below.layers);
    if (below.bulbs.length) bulbSw = createEmitterSwitch(app.renderer, below.layers[2], below.bulbs, { steps: 6, off: 0x6a5a2c, start: 1 });   // v-1.17: 아래 장면엔 전구 없음
    return below;
  }
  /** 보이는 그림 범위 (화면 도트, 카메라 0 기준): card_santa.js visible()과 같은 셈 */
  function visible() {
    const L = app.renderer.layout, v = st.vis;
    if (!L || !L.scale) return v;
    v.x0 = Math.max(0, Math.ceil(-L.x / L.scale)); v.y0 = Math.max(0, Math.ceil(-L.y / L.scale));
    v.x1 = Math.min(W, Math.floor((view.width - L.x) / L.scale)); v.y1 = Math.min(H, Math.floor((view.height - L.y) / L.scale));
    return v;
  }
  /** s초(튕긴 뒤)의 자리·그림·카메라 (순수 함수) @param {number} s */
  function place(s) {
    const B = prepare().spot;
    st.say = false; st.lift = 0; st.clip = -1; st.cam = 0;
    const land = { x: B.landX, y: B.landY + H };                                     // 내려설 곳 (세계)
    if (s < HI.delay) { st.phase = 'wait'; return false; }
    if (s < T_OUT) {                                                                 // 솔잎 사이로 올라옴 (발 줄 아래는 안 보임)
      if (reduce) { st.phase = 'wait'; return false; }
      st.phase = 'rise';
      const u = 1 - (1 - (s - HI.delay) / HI.rise) ** 2;
      const oy = OUT.y + bob();
      st.x = OUT.x; st.y = oy + Math.round((1 - u) * (SANTA.H + 2)); st.clip = oy; spr = SPR.front;
      return true;
    }
    if (s < T_POP) {                                                                 // 앞으로 톡
      st.phase = 'pop'; st.x = OUT.x; st.y = OUT.y + bob(); spr = SPR.front;
      st.lift = reduce ? 0 : Math.round(HI.popH * Math.sin(Math.PI * (s - T_OUT) / HI.pop));
      return true;
    }
    if (s < T_JUMP) {                                                                // "hi": 두 번 점프 1초 → 손 흔들기 2초
      st.x = OUT.x; st.y = OUT.y + bob(); st.say = true; st.sayT = s - T_POP;
      if (s < T_POP + HI.hop) {
        st.phase = 'hop';
        const u = ((s - T_POP) * HI.hops / HI.hop) % 1;
        st.lift = reduce ? 0 : Math.round(HI.hopH * 4 * u * (1 - u));
        spr = st.lift >= 2 ? SPR.wave[0] : SPR.front;
      } else { st.phase = 'say'; spr = reduce ? SPR.front : SPR.wave[Math.floor((s - T_POP - HI.hop) / SANTA.wave) % 2]; }
      return true;
    }
    if (reduce) {                                                                     // 움직임 줄이기: 바로 아래 장면
      st.phase = 'below'; st.cam = H; st.x = land.x; st.y = land.y; spr = SPR.front;
      return true;
    }
    if (s < T_AIR) { st.phase = 'crouch'; st.x = OUT.x; st.y = OUT.y + bob(); st.lift = -1; spr = SPR.front; return true; }
    if (s < T_LAND) {                                                                // 뛰어내림 + 화면이 따라 내려감
      st.phase = 'air'; spr = SPR.wave[0];
      const u = (s - T_AIR) / HI.air;
      st.cam = H * ease((u - 0.1) / 0.85);
      const sy = lerp(OUT.y, B.landY, u) - HI.arc * 4 * u * (1 - u);                // 화면에서 본 높이 (발)
      st.x = Math.round(lerp(OUT.x, land.x, ease(u))); st.y = Math.round(sy + st.cam);
      return true;
    }
    st.cam = H; st.x = land.x; st.y = land.y; spr = SPR.front;
    if (s < T_IDLE) { st.phase = 'land'; st.lift = Math.round(HI.landH * Math.sin(Math.PI * (s - T_LAND) / HI.land)); return true; }
    st.phase = 'below';
    const w = (s - T_IDLE) % HI.idleWave;
    if (w > 1.2 && w < 1.2 + 4 * SANTA.wave) spr = SPR.wave[Math.floor((w - 1.2) / SANTA.wave) % 2];
    return true;
  }
  /** 위로 돌아가는 중이면 카메라 (H → 0), 끝나면 −1 @param {number} now */
  function upCam(now) {
    if (tUp < 0) return -1;
    const u = reduce ? 1 : (now - tUp) / 1000 / HI.back;
    if (u >= 1) { reset(); return -1; }
    return H * (1 - ease(u));
  }
  function reset() { t0 = -1; tUp = -1; st.phase = 'idle'; st.cam = 0; st.say = false; }
  const sNow = (/** @type {number} */ now) => (fixed >= 0 ? fixed : (now - t0) / 1000);

  /** 산타 몸 (엔진 batch, 세계 좌표). clip ≥ 0이면 그 줄(솔잎 틈의 들쭉날쭉한 줄) 아래는 그리지 않음 @param {any} b */
  function figure(b) {
    if (!spr) return;
    const x0 = Math.round(st.x) - spr.ax, y0 = st.y - st.lift - spr.h + 1;
    if (st.clip < 0) { for (const [x, y, n, c] of spr.runs) b.rect(x0 + x, y0 + y, n, 1, c); return; }
    for (const [x, y, n, c] of spr.runs) for (let i = 0; i < n; i++) {
      const gx = x0 + x + i, gy = y0 + y;
      if (gy < st.clip - Math.floor(hash(gx, 7) * 3)) b.rect(gx, gy, 1, 1, c);
    }
  }
  /** 올라오는 동안 발 줄을 따라 덧그리는 앞 솔잎 끝 (아래에서 위로 뻗은 짧은 줄) @param {any} b */
  function fringe(b) {
    for (let i = 0; i < 31; i++) {
      const x0 = OUT.x - 15 + i, len = 2 + Math.floor(hash(i, 51) * 5), dir = (hash(i, 52) - 0.5) * 1.1;
      for (let k = 0; k < len; k++) b.rect(Math.round(x0 + dir * k), st.clip + 2 - k - Math.floor(hash(i, 53) * 2), 1, 1, k === len - 1 && hash(i, 54) > 0.6 ? NEEDLE_BITS[4] : NEEDLE_BITS[Math.min(3, Math.floor(k / 2) + (i % 2))]);
    }
  }
  /** 솔잎 부스러기 (나올 때) · 먼지 (내려설 때): 닫힌 식, 같은 s면 같은 그림 @param {any} b @param {number} s */
  function bits(b, s) {
    const a = s - HI.delay - 0.04;
    if (!reduce && a > 0 && a < 0.75) {
      for (let i = 0; i < 14; i++) {
        const ang = -Math.PI / 2 + (hash(i, 31) - 0.5) * 2.2, v = 70 + 70 * hash(i, 32), life = 0.45 + 0.3 * hash(i, 33);
        if (a > life) continue;
        const x = OUT.x + (hash(i, 34) - 0.5) * 18 + Math.cos(ang) * v * a, y = OUT.y - 3 + Math.sin(ang) * v * a + 260 * a * a;
        b.rect(Math.round(x), Math.round(y), i % 3 === 0 ? 2 : 1, 1, NEEDLE_BITS[i % NEEDLE_BITS.length]);
      }
    }
    const d = s - T_LAND;
    if (!reduce && d > 0 && d < 0.45) {
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1, v = 30 + 40 * hash(i, 41), life = 0.3 + 0.15 * hash(i, 42);
        if (d > life) continue;
        const x = st.x + side * (5 + v * d), y = st.y - 1 - (12 + 18 * hash(i, 43)) * d + 30 * d * d;
        b.rect(Math.round(x), Math.round(y), 1, 1, DUST[i % DUST.length]);
      }
    }
  }
  /** 마루 위 그림자 (아래 장면에서만): 높이 뜰수록 작게 @param {any} b @param {number} s */
  function shadow(b, s) {
    const B = /** @type {any} */ (below).spot, fy = B.landY + H;
    let w = 0, x = st.x;
    if (st.phase === 'air') { const u = (s - T_AIR) / HI.air; if (u > 0.55) w = Math.round(6 + 12 * ease((u - 0.55) / 0.45)); x = B.landX + (st.x - B.landX) * 0.3; }
    else if (st.phase === 'land' || st.phase === 'below') w = st.lift > 2 ? 14 : 18;
    if (!w) return;
    b.style(S_SHADOW);
    b.rect(Math.round(x - w / 2), fy + 1, w, 1, 0x1e0f05);
    b.rect(Math.round(x - w / 2) + 2, fy + 2, w - 4, 1, 0x2b1408);
  }

  return {
    /** 아래 장면 미리 굽기 */
    prepare,
    /** 가운데 볼을 튕겼을 때 (이미 진행 중이면 무시). 시작했으면 true @param {number} now */
    trigger(now) { if (t0 >= 0 || fixed >= 0) return false; prepare(); t0 = now; tUp = -1; return true; },
    /** 아래 장면에서 누름 → 위로. 받아들였으면 true @param {number} now */
    up(now) {
      if (t0 < 0 || tUp >= 0 || fixed >= 0) return false;
      if (sNow(now) < (reduce ? T_JUMP : T_IDLE)) return false;                       // 내려서기 전엔 무시
      tUp = now; return true;
    },
    /** 처음 상태로 (인트로로 돌아갈 때) */
    reset,
    /** 캡처용: 튕긴 뒤 s초 장면에 고정 (−1 = 풀기) @param {number} s */
    fix(s) { fixed = s; if (s >= 0) { prepare(); t0 = 0; } else reset(); },
    /** 지금 카메라 y (main.js가 매 장마다 읽음) */
    camY() { const now = performance.now(); const u = upCam(now); if (u >= 0) return u; if (t0 < 0) return 0; place(sNow(now)); return st.cam; },
    /** 지금 화면이 아래로 내려가 있나 (누르기·끌기를 막을 때) */
    down() { return t0 >= 0 && (tUp >= 0 || st.cam > 0); },
    /** @param {any} r @param {number} now */
    render(r, now) {
      if (t0 < 0) return;
      const s = sNow(now), cam = upCam(now);
      if (!place(s) && cam < 0) return;
      const cy = cam >= 0 ? cam : st.cam;
      // 아래 장면 전구·점 조명 (보일 때만)
      if (below && cy > 0) {
        const tau = ctl.sec / T, lv = [tierLevel(0, tau), tierLevel(1, tau)], bl = below.bulbs;
        if (bulbSw) bulbSw.setAll((/** @type {number} */ j) => lv[bl[j].tier]);
        for (const l of below.lights) {
          if (l.y < cy - 40 || l.y > cy + H + (l.tier < 0 ? 60 : 40)) continue;
          if (l.tier < 0) r.addLight({ x: l.x, y: l.y, color: LAMP, intensity: l.i ?? 0.5, radius: l.r ?? 120, kind: 'point', soft: true, aspect: 0.55, gi: 0.2, name: `b-pool${Math.round(l.x)}` });   // 마루에 고인 빛
          else r.addLight({ x: l.x, y: l.y, color: LAMP, intensity: 0.55 * lv[l.tier], radius: 64, kind: 'point', gi: 0.3, name: `b${Math.round(l.x)}` });
        }
      }
      if (cy > 0) shadow(r.batch, s);
      if (st.phase !== 'wait' && spr) { r.batch.style(S_FIG); figure(r.batch); }
      r.batch.style(S_BIT); bits(r.batch, s);
      if (st.phase === 'rise') fringe(r.batch);
    },
    /** 말풍선 "hi" · 아래 장면의 위로 가는 화살표 (UI 층, 화면 좌표) @param {any} ui */
    drawUi(ui) {
      if (t0 < 0) return;
      const now = performance.now(), v = visible();
      if (st.say && st.cam === 0) drawBubble(ui, LINES, st.x, st.y - st.lift - SANTA.H - 1, v, st.sayT < 0.06 ? 2 : 0);
      const s = sNow(now);
      if (tUp < 0 && s > (reduce ? T_JUMP : T_IDLE) + HI.hint) {                     // ▲ 화살표: 위 가운데, 천천히 깜빡
        const a = reduce ? 1 : 0.78 + 0.22 * Math.sin((s - T_IDLE) * 3), x = Math.round((v.x0 + v.x1) / 2), y = v.y0 + 7;
        for (let i = 0; i < 7; i++) ui.rect(x - i - 1, y + i - 1, 2 * i + 3, 1, 0x1b0a03, a * 0.85);   // 테두리 (한 도트 큰 세모)
        for (let i = 0; i < 6; i++) ui.rect(x - i, y + i, 2 * i + 1, 1, i < 2 ? 0xfffbe8 : 0xf7efdc, a);   // 위로 가는 세모 (너비 11 · 높이 6)
      }
    },
    state: () => ({ phase: t0 < 0 ? 'idle' : tUp >= 0 ? 'up' : st.phase, x: Math.round(st.x), y: st.y, lift: st.lift, cam: Math.round(tUp >= 0 ? Math.max(0, upCam(performance.now())) : st.cam), say: st.say, baked: !!below, ms: below ? Math.round(below.ms) : 0, out: OUT }),
  };
}
