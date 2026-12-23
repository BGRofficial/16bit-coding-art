// @ts-check
// 배경: 하늘·구름·산·강둑·다리(긴 띠로 한 번 굽고 정수 도트로 밀어 넣는다), 강·억새·도로(매 프레임 다시 놓는다).
// 색은 빛이 없는 재질 색(albedo)이고, 도트마다 면 방향(normal)을 적어 둔다. 밝고 어두움은 엔진의 해(key)가 만든다.
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, PTOT, TAU, PER, fract, clamp, mod, sstep, hash, nP, rng, gustAt, mix } from './period.js';

// v1.3 (꽉 찬 화면): 좌표는 모두 원래 그림(W×H) 기준. 버퍼는 원래 그림과 화면 프레임을 합친 사각형 U(UX0…UX1 × UY0…UY1)이고,
// createWorld(frame)가 정한다. 원래 그림 밖은 같은 식을 더 넓게 돌린 풍경 + 위 하늘(ZEN) + 아래 길가 풀(drawVerge).
// U = 원래 그림이면(1920×1080) 모든 식이 v1.2와 같은 도트를 같은 순서로 찍는다
let UX0 = 0, UX1 = W, UY0 = 0, UY1 = H, UW = W, UH = H;
/** 원래 그림 좌표 → 버퍼 바이트 자리 @param {number} x @param {number} y */
const at4 = (x, y) => ((y - UY0) * UW + (x - UX0)) * 4;
/** 원래 그림 좌표로 찍는 버퍼 (PixelBuf.put의 |0 버림을 먼저 하고 옮긴다) */
class UBuf extends PixelBuf {
  constructor() { super(UW, UH); }
  /** @param {number} x @param {number} y @param {number} c */
  put(x, y, c) { super.put((x | 0) - UX0, (y | 0) - UY0, c); }
}

export const ZB = { cloud: 0.955, sun: 0.962, far: 0.92, mid: 0.86, bank: 0.78, water: 0.72, reed: 0.66, road: 0.61 };
const LP = { cloud: 583, far: 972, mid: 1750, bank: 1750 }, REP = { cloud: 1, far: 1, mid: 1, bank: 2 };
const CX = W / 2, HORIZON = 97.2, FOOT = 193.75, SHORE = 107;        // 눈높이 줄, 바퀴 닿는 줄, 물가 줄
export const rowSpeed = (/** @type {number} */ y) => Math.max(0.02, (y + 0.5 - HORIZON) / (FOOT - HORIZON));   // 원근: 줄마다 빠르기

/** 층 이동량 (정수 도트, 반올림) @param {keyof typeof LP} k @param {number} tau */
export const layerOff = (k, tau) => Math.floor(fract(tau * REP[k]) * LP[k] + 0.5) % LP[k];

// ---- 하늘 (한 번) ----
const SKY = [0xb6b9d0, 0xbcbcd1, 0xc4bfcf, 0xcdc0cd, 0xd7c1ca, 0xe1c3c6, 0xeac5c2, 0xf2c8bf, 0xf7ccbb, 0xfad1b9, 0xfcd7b8, 0xfddcb9];
// v1.3: 원래 그림 위로 더 그린 하늘 (위로 갈수록 천천히 짙은 청보라, 한 단계 약 16줄)
const ZEN = [0xb6b9d0, 0xb0b5cf, 0xaab1ce, 0xa3accc, 0x9ca7ca, 0x95a2c7, 0x8e9dc4];
/** 위 하늘 색(반 단계 포함): 팔레트(palette.js)는 원래 그림에서 뽑아 이 색이 없다 → 하늘을 더 그린 프레임에서만 팔레트에 보탠다 (main.js) */
export const ZEN_COLORS = ZEN.slice(1).flatMap((c, i) => [mix(ZEN[i], c, 0.5), c]);
const SUN = { x: 117, y: 78.6, r: 8.6 };
function bakeSky() {
  const pb = new UBuf();
  pb.brush({ z: 1, ztest: false });
  for (let y = UY0; y < UY1; y++) for (let x = UX0; x < UX1; x++) {
    // 노을 띠: 위 회보라 → 지평선 살구색. 해 둘레로 갈수록 띠가 타원으로 부푼다. 띠 경계는 물결치는 선 (바둑 무늬 없음)
    const d = Math.hypot((x - SUN.x) / 2.1, y - SUN.y - 6), glow = 34 * Math.exp(-d * d / 1500);
    const v = (y + glow + 2.6 * Math.sin(x * 0.021 + 0.6) + 1.6 * Math.sin(x * 0.047 + 2.0)) / 92 * (SKY.length - 1);
    if (y < 0 && v < 0) {                                                // v1.3: 원래 그림 위 (같은 물결 띠를 더 느리게)
      const z = clamp(Math.floor(-v * 0.55 * 2) / 2, 0, ZEN.length - 1), k = Math.floor(z);
      pb.put(x, y, z > k ? mix(ZEN[k], ZEN[k + 1], 0.5) : ZEN[k]); continue;
    }
    const q = clamp(Math.floor(v * 2) / 2, 0, SKY.length - 1), i = Math.floor(q);                     // 색과 색 사이에 반 단계 하나
    pb.put(x, y, q > i ? mix(SKY[i], SKY[i + 1], 0.5) : SKY[i]);
  }
  // 해: 빛무리 두 겹 + 원판 (엔진의 번짐이 여기서 나온다)
  for (let y = 50; y < 108; y++) for (let x = 80; x < 156; x++) {
    const d = Math.hypot(x + 0.5 - SUN.x, y + 0.5 - SUN.y);
    if (d < SUN.r) { pb.brush({ z: ZB.sun, emis: 46 }); pb.put(x, y, 0xffeec4); pb.brush({ z: 1, emis: 0 }); }
    else if (d < SUN.r + 3.2) pb.put(x, y, 0xfee6c2);
    else if (d < SUN.r + 7) pb.put(x, y, 0xfde0bc);
  }
  return pb;
}

/** 되풀이되는 띠 @param {number} w @param {number} y0 @param {number} h @param {number} z */
function strip(w, y0, h, z) {
  const pb = new PixelBuf(w, h);
  pb.brush({ z, ztest: false });
  const q = (/** @type {number} */ v) => Math.round(v * 5) / 5;
  return { pb, w, y0, h, /** 화면 줄 번호 y 로 찍는다 @param {number} u @param {number} y @param {number} c */
    put(u, y, c, nx = 0, ny = 0) { pb.brush({ nx: q(nx), ny: q(ny) }); pb.put(mod(u, w), y - y0, c); } };
}

