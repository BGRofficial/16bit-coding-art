// @ts-check
// 시점: 화면 도트 → 하늘 방향(카메라 좌표), 그리고 터치·드래그로 블랙홀 둘레를 도는 시점(턴테이블).
// 카메라 좌표: x 오른쪽, y 위, z 앞(화면 안쪽). 등거리 투영: 화면 가운데서 ρ도트 떨어진 도트는 앞 방향에서 ρ/F 라디안
//   → 블랙홀이 화면 가장자리로 가도 둥근 모양이 거의 그대로다(보통 원근 투영이면 가장자리에서 가로로 늘어남).
// 세계 좌표 = 원반 좌표: 원반은 XY 평면, 원반 축(회전축)이 +Z. 시점은 블랙홀 둘레 구 위 (방위각 az, 고도 el)에서 블랙홀 쪽을 본다.
// 드래그는 이 시점을 바꾼다: 가로 = 원반 축 둘레로 돌기(뒤 은하수가 돌아감), 세로 = 원반 위·아래로(옆모습 ↔ 위에서 본 고리).
// 블랙홀은 화면 한가운데 고정(v1.1). 하늘의 흐름(viewFrame의 psi)은 시점과 따로 원반 축 둘레로 돈다.
import { W, H } from './period.js';
import { F } from './lens.js';

export const DEG = Math.PI / 180;
export const SPIN_SIGN = -1;
// 기본 시점(녹화·앱 첫 화면): 원반 위 8도에서 거의 옆모습, 화면에서 원반이 6도 기울어짐 (IMG_0613처럼 살짝 기울고, GIF처럼 뒷면이 아치로 솟음)
export const VIEW0 = { az: -90 * DEG, el: 8 * DEG, roll: -6 * DEG };

/** 화면 도트 (px, py)(실수, 도트 가운데 = +0.5) → 카메라 좌표 방향 @param {number} px @param {number} py @param {Float64Array | number[]} o */
export function rayDir(px, py, o) {
  const dx = px - W / 2, dy = -(py - H / 2), rho = Math.hypot(dx, dy);
  if (rho < 1e-9) { o[0] = 0; o[1] = 0; o[2] = 1; return o; }
  const th = rho / F, s = Math.sin(th) / rho;
  o[0] = dx * s; o[1] = dy * s; o[2] = Math.cos(th);
  return o;
}

/** 모든 도트의 방향 (처음 한 번) */
export function makeRays() {
  const vx = new Float32Array(W * H), vy = new Float32Array(W * H), vz = new Float32Array(W * H);
  const o = new Float64Array(3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    rayDir(x + 0.5, y + 0.5, o);
    const k = y * W + x; vx[k] = o[0]; vy[k] = o[1]; vz[k] = o[2];
  }
  return { vx, vy, vz };
}

// 은하수의 자리(세계 좌표에서, 하늘 회전 0일 때): 기본 시점에서 띠가 화면을 왼쪽 아래 → 오른쪽 위로 비스듬히 가로지르고, 은하 중심(밝고 두꺼운 곳)이
// 화면 가운데 조금 오른쪽에 오도록 고른 값. 은하 중심 방향 gc와 은하 북극 gp로 정한다. 기울기 tilt는 v1.1에서 32° → 20°: 하늘이 한 바퀴 도는 동안
// 띠가 블랙홀에서 가장 멀어져도(약 24°) 화면 위·아래 끝 안에 남게(32°면 약 35°까지 멀어져 60초 넘게 별만 보임).
const GAL = { centerYaw: 14 * DEG, centerPitch: 4 * DEG, tilt: 20 * DEG };

/** 시점 (az, el, roll) → 카메라 축(세계 좌표) @param {{az: number, el: number, roll: number}} v */
export function cameraBasis(v) {
  const ce = Math.cos(v.el), se = Math.sin(v.el), ca = Math.cos(v.az), sa = Math.sin(v.az);
  const Fw = [-ce * ca, -ce * sa, -se];                 // 앞 (블랙홀 쪽)
  const U = [-se * ca, -se * sa, ce];                   // 위
  const R = [Fw[1] * U[2] - Fw[2] * U[1], Fw[2] * U[0] - Fw[0] * U[2], Fw[0] * U[1] - Fw[1] * U[0]];   // 오른쪽 = 앞 × 위
  const cr = Math.cos(v.roll), sr = Math.sin(v.roll);
  const R2 = [R[0] * cr + U[0] * sr, R[1] * cr + U[1] * sr, R[2] * cr + U[2] * sr];
  const U2 = [U[0] * cr - R[0] * sr, U[1] * cr - R[1] * sr, U[2] * cr - R[2] * sr];
  return { R: R2, U: U2, F: Fw };
}

