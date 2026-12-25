// @ts-check
// 빛의 길 (슈바르츠실트 블랙홀 = 돌지 않는 블랙홀, 질량 M = 1 단위).
// 블랙홀 둘레에서 빛은 한 평면 안에서 움직이고, 그 길은 '충돌 변수' b(빛이 블랙홀을 비껴 지나가는 거리) 하나로 정해진다.
// 그래서 b마다 한 번만 길을 계산해 표로 두면, 보는 각도·블랙홀 자리가 바뀌어도 화면의 모든 도트를 표에서 바로 찾을 수 있다
// (터치로 시점을 돌려도 매번 다시 적분할 필요가 없다).
// 식: u = 1/r, 빛의 궤도 방정식 d²u/dφ² + u = 3Mu² (일반상대론). 관측자는 블랙홀에서 D 떨어진 곳에 멈춰 있다.
// 거꾸로 추적: 관측자에서 출발한 빛을 블랙홀 쪽으로 보내 φ(궤도 평면 안 각도)가 늘어나는 동안 u(φ)를 기록한다.
//   - u가 다시 0이 되면(무한히 멀어짐) 그 각도 Φ∞에서 온 별빛이 보인다 → 뒤 은하수가 휘어 보이는 정도
//   - 사건의 지평선 쪽으로 빨려 들면(r < 2.5M, 다시 못 나옴) 검은 그림자
//   - 가는 길에 원반 평면을 지날 때마다(φ = φ₀ + kπ) 그 자리 r이 원반 안이면 원반 빛 (k = 0 앞면·위로 휜 뒷면, k = 1 아래 상, k ≥ 2 광자 고리)
import { lerp, sstep } from './period.js';

export const D = 80;                              // 관측자 거리 (M). 가까울수록 그림자에 비해 아인슈타인 고리가 작다
export const K0 = Math.sqrt(1 - 2 / D);           // 멈춰 있는 관측자가 재는 각도 보정
export const BC = 3 * Math.sqrt(3);               // 임계 충돌 변수 3√3 M: 이보다 안쪽으로 오는 빛은 빨려 든다 (그림자 가장자리)
export const R_IN = 6;                            // 원반 안쪽 끝 = ISCO(가장 안쪽 안정 원궤도) 6M
export const R_OUT = 23;                          // 원반 가스가 닿는 가장 바깥 (v1.3: 꽉 찬 원반은 15M까지, 15–23M은 흩어진 도트가 모여 원반이 됨 — disk.js DUST)
export const SHADOW_PX = 24;                      // 그림자 반지름(도트) — 화면에 보일 블랙홀 크기를 이것으로 정한다 (v1.2: 640×360이라 18 × 4/3, 보이는 넓이는 같음)
export const SHADOW_ANG = Math.asin(BC * K0 / D); // 그림자 반지름(라디안)
export const F = SHADOW_PX / SHADOW_ANG;          // 도트/라디안 (등거리 투영: 화면 가운데서 ρ도트 = ρ/F 라디안)
export const THETA_E_WEAK = Math.sqrt(4 / D);     // 아인슈타인 반지름 어림값 (약한 휘어짐 식) — 실제 값은 표에서 다시 잰다
// 휘어짐을 줄이는 곳: 아인슈타인 반지름의 CUT0배부터 CUT1배 사이에서 0으로. v1.0은 블랙홀이 화면 밖으로 나갈 때 은하수가
// 제자리로 돌아와야 루프가 맞아서 1.9–3배(화면 안)로 줄였다. v1.1부터 블랙홀이 가운데 고정이라 줄일 까닭이 없어
// 6–8배(1.45 rad 밖 = 화면 모서리 0.98 rad보다 바깥)로 밀어냄 → 화면 어디서나 계산 그대로(모서리에서 약 0.049 rad = 640×360에서 약 18도트 휨).
export const CUT0 = 6, CUT1 = 8;

const NB = 4096;                                  // 표의 b 개수 (임계값 둘레를 촘촘히: b = BC + WB·sinh(x), x 고르게)
const WB = 0.05;
const DPHI = 0.02;                                // 원반 표에서 u를 적어 두는 φ 간격 (라디안)
const PHI_MAX = 5 * Math.PI;                      // 이보다 오래 도는 빛(임계값에 아주 가까운 것)은 여기서 끊는다
const U_CAPTURE = 0.4;                            // r < 2.5M로 들어가며 아직 안쪽으로 가면 돌아 나올 수 없다(광자 구 3M 안쪽)

/**
 * b마다 빛의 길을 적분해 표를 만든다 (처음 한 번, 수십~수백 ms).
 * @returns {{ NB: number, x0: number, dx: number, b: Float64Array, beta: Float32Array, cap: Uint8Array, phiEnd: Float32Array,
 *   foot: Float32Array, rowOff: Int32Array, rowLen: Int32Array, rows: Float32Array, bDisk: number, iDisk: number,
 *   thetaE: number, cut0: number, cut1: number, cosCut: number, bMax: number, ms: number, steps: number }}
 */