// ---- 구름 [가운데 x(처음 화면), 밑면 줄, 반 길이, 두께, 무게] ----
const CLOUDS = [[82, 51, 64, 16, -0.3], [166, 65, 31, 5, 0], [326, 57, 80, 27, 0.35], [352, 63, 46, 6, 0], [8, 34, 28, 8, 0.1],
  [446, 42, 46, 13, -0.2], [508, 62, 54, 14, 0.2], [556, 31, 28, 6, 0], [262, 30, 34, 5, 0.2]];
function bakeClouds() {
  const s = strip(LP.cloud, 10, 70, ZB.cloud);
  CLOUDS.forEach(([cx, base, half, th, wt], k) => {
    // 둥근 덩이 여럿을 납작한 밑면 위에 얹는다: 가운데가 크고 양끝으로 갈수록 작고 얇다
    /** @type {number[][]} */ const puffs = [];                             // [가운데, 반 너비, 높이, 바닥이 뜬 높이]
    for (let tier = 0; tier < 3; tier++) {
      const span = half * [0.8, 0.58, 0.32][tier], lift = th * [0, 0.3, 0.55][tier];
      for (let x = -span, j = 0; x < span; j++) {
        const t = x / half, r = Math.max(3, (0.26 + 0.26 * hash(j + tier * 40, 60 + k)) * th * Math.pow(1 - t * t, 0.6));
        if ((tier && lift < 2) || th * Math.pow(1 - t * t, 0.6) < 4) { if (x >= half * 0.7 || (tier && lift < 2)) break; x += 4; continue; }
        puffs.push([x + wt * half * 0.35 * tier, r * 1.5 + 3, r, lift * (1 - 0.35 * hash(j + tier * 40, 160 + k))]); x += r * 1.5 + 3;
      }
    }
    const last = new Map();                                                 // 열마다 밑면 빛띠를 마지막에 긋는다
    for (const [px, rx, ry, up] of puffs.slice().reverse()) for (let dx = Math.ceil(px - rx); dx <= px + rx; dx++) {   // 높은 덩이부터, 낮은 덩이가 앞에
      const ex = (dx - px) / rx, top = Math.round(up + ry * Math.sqrt(1 - ex * ex));
      for (let h = 0; h <= top; h++) {
        const ey = (h - up) / ry, rim = h === top && ex < 0.4;                // 해는 낮고 왼쪽: 덩이의 윗면 왼쪽 테두리가 빛, 오른쪽 위는 옅은 그늘
        s.put(cx - CX + dx, base - h, rim ? 0xc8c3d7 : 0xb9b2cc, ey > 0.1 && ex > 0.35 ? 0.2 : 0, 0);
      }
      last.set(dx, Math.max(last.get(dx) ?? 0, top));
    }
    for (const [dx, top] of last) {
      const n = Math.round(1.2 + th * 0.1 + 1.1 * Math.sin(dx * 0.17 + k)), b1 = Math.abs(dx) < half * 0.8 ? 1 + Math.round(0.9 * Math.sin(dx * 0.11 + k * 2.2)) : 0;
      for (let h = -b1; h <= Math.min(n, top); h++) s.put(cx - CX + dx, base - h, 0xc4b5c6, -0.35, -0.2);   // 노을이 닿는 밑면
    }
    for (let dx = -half - 14; dx <= half + 14; dx++) {                       // 길게 풀리는 꼬리
      const a = Math.abs(dx) / half, row = base - 1 + (hash(Math.floor((dx + 60) / 22), 90 + k) > 0.6 ? 2 : 0);
      if (a > 0.55 && a < 1.2 && hash(Math.floor((dx + 100) / 14), 80 + k) > 0.3 + 0.5 * Math.max(0, a - 0.8)) s.put(cx - CX + dx, row, 0xc4b5c6, -0.3, 0);
    }
  });
  return s;
}

// ---- 산 두 겹 (봉우리 자리는 직접 짠 판과 같은 식) ----
/** @param {number[][]} fixed */
function peaks(fixed, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ n, /** @type {number} */ seed, /** @type {number} */ hLo, /** @type {number} */ hHi, /** @type {number} */ wLo, /** @type {number} */ wHi, /** @type {number} */ gap) {
  const R = rng(seed), out = fixed.slice();
  let x = from;
  while (out.length < n && x < to) {
    if (R() < gap) { x += 0.45; continue; }
    out.push([x, hLo + (hHi - hLo) * R(), wLo + (wHi - wLo) * R(), 1.5]);
    x += 0.20 + 0.25 * R();
  }
  return out;
}
const FAR_PK = peaks([[-0.25, 0.617, 0.25, 1.5], [-0.10, 0.600, 0.16, 1.5], [0.07, 0.604, 0.20, 1.5], [0.25, 0.623, 0.25, 1.5], [-0.45, 0.612, 0.20, 1.5]], 0.50, 4.5 - 0.62, 16, 11, 0.585, 0.630, 0.15, 0.30, 0.1);
const MID_PK = peaks([[-0.76, 0.680, 0.42, 1.5], [-0.58, 0.652, 0.29, 1.5], [-0.36, 0.628, 0.24, 1.5], [0.50, 0.650, 0.31, 1.5], [0.74, 0.664, 0.36, 1.5], [0.97, 0.646, 0.29, 1.5]], 1.20, 8.1 - 1.02, 24, 23, 0.600, 0.672, 0.27, 0.45, 0.22);
const bump = (/** @type {number} */ x, /** @type {number} */ s) => Math.pow(1 - x, s) * (1 + s * x);
/** 능선 줄 (위에서 센 도트) @param {number[][]} pk @param {number} per @param {number} base @param {number[][]} rough */
function ridge(pk, per, base, rough) {
  const out = new Float32Array(per);
  for (let u = 0; u < per; u++) {
    let r = base;
    for (const [x, y, hw, s] of pk) {
      let d = Math.abs(mod(u - Math.round(x * H) + per / 2, per) - per / 2) / (hw * H);
      if (d < 1) r = Math.max(r, base + (y - base) * bump(d, s));
    }
    let k = 0;
    for (const [cell, amp, seed] of rough) { const N = Math.round(per / cell); k += amp * (nP(u / per * N, N, seed) - 0.5); }
    out[u] = (1 - (r + (r - base) * k)) * H;
  }
  return out;
}
function bakeFar() {
  const s = strip(LP.far, 70, 38, ZB.far), R = ridge(FAR_PK, LP.far, 0.545, [[6, 0.06, 3]]);
  const at = (/** @type {number} */ u) => R[mod(Math.round(u), LP.far)];
  for (let u = 0; u < LP.far; u++) for (let y = Math.round(R[u]); y < SHORE; y++) {
    const dp = y - R[u], u2 = u - 0.7 * dp + 5 * (nP(y / 5, 9999, 7) - 0.5), sl = at(u2 - 3) - at(u2 + 3);   // + 오르막 = 왼쪽(해 쪽)을 보는 비탈
    const lit = sl > 0.5, sh = sl < -0.5;
    s.put(u, y, y > 93 + Math.sin(u * 0.05) * 1.5 ? 0xbcb2c8 : y > 88 + Math.sin(u * 0.037) * 1.5 ? 0xb3abc6 : 0xaba6c3, lit ? -0.4 : sh ? 0.4 : 0, 0);
  }
  return s;
}
function bakeMid() {
  const s = strip(LP.mid, 60, 48, ZB.mid), P = LP.mid, R = ridge(MID_PK, P, 0.53, [[5, 0.07, 5], [2, 0.05, 6]]);
  const S = new Float32Array(P);                                       // 비탈 방향은 부드럽게 (명암 덩어리가 부스러지지 않게)
  for (let u = 0; u < P; u++) { let a = 0; for (let k = -6; k <= 6; k++) a += R[mod(u + k, P)]; S[u] = a / 13; }
  const at = (/** @type {number} */ u) => S[mod(Math.round(u), P)];
  for (let u = 0; u < P; u++) {
    const r2 = S[mod(u + 47, P)] + 7 + 3 * Math.sin(u * TAU * 9 / P);       // 앞에 겹친 낮은 산줄기
    for (let y = Math.round(R[u]); y < SHORE; y++) {
      const inner = y > r2 && y - R[u] > 3, dp = inner ? y - r2 : y - R[u], o = inner ? 47 : 0;
      const u2 = u + o - 0.3 * dp + 7 * (nP(y / 3 + (inner ? 50 : 0), 9999, 8) - 0.5) + 5 * Math.sin(dp * 0.35 + u * 0.05), sl = at(u2 - 9) - at(u2 + 9);
      const gully = Math.sin((u + o + 0.9 * dp) * 0.19 + 2.5 * Math.sin(u * 0.023));                              // 골: 비탈을 따라 비스듬히
      let nx = sl > 2.2 ? -0.5 : sl > 0.5 ? -0.25 : sl < -2.2 ? 0.45 : sl < -0.5 ? 0.25 : 0;
      if (dp > 3 && dp < 12 + 6 * Math.sin(u * 0.11) && gully > 0.86) nx = Math.min(0.45, nx + 0.25);     // 능선에서 내려오는 짧은 골
      const haze = y > 96 + 1.4 * Math.sin(u * 0.061) ? 2 : y > 90 + 2 * Math.sin(u * 0.043 + 1) ? 1 : 0;
      let c = inner ? [0x6d7d99, 0x7585a0, 0x8190aa][haze] : [0x7888a3, 0x7f8fa9, 0x8a98b0][haze];
      if (dp < 1) { nx = sl > -0.3 ? -0.7 : 0; c = mix(c, 0xb0a6b6, 0.35); }     // 능선 1도트
      s.put(u, y, c, nx, dp < 1 ? -0.4 : 0);
    }
  }
  return s;
}

