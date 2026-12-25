// @ts-check
// 별 도트 (v1.2): 별은 하늘 그림에 찍지 않고 화면에 직접 찍는다 — 하늘이 돌아도 별은 늘 같은 모양으로 한 도트씩 옮겨 간다.
// 별마다 블랙홀 방향에서 잰 각 γ로 빛 길 거꾸로 찾기 표(lens.js buildInverse)를 읽어 보이는 자리를 정한다:
//   첫째 상 = 별 쪽으로 조금 밀려난 자리(밝기 × μ1), 둘째 상 = 반대쪽 그림자 바로 바깥(밝기 × μ2, 블랙홀 뒤를 지날 때만 보임).
// 보이는 밝기 L·μ로 모양을 고른다: 희미한 점(바탕을 조금 밝힘) → 점 → 십자 → 큰 별(가운데 흰색, 팔 두 칸).
// 원반·그림자에 가려진 도트(하늘이 반 넘게 안 보이는 곳)에는 찍지 않는다.
import { W, H } from './period.js';
import { F } from './lens.js';

const r5 = (/** @type {number} */ c) => {
  const f = (/** @type {number} */ s) => Math.min(248, Math.round(((c >> s) & 255) / 8) * 8);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
// 별 색: 집안 4개(푸른색, 푸른 흰색, 따뜻한 흰색, 주황) × 단계 3개(팔 끝, 몸, 가운데) + 큰 별 가운데 흰색
export const STAR_TONES = [
  [0x4c5c98, 0x8ca4e8, 0xc8d8ff],
  [0x646c88, 0xb0b8d8, 0xe8f0ff],
  [0x7c6c50, 0xd0c098, 0xfff4d0],
  [0x7c4c38, 0xd09068, 0xffd0a8],
].map((a) => a.map(r5));
export const STAR_WHITE = 0xf8f8f8;
export const STAR_COLORS = [...STAR_TONES.flat(), STAR_WHITE];
// 희미한 점이 바탕에 더하는 색 (집안별, sRGB 0–1)
const DIM = [[0.74, 0.84, 1.0], [0.92, 0.95, 1.0], [1.0, 0.94, 0.78], [1.0, 0.78, 0.56]];
export const STAR_CUT = { dot: 0.32, plus: 0.68, big: 1.0, dimGain: 0.55, second: 0.18 };

const f3 = (/** @type {number} */ c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const TONE_F = STAR_TONES.map((a) => a.map(f3));
const WHITE_F = f3(STAR_WHITE);
const lum = (/** @type {number[] | Float32Array} */ c, o = 0) => 0.3 * c[o] + 0.59 * c[o + 1] + 0.11 * c[o + 2];

/**
 * 별을 찍는다 (하늘을 칠한 바로 뒤, 원반보다 먼저)
 * @param {{ x: Float32Array, y: Float32Array, z: Float32Array, L: Float32Array, c: Uint8Array, n: number }} st 별 목록(은하 좌표)
 * @param {ReturnType<typeof import('./lens.js').buildInverse>} inv
 * @param {Float64Array} M 카메라 → 은하 행렬 (별은 거꾸로: 은하 → 카메라 = 전치)
 * @param {number[] | Float64Array} d 블랙홀 방향(카메라 좌표)
 * @param {Float32Array} base 하늘 색(sRGB 0–1, 3채널) — 여기에 찍음
 * @param {Uint8Array} flat 1 = 팔레트 색 그대로(점무늬 없음)
 * @param {Float32Array} vis 도트마다 하늘이 보이는 몫(0–1)
 */
export function drawStars(st, inv, M, d, base, flat, vis) {
  const dx = d[0], dy = d[1], dz = d[2];
  const cosMax = Math.cos(1.12);                     // 화면 모서리(0.98 rad) + 휘어 밀려나는 몫
  const { th1, th2, mu1, mu2, dg, G } = inv;
  let shown = 0, big = 0, second = 0;
  /** 한 도트 칠하기: 색 c(sRGB 0–1)가 바탕보다 밝을 때만 (팔 끝이 밝은 띠 위에서 어두운 십자가 되지 않게). 칠했으면 true @param {number} x @param {number} y @param {number[]} c @param {boolean} force */
  const put = (x, y, c, force) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const p = y * W + x;
    if (vis[p] < 0.5) return false;
    const o = p * 3;
    if (!force && lum(c) <= lum(base, o)) return false;
    base[o] = c[0]; base[o + 1] = c[1]; base[o + 2] = c[2]; flat[p] = 1;
    return true;
  };
  /** 화면 자리(카메라 방향 v)에 모양 cls로 @param {number} vx @param {number} vy @param {number} vz @param {number} Lv @param {number} fam @param {number} L0 @param {number} maxCls */
  const stamp = (vx, vy, vz, Lv, fam, L0, maxCls) => {
    const h = Math.hypot(vx, vy), rho = Math.acos(Math.max(-1, Math.min(1, vz))) * F;
    const px = h > 1e-12 ? W / 2 + rho * vx / h : W / 2, py = h > 1e-12 ? H / 2 - rho * vy / h : H / 2;
    const x = Math.floor(px), y = Math.floor(py);
    if (x < -2 || y < -2 || x >= W + 2 || y >= H + 2) return false;
    const T = TONE_F[fam];
    if (Lv < STAR_CUT.dot) {                        // 희미한 점: 바탕을 조금 밝힘 (팔레트 맞춤은 나중에)
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const p = y * W + x;
      if (vis[p] < 0.5) return false;
      const o = p * 3, k = STAR_CUT.dimGain * Math.min(Lv, L0 * 2), D = DIM[fam];
      base[o] += D[0] * k; base[o + 1] += D[1] * k; base[o + 2] += D[2] * k;
      return true;
    }
    const cls = Math.min(maxCls, Lv >= STAR_CUT.big ? 3 : Lv >= STAR_CUT.plus ? 2 : 1);
    if (cls === 1) { put(x, y, T[1], false) || put(x, y, T[2], false); return true; }
    if (cls === 2) {
      put(x, y, T[2], true);
      put(x - 1, y, T[1], false); put(x + 1, y, T[1], false); put(x, y - 1, T[1], false); put(x, y + 1, T[1], false);
      return true;
    }
    put(x, y, WHITE_F, true);
    put(x - 1, y, T[2], false); put(x + 1, y, T[2], false); put(x, y - 1, T[2], false); put(x, y + 1, T[2], false);
    put(x - 2, y, T[0], false); put(x + 2, y, T[0], false); put(x, y - 2, T[0], false); put(x, y + 2, T[0], false);
    big++;
    return true;
  };
  const m0 = M[0], m1 = M[1], m2 = M[2], m3 = M[3], m4 = M[4], m5 = M[5], m6 = M[6], m7 = M[7], m8 = M[8];
  for (let i = 0; i < st.n; i++) {
    const gx = st.x[i], gy = st.y[i], gz = st.z[i];
    const cx = m0 * gx + m3 * gy + m6 * gz, cy = m1 * gx + m4 * gy + m7 * gz, cz = m2 * gx + m5 * gy + m8 * gz;
    const cd = cx * dx + cy * dy + cz * dz;
    if (cd < cosMax) continue;
    const gam = Math.acos(Math.min(1, cd));
    const fi = gam / dg;
    if (fi >= G - 1) continue;
    const k = fi | 0, a = fi - k;
    // ê: 블랙홀 방향에 수직, 별 쪽
    const s = Math.sin(gam);
    let ex = 1, ey = 0, ez = 0;
    if (s > 1e-9) { ex = (cx - cd * dx) / s; ey = (cy - cd * dy) / s; ez = (cz - cd * dz) / s; }
    const L0 = st.L[i], fam = st.c[i];
    const t1 = th1[k] + (th1[k + 1] - th1[k]) * a, m1v = mu1[k] + (mu1[k + 1] - mu1[k]) * a;
    if (t1 === t1) {
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      if (stamp(c1 * dx + s1 * ex, c1 * dy + s1 * ey, c1 * dz + s1 * ez, L0 * m1v, fam, L0, 3)) shown++;
    }
    const m2v = mu2[k] + (mu2[k + 1] - mu2[k]) * a;
    if (L0 * m2v >= STAR_CUT.second) {
      const t2 = th2[k] + (th2[k + 1] - th2[k]) * a;
      if (t2 === t2) {
        const c2 = Math.cos(t2), s2 = Math.sin(t2);
        if (stamp(c2 * dx - s2 * ex, c2 * dy - s2 * ey, c2 * dz - s2 * ez, L0 * m2v, fam, L0, 2)) second++;
      }
    }
  }
  return { shown, big, second };
}
