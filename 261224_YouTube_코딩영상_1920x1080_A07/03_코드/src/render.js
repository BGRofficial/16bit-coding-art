// @ts-check
// 한 장 그리기 (CPU): 화면 도트마다 빛을 거꾸로 따라가 무엇이 보이는지 정한다 — 표(lens.js)에서 찾기만 하므로 빠르다.
//   1) 블랙홀 방향 d와 이 도트 방향 v 사이 각 θ → 충돌 변수 b = D·sinθ/√(1−2M/D)
//   2) 빛의 평면 = (d, v)가 이루는 평면. 그 안에서 원반 평면을 지나는 각 φ₀ + kπ마다 표의 r(φ)이 원반 안이면 원반 빛을 더한다
//      (앞에 있는 것부터, 덮인 만큼 뒤는 가려짐)
//   3) 끝까지 남은 빛: 빨려 들면 검정(그림자), 빠져나가면 휘어 들어온 방향 s의 은하수 색
// 단계: full() = 빛 경로(시점이 바뀔 때만) → paintSky() = 하늘 색(하늘이 한 걸음 돌 때, 빛 경로는 그대로라 빠름) → paintDisk() = 원반 무늬·번짐(2틱마다).
import { W, H } from './period.js';
import { D, K0, BC, R_IN, R_OUT, F, lensIndex, DPHI } from './lens.js';
import { sampleSky } from './sky.js';
import { diskIntensity, diskQ, rampRGB, diskAlpha } from './disk.js';

// 번짐: 램프 자리 EMIS_Q0(주황)부터 빛을 내기 시작해 EMIS_Q0 + EMIS_DQ(흰 복숭앗빛)에서 가장 세게
const EMIS_Q0 = 8, EMIS_DQ = 6;
const GLOW = 5, GLOW_M = 16;                     // 번짐 세기, 원반 둘레로 번지는 범위(도트)
const MAXHIT = 8;                                   // 한 도트에서 기록하는 원반 만남 수 (앞면/뒷면 아치, 아래 상, 광자 고리 × 나눠 본 수)

/**
 * @param {{ lens: ReturnType<typeof import('./lens.js').buildLens>, sky: ReturnType<typeof import('./sky.js').bakeSky>,
 *           disk: ReturnType<typeof import('./disk.js').bakeDisk>, rays: ReturnType<typeof import('./view.js').makeRays> }} o
 */