// ---- 맞은편 강둑 · 다리 ----
const SEGS = [[-1.30, -0.15, 0.05, 0.16], [0.40, 2.30, 0.12, 0.06], [2.75, 4.50, 0.08, 0.10], [4.95, 6.70, 0.07, 0.09]];
function bakeBank() {
  const P = LP.bank, s = strip(P, 66, 42, ZB.bank), R = rng(91);
  const land = (/** @type {number} */ u) => {
    let f = 0;
    for (const [a, b, l, r] of SEGS) {
      const d = mod(u - Math.round(a * H), P), w = Math.round((b - a) * H);
      if (d < w) f = Math.max(f, Math.min(sstep(0, l * H, d), sstep(0, r * H, w - d)));
    }
    return f;
  };
  // 다리: 난간 · 상판(윗면이 빛을 받는다) · 그늘진 배 · 교각
  for (let x = 138; x <= 292; x++) {
    const u = x - CX, dp = mod(x - 145, 28);
    if (dp < 3) for (let y = 100; y < SHORE; y++) s.put(u, y, dp === 0 ? 0x9a9cac : 0x727a92, dp === 0 ? -0.6 : 0.4);
    s.put(u, 94, 0x9a9cae); if (x % 4 === 0) s.put(u, 95, 0x9a9cae);
    s.put(u, 96, 0xc8c2c8, -0.2, -0.6); s.put(u, 97, 0xaaa4ae); s.put(u, 98, 0x6c748c, 0.4, 0.3); s.put(u, 99, 0x646c86, 0.4, 0.4);
  }
  // 땅: 햇빛 받는 마른 풀 → 모래톱 → 물가 그늘
  for (let u = 0; u < P; u++) {
    const f = land(u);
    if (f <= 0) continue;
    const N = Math.round(P / 9), top = SHORE - Math.round(1.5 + f * (6 + 3 * nP(u / P * N, N, 31)));
    for (let y = top; y < SHORE; y++) {
      const v = (y - top) / Math.max(1, SHORE - top), streak = hash(Math.floor((u + y * 5) / 9), 33 + (y % 5));
      const c = v < 0.3 ? 0xb69a7c : v < 0.62 ? (streak > 0.5 ? 0xa88c74 : 0x92806f) : y === SHORE - 1 ? 0x6b646a : streak > 0.6 ? 0x92806f : 0x7c7070;
      s.put(u, y, c, v < 0.3 ? -0.3 : 0.1, v < 0.3 ? -0.5 : 0.1);
    }
  }
  // 나무: 둥근 수관 여러 덩이(둥근 면) + 앙상한 나무
  const crown = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ c, /** @type {number} */ id) => {
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
      const ex = (x - cx) / rx, ey = (y - cy) / ry, wob = 0.86 + 0.28 * hash(Math.floor(Math.atan2(ey, ex) * 2.2 + 20), id);
      if (ex * ex + ey * ey > wob * wob || y >= SHORE - 3) continue;
      const clump = hash(Math.floor((x + (y >> 1)) / 3) + 1000 * Math.floor(y / 2), id + 7);
      s.put(x, y, clump > 0.75 ? mix(c, 0x000000, 0.12) : c, clamp(ex * 0.9, -0.8, 0.8), clamp(ey * 0.6, -0.6, 0.4));
    }
  };
  const twig = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ len, /** @type {number} */ d) => {
    for (let k = 0; k < len; k++) s.put(Math.round(x + Math.cos(a) * k), Math.round(y - Math.sin(a) * k), d > 2 ? 0x5e565c : 0x6a6066, -0.3);
    if (d <= 0) return;
    const ex = x + Math.cos(a) * len, ey = y - Math.sin(a) * len, n = d > 2 ? 3 : 2;
    for (let k = 0; k < n; k++) twig(ex, ey, a + (k - (n - 1) / 2) * (0.5 + 0.25 * R()) + 0.1 * (R() - 0.5), len * (0.62 + 0.14 * R()), d - 1);
  };
  const TONES = [0x525a6a, 0x575c6a, 0x5e5d69, 0x69626a, 0x826c5e, 0x74645f];
  for (const [a, b] of SEGS) {
    const x0 = a * H, x1 = b * H;
    /** @type {{ x: number, r: number, h: number, t: number, bare: boolean, id: number }[]} */ const list = [];
    for (let x = x0 + 5; x < x1 - 6;) {
      const f = land(Math.round(x)), big = nP((x - x0) / 34 + 5, 9999, Math.round(a * 10) + 60);
      list.push({ x, r: 3 + 4.6 * big * f + 1.4 * R(), h: (1 + 15 * big * big + 3 * R()) * f, t: Math.floor(R() * 6), bare: R() < 0.09 && f > 0.8, id: list.length + Math.round(a * 100) });
      x += 4 + 5 * R(); if (R() < 0.07) x += 12 + 16 * R();                  // 나무 줄이 끊기는 빈터
    }
    for (const t of list) if (!t.bare && t.h > 2) crown(t.x + 3, 98 - t.h * 0.95, t.r * 0.9, t.h * 0.55 + 1, mix(TONES[t.t % 3], 0x7f8da6, 0.3), t.id + 500);   // 뒤쪽 흐린 나무 줄
    for (const t of list) if (!t.bare && t.h > 1.5) { crown(t.x, 100 - t.h * 0.55, t.r, t.h * 0.6 + 1.5, TONES[t.t], t.id); if (t.h > 8) crown(t.x - t.r * 0.5, 100 - t.h * 0.95, t.r * 0.62, t.h * 0.36, TONES[t.t], t.id + 99); }
    for (const t of list) if (t.bare) twig(t.x, 101, Math.PI / 2 + 0.12 * (R() - 0.5), 5 + 2.5 * R(), 3);
    for (const t of list) if (t.id % 4 === 0) crown(t.x + 2, 100.5, 3 + 2 * R(), 2.2, TONES[3 + t.t % 3], t.id + 300);                                            // 앞쪽 낮은 덤불
  }
  return s;
}

