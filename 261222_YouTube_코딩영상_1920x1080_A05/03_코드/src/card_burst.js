// @ts-check
// 카드판 v-1.12: 볼을 끌었다 놓아 튕기면, 그 볼이 제자리로 튀어 오르는 순간 볼 뒤에서 트리에 걸린 장식들의 작은 판
// (볼 4색·눈송이·솔방울·캔디케인)과 금빛 불꽃이 폭죽처럼 사방으로 터져 흩어진다(사용자 요청).
// 기본 판(index.html) v1.6부터 같은 것을 씀(사용자 "카드처럼 튕기면 폭죽처럼 장신구가 나오는 모션", main.js가 기본 판에서만 만듦). 카드판은 card.js가 만듦.
// 조각은 볼 바로 뒤 깊이(z .434: 볼 .43보다 멀고 눈송이·솔방울·캔디케인 .44와 솔잎보다 가까움)에 그려서 볼에 가려진 채
// 터져 나오고, 다른 볼 뒤로도 지나간다. 엔진이 빛을 계산하고(방 불빛·전구), 불꽃은 빛나는 점(번짐은 엔진 bloom),
// (터지는 순간의 점 조명은 넣지 않음: 2D 빛은 깊이를 몰라 볼 뒤가 아니라 볼 얼굴이 환해짐)
// 움직임은 터진 뒤 시간의 식(공기 저항 + 중력의 닫힌 해): 화면 빠르기와 상관없이 같고, 캡처 때 아무 순간이나 바로 그릴 수 있다.
import { makeStyle } from './engine/pixelcore.js';
import { rng } from './period.js';
import { BALLS, CANE_C } from './tree.js';

/** 터지는 조건·양·움직임: pull 도트 이상 끌었다 놓아야 터짐, 조각 수(최대), 빠르기(도트/초), 저항 k(1/초), 중력 g(도트/초²) */
export const BURST = { pull: 6, pieces: 36, sparks: 28, vmin: 230, vmax: 430, k: 1.9, g: 230, life: [1.6, 2.3], blink: 0.4, max: 4 };