export function buildLens() {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const thetaCut = CUT1 * THETA_E_WEAK * 1.15;            // 표가 덮을 각도 (실제 θE가 어림값보다 조금 커도 넉넉히)
  const bMax = D * Math.sin(Math.min(thetaCut, 1.4)) / K0;
  const x0 = Math.asinh((0 - BC) / WB), x1 = Math.asinh((bMax - BC) / WB), dx = (x1 - x0) / (NB - 1);
  const b = new Float64Array(NB), phiInf = new Float64Array(NB), beta = new Float32Array(NB), cap = new Uint8Array(NB);
  const phiEnd = new Float32Array(NB), foot = new Float32Array(NB);
  // 이보다 멀리 지나가는 빛은 원반에 닿을 수 없다: 빛이 가장 가까이 오는 거리 r_p와 b = r_p/√(1 − 2M/r_p) — r_p > R_OUT이면 빛의 모든 점이 R_OUT 밖.
  // 5 % 여유(표 두 줄 사이 보간). v1.2까지는 1.6·R_OUT으로 넉넉히 잡았음 → v1.3은 원반이 넓어진 대신 이 값을 정확히 잡아 계산할 도트 수를 지킴
  const bDisk = R_OUT / Math.sqrt(1 - 2 / R_OUT) * 1.05;
  const rowOff = new Int32Array(NB), rowLen = new Int32Array(NB);
  /** @type {number[]} */ const rowsTmp = [];
  let steps = 0, iDisk = 0;
  for (let i = 0; i < NB; i++) {
    const bi = Math.max(1e-4, BC + WB * Math.sinh(x0 + i * dx));
    b[i] = bi;
    const rec = bi <= bDisk;
    if (rec) iDisk = i;
    let u = 1 / D;
    let p = Math.sqrt(Math.max(0, 1 / (bi * bi) - u * u * (1 - 2 * u)));   // du/dφ > 0:블랙홀 쪽으로
    const h = Math.min(0.01, Math.max(0.002, 0.002 * bi / 6));            // 먼 빛은 큰 걸음, 가까운 빛은 작은 걸음
    const stride = Math.max(1, Math.round(DPHI / h));
    const hr = DPHI / stride;                                               // 기록 간격이 정확히 DPHI가 되게 걸음을 맞춘다
    const hh = rec ? hr : h;
    let phi = 0, n = 0, end = 0, captured = 0;
    rowOff[i] = rowsTmp.length;
    if (rec) rowsTmp.push(u);
    for (;;) {
      // RK4: u' = p, p' = −u + 3u²
      const k1u = p, k1p = -u + 3 * u * u;
      const u2 = u + 0.5 * hh * k1u, k2u = p + 0.5 * hh * k1p, k2p = -u2 + 3 * u2 * u2;
      const u3 = u + 0.5 * hh * k2u, k3u = p + 0.5 * hh * k2p, k3p = -u3 + 3 * u3 * u3;
      const u4 = u + hh * k3u, k4u = p + hh * k3p, k4p = -u4 + 3 * u4 * u4;
      const un = u + hh / 6 * (k1u + 2 * k2u + 2 * k3u + k4u);
      const pn = p + hh / 6 * (k1p + 2 * k2p + 2 * k3p + k4p);
      steps++; n++;
      if (un <= 0) { end = phi + hh * u / (u - un); break; }                // 무한히 멀어짐 (별빛 쪽)
      phi += hh;
      if (un >= U_CAPTURE && pn > 0) { end = phi; captured = 1; break; }   // 지평선 쪽으로
      if (phi > PHI_MAX) { end = phi; captured = 1; break; }               // 너무 오래 돎 = 사실상 광자 구에 붙잡힘
      u = un; p = pn;
      if (rec && n % stride === 0) rowsTmp.push(u);
    }
    if (rec) { rowsTmp.push(captured ? 0.5 : 0); }                          // 끝: 빨려 듦(r 2) / 멀어짐(r ∞)
    rowLen[i] = rec ? rowsTmp.length - rowOff[i] : 0;
    phiEnd[i] = end; phiInf[i] = end; cap[i] = captured;
  }
  const rows = new Float32Array(rowsTmp);
  // 각도 θ(b), 휘지 않았다면 보일 별의 각도 = θ, 실제로 보이는 별의 각도 β = π − Φ∞ (블랙홀 방향에서 잰 각, 음수면 반대편)
  const thetaOf = (/** @type {number} */ bi) => Math.asin(Math.min(1, bi * K0 / D));
  let thetaE = THETA_E_WEAK;
  for (let i = 1; i < NB; i++) {
    if (cap[i - 1] || cap[i]) continue;
    const bA = Math.PI - phiInf[i - 1], bB = Math.PI - phiInf[i];
    if (bA < 0 && bB >= 0) { const k = -bA / (bB - bA); thetaE = lerp(thetaOf(b[i - 1]), thetaOf(b[i]), k); break; }
  }
  const cut0 = CUT0 * thetaE, cut1 = CUT1 * thetaE;
  for (let i = 0; i < NB; i++) {
    const th = thetaOf(b[i]);
    if (cap[i]) { beta[i] = 0; foot[i] = 1; continue; }
    const raw = Math.PI - phiInf[i];
    const w = 1 - sstep(cut0, cut1, th);                  // 아주 멀리서는 휘어짐을 0으로 (v1.1부터는 화면 밖)
    beta[i] = th - (th - raw) * w;
    // 한 도트가 하늘에서 덮는 넓이(배): 지름 방향 |dβ/dθ|, 둘레 방향 |sin β / sin θ| 중 큰 것 → 하늘 무늬를 얼마나 흐리게 읽을지
    const j0 = Math.max(0, i - 1), j1 = Math.min(NB - 1, i + 1);
    let radial = 1;
    if (!cap[j0] && !cap[j1] && j1 > j0) {
      const dB = (Math.PI - phiInf[j1]) - (Math.PI - phiInf[j0]);
      const dT = thetaOf(b[j1]) - thetaOf(b[j0]);
      radial = dT > 0 ? Math.abs(dB / dT) : 1;
    } else radial = 64;
    const tang = th > 1e-6 ? Math.abs(Math.sin(raw) / Math.sin(th)) : 1;
    foot[i] = Math.max(radial, tang, 1e-3);
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { NB, x0, dx, b, beta, cap, phiEnd, foot, rowOff, rowLen, rows, bDisk, iDisk, thetaE, cut0, cut1,
    cosCut: Math.cos(cut1), bMax, ms: Math.round(t1 - t0), steps };
}

/** b → 표 자리(실수). 표 밖이면 끝으로 @param {ReturnType<typeof buildLens>} L @param {number} b */
export function lensIndex(L, b) {
  const f = (Math.asinh((b - BC) / WB) - L.x0) / L.dx;
  return f < 0 ? 0 : f > L.NB - 1.001 ? L.NB - 1.001 : f;
}
export { DPHI };

/**
 * 거꾸로 찾기 표 (v1.2 별 도트용): 블랙홀 방향에서 γ 떨어진 별이 화면 어디에 보이는가.
 *   첫째 상: 별과 같은 쪽, β(b) = γ인 b → 보이는 각 θ1 (별보다 블랙홀에서 조금 멀리 보임)
 *   둘째 상: 반대쪽, β(b) = −γ인 b → θ2 (그림자 바로 바깥, 아인슈타인 고리 안쪽에 아주 작게)
 *   밝아지는 배율 μ = (sin θ / sin γ)·|dθ/dγ| — 별이 블랙홀 뒤를 지날수록 커진다(중력 렌즈 증광)
 * γ 칸은 0 … GMAX를 G칸으로 고르게.
 * @param {ReturnType<typeof buildLens>} L
 */
export function buildInverse(L, G = 4096, GMAX = 1.3) {
  /** @type {number[]} */ const TH = [], BE = [];
  for (let i = 0; i < L.NB; i++) {
    if (L.cap[i]) continue;
    const be = L.beta[i];
    if (BE.length && be <= BE[BE.length - 1]) continue;   // β는 b와 함께 늘어난다 (아주 드문 같은 값은 건너뜀)
    TH.push(Math.asin(Math.min(1, L.b[i] * K0 / D))); BE.push(be);
  }
  const n = BE.length;
  /** β = x인 θ (표 사이는 직선). 표 밖이면 NaN @param {number} x */
  const thetaAt = (x) => {
    if (x < BE[0] || x > BE[n - 1]) return NaN;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BE[m] <= x) lo = m; else hi = m; }
    return lerp(TH[lo], TH[hi], (x - BE[lo]) / (BE[hi] - BE[lo]));
  };
  const th1 = new Float32Array(G), th2 = new Float32Array(G), mu1 = new Float32Array(G), mu2 = new Float32Array(G);
  const dg = GMAX / (G - 1);
  for (let k = 0; k < G; k++) { const g = k * dg; th1[k] = thetaAt(g); th2[k] = thetaAt(-g); }
  for (let k = 0; k < G; k++) {
    const g = Math.max(k, 0.5) * dg;                       // γ = 0은 배율이 끝없이 커져 반 칸 옆 값으로
    const a = Math.max(0, k - 1), b = Math.min(G - 1, k + 1);
    const d1 = Math.abs((th1[b] - th1[a]) / ((b - a) * dg)), d2 = Math.abs((th2[b] - th2[a]) / ((b - a) * dg));
    const t1 = k === 0 ? (th1[0] + th1[1]) / 2 : th1[k], t2 = k === 0 ? (th2[0] + th2[1]) / 2 : th2[k];
    mu1[k] = Math.min(60, (Math.sin(t1) / Math.sin(g)) * d1);
    mu2[k] = Math.min(60, (Math.sin(t2) / Math.sin(g)) * d2);
  }
  return { G, GMAX, dg, th1, th2, mu1, mu2 };
}