// ---- 강: 줄마다 원근 빠르기로 흐른다. 위 풍경을 거꾸로 비추고, 물결 기울기가 해 쪽이면 윤슬 ----
const WROW = [[98, 0xe2c6c0], [105, 0xdcc3c3], [110, 0xd0bdc5], [116, 0xc5b8c5], [122, 0xb9b3c4], [129, 0xadafc2], [137, 0xa2abbf], [146, 0x99a7bc], [156, 0x91a3b9]];
const GLINT = [0xfff0cc, 0xfbdcb8, 0xefc9b6];
/** @param {any} pb back 버퍼 @param {number} tau */
function drawWater(pb, tau) {
  const a = pb.albedo, u = pb.aux, zb = Math.round(ZB.water * 255), zMid = Math.round(ZB.mid * 255), zBank = Math.round(ZB.bank * 255), zFar = Math.round(ZB.far * 255);
  const hold = Math.floor(fract(tau) * 180 * 10 + 1e-6) / 1800;         // 반영의 흔들림은 초당 10장
  pb.brush({ z: ZB.water, occ: 0, emis: 0, ztest: false });
  for (let y = Math.max(98, UY0); y < Math.min(166, UY1); y++) {
    const s = rowSpeed(y), Pr = Math.round(s * PTOT), off = Math.floor(fract(tau) * Pr + 0.5), cell = 13 + 40 * s, d = y - SHORE, yy = s > 0.3 ? 1000 + (y >> 1) : y;   // 가까운 물결은 2줄 두께
    let b = 0; while (b < WROW.length - 1 && y >= WROW[b + 1][0]) b++;
    const near = b < WROW.length - 1 ? (y - WROW[b][0]) / (WROW[b + 1][0] - WROW[b][0]) : 0;
    const jig = d > 0 ? Math.round((0.4 + d * 0.05) * Math.sin(TAU * (PER(0.55) * hold + y * 0.171)) + (0.3 + d * 0.03) * Math.sin(TAU * (PER(0.8) * hold - y * 0.093))) : 0;
    const src = SHORE - 1 - Math.round(d * 0.92), gw = 4 + 0.36 * Math.max(0, d);
    for (let x = UX0; x < UX1; x++) {
      const i = at4(x, y);
      if (d < 0 && u[i] !== 0 && u[i] <= zBank) continue;                  // 강둑·다리 앞은 비워 둔다
      const w = mod(x - CX + off, Pr), ci = Math.floor(w / cell), fx = w / cell - ci, h1 = hash(ci, yy + 400), h2 = hash(ci, yy + 900);
      const on = fx > h2 * 0.45 && fx < h2 * 0.45 + 0.25 + 0.4 * h1, pick = hash(ci, yy + 2300);        // 물결 하나 (긴 가로 줄)
      let c = WROW[near > 0.55 && on && b < WROW.length - 1 ? b + 1 : near > 0.85 && b < WROW.length - 1 ? b + 1 : b][1], nx = 0, emis = 0;
      if (d >= 0 && src > 58) {                                          // 반영: 같은 열의 위 풍경을 한 줄씩 어긋나게
        const j = at4(clamp(x + jig, UX0, UX1 - 1), src), z = u[j];
        const k = z <= zBank ? 0.86 - d * 0.012 : z <= zMid ? 0.62 - d * 0.006 : z <= zFar ? 0.3 : 0;
        if (k > 0 && !(on && pick > 0.7)) c = mix(c, mix((a[j] << 16) | (a[j + 1] << 8) | a[j + 2], 0x7583a0, 0.4), Math.round(clamp(k) * 6) / 6);
      }
      if (on && pick < 0.16) { nx = -0.35; c = mix(c, 0xe0cdd0, 0.2); } else if (on && pick > 0.84) { nx = 0.35; c = mix(c, 0x8391aa, 0.2); }
      // 윤슬: 물결 면이 해 → 눈 방향으로 꺾일 확률은 해 바로 아래 세로띠에서 가장 크고 가까울수록 넓게 퍼진다
      if (d > 1) {
        const gc = 5 + 12 * s, gi = Math.floor(w / gc), gf = w / gc - gi, g = Math.abs(x + 0.5 - SUN.x) / gw, slope = hash(gi, y + 1700);
        if (g < 1 && gf > 0.1 && gf < 0.6 + 0.4 * hash(gi, y + 1900) && slope > 0.22 + 0.66 * g) { const k = slope - 0.66 * g; c = GLINT[k > 0.62 ? 0 : k > 0.4 ? 1 : 2]; emis = k > 0.62 ? 40 : k > 0.4 ? 18 : 0; nx = 0; }
      }
      a[i] = c >> 16; a[i + 1] = (c >> 8) & 255; a[i + 2] = c & 255; a[i + 3] = 0;
      u[i] = zb; u[i + 1] = emis; u[i + 2] = 128 + Math.round(nx * 127); u[i + 3] = 128;
    }
  }
}