// 은하 좌표 축(세계 좌표): 기본 시점의 카메라 축으로 정해 두고, 그 뒤로는 하늘에 붙어 있다(시점을 돌리면 같이 돈다)
const GALAXY = (() => {
  const c = cameraBasis(VIEW0);
  const rot = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ t) => a.map((ai, i) => ai * Math.cos(t) + b[i] * Math.sin(t));
  // 은하 중심: 앞에서 오른쪽으로 centerYaw, 위로 centerPitch
  let gc = rot(c.F, c.R, GAL.centerYaw); gc = rot(gc, c.U, GAL.centerPitch);
  // 은하 북극: 위 방향을 앞 축 둘레로 tilt만큼 기울임 (띠가 왼쪽 아래 → 오른쪽 위), gc와 직교하게
  let gp = rot(c.U, c.R, -GAL.tilt);
  const dgc = gp[0] * gc[0] + gp[1] * gc[1] + gp[2] * gc[2];
  gp = gp.map((x, i) => x - dgc * gc[i]);
  const ln = Math.hypot(gp[0], gp[1], gp[2]); gp = gp.map((x) => x / ln);
  const gy = [gp[1] * gc[2] - gp[2] * gc[1], gp[2] * gc[0] - gp[0] * gc[2], gp[0] * gc[1] - gp[1] * gc[0]];
  return { X: gc, Y: gy, Z: gp };
})();

/**
 * 한 시점에서 쓰는 모든 축: 카메라 → 은하 좌표 행렬(9개 수), 원반 축·원반 기준 방향(카메라 좌표)
 * @param {{az: number, el: number, roll: number}} v
 * @param {number} [psi] 하늘 회전각(라디안): 은하 좌표 축을 원반 축(세계 +Z) 둘레로 돌린다. 늘면 기본 시점에서 하늘이 왼쪽으로 흐름.
 *   원반·빛 경로는 하늘 회전과 무관 → 바뀌는 것은 Mcg뿐(render.js는 하늘만 다시 칠함)
 */
export function viewFrame(v, psi = 0) {
  const c = cameraBasis(v), cp = Math.cos(psi), sp = Math.sin(psi);
  const rz = (/** @type {number[]} */ a) => [a[0] * cp - a[1] * sp, a[0] * sp + a[1] * cp, a[2]];
  const G = { X: rz(GALAXY.X), Y: rz(GALAXY.Y), Z: rz(GALAXY.Z) };
  const dot = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // 카메라 좌표 (x, y, z) → 세계 = x·R + y·U + z·F → 은하 = (·X, ·Y, ·Z)
  const Mcg = new Float64Array([
    dot(c.R, G.X), dot(c.U, G.X), dot(c.F, G.X),
    dot(c.R, G.Y), dot(c.U, G.Y), dot(c.F, G.Y),
    dot(c.R, G.Z), dot(c.U, G.Z), dot(c.F, G.Z),
  ]);
  // 세계 축을 카메라 좌표로: 성분 = (·R, ·U, ·F)
  const N = [c.R[2], c.U[2], c.F[2]];                   // 원반 축 Z
  const X = [c.R[0], c.U[0], c.F[0]];                   // 원반 기준 방향 X
  // 회전축 S = SPIN_SIGN·N. 원반 두 번째 방향 Y = S × X (카메라 좌표에서 계산) → 무늬가 도는 방향(X → Y)과
  // 도플러 계산(각속도 벡터 Ω·S)이 늘 같은 방향이다. SPIN_SIGN −1: 기본 시점에서 왼쪽이 다가오는 쪽(밝음) — GIF와 같게
  const S = N.map((x) => x * SPIN_SIGN);
  const Y = [S[1] * X[2] - S[2] * X[1], S[2] * X[0] - S[0] * X[2], S[0] * X[1] - S[1] * X[0]];
  return { Mcg, N, S, X, Y, cam: c };
}