export function createRenderer({ lens, sky, disk, rays }) {
  const N = W * H;
  const out = new Float32Array(N * 3);              // sRGB 0–1
  const emis = new Uint8Array(N);                   // 빛 내는 정도: 원반 도트만, 밝을수록 큼 (번짐 재료)
  const base = new Float32Array(N * 3);             // 원반·번짐을 빼고 계산한 색 (원반만 다시 칠할 때 바탕)
  // 번짐: 원반의 밝은 빛을 ¼ 크기 격자에 모아 흐리게 한 뒤 둘레에 더한다 (16비트 게임기 시절의 빛 번짐처럼 점무늬로 맞춰짐)
  const GW = Math.ceil(W / 4) + 2, GH = Math.ceil(H / 4) + 2;
  const gA = new Float32Array(GW * GH * 3), gB = new Float32Array(GW * GH * 3);
  const { vx, vy, vz } = rays;
  // 원반 도트 기록 (full()이 채우고 disk()가 씀)
  const dPix = new Int32Array(N), dBase = new Float32Array(N * 3), dCount = new Uint8Array(N);
  const hR = new Float32Array(N * MAXHIT), hPhi = new Float32Array(N * MAXHIT), hG = new Float32Array(N * MAXHIT), hW = new Float32Array(N * MAXHIT);
  let nDisk = 0;
  // 하늘 표본: 도트 p의 표본은 sOff[p] … sOff[p+1]−1. 휘어져 빠져나간 방향(카메라 좌표)·무게(남은 빛 ÷ 나눠 본 수)·밉 단계.
  // 시점이 그대로면 하늘이 돌아도 이 값은 같다(하늘 회전은 카메라 → 은하 행렬 Mcg에만 들어감)
  const sOff = new Int32Array(N + 1);
  let sCap = N + 65536;
  let sX = new Float32Array(sCap), sY = new Float32Array(sCap), sZ = new Float32Array(sCap), sW = new Float32Array(sCap), sL = new Uint8Array(sCap);
  function growSamples() {
    const n = sCap * 2;
    const g = (/** @type {Float32Array} */ a) => { const b = new Float32Array(n); b.set(a); return b; };
    sX = g(sX); sY = g(sY); sZ = g(sZ); sW = g(sW);
    const l = new Uint8Array(n); l.set(sL); sL = l; sCap = n;
  }
  const { beta, cap, phiEnd, foot, rowOff, rowLen, rows, iDisk, cosCut } = lens;
  const BK = D / K0;
  const footScale = (sky.n0 / 2) / F;                 // 하늘 텍셀/도트 (화면 가운데 근처)
  const stats = { lensed: 0, disk: 0, shadow: 0, hits: 0, gMin: 9, gMax: 0, ms: 0, skyMs: 0, diskMs: 0, diskY0: 0, diskY1: 0, paintY0: 0, paintY1: 0, incl: 0, samples: 0 };
  let gx0 = 0, gx1 = 0, gy0 = 0, gy1 = 0;

  /** 표 줄 i에서 φ 자리의 u (줄 끝을 넘으면 끝 값: 0 = 멀어짐, 0.5 = 빨려 듦) @param {number} i @param {number} phi */
  function rowU(i, phi) {
    const len = rowLen[i], off = rowOff[i];
    const j = phi / DPHI, jj = j | 0;
    if (jj >= len - 1) return rows[off + len - 1];
    const a = j - jj;
    return rows[off + jj] + (rows[off + jj + 1] - rows[off + jj]) * a;
  }

  /**
   * 화면 전체를 다시 계산 (빛 경로 → 하늘 → 원반)
   * @param {{ x: number, y: number }} bh 블랙홀 중심(화면 도트, 도트 가운데 = +0.5)
   * @param {ReturnType<typeof import('./view.js').viewFrame>} vf 시점
   * @param {number} sec 장면 초 (원반 무늬)
   */
  function full(bh, vf, sec) {
    const t0 = performance.now();
    // 블랙홀 방향 (도트 가운데에 중심을 둔다)
    const dv = new Float64Array(3);
    {
      const px = bh.x + 0.5, py = bh.y + 0.5, ddx = px - W / 2, ddy = -(py - H / 2), rho = Math.hypot(ddx, ddy);
      if (rho < 1e-9) { dv[0] = 0; dv[1] = 0; dv[2] = 1; }
      else { const th = rho / F, s = Math.sin(th) / rho; dv[0] = ddx * s; dv[1] = ddy * s; dv[2] = Math.cos(th); }
    }
    const dx = dv[0], dy = dv[1], dz = dv[2];
    const Nx = vf.N[0], Ny = vf.N[1], Nz = vf.N[2];
    const Xx = vf.X[0], Xy = vf.X[1], Xz = vf.X[2], Yx = vf.Y[0], Yy = vf.Y[1], Yz = vf.Y[2];
    const A = -(dx * Nx + dy * Ny + dz * Nz);         // n_o·N (n_o = 블랙홀에서 관측자 쪽 = −d)
    // S × n_o (S = 회전축): 빛의 각운동량의 회전축 성분 L_z = −b·(ê · (S × n_o)) 계산용
    const Sx = vf.S[0], Sy = vf.S[1], Sz = vf.S[2];
    const Mx = Sy * -dz - Sz * -dy, My = Sz * -dx - Sx * -dz, Mz = Sx * -dy - Sy * -dx;
    const dbPx = BK / F;                              // 한 도트 안쪽 ↔ 바깥쪽의 b 차이 (화면 가운데 근처, ×cosθ)
    nDisk = 0;
    let ns = 0;
    let lensed = 0, shadow = 0, hits = 0, gMin = 9, gMax = 0, y0 = H, y1 = 0, x0 = W, x1 = 0;
    for (let p = 0; p < N; p++) {
      const ax = vx[p], ay = vy[p], az = vz[p];
      const c = ax * dx + ay * dy + az * dz;
      sOff[p] = ns;
      if (ns + 8 > sCap) growSamples();
      if (c <= cosCut) {                              // 휘어짐이 닿지 않는 곳: 은하수 그대로
        sX[ns] = ax; sY[ns] = ay; sZ[ns] = az; sW[ns] = 1; sL[ns] = 0; ns++;
        continue;
      }
      lensed++;
      const s2 = 1 - c * c, st = s2 > 1e-14 ? Math.sqrt(s2) : 1e-7;
      // ê: 블랙홀 방향에 수직, 이 도트 쪽
      let ex, ey, ez;
      if (s2 > 1e-14) { ex = (ax - c * dx) / st; ey = (ay - c * dy) / st; ez = (az - c * dz) / st; }
      else { ex = 1; ey = 0; ez = 0; }
      const b0 = BK * st;
      // 그림자 가장자리(광자 고리, 폭이 한 도트보다 가늘다)는 도트 안을 지름 방향으로 4번 나눠 평균 → 끊긴 점선 대신 가는 선
      const db = dbPx * c;
      const nsub = b0 > BC - db && b0 < BC + 2.5 * db ? 4 : 1;
      const Bq = ex * Nx + ey * Ny + ez * Nz;
      let phi0 = Math.atan2(-A, Bq);
      phi0 -= Math.floor(phi0 / Math.PI) * Math.PI;   // 원반 평면을 처음 지나는 각 [0, π)
      const eM = ex * Mx + ey * My + ez * Mz;
      let trSum = 0, nh = 0, accSum = 0;
      for (let sub = 0; sub < nsub; sub++) {
        const b = nsub === 1 ? b0 : b0 + ((sub + 0.5) / nsub - 0.5) * db;
        const fi = lensIndex(lens, b), i = fi | 0, a = fi - i;
        let acc = 0;
        // ---- 원반 ----
        if (i + 1 <= iDisk) {
          const pe = Math.max(phiEnd[i], phiEnd[i + 1]);
          const Lz = -b * eM;
          for (let phi = phi0; phi < pe && acc < 0.995 && nh < MAXHIT; phi += Math.PI) {
            const u0 = rowU(i, phi), u1 = rowU(i + 1, phi), u = u0 + (u1 - u0) * a;
            if (u <= 1 / R_OUT || u >= 1 / R_IN) continue;
            const r = 1 / u;
            const al = diskAlpha(r);
            if (al <= 0.002) continue;
            const cp = Math.cos(phi), sp = Math.sin(phi);
            // 원반 위 점 P = r(cos φ·n_o + sin φ·ê)
            const Px = r * (-cp * dx + sp * ex), Py = r * (-cp * dy + sp * ey), Pz = r * (-cp * dz + sp * ez);
            const ph = Math.atan2(Px * Yx + Py * Yy + Pz * Yz, Px * Xx + Py * Xy + Pz * Xz);
            // g = 관측 진동수 / 방출 진동수 (원궤도 가스: u^t = 1/√(1−3M/r), 각속도 Ω = r^−1.5)
            const g = Math.sqrt(1 - 3 / r) / (1 - Math.pow(r, -1.5) * Lz);
            const w = (1 - acc) * al;
            acc += w;
            const h = nDisk * MAXHIT + nh;
            hR[h] = r; hPhi[h] = ph; hG[h] = g; hW[h] = w / nsub;
            nh++; hits++;
            if (g < gMin) gMin = g; if (g > gMax) gMax = g;
          }
        }
        accSum += acc;
        // ---- 남은 빛: 그림자 또는 휘어진 은하수 ----
        const tr = 1 - acc;
        const captured = a < 0.5 ? cap[i] : cap[i + 1];
        if (captured) { if (nsub === 1) shadow++; }
        else if (tr > 0.005) {
          const be = beta[i] + (beta[i + 1] - beta[i]) * a;
          const cb = Math.cos(be), sb = Math.sin(be);
          const fo = (foot[i] + (foot[i + 1] - foot[i]) * a) * footScale;
          sX[ns] = cb * dx + sb * ex; sY[ns] = cb * dy + sb * ey; sZ[ns] = cb * dz + sb * ez;
          sW[ns] = tr / nsub; sL[ns] = fo <= 1.5 ? 0 : fo <= 3 ? 1 : fo <= 6 ? 2 : fo <= 12 ? 3 : 4; ns++;
        }
        trSum += tr;
      }
      if (nh > 0) {
        const py = (p / W) | 0, px = p - py * W;
        if (py < y0) y0 = py; if (py >= y1) y1 = py + 1;
        if (px < x0) x0 = px; if (px >= x1) x1 = px + 1;
        dPix[nDisk] = p; dCount[nDisk] = nh;
        nDisk++;
      }
    }
    sOff[N] = ns;
    emis.fill(0);
    // 원반 기울기: 시선(블랙홀 쪽)과 원반 축 사이 각 (90° = 옆모습, 0° = 위에서 본 고리)
    const incl = Math.acos(Math.min(1, Math.abs(A))) * 180 / Math.PI;
    Object.assign(stats, { lensed, disk: nDisk, shadow, hits, gMin, gMax, ms: performance.now() - t0, diskY0: y0, diskY1: Math.max(y0, y1), incl });
    // 번짐이 닿는 범위 (원반 둘레 GLOW_M도트)
    gx0 = Math.max(0, x0 - GLOW_M); gx1 = Math.min(W, x1 + GLOW_M); gy0 = Math.max(0, y0 - GLOW_M); gy1 = Math.min(H, y1 + GLOW_M);
    if (x1 <= x0) { gx0 = gx1 = gy0 = gy1 = 0; }
    stats.paintY0 = gy0; stats.paintY1 = gy1; stats.samples = ns;
    paintSky(vf.Mcg);
    paintDisk(sec);
    stats.ms = performance.now() - t0;
    return stats;
  }

  /** 하늘만 다시 칠함 (빛 경로는 그대로, 하늘이 돌았을 때) → base·out, 원반 도트의 바탕(dBase) @param {Float64Array} M 카메라 → 은하 행렬 */
  function paintSky(M) {
    const t0 = performance.now();
    const m0 = M[0], m1 = M[1], m2 = M[2], m3 = M[3], m4 = M[4], m5 = M[5], m6 = M[6], m7 = M[7], m8 = M[8];
    for (let p = 0; p < N; p++) {
      let r = 0, g = 0, b = 0;
      for (let j = sOff[p], e = sOff[p + 1]; j < e; j++) {
        const x = sX[j], y = sY[j], z = sZ[j], w = sW[j] / 255;
        const col = sampleSky(sky, m0 * x + m1 * y + m2 * z, m3 * x + m4 * y + m5 * z, m6 * x + m7 * y + m8 * z, sL[j]);
        r += w * ((col >> 16) & 255); g += w * ((col >> 8) & 255); b += w * (col & 255);
      }
      const o3 = p * 3;
      base[o3] = r; base[o3 + 1] = g; base[o3 + 2] = b;
    }
    out.set(base);
    for (let k = 0; k < nDisk; k++) { const q = dPix[k] * 3; dBase[k * 3] = base[q]; dBase[k * 3 + 1] = base[q + 1]; dBase[k * 3 + 2] = base[q + 2]; }
    stats.skyMs = performance.now() - t0;
  }

  /** 하늘이 한 걸음 돌았을 때: 하늘 + 원반(번짐 포함) @param {Float64Array} M @param {number} sec */
  function resky(M, sec) { paintSky(M); paintDisk(sec); return stats; }

  /** 원반 도트만 다시 칠함 (무늬가 돌았을 때) + 번짐. 바뀌는 줄은 stats.paintY0 … paintY1 @param {number} sec */
  function paintDisk(sec) {
    const t0 = performance.now();
    if (gx1 <= gx0) { stats.diskMs = performance.now() - t0; return; }
    // 1) 번짐 범위를 바탕색으로 되돌림
    for (let y = gy0; y < gy1; y++) { const a = (y * W + gx0) * 3, b = (y * W + gx1) * 3; out.set(base.subarray(a, b), a); }
    // 2) 원반 도트 색 + 번짐 재료(¼ 격자)
    const cx0 = gx0 >> 2, cx1 = Math.min(GW - 1, (gx1 >> 2) + 1), cy0 = gy0 >> 2, cy1 = Math.min(GH - 1, (gy1 >> 2) + 1);
    for (let cy = cy0; cy <= cy1; cy++) gA.fill(0, (cy * GW + cx0) * 3, (cy * GW + cx1 + 1) * 3);
    const o = new Float32Array(3), oc = new Float32Array(3);
    for (let k = 0; k < nDisk; k++) {
      o[0] = dBase[k * 3]; o[1] = dBase[k * 3 + 1]; o[2] = dBase[k * 3 + 2];
      oc[0] = oc[1] = oc[2] = 0;
      const n = dCount[k];
      let e = 0;
      for (let j = 0; j < n; j++) {
        const h = k * MAXHIT + j;
        const qd = diskQ(diskIntensity(disk, hR[h], hPhi[h], hG[h], sec));
        rampRGB(qd, o, hW[h]);
        const ew = hW[h] * (qd - EMIS_Q0);
        if (ew > 0) { e += ew; rampRGB(qd, oc, ew / EMIS_DQ); }
      }
      const pp = dPix[k], p3 = pp * 3;
      out[p3] = o[0]; out[p3 + 1] = o[1]; out[p3 + 2] = o[2];
      emis[pp] = e <= 0 ? 0 : e >= EMIS_DQ ? 255 : (e / EMIS_DQ * 255) | 0;
      if (e > 0) {
        const py = (pp / W) | 0, px = pp - py * W, g3 = (((py >> 2) * GW) + (px >> 2)) * 3;
        gA[g3] += oc[0] / 16; gA[g3 + 1] += oc[1] / 16; gA[g3 + 2] += oc[2] / 16;
      }
    }
    // 3) 흐리게: 가로·세로 [1 2 3 4 3 2 1]/16 (¼ 격자에서 반지름 3칸 = 화면 12도트)
    const K = [1, 2, 3, 4, 3, 2, 1];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      let r = 0, g = 0, b = 0;
      for (let t = -3; t <= 3; t++) { const x = cx + t; if (x < cx0 || x > cx1) continue; const i = (cy * GW + x) * 3, w = K[t + 3]; r += gA[i] * w; g += gA[i + 1] * w; b += gA[i + 2] * w; }
      const i = (cy * GW + cx) * 3; gB[i] = r / 16; gB[i + 1] = g / 16; gB[i + 2] = b / 16;
    }
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      let r = 0, g = 0, b = 0;
      for (let t = -3; t <= 3; t++) { const y = cy + t; if (y < cy0 || y > cy1) continue; const i = (y * GW + cx) * 3, w = K[t + 3]; r += gB[i] * w; g += gB[i + 1] * w; b += gB[i + 2] * w; }
      const i = (cy * GW + cx) * 3; gA[i] = r / 16; gA[i + 1] = g / 16; gA[i + 2] = b / 16;
    }
    // 4) 더하기 (격자 사이는 부드럽게, 겹쳐 비추기: 1 − (1−바탕)(1−번짐))
    for (let y = gy0; y < gy1; y++) {
      const fy = Math.max(0, (y + 0.5) / 4 - 0.5), iy = Math.min(fy | 0, GH - 2), ay = fy - iy;
      for (let x = gx0; x < gx1; x++) {
        const fx = Math.max(0, (x + 0.5) / 4 - 0.5), ix = Math.min(fx | 0, GW - 2), ax = fx - ix;
        const i00 = (iy * GW + ix) * 3, i10 = i00 + 3, i01 = i00 + GW * 3, i11 = i01 + 3, p3 = (y * W + x) * 3;
        for (let c = 0; c < 3; c++) {
          const gl = GLOW * ((gA[i00 + c] * (1 - ax) + gA[i10 + c] * ax) * (1 - ay) + (gA[i01 + c] * (1 - ax) + gA[i11 + c] * ax) * ay);
          if (gl > 0.002) { const v = out[p3 + c]; out[p3 + c] = 1 - (1 - v) * (1 - Math.min(1, gl)); }
        }
      }
    }
    stats.diskMs = performance.now() - t0;
  }

  return { out, emis, full, resky, paintDisk, stats, diskPixels: () => nDisk };
}