// ---- 억새 한 대: 밑동(x, 줄)에서 휘어 오르는 줄기 + 깃털 이삭. 왼쪽 면은 해를 본다 ----
/** @param {any} pb @param {{ x: number, base: number, h: number, lean: number, pw: number, ps: number, id: number, stem: number, plume: number[] }} o */
function reed(pb, o) {
  const n = Math.round(o.h);
  for (let k = 0; k <= n; k++) {
    const t = k / n, tp = Math.max(0, t - o.ps) / (1 - o.ps);
    const xc = Math.round(o.x + o.lean * t * t + (0.35 * o.lean - 0.6) * tp * tp), y = o.base - k;
    if (t < o.ps || o.pw <= 0) { pb.brush({ nx: -0.4, ny: 0 }); pb.put(xc, y, o.stem); continue; }
    const hw = o.pw * Math.pow(Math.sin(Math.PI * Math.min(1, tp * 0.94 + 0.04)), 0.65), l = Math.round(hw + (k % 3 === 0 ? 0.6 : 0) - 0.2), r = Math.round(hw * 0.85 + (k % 3 === 1 ? 0.6 : 0) - 0.4);
    for (let i = -l; i <= r; i++) {
      const left = i <= -l + (l > 2 ? 1 : 0), right = i >= r && r > 0;
      const barb = r > 1 && i >= 0 && (k + i + o.id) % 5 < 2;                // 깃털 결: 비스듬한 2도트 줄
      pb.brush({ nx: left ? -0.8 : right ? 0.6 : barb ? 0.35 : -0.2, ny: tp > 0.85 ? -0.5 : 0 });
      pb.put(xc + i, y, o.plume[left ? 0 : right || barb ? 2 : 1]);
    }
  }
}
const KW = PER(0.35), KF = PER(1.7), KF2 = PER(2.3);
/** 바람: 화면을 가로지르는 물결 + 떨림. 자세는 초당 15장 @param {number} tau */
export const windAt = (tau) => { const q = Math.floor(fract(tau) * 2700 + 1e-6) / 2700; return { g: gustAt(q), wave: fract(KW * q), f1: fract(KF * q), f2: fract(KF2 * q) }; };

// 길 뒤 억새: 한 타일 12830도트 × 2 = 한 바퀴 (0.66배). v1.1: 9초마다 같은 무늬 → 90초 (빠르기는 그대로)
const GT = 12830, GN = 2, GBASE = 165, GK = GT / 1283;   // GK: v1.0 타일(1283) 몇 장 길이인가
const gDens = (/** @type {number} */ x) => nP(mod(x, GT) / GT * 17 * GK, 17 * GK, 44);                 // 덤불의 키 (0~1)
const BLADES = Array.from({ length: 900 * GK }, (_, i) => { const x = (i + hash(i, 1)) * GT / (900 * GK), d = gDens(x); return { x, h: 9 + 9 * d + 11 * hash(i, 2) * hash(i, 5) * (0.5 + d), tone: Math.floor(hash(i, 3) * 4), lean: -2 - 5 * hash(i, 4) + (hash(i, 6) > 0.72 ? 8 : 0), ph: hash(i, 7) }; });
const STALKS = Array.from({ length: 230 * GK }, (_, i) => { const x = (i + 0.8 * hash(i, 21)) * GT / (230 * GK), d = gDens(x); return { x, on: hash(i, 22) < 0.35 + 0.6 * d, h: 19 + 12 * d + 12 * hash(i, 24), pw: 1.2 + 1.2 * hash(i, 23), ph: hash(i, 25), id: i }; });
const GRASS = [0x7a5f4c, 0x94745a, 0xa98563, 0xbf9c74], PLUME = [0xd2b48e, 0xb99a78, 0x957b66];
/** @param {any} pb @param {number} tau */
function drawBackReeds(pb, tau) {
  const off = Math.floor(fract(tau * GN) * GT + 0.5) % GT, w = windAt(tau);
  const at = (/** @type {number} */ x) => mod(x - off + CX + 60 - UX0, GT) - 60 + UX0;      // 화면 x (왼쪽 60도트 여유)
  const sway = (/** @type {number} */ x, /** @type {number} */ ph) => -w.g * (0.5 + 0.5 * Math.sin(TAU * (6 * GK * x / GT + w.wave))) * 2.2 + 0.7 * Math.sin(TAU * (w.f1 + ph));
  pb.brush({ z: ZB.reed, occ: 0, emis: 0, ztest: false });
  for (const s of STALKS) { const x = at(s.x); if (s.on && s.id % 2 && x < UX1 + 12) reed(pb, { x, base: GBASE - 8, h: s.h, lean: (sway(s.x, s.ph) - 1.4) * s.h / 26, pw: s.pw, ps: 0.58, id: s.id, stem: 0x8a6c52, plume: PLUME }); }
  // 덤불 바탕: 왼쪽으로 기운 잎결이 빽빽하게 (키는 덤불마다 다르다)
  for (let x = UX0; x < UX1; x++) {
    const gx = mod(x - CX + off, GT), d = gDens(gx), jag = hash(Math.floor(gx / 2), 46), top = Math.round(6 + 11 * d + 5 * jag);
    for (let k = 0; k < top; k++) {
      const li = mod(Math.floor(gx + k * 0.45 + 1.2 * w.g * Math.sin(TAU * (6 * GK * gx / GT + w.wave)) * k / 14), GT), tn = hash(Math.floor(li / 2), 47), c = k < 3 ? GRASS[0] : tn < 0.3 ? GRASS[0] : tn < 0.66 ? GRASS[1] : GRASS[2];
      pb.brush({ nx: tn > 0.66 ? -0.6 : tn < 0.3 ? 0.5 : -0.1, ny: 0 }); pb.put(x, GBASE - 1 - k, c);
    }
  }
  for (const b of BLADES) {
    const x = at(b.x); if (x > UX1 + 12) continue;
    const n = Math.round(b.h), lean = b.lean + sway(b.x, b.ph) * 0.9, c = GRASS[b.tone];
    for (let k = 0; k <= n; k++) {
      const t = k / n, xx = Math.round(x + lean * t * t), y = GBASE - 1 - k;
      pb.brush({ nx: b.tone > 1 ? -0.6 : 0.3, ny: t > 0.8 ? -0.4 : 0 });
      const nx2 = Math.round(x + lean * Math.min(1, t + 1 / n) ** 2), tc = t > 0.82 && b.tone > 0 ? GRASS[Math.min(3, b.tone + 1)] : c; pb.put(xx, y, tc); if (nx2 !== xx) pb.put(nx2, y, tc); if (t < 0.6) pb.put(xx + 1, y, t < 0.22 ? GRASS[0] : c);
    }
  }
  for (const s of STALKS) { const x = at(s.x); if (s.on && !(s.id % 2) && x < UX1 + 12) reed(pb, { x, base: GBASE - 4, h: s.h, lean: (sway(s.x, s.ph) - 1.4) * s.h / 26, pw: s.pw, ps: 0.58, id: s.id, stem: 0x8a6c52, plume: PLUME }); }
  // 밑동: 길가 흙 그늘
  for (let x = UX0; x < UX1; x++) { const h = 1 + Math.round(1.6 * nP(mod(x - CX + off, GT) / GT * 160 * GK, 160 * GK, 45)); pb.brush({ nx: 0.2, ny: 0.2 }); for (let k = 0; k < h; k++) pb.put(x, GBASE - 1 - k, 0x66523f + (k ? 0x0a0806 : 0)); }
}