const BALL_COL = [0xae8c48, 0x8c4a22, 0xb4a088, 0x9c5424];        // 금·구리·샴페인·주황 (tree.js BALL_C의 바탕색)
const FLAKE = 0xd6dce2, FLAKE_TIP = 0xf0f3f5, CONE = [0x3a2111, 0x6e4323, 0x8c5a2e], CAP = 0xa89868, SPARK = 0xffd86a;
const ZB = 0.434;
const S_ROUND = makeStyle({ z: ZB, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'round' });
const S_FLAT = makeStyle({ z: ZB, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_SPARK = makeStyle({ z: ZB, occ: 0, emis: 255, emisGI: null, outline: null, shade: 'flat' });
// 캔디케인 작은 판: 막대 9도트 + 갈고리 (가운데 기준, 위가 −y, 굵기 2도트)
const CANE = [[0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], [0, -1], [0, -2], [0, -3], [1, -4], [2, -5], [3, -5], [4, -4], [4, -3]];

/**
 * @param {{ swing: any, reduce: boolean }} o
 */
export function createBurst({ swing, reduce }) {
  /** @type {{ t0: number, x: number, y: number, P: Float64Array, n: number, seed: number }[]} */ const bursts = [];
  /** @type {{ i: number, at: number, pull: number }[]} */ const pending = [];
  let seed = 7, fixed = -1;
  // 조각 한 개 = 9칸: 종류(0 볼, 1 눈송이, 2 솔방울, 3 캔디케인, 4 불꽃), 색/모양 번호, 처음 x, y, vx, vy, 수명, 도는 빠르기, 처음 각
  const NF = 9;

  /** 볼 i를 pull 도트 끌었다 놓음 (orn.js가 알려 줌): 볼이 제자리로 올라오는 순간(또는 0.2초 뒤)에 터뜨림 @param {{ i: number, D: number }} f */
  function onFlick(f) {
    if (reduce || f.D < BURST.pull) return;
    pending.push({ i: f.i, at: performance.now(), pull: f.D });
  }
  /** 볼 i 자리에서 터짐 @param {number} i @param {number} pull @param {number} now @param {number} D 지금 볼이 내려간 도트 */
  function emit(i, pull, now, D) {
    const b = BALLS[i], R = rng(seed++ * 7919 + i), p = Math.min(1, Math.max(0.45, pull / 24));
    const nP = Math.round(BURST.pieces * p), nS = Math.round(BURST.sparks * p), n = nP + nS;
    const P = new Float64Array(n * NF);
    for (let j = 0; j < n; j++) {
      const spark = j >= nP, o = j * NF;
      const a = (j / n) * Math.PI * 2 + (R() - 0.5) * 0.9;       // 고르게 사방으로 (조금씩 흩뜨림)
      const rr = b.r * 0.45 * Math.sqrt(R()), v = (BURST.vmin + (BURST.vmax - BURST.vmin) * R()) * (0.75 + 0.25 * p) * (spark ? 1.15 : 1);
      const kind = spark ? 4 : Math.floor(R() * 4);
      P[o] = kind; P[o + 1] = kind === 0 ? Math.floor(R() * 4) : Math.floor(R() * 2);
      P[o + 2] = b.x + Math.cos(a) * rr; P[o + 3] = b.y + D + Math.sin(a) * rr;
      P[o + 4] = Math.cos(a) * v; P[o + 5] = Math.sin(a) * v - 40;   // 조금 위로 치우침 (폭죽처럼 솟았다가 떨어짐)
      P[o + 6] = spark ? 1.0 + 0.5 * R() : BURST.life[0] + (BURST.life[1] - BURST.life[0]) * R();
      P[o + 7] = (R() < 0.5 ? -1 : 1) * (4 + 6 * R()); P[o + 8] = R() * Math.PI * 2;
    }
    bursts.push({ t0: now, x: b.x, y: b.y + D, P, n, seed });
    while (bursts.length > BURST.max) bursts.shift();           // 연달아 튕기면 오래된 것부터 지움
  }
  /** 저항 k·중력 g 아래 τ초 뒤 자리 (닫힌 해) @param {number} x0 @param {number} v0 @param {number} g @param {number} k @param {number} t */
  const at = (x0, v0, g, k, t) => { const e = (1 - Math.exp(-k * t)) / k; return x0 + (g / k) * t + (v0 - g / k) * e; };

  /** @param {any} b @param {number} x @param {number} y @param {number} c */
  const px = (b, x, y, c) => b.pixel(x, y, c);

  return {
    onFlick,
    /** 캡처용: 마지막 터짐을 τ초 장면에 고정 (−1 = 풀기) @param {number} t */
    fix(t) { fixed = t; },
    /** 시험·캡처용: 볼 i를 바로 터뜨림 @param {number} i @param {number} [pull] */
    pop(i, pull = 30) { emit(i, pull, performance.now(), 0); },
    /** 모두 지움 (인트로로 돌아갈 때) */
    clear() { bursts.length = 0; pending.length = 0; },
    /** @param {any} r @param {number} now */
    render(r, now) {
      if (pending.length) {
        const D = swing.state().D;
        for (let q = pending.length - 1; q >= 0; q--) {
          const f = pending[q];
          if (D[f.i] <= 0.5 || now - f.at > 200) { emit(f.i, f.pull, now, D[f.i]); pending.splice(q, 1); }
        }
      }
      if (!bursts.length) return;
      const B = r.batch;
      for (let q = bursts.length - 1; q >= 0; q--) {
        const bu = bursts[q], tau = fixed >= 0 && q === bursts.length - 1 ? fixed : (now - bu.t0) / 1000;
        let alive = 0;
        for (let j = 0; j < bu.n; j++) {
          const o = j * NF, life = bu.P[o + 6];
          if (tau >= life) continue;
          alive++;
          // 수명 끝 0.35초는 반짝이며 사라짐 (1/16초씩 보였다 안 보였다, 조각마다 엇갈림)
          if (tau > life - BURST.blink && (Math.floor(tau * 16) + j) % 2) continue;
          const kind = bu.P[o], spark = kind === 4;
          const k = spark ? 3.6 : BURST.k, g = spark ? 120 : BURST.g;
          const x = Math.round(at(bu.P[o + 2], bu.P[o + 4], 0, k, tau)), y = Math.round(at(bu.P[o + 3], bu.P[o + 5], g, k, tau));
          const ang = bu.P[o + 8] + bu.P[o + 7] * tau, var_ = bu.P[o + 1];
          if (kind === 0) {                                       // 작은 볼 (반지름 4~5, 금빛 뚜껑)
            B.style(S_ROUND); const rad = 4 + (j % 2);
            B.circle(x, y, rad, BALL_COL[var_]);
            B.style(S_FLAT); B.rect(x - 1, y - rad - 1, 3, 1, CAP);
          } else if (kind === 1) {                                // 작은 눈송이: 가지 3개가 도는 각도대로 (팔 길이 5, 끝 2칸 밝음)
            B.style(S_FLAT);
            for (let m = 0; m < 3; m++) {
              const c = Math.cos(ang + (m * Math.PI) / 3), s = Math.sin(ang + (m * Math.PI) / 3);
              for (let d = 1; d <= 5; d++) { const col = d >= 4 ? FLAKE_TIP : FLAKE; px(B, x + Math.round(c * d), y + Math.round(s * d), col); px(B, x - Math.round(c * d), y - Math.round(s * d), col); }
            }
            px(B, x, y, FLAKE_TIP);
          } else if (kind === 2) {                                // 작은 솔방울: 갈색 타원 + 비늘 틈 점
            B.style(S_ROUND); B.ellipse(x, y, 3, 4.6, ang, CONE[1]);
            B.style(S_FLAT); const c = Math.cos(ang), s = Math.sin(ang);
            for (const d of [-2, 0, 2]) { px(B, x + Math.round(-s * d - c), y + Math.round(c * d - s), CONE[0]); px(B, x + Math.round(-s * d + c), y + Math.round(c * d + s), CONE[2]); }
          } else if (kind === 3) {                                // 작은 캔디케인: 빨강·흰 줄이 번갈아, 90°씩 돌며
            B.style(S_FLAT); const rot = ((Math.round((ang / Math.PI) * 2) % 4) + 4) % 4, flip = var_ ? -1 : 1;
            for (let m = 0; m < CANE.length; m++) {
              let cx = CANE[m][0] * flip, cy = CANE[m][1];
              for (let rr = 0; rr < rot; rr++) { const t = cx; cx = -cy; cy = t; }
              const col = (m >> 1) % 2 ? CANE_C.white : CANE_C.red;   // 2도트씩 빨강·흰 줄
              px(B, x + cx, y + cy, col); px(B, x + cx + (rot % 2 ? 0 : 1), y + cy + (rot % 2 ? 1 : 0), col);
            }
          } else {                                                // 금빛 불꽃: 2×2 머리 + 지나온 쪽으로 꼬리 (빛 번짐은 엔진 bloom)
            B.style(S_SPARK);
            B.rect(x, y, 2, 2, SPARK);
            for (const dt of [0.025, 0.05]) {
              const xb = Math.round(at(bu.P[o + 2], bu.P[o + 4], 0, k, Math.max(0, tau - dt))), yb = Math.round(at(bu.P[o + 3], bu.P[o + 5], g, k, Math.max(0, tau - dt)));
              if (xb !== x || yb !== y) px(B, xb, yb, SPARK);
            }
          }
        }
        if (!alive && fixed < 0) bursts.splice(q, 1);
      }
    },
    state: () => ({ bursts: bursts.length, pending: pending.length, pieces: bursts.reduce((s, b) => s + b.n, 0) }),
  };
}