// ---- 도로: 줄마다 원근 빠르기. 이음매 36개, 땜질, 흰 선 두 줄 ----
// v1.3: 원래 그림 아래로 더 그릴 때 아스팔트는 ROAD_EXT줄 더 잇고 그 아래는 길가 풀(drawVerge). SEAM_E: 이음매를 그릴 거리 (화면 너비에 맞춤)
const ROAD_EXT = 4;
let SEAM_E = 420;
export const SEAMS = Array.from({ length: 36 }, (_, k) => Math.floor((k + 0.15 + 0.7 * hash(k, 77)) * PTOT / 36));
const PATCH = Array.from({ length: 26 }, (_, k) => ({ x: Math.floor((k + 0.1 + 0.6 * hash(k, 52)) * PTOT / 26), w: 60 + 190 * hash(k, 53), y0: 170 + Math.floor(24 * hash(k, 54)), h: 5 + Math.floor(13 * hash(k, 55)) }));
/** @param {any} pb @param {number} tau */
function drawRoad(pb, tau) {
  const a = pb.albedo, u = pb.aux, zb = Math.round(ZB.road * 255), D = fract(tau) * PTOT, gOff = Math.floor(fract(tau * GN) * GT + 0.5) % GT;
  for (let y = Math.max(GBASE, UY0); y < Math.min(H + ROAD_EXT, UY1); y++) {
    const s = rowSpeed(y), Pr = Math.round(s * PTOT), off = Math.floor(fract(tau) * Pr + 0.5), cell = 9 * s;
    const body = y < 166 ? 0x47505f : y < 176 ? 0x626f82 : y < 196 ? 0x5c697c : 0x566376, line = y === 167 || y === 168 || y === 207 || y === 208;
    for (let x = UX0; x < UX1; x++) {
      const w = mod(x - CX + off, Pr), ci = Math.floor(w / cell), fx = w / cell - ci, h1 = hash(ci, y + 3000);
      let c = body;
      if (line) c = h1 < 0.07 ? 0x9a9ea8 : (y & 1) === (y < 190 ? 1 : 1) ? 0xc9c9cf : 0xbcbcc4;
      else if (y > 165) { if (h1 < 0.10 && fx < 0.75) c = mix(body, 0x3c434e, 0.2); else if (h1 > 0.92 && fx < 0.6) c = mix(body, 0x9aa4b0, 0.18); }
      const i = at4(x, y);
      a[i] = c >> 16; a[i + 1] = (c >> 8) & 255; a[i + 2] = c & 255; a[i + 3] = 0;
      // 낮은 해가 아스팔트에 스치는 빛: 해 아래쪽이 조금 더 따뜻하다 (물결처럼 줄로 끊긴다)
      const sh = 1 - Math.abs(x - SUN.x - (y - GBASE) * 0.5) / (92 + (y - GBASE) * 1.6), lv = sh + 0.5 * (h1 - 0.5), st = lv > 0.6 ? 2 : lv > 0.02 ? 1 : lv > -0.85 ? 0 : -1;
      u[i] = zb; u[i + 1] = 0; u[i + 2] = 128 - st * 30; u[i + 3] = 128 - 26;
      // 길가 억새가 길 위로 드리우는 그림자 (해를 못 받는 도트)
      if (y < 173) { const gx = mod(x - CX - Math.round((y - GBASE) * 1.8) + gOff, GT), tip = 1.5 + 5 * gDens(gx) + 3.2 * hash(Math.floor(gx / 4), 48); if (y - GBASE < tip) a[i + 3] = 255; }
    }
    const run = (/** @type {number} */ X, /** @type {number} */ wid, /** @type {number} */ c, /** @type {number} */ k) => {
      let e = mod(X - D + PTOT / 2, PTOT) - PTOT / 2;
      const x0 = Math.round(e * s + CX), x1 = Math.round((e + wid) * s + CX);
      for (let x = Math.max(UX0, x0); x < Math.min(UX1, Math.max(x1, x0 + 1)); x++) { const i = at4(x, y), o = mix((a[i] << 16) | (a[i + 1] << 8) | a[i + 2], c, k); a[i] = o >> 16; a[i + 1] = (o >> 8) & 255; a[i + 2] = o & 255; }
    };
    if (y > 168 && !line) for (const p of PATCH) if (y >= p.y0 && y < p.y0 + p.h) run(p.x + 3 * Math.sin(y * 1.7), p.w, 0x434b57, 0.3);
    // 이음매: 이 줄의 자리에서 다음 줄의 자리까지 잇는다 → 화면 가장자리에서 눕더라도 점선이 되지 않는다
    if (y > 165) for (const X of SEAMS) {
      const e = mod(X - D + PTOT / 2, PTOT) - PTOT / 2; if (Math.abs(e) > SEAM_E) continue;
      const p = Math.round(e * s + CX), q = Math.round(e * rowSpeed(y + 1) + CX), x0 = Math.min(p, q > p ? q - 1 : p, q < p ? q + 1 : p), x1 = Math.max(p, q > p ? q - 1 : p);
      for (let x = Math.max(UX0, x0); x <= Math.min(UX1 - 1, x1); x++) { const i = at4(x, y), o = mix((a[i] << 16) | (a[i + 1] << 8) | a[i + 2], 0x3e4550, line ? 0.35 : 0.75); a[i] = o >> 16; a[i + 1] = (o >> 8) & 255; a[i + 2] = o & 255; }
    }
  }
}

// ---- v1.3 길가 풀: 원래 그림 아래(H + ROAD_EXT 줄부터)로 더 그릴 때만 (세로로 긴 화면).
// 첫 두세 줄은 부서진 아스팔트 가장자리(줄마다 도로와 같은 원근 빠르기), 그 아래는 마른 풀 둔덕: 앞 억새와 같은 빠르기(FT)로
// 통째로 지나가는 빽빽한 잎결. 길 뒤 억새 덤불 바탕과 같은 그리기(왼쪽으로 기운 잎, 바람 물결)를 키만 크게 ----
/** @param {any} pb @param {number} tau */
function drawVerge(pb, tau) {
  const a = pb.albedo, u = pb.aux, zb = Math.round(0.55 * 255), Y = H + ROAD_EXT, w = windAt(tau);
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c, /** @type {number} */ nx, /** @type {number} */ ny) => {
    const i = at4(x, y); a[i] = c >> 16; a[i + 1] = (c >> 8) & 255; a[i + 2] = c & 255; a[i + 3] = 0;
    u[i] = zb; u[i + 1] = 0; u[i + 2] = 128 + Math.round(nx * 127); u[i + 3] = 128 + Math.round(ny * 127);
  };
  // 가장자리: 아스팔트 → 흙 (열마다 들쭉날쭉)
  for (let y = Math.max(Y, UY0); y < Math.min(Y + 3, UY1); y++) {
    const s = rowSpeed(y), Pr = Math.round(s * PTOT), off = Math.floor(fract(tau) * Pr + 0.5), k = y - Y;
    for (let x = UX0; x < UX1; x++) {
      const v = mod(x - CX + off, Pr), e = hash(Math.floor(v / 3), 5200);
      put(x, y, k === 0 ? (e < 0.5 ? 0x4c5462 : 0x5d4a3a) : k === 1 ? (e < 0.2 ? 0x4c5462 : 0x5d4a3a) : 0x66523f, 0.2, -0.3);
    }
  }
  // 풀 둔덕
  const off = Math.floor(fract(tau * FN) * FT + 0.5) % FT, T0 = Y + 2;
  for (let x = UX0; x < UX1; x++) {
    const gx = mod(x - CX + off, FT), d = nP(gx / FT * 2400, 2400, 83), jag = hash(Math.floor(gx / 2), 84), top = T0 + Math.round(3 - 2 * d + 2 * jag);
    const sway = 1.3 * w.g * Math.sin(TAU * (168 * gx / FT + w.wave));
    for (let y = Math.max(top, UY0); y < UY1; y++) {
      // 잎결: 아래로 갈수록 왼쪽으로 기운 대각선 줄 (줄마다 0.5도트씩 밀림). 잎 하나는 2도트 폭, 가끔 밝은 이삭 끝
      const k = y - top, lean = sway * Math.min(1, 6 / (k + 3)), li = mod(Math.floor(gx + k * 0.5 + lean), FT), lb = Math.floor(li / 2);
      const seg = Math.floor((k + 9 * hash(lb, 87)) / 9), tn = hash(lb, 85 + 13 * seg);   // 잎 길이 약 9줄, 잎마다 시작 줄이 엇갈림
      const tip = hash(lb, 86 + 13 * seg) > 0.86 && (k + 9 * hash(lb, 87)) % 9 < 2.5;
      let c = k < 2 || tip ? (tn < 0.5 ? GRASS[3] : GRASS[2]) : tn < 0.3 ? GRASS[0] : tn < 0.66 ? GRASS[1] : GRASS[2];
      if (k > 10 && tn < 0.55) c = mix(c, 0x4a3a30, Math.min(0.4, (k - 10) / 70));          // 아래로 갈수록 잎 사이 그늘
      put(x, y, c, tn > 0.66 ? -0.6 : tn < 0.3 ? 0.5 : -0.1, k < 2 ? -0.4 : 0);
    }
  }
}

// ---- 길 앞 억새: 덤불째 지나간다. v1.1: 한 타일 58320도트 = 한 바퀴 (1.5배) → 3분 동안 같은 무늬가 돌아오지 않는다 ----
// v1.1: 덤불을 크고 빽빽하게 + 아래 가장자리에 낮은 풀 무더기를 띄엄띄엄. 풀 무더기는 키 23도트 이하라 바퀴(아래 끝 193줄)를 가리지 않는다
const FT = 58320, FN = 1;
/** @type {{ x: number, ph: number, h: number, pw: number, id: number, k: number, lv: number }[]} */ const FORE = [];
/** @type {{ x: number, n: number, h: number, ph: number, id: number }[]} */ const TUFT = [];
{
  const R = rng(1204);
  const clumps = [[28, 27, 5, 7], [360, 27, 5, 7]];                     // 처음 화면: 좌우 아래 큰 덤불 (가운데는 비운다) [가운데, 대 수, 밑동 잎 수, 대 사이]
  for (let x = 700; x < FT - 300; x += 230 + 330 * R()) clumps.push([x, 5 + Math.floor(5 * R()), 3 + Math.floor(2 * R()), 7.5]);
  for (const [cx, n, lv, sp] of clumps) for (let j = 0; j < n; j++) FORE.push({ x: cx + (j - (n - 1) / 2) * sp + 6 * (R() - 0.5), ph: R(), h: 34 + 28 * R() * (1 - Math.abs(j - (n - 1) / 2) / n), pw: 2.8 + 2.2 * R(), id: FORE.length, k: R(), lv });
  for (let x = 4; x < FT - 8; x += 5 + 13 * R()) { const d = nP(x / FT * 1400, 1400, 81); if (d > 0.28) TUFT.push({ x, n: 5 + Math.floor(5 * R()), h: 13 + 10 * d * (0.6 + 0.4 * R()), ph: R(), id: TUFT.length }); }   // 풀이 몰린 곳과 빈 곳이 번갈아
}
const FPL = [0xd9bc92, 0xb8966e, 0x8c7258], LEAF = [0x765c44, 0x8c6e50, 0xb08e66, 0xc4a67c];
/** 밑동 잎 하나: 휘어 오르는 칼 모양 @param {any} pb @param {number} x @param {number} sg 휘는 쪽 @param {number} L 길이 @param {number} r 휘는 폭 @param {number} lean */
function blade(pb, x, sg, L, r, lean) {
  for (let k = 0; k <= L; k++) {
    const t = k / L, xx = Math.round(x + sg * r * Math.pow(t, 1.6) + 0.45 * lean * t), y = UY1 + 2 - k;
    pb.brush({ nx: sg < 0 ? -0.6 : 0.3, ny: -0.2 }); pb.put(xx, y, t > 0.6 ? LEAF[2] : LEAF[1]);
    if (t < 0.55) pb.put(xx + 1, y, LEAF[0]);
    else { const t2 = Math.min(1, t + 1 / L), nx2 = Math.round(x + sg * r * Math.pow(t2, 1.6) + 0.45 * lean * t2); if (nx2 !== xx) pb.put(nx2, y, LEAF[2]); }
  }
}
/** @param {any} pb 앞 버퍼 @param {number} tau */
function drawForeReeds(pb, tau) {
  const off = Math.floor(fract(tau * FN) * FT + 0.5) % FT, w = windAt(tau);
  const gAt = (/** @type {number} */ x) => w.g * (0.5 + 0.5 * Math.sin(TAU * (168 * x / FT + w.wave)));   // 화면을 지나가는 바람 물결 (v1.0과 같은 파장)
  pb.brush({ z: 0.24, occ: 0, emis: 0, ztest: false });
  // 아래 가장자리 풀 무더기: 잎 3~6장, 키 9~22도트. 왼쪽 면이 해를 본다
  for (const s of TUFT) {
    const x = mod(s.x - off + 40 - UX0, FT) - 40 + UX0; if (x > UX1 + 40) continue;
    const g = gAt(s.x), lean = (-1.6 - 2.6 * g + 0.9 * Math.sin(TAU * (w.f2 + s.ph))) * s.h / 22;
    for (let q = 0; q < s.n; q++) {
      const u = hash(s.id * 8 + q, 71), sg = q % 2 ? 1 : -1, L = Math.min(23, Math.round(s.h * (0.55 + 0.45 * u))), r = 2 + 6 * hash(s.id * 8 + q, 72);
      const bx = x + (q - (s.n - 1) / 2) * 2.2;
      for (let k = 0; k <= L; k++) {
        const t = k / L, xx = Math.round(bx + sg * r * Math.pow(t, 1.7) + lean * t * t), y = UY1 + 1 - k;
        pb.brush({ nx: sg < 0 ? -0.6 : 0.3, ny: t > 0.8 ? -0.4 : 0 });
        pb.put(xx, y, t > 0.72 ? LEAF[3 - (q % 2)] : t > 0.3 ? LEAF[1] : LEAF[0]);
        if (t < 0.7) pb.put(xx + 1, y, t < 0.35 ? LEAF[0] : LEAF[1]);
      }
    }
  }
  // 키 큰 억새 덤불: 대 하나에 밑동 잎 3~5장 + 줄기와 깃털 이삭
  for (const s of FORE) {
    const x = mod(s.x - off + 60 - UX0, FT) - 60 + UX0;
    if (x > UX1 + 60) continue;
    const g = gAt(s.x), lean = (-2.5 - 4.2 * g + 1.3 * Math.sin(TAU * (w.f2 + s.ph))) * s.h / 44;
    for (let q = 0; q < s.lv; q++) blade(pb, x + (q > 2 ? (q - 3.5) * 5 : 0), q % 2 ? 1 : -1, (15 + 16 * s.k) * (q === 2 ? 0.6 : q > 2 ? 0.8 : 1), 6 + 8 * s.ph + (q > 2 ? 3 : 0), lean);
    reed(pb, { x, base: UY1 + 3, h: s.h, lean, pw: s.pw, ps: 0.52, id: s.id, stem: 0x866a4e, plume: FPL });
  }
}

// ---- 한 프레임 ----
/**
 * v1.3: frame = period.js fitFrame()의 { w, h, ox, oy } (없으면 원래 그림 그대로). 버퍼는 원래 그림 ∪ 화면 프레임.
 * 돌려주는 rect = 버퍼 (0, 0)이 놓이는 화면 도트 자리와 크기 (main.js가 층을 놓을 때 쓴다)
 * @param {{ w: number, h: number, ox: number, oy: number }} [frame]
 */
export function createWorld(frame = { w: W, h: H, ox: 0, oy: 0 }) {
  UX0 = Math.min(0, -frame.ox); UX1 = Math.max(W, frame.w - frame.ox); UY0 = Math.min(0, -frame.oy); UY1 = Math.max(H, frame.h - frame.oy);
  UW = UX1 - UX0; UH = UY1 - UY0;
  SEAM_E = Math.max(420, Math.ceil((Math.max(CX - UX0, UX1 - CX) + 2) / 0.7));
  const rect = { x: UX0 + frame.ox, y: UY0 + frame.oy, w: UW, h: UH, ux0: UX0, uy0: UY0 };
  const sky = bakeSky(), S = { cloud: bakeClouds(), far: bakeFar(), mid: bakeMid(), bank: bakeBank() };
  const back = new UBuf(), fore = new UBuf(), cache = new PixelBuf(UW, SHORE + 1 - UY0);
  const ORDER = /** @type {(keyof typeof S)[]} */ (['cloud', 'far', 'mid', 'bank']);
  let key = '';
  /** 띠 하나를 창에 맞춰 얹는다 @param {keyof typeof S} k @param {number} off */
  const lay = (k, off) => {
    const s = S[k], a = s.pb.albedo, u = s.pb.aux, A = cache.albedo, U = cache.aux;
    for (let r = 0; r < s.h; r++) {
      const y = r + s.y0; if (y > SHORE) break;
      if (y < UY0) continue;
      for (let x = UX0, p = mod(off - CX + UX0, s.w); x < UX1; x++, p = p + 1 === s.w ? 0 : p + 1) {
        const i = (r * s.w + p) * 4; if (u[i] === 0) continue;
        const o = at4(x, y);
        A[o] = a[i]; A[o + 1] = a[i + 1]; A[o + 2] = a[i + 2]; A[o + 3] = 0; U[o] = u[i]; U[o + 1] = u[i + 1]; U[o + 2] = u[i + 2]; U[o + 3] = u[i + 3];
      }
    }
  };
  return { back, fore, strips: S, rect, /** @param {number} tau */ draw(tau) {
    const off = ORDER.map((k) => layerOff(k, tau)), nk = off.join();
    if (nk !== key) {                                                      // 느린 층은 한 도트 넘어갈 때만 다시 얹는다
      key = nk;
      cache.albedo.set(sky.albedo.subarray(0, cache.albedo.length)); cache.aux.set(sky.aux.subarray(0, cache.aux.length));
      ORDER.forEach((k, i) => lay(k, off[i]));
    }
    back.albedo.set(cache.albedo); back.aux.set(cache.aux);
    drawWater(back, tau); drawBackReeds(back, tau); drawRoad(back, tau);
    if (UY1 > H + ROAD_EXT) drawVerge(back, tau);
    fore.aux.fill(0); fore.albedo.fill(0);
    drawForeReeds(fore, tau);
  } };
}

/** 콘솔용: 층마다 지금 지나간 도트 (그림과 같은 식) @param {number} tau */
export function layerOffsets(tau) {
  return { cloud: layerOff('cloud', tau), far: layerOff('far', tau), mid: layerOff('mid', tau), bank: layerOff('bank', tau),
    reed: Math.floor(fract(tau * GN) * GT + 0.5) % GT, road: Math.floor(fract(tau) * PTOT), fore: Math.floor(fract(tau * FN) * FT + 0.5) % FT };
}
/** 콘솔 견본 색 (빛 받기 전 재질 색) */
export const SWATCH = { sky: SKY[7], reed: GRASS[2] };
