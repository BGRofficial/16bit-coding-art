// @ts-check
// 한 장 그리기 (CPU): 화면 도트마다 빛을 거꾸로 따라가 무엇이 보이는지 정한다 — 표(lens.js)에서 찾기만 하므로 빠르다.
//   1) 블랙홀 방향 d와 이 도트 방향 v 사이 각 θ → 충돌 변수 b = D·sinθ/√(1−2M/D)
//   2) 빛의 평면 = (d, v)가 이루는 평면. 그 안에서 원반 평면을 지나는 각 φ₀ + kπ마다 표의 r(φ)이 원반 안이면 원반 빛을 더한다
//      (앞에 있는 것부터, 덮인 만큼 뒤는 가려짐)
//   3) 끝까지 남은 빛: 빨려 들면 검정(그림자), 빠져나가면 휘어 들어온 방향 s의 은하수 색
// 단계: full() = 빛 경로(시점이 바뀔 때만) → paintSky() = 하늘 색 + 별 도트(하늘이 한 걸음 돌 때, 빛 경로는 그대로라 빠름) → paintDisk() = 원반(2틱마다).
// v1.2: 원반·광자 고리는 주황 5단계 중 하나로만 칠한다(섞지 않음, 경계만 바둑판). 원반 둘레 번짐은 뺐다(중간색이 많이 생겨서).
//   도트마다 '그대로 둘 색' 표시(flat)를 남겨 마지막 색 맞춤에서 원반·별 도트에는 점무늬를 넣지 않는다.
// v1.4: 원반을 칠한 뒤 소행성(asteroids.js)을 먼 것부터 덧칠한다. 지난번에 칠한 소행성 도트는 먼저 바탕으로 되돌린다.
// v1.6: 소행성끼리 부딪쳐 쪼개짐(번쩍임 = 원, 깨진 면 = 몸 좌표의 평면으로 자르고 밝게) + 조석 꼬리. 꼬리는 원반 면 위의 가는 실이라
//   원반 도트마다 기록한 만남 (r, φ)가 실 위인지로 칠한다(원반과 같은 빛 경로 → 블랙홀 뒤에선 원반처럼 휘어 보이고, 아래 상에도 비친다).
//   실이 1도트 굵기로 이어지게 만남마다 화면 → 원반 미분(∂r/∂x, ∂r/∂y, ∂φ/∂x, ∂φ/∂y)을 full()에서 이웃 도트와의 차이로 구해 두고,
//   도트 가운데에서 실까지의 화면 거리가 0.6도트 안이면 칠한다.
// v1.5: 큰 돌(반지름 최대 48도트)은 크레이터·별빛 회색 5단계·블랙홀 쪽 가장자리 빛, 원반 가림은 카메라 → 돌 사이에 원반이 있을 때만.
// v1.3: 원반 바깥(15–23M)은 흩어진 도트(disk.js dustAt) — 있을지 없을지가 시간(고리 회전)에 따라 바뀌므로 full()은 그 만남을 '어쩌면'으로
//   기록만 하고 뒤까지 계속 찾는다(가려지지 않음). paintDisk()가 그 순간 도트가 있는지 보고 앞에서부터 처음 있는 것을 칠한다.
import { W, H, noise3, hash } from './period.js';
import { D, K0, BC, R_IN, R_OUT, F, lensIndex, DPHI } from './lens.js';
import { sampleSky } from './sky.js';
import { diskTone, toneIndex, dustAt, DUST, DISK_RAMP, DOPPLER, TONE, NT } from './disk.js';
import { drawStars } from './stars.js';
import { rockSprites, rockTone, tailsAt, TAIL_BUF, TAIL_STRIDE, OM15, ROCK, ROCK_GREY, STARLIGHT } from './asteroids.js';

const MAXHIT = 8;                                   // 한 도트에서 기록하는 원반 만남 수 (앞면/뒷면 아치, 아래 상, 광자 고리 × 나눠 본 수, 흩어진 도트 뒤의 것)
const HK_NEAR = 16, HK_DUST = 32;                   // hK 표시: 관측자 쪽 반(가까운 면), 흩어진 도트 자리(있을 때만 덮음)
const RING_LIFT = 0.4;                              // 1도트 광자 고리는 같은 자리 원반보다 0.4단계 밝게 (그림자 가장자리를 또렷하게, 연출)
const RAMP_F = DISK_RAMP.map((c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);
const DUST_R0 = DUST.r0;   // 뜨거운 반복문에서 객체 속성을 읽지 않게 (disk.js D_R0 주석)
const TAPER = ROCK.tail.taper, TMIN = ROCK.tail.min, TAU2 = Math.PI * 2;   // 조석 꼬리 (뜨거운 반복문용 상수)
const GREY_F = ROCK_GREY.map((c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);   // 별빛 받는 돌 회색 5단계

/**
 * @param {{ lens: ReturnType<typeof import('./lens.js').buildLens>, inv: ReturnType<typeof import('./lens.js').buildInverse>,
 *           sky: ReturnType<typeof import('./sky.js').bakeSky>, disk: ReturnType<typeof import('./disk.js').bakeDisk>,
 *           rays: ReturnType<typeof import('./view.js').makeRays> }} o
 */
export function createRenderer({ lens, inv, sky, disk, rays }) {
  const N = W * H;
  const out = new Float32Array(N * 3);              // sRGB 0–1
  const base = new Float32Array(N * 3);             // 원반을 빼고 계산한 색(하늘 + 별) — 원반만 다시 칠할 때 바탕
  const flat = new Uint8Array(N), flatBase = new Uint8Array(N);   // 1 = 팔레트 색 그대로 (원반·별 도트)
  const vis = new Float32Array(N);                  // 도트마다 하늘이 보이는 몫 (원반·그림자에 가려진 만큼 작음) — 별 도트를 찍을지
  const { vx, vy, vz } = rays;
  // 원반 도트 기록 (full()이 채우고 paintDisk()가 씀)
  const dPix = new Int32Array(N), dCount = new Uint8Array(N), dRing = new Float32Array(N);   // dRing: 광자 고리 도트면 그 자리 g, 아니면 0
  const hR = new Float32Array(N * MAXHIT), hPhi = new Float32Array(N * MAXHIT), hG = new Float32Array(N * MAXHIT), hW = new Float32Array(N * MAXHIT);
  const hK = new Uint8Array(N * MAXHIT), hS = new Uint8Array(N * MAXHIT);   // hS: 그 만남이 도트 안 몇 번째 나눠 본 칸인지
  let hJ = new Float32Array(65536 * MAXHIT * 4);    // v1.6: 만남마다 화면 → 원반 미분 [∂r/∂x, ∂r/∂y, ∂φ/∂x, ∂φ/∂y] (x 오른쪽, y 아래, 1도트 단위). 원반 도트 수만큼 늘림
  const pIdx = new Int32Array(N).fill(-1);          // 도트 → 원반 도트 차례 (폭 구할 때 이웃 찾기)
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
  const stats = { lensed: 0, disk: 0, ring: 0, shadow: 0, hits: 0, gMin: 9, gMax: 0, ms: 0, skyMs: 0, diskMs: 0, starMs: 0,
    paintY0: 0, paintY1: 0, incl: 0, samples: 0, stars: 0, bigStars: 0, secondStars: 0, edges: 0, dust: 0, rocks: 0, rocksOn: 0, breaking: 0, rockDots: 0, geoMs: 0,
    impacts: 0, tails: 0, tailDots: 0 };
  const dv = new Float64Array(3);                     // 블랙홀 방향 (카메라 좌표)

  /** 표 줄 i에서 φ 자리의 u (줄 끝을 넘으면 끝 값: 0 = 멀어짐, 0.5 = 빨려 듦) @param {number} i @param {number} phi */
  function rowU(i, phi) {
    const len = rowLen[i], off = rowOff[i];
    const j = phi / DPHI, jj = j | 0;
    if (jj >= len - 1) return rows[off + len - 1];
    const a = j - jj;
    return rows[off + jj] + (rows[off + jj + 1] - rows[off + jj]) * a;
  }

  // ---- 빛 경로 (블랙홀 자리마다 한 번): 블랙홀이 화면 가운데 고정(v1.1)이고 빛 경로는 블랙홀 방향 둘레로 대칭이라,
  // 도트마다 '휘어져 빠져나간 방향(카메라 좌표)·밉 단계·빨려 듦'은 시점을 돌려도 같다. 시점에 따라 바뀌는 것은 원반의 기울기뿐 →
  // 원반에 닿을 수 있는 도트(b ≤ lens.bDisk ≈ 1.1·R_OUT, 화면 가운데 반지름 약 125도트)만 시점마다 원반을 다시 찾는다 (v1.2: 640×360에서 끌기 속도 지키려고).
  let geoKey = '';
  // 원반에 닿을 수 있는 도트: 도트 번호, ê(3), 나눠 본 수, 광자 고리 여부. 나눠 본 칸마다 표 자리 i·a, b, 하늘 표본 자리(빨려 들면 −1)
  let nDR = 0;
  const drPix = new Int32Array(N), drE = new Float32Array(N * 3), drSub = new Uint8Array(N), drRing = new Uint8Array(N), drOff = new Int32Array(N + 1);
  let subI = new Int32Array(N), subA = new Float32Array(N), subB = new Float32Array(N), subSlot = new Int32Array(N);
  const visBase = new Float32Array(N);
  const geo = { lensed: 0, shadow: 0, ms: 0 };

  /** @param {{ x: number, y: number }} bh */
  function buildGeometry(bh) {
    const t0 = performance.now();
    {
      const px = bh.x + 0.5, py = bh.y + 0.5, ddx = px - W / 2, ddy = -(py - H / 2), rho = Math.hypot(ddx, ddy);
      if (rho < 1e-9) { dv[0] = 0; dv[1] = 0; dv[2] = 1; }
      else { const th = rho / F, s = Math.sin(th) / rho; dv[0] = ddx * s; dv[1] = ddy * s; dv[2] = Math.cos(th); }
    }
    const dx = dv[0], dy = dv[1], dz = dv[2];
    const dbPx = BK / F;                              // 한 도트 안쪽 ↔ 바깥쪽의 b 차이 (화면 가운데 근처, ×cosθ)
    let ns = 0, nsub4 = 0, lensed = 0, shadow = 0;
    nDR = 0;
    let nSub = 0;
    for (let p = 0; p < N; p++) {
      const ax = vx[p], ay = vy[p], az = vz[p];
      const c = ax * dx + ay * dy + az * dz;
      sOff[p] = ns;
      if (ns + 8 > sCap) growSamples();
      if (c <= cosCut) {                              // 휘어짐이 닿지 않는 곳: 은하수 그대로
        sX[ns] = ax; sY[ns] = ay; sZ[ns] = az; sW[ns] = 1; sL[ns] = 0; ns++;
        visBase[p] = 1;
        continue;
      }
      lensed++;
      const s2 = 1 - c * c, st = s2 > 1e-14 ? Math.sqrt(s2) : 1e-7;
      // ê: 블랙홀 방향에 수직, 이 도트 쪽
      let ex, ey, ez;
      if (s2 > 1e-14) { ex = (ax - c * dx) / st; ey = (ay - c * dy) / st; ez = (az - c * dz) / st; }
      else { ex = 1; ey = 0; ez = 0; }
      const b0 = BK * st;
      // 그림자 가장자리 둘레는 도트 안을 지름 방향으로 4번 나눠 본다 (원반 아래 상이 그림자에 바짝 붙는 곳)
      const db = dbPx * c;
      const nsub = b0 > BC - db && b0 < BC + 2.5 * db ? 4 : 1;
      if (nsub > 1) nsub4++;
      const fi0 = lensIndex(lens, b0);
      const reach = (fi0 | 0) + 1 <= iDisk || nsub > 1;   // 원반에 닿을 수 있는 도트
      if (reach) {
        if (nSub + 4 > subI.length) {
          const n2 = subI.length * 2;
          const gi = new Int32Array(n2); gi.set(subI); subI = gi;
          const gs = new Int32Array(n2); gs.set(subSlot); subSlot = gs;
          const ga = new Float32Array(n2); ga.set(subA); subA = ga;
          const gb = new Float32Array(n2); gb.set(subB); subB = gb;
        }
        drPix[nDR] = p; drE[nDR * 3] = ex; drE[nDR * 3 + 1] = ey; drE[nDR * 3 + 2] = ez; drSub[nDR] = nsub;
        drRing[nDR] = Math.abs(b0 - BC) < db * 0.5 ? 1 : 0;   // 광자 고리: 그림자 가장자리(b = 3√3 M)가 지나는 도트 한 줄
        drOff[nDR] = nSub;
      }
      let vsum = 0;
      for (let sub = 0; sub < nsub; sub++) {
        const b = nsub === 1 ? b0 : b0 + ((sub + 0.5) / nsub - 0.5) * db;
        const fi = nsub === 1 ? fi0 : lensIndex(lens, b), i = fi | 0, a = fi - i;
        const captured = a < 0.5 ? cap[i] : cap[i + 1];
        let slot = -1;
        if (captured) { if (nsub === 1) shadow++; }
        else {
          const be = beta[i] + (beta[i + 1] - beta[i]) * a;
          const cb = Math.cos(be), sb = Math.sin(be);
          const fo = (foot[i] + (foot[i + 1] - foot[i]) * a) * footScale;
          sX[ns] = cb * dx + sb * ex; sY[ns] = cb * dy + sb * ey; sZ[ns] = cb * dz + sb * ez;
          sW[ns] = 1 / nsub; sL[ns] = fo <= 1.5 ? 0 : fo <= 3 ? 1 : fo <= 6 ? 2 : fo <= 12 ? 3 : 4;
          slot = ns; ns++; vsum += 1 / nsub;
        }
        if (reach) { subI[nSub] = i; subA[nSub] = a; subB[nSub] = b; subSlot[nSub] = slot; nSub++; }
      }
      visBase[p] = vsum;
      if (reach) nDR++;
    }
    sOff[N] = ns; drOff[nDR] = nSub;
    geo.lensed = lensed; geo.shadow = shadow; geo.ms = performance.now() - t0;
    stats.samples = ns;
    geoKey = bh.x + ',' + bh.y;
  }

  /**
   * 시점이 바뀌었을 때: 원반에 닿을 수 있는 도트만 원반을 다시 찾고 → 하늘·별 → 원반
   * @param {{ x: number, y: number }} bh 블랙홀 중심(화면 도트, 도트 가운데 = +0.5)
   * @param {ReturnType<typeof import('./view.js').viewFrame>} vf 시점
   * @param {number} sec 장면 초 (원반 무늬)
   */
  function full(bh, vf, sec) {
    const t0 = performance.now();
    if (geoKey !== bh.x + ',' + bh.y) buildGeometry(bh);
    const dx = dv[0], dy = dv[1], dz = dv[2];
    const Nx = vf.N[0], Ny = vf.N[1], Nz = vf.N[2];
    const Xx = vf.X[0], Xy = vf.X[1], Xz = vf.X[2], Yx = vf.Y[0], Yy = vf.Y[1], Yz = vf.Y[2];
    const A = -(dx * Nx + dy * Ny + dz * Nz);         // n_o·N (n_o = 블랙홀에서 관측자 쪽 = −d)
    // S × n_o (S = 회전축): 빛의 각운동량의 회전축 성분 L_z = −b·(ê · (S × n_o)) 계산용
    const Sx = vf.S[0], Sy = vf.S[1], Sz = vf.S[2];
    const Mx = Sy * -dz - Sz * -dy, My = Sz * -dx - Sx * -dz, Mz = Sx * -dy - Sy * -dx;
    for (let k = 0; k < nDisk; k++) { pLay[dPix[k]] = 255; pTone[dPix[k]] = -1; }   // 지난 시점의 원반 도트 표시를 지움 (가림 선·소행성 가림이 옛 값을 읽지 않게)
    curVF = vf;
    vis.set(visBase);
    nDisk = 0;
    let hits = 0, ring = 0, gMin = 9, gMax = 0, y0 = H, y1 = 0;
    for (let q = 0; q < nDR; q++) {
      const p = drPix[q], nsub = drSub[q];
      const ex = drE[q * 3], ey = drE[q * 3 + 1], ez = drE[q * 3 + 2];
      const py = (p / W) | 0;
      const Bq = ex * Nx + ey * Ny + ez * Nz;
      let phi0 = Math.atan2(-A, Bq);
      phi0 -= Math.floor(phi0 / Math.PI) * Math.PI;   // 원반 평면을 처음 지나는 각 [0, π)
      const eM = ex * Mx + ey * My + ez * Mz;
      let nh = 0, vsum = 0;
      for (let u0i = drOff[q], e = drOff[q + 1]; u0i < e; u0i++) {
        const i = subI[u0i], a = subA[u0i], b = subB[u0i], slot = subSlot[u0i], sub = u0i - drOff[q];
        let hit = 0;
        if (i + 1 <= iDisk) {
          const pe = Math.max(phiEnd[i], phiEnd[i + 1]);
          const Lz = -b * eM;
          let kk = 0;
          for (let phi = phi0; phi < pe && nh < MAXHIT; phi += Math.PI, kk++) {
            const u0 = rowU(i, phi), u1 = rowU(i + 1, phi), u = u0 + (u1 - u0) * a;
            if (u <= 1 / R_OUT || u >= 1 / R_IN) continue;
            const r = 1 / u;
            const solid = r < DUST_R0;                // 꽉 찬 원반이면 덮고 끝, 흩어진 도트 자리면 기록하고 뒤도 계속 찾음
            const cp = Math.cos(phi), sp = Math.sin(phi);
            // 원반 위 점 P = r(cos φ·n_o + sin φ·ê)
            const Px = r * (-cp * dx + sp * ex), Py = r * (-cp * dy + sp * ey), Pz = r * (-cp * dz + sp * ez);
            const ph = Math.atan2(Px * Yx + Py * Yy + Pz * Yz, Px * Xx + Py * Xy + Pz * Xz);
            // g = 관측 진동수 / 방출 진동수 (원궤도 가스: u^t = 1/√(1−3M/r), 각속도 Ω = r^−1.5)
            const g = Math.sqrt(1 - 3 / r) / (1 - Math.pow(r, -1.5) * Lz);
            const h = nDisk * MAXHIT + nh;
            hR[h] = r; hPhi[h] = ph; hG[h] = g; hW[h] = 1 / nsub; hS[h] = sub;
            hK[h] = kk | (cp > 0 ? HK_NEAR : 0) | (solid ? 0 : HK_DUST);
            nh++; hits++;
            if (g < gMin) gMin = g; if (g > gMax) gMax = g;
            if (solid) { hit = 1; break; }            // 꽉 찬 원반은 덮으면 끝 (뒤는 가려짐)
          }
        }
        if (slot >= 0) { sW[slot] = hit ? 0 : 1 / nsub; if (!hit) vsum += 1 / nsub; }
      }
      vis[p] = vsum;
      const onRing = drRing[q] === 1;
      if (nh > 0 || onRing) {
        if (py < y0) y0 = py; if (py >= y1) y1 = py + 1;
        dPix[nDisk] = p; dCount[nDisk] = nh;
        // 고리 자리의 g: 고리에 비친 원반 빛은 안쪽(8M 둘레)에서 오므로 r = 8, 각운동량은 b = 3√3로
        dRing[nDisk] = onRing ? Math.sqrt(1 - 3 / 8) / (1 - Math.pow(8, -1.5) * (-BC * eM)) : 0;
        if (onRing) ring++;
        nDisk++;
      }
    }
    footprints();
    // 원반 기울기: 시선(블랙홀 쪽)과 원반 축 사이 각 (90° = 옆모습, 0° = 위에서 본 고리)
    const incl = Math.acos(Math.min(1, Math.abs(A))) * 180 / Math.PI;
    Object.assign(stats, { lensed: geo.lensed, disk: nDisk, ring, shadow: geo.shadow, hits, gMin, gMax, incl });
    diskY0 = y1 > y0 ? y0 : 0; diskY1 = y1 > y0 ? y1 : 0;
    stats.geoMs = performance.now() - t0;
    paintSky(vf.Mcg);
    paintDisk(sec);
    stats.ms = performance.now() - t0;
    return stats;
  }

  /**
   * v1.6: 만남마다 화면 → 원반 미분 — 가로·세로 이웃 도트에서 같은 차례(k)의 가장 가까운 만남(반지름 차 3M, 각 차 0.5 안)과의 차이
   * (양쪽 있으면 가운데 차분, 한쪽이면 그쪽). 한 방향도 못 구하면 ∂r/∂x에 NaN을 넣어 꼬리를 그리지 않는 도트로 둔다
   */
  function footprints() {
    if (nDisk * MAXHIT * 4 > hJ.length) hJ = new Float32Array(nDisk * MAXHIT * 4 * 1.25);
    for (let k = 0; k < nDisk; k++) pIdx[dPix[k]] = k;
    for (let k = 0; k < nDisk; k++) {
      const p = dPix[k], py = (p / W) | 0, px = p - py * W, n = dCount[k];
      for (let j = 0; j < n; j++) {
        const h = k * MAXHIT + j, kk = hK[h] & 15, r = hR[h], ph = hPhi[h], o4 = h * 4;
        let ok = 2;
        for (let ax = 0; ax < 2; ax++) {
          let sr = 0, sp = 0, ns = 0;
          for (let sd = -1; sd <= 1; sd += 2) {
            const qx = px + (ax === 0 ? sd : 0), qy = py + (ax === 1 ? sd : 0);
            if (qx < 0 || qx >= W || qy < 0 || qy >= H) continue;
            const q = pIdx[qy * W + qx];
            if (q < 0) continue;
            let mr = 3, bd = 0, md = 0;
            for (let m = 0, nq = dCount[q]; m < nq; m++) {
              const g = q * MAXHIT + m;
              if ((hK[g] & 15) !== kk) continue;
              const dr = hR[g] - r, adr = dr < 0 ? -dr : dr;
              if (adr >= mr) continue;
              let dp = hPhi[g] - ph; dp -= TAU2 * Math.round(dp / TAU2);
              if (dp < 0.5 && dp > -0.5) { mr = adr; bd = dr; md = dp; }
            }
            if (mr < 3) { sr += sd * bd; sp += sd * md; ns++; }
          }
          if (ns > 0) { hJ[o4 + ax] = sr / ns; hJ[o4 + 2 + ax] = sp / ns; }
          else { ok--; hJ[o4 + ax] = 0; hJ[o4 + 2 + ax] = 0; }
        }
        if (ok < 2) hJ[o4] = NaN;
      }
    }
    for (let k = 0; k < nDisk; k++) pIdx[dPix[k]] = -1;
  }

  /**
   * v1.6: 만남 h 자리(원반 위 r, φ)에 조석 꼬리가 지나가면 그 밝기 단계(가장 밝은 것), 없으면 −9.
   * 실 위 자리 q를 반지름에서 풀고(q = (r/f − rc)/(wr·g)), 그 q의 각과의 차이 d를 화면으로 되돌려 실(접선 (1, dφ/dr))까지의 거리를 잰다.
   * q가 실 끝을 넘으면 끝점까지의 거리. 0.6도트 안이면 지나감
   * @param {number} h @param {number} nT
   */
  function tailTone(h, nT) {
    const o4 = h * 4, rx = hJ[o4], ry = hJ[o4 + 1], fx = hJ[o4 + 2], fy = hJ[o4 + 3];
    const det = rx * fy - ry * fx;
    if (!(det > 1e-9 || det < -1e-9)) return -9;      // NaN(이웃 없음)·납작한 자리
    const r = hR[h], ph = hPhi[h], fr = (rx < 0 ? -rx : rx) + (ry < 0 ? -ry : ry), idet = 1 / det;
    let best = -9;
    for (let j = 0; j < nT; j++) {
      const b = j * TAIL_STRIDE;
      if (r < TAIL_BUF[b] - fr || r > TAIL_BUF[b + 1] + fr) continue;
      const f = TAIL_BUF[b + 2], wg = TAIL_BUF[b + 4], wh = TAIL_BUF[b + 8], G = TAIL_BUF[b + 7], k0g = TAIL_BUF[b + 6], rc = TAIL_BUF[b + 3];
      const q0 = (r / f - rc) / wg, q = q0 < -1 ? -1 : q0 > 1 ? 1 : q0;
      const rho = TAIL_BUF[b + 9] + q * wh, irs = 1 / (rho * Math.sqrt(rho));
      let d = TAIL_BUF[b + 5] + q * k0g + OM15 * (irs - TAIL_BUF[b + 11]) * G - ph;   // 실의 각 − 이 자리 각
      d -= TAU2 * Math.round(d / TAU2);
      let dist2;
      if (q0 !== q) {                                 // 실 끝 너머: 끝점 (r_e, φ_e)까지
        const dr = (rc + q * wg) * f - r;
        const sx = (fy * dr - ry * d) * idet, sy = (rx * d - fx * dr) * idet;
        dist2 = sx * sx + sy * sy;
      } else {
        const slope = (k0g - (1.5 * OM15 * irs * wh * G) / rho) / (wg * f);   // 실을 따라 dφ/dr
        const ox = -ry * d * idet, oy = rx * d * idet;                         // (0, d)의 화면 변위
        const tx = (fy - ry * slope) * idet, ty = (rx * slope - fx) * idet;    // (1, slope)의 화면 방향
        const cr = ox * ty - oy * tx, tt = tx * tx + ty * ty;
        dist2 = tt > 1e-18 ? (cr * cr) / tt : ox * ox + oy * oy;
      }
      if (dist2 > 0.36) continue;
      const aq = q < 0 ? -q : q, t = TAIL_BUF[b + 10] - TAPER * aq * aq * aq;
      if (t > best) best = t;
    }
    return best >= TMIN ? best : -9;
  }

  /** 하늘 + 별 도트를 다시 칠함 (빛 경로는 그대로, 하늘이 돌았을 때) → base·out @param {Float64Array} M 카메라 → 은하 행렬 */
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
    const t1 = performance.now();
    flatBase.fill(0);
    const s = drawStars(sky.star, inv, M, dv, base, flatBase, vis);
    stats.stars = s.shown; stats.bigStars = s.big; stats.secondStars = s.second;
    out.set(base); flat.set(flatBase);
    stats.starMs = performance.now() - t1;
    stats.skyMs = performance.now() - t0;
  }

  /** 하늘이 한 걸음 돌았을 때: 하늘·별 + 원반 @param {Float64Array} M @param {number} sec */
  function resky(M, sec) { paintSky(M); paintDisk(sec); return stats; }

  /** @type {ReturnType<typeof import('./view.js').viewFrame> | null} */
  let curVF = null;                                   // 지금 시점 (소행성 자리 계산용)
  let diskY0 = 0, diskY1 = 0;                         // 원반 도트가 있는 줄 (paintDisk가 소행성 줄과 합쳐 stats.paintY0·Y1로)
  let rockPix = new Int32Array(4096), nRock = 0;      // 지난번에 칠한 소행성 도트 (다음에 바탕으로 되돌림)
  // 원반 도트마다 고른 단계·층 (가림 선 찾기용): 층 0 = 가까운 면(k 0, 관측자 쪽 반), 1 = 먼 면(k 0), 2 = 다른 상·광자 고리, 255 = 바탕
  // pDust 1 = 흩어진 도트(가림 선을 만들지 않음: 낱 도트마다 테두리가 생기면 잡음처럼 보여서)
  const pTone = new Int8Array(N).fill(-1), pLay = new Uint8Array(N).fill(255), pR = new Float32Array(N), pDust = new Uint8Array(N);

  /**
   * 원반 도트만 다시 칠함 (무늬가 돌았을 때). 바뀌는 줄은 stats.paintY0 … paintY1.
   * 나눠 본 칸마다 앞에서부터 처음 '있는' 만남을 고른다(꽉 찬 원반은 늘 있음, 흩어진 도트 자리는 이 순간 도트가 있을 때만).
   * 도트마다: 처음 만난 면(k 0)이 반 넘게 덮으면 그 단계, 아니면 광자 고리, 아니면 다른 상(아래 상 등), 아니면 바탕(하늘·그림자).
   * 그다음 가까운 면이 뒤의 것(먼 면·아래 상)을 가리는 경계에서, 뒤쪽 도트 한 줄을 2단계 어둡게 (가림 선 = 앞뒤가 읽히는 도트 그림의 입체 표현)
   * @param {number} sec
   */
  function paintDisk(sec) {
    const t0 = performance.now();
    let ry0 = H, ry1 = 0;
    for (let i = 0; i < nRock; i++) {                 // 지난번 소행성 도트 → 바탕(하늘·별)
      const pp = rockPix[i], p3 = pp * 3;
      out[p3] = base[p3]; out[p3 + 1] = base[p3 + 1]; out[p3 + 2] = base[p3 + 2]; flat[pp] = flatBase[pp];
      const py = (pp / W) | 0; if (py < ry0) ry0 = py; if (py >= ry1) ry1 = py + 1;
    }
    nRock = 0;
    let dust = 0, tailDots = 0;
    const nT = tailsAt(sec);
    for (let k = 0; k < nDisk; k++) {
      const pp = dPix[k], n = dCount[k];
      let q0 = 0, w0 = 0, qa = 0, wa = 0, near = 0, r0 = 0, wd = 0, done = 0;
      for (let j = 0; j < n; j++) {
        const h = k * MAXHIT + j, sb = 1 << hS[h];
        if (done & sb) continue;                      // 이 칸은 이미 앞의 것이 덮음
        const fl = hK[h];
        const lift = fl & HK_DUST ? dustAt(disk, hR[h], hPhi[h], sec) : 0;
        const tl = nT > 0 ? tailTone(h, nT) : -9;   // 조석 꼬리 (흩어진 도트 빈자리에도 있음)
        if (lift < 0 && tl < 0) continue;             // 흩어진 도트 자리인데 지금은 비었음 → 뒤의 것
        done |= sb;
        const w = hW[h], kk = fl & 15;
        let q = lift < 0 ? 0 : Math.min(DISK_RAMP.length - 1, diskTone(disk, hR[h], hPhi[h], hG[h], sec, kk) + lift);
        if (tl >= 0) {                                // 꼬리: 제 밝기와 "그 자리 원반 + (꼬리 밝기 − min)×1.2" 중 밝은 쪽 — 밝은 원반 위에서도 보이다 식으면 묻힘
          q = Math.min(DISK_RAMP.length - 1, Math.max(tl, q + 1.2 * (tl - TMIN)));
          tailDots++;
        }
        if (kk === 0) { q0 += q * w; w0 += w; near += fl & HK_NEAR ? w : 0; r0 += hR[h] * w; }
        if (fl & HK_DUST) wd += w;
        qa += q * w; wa += w;
      }
      pDust[pp] = wd >= 0.5 ? 1 : 0;
      if (wd >= 0.5) dust++;
      let q = -1, lay = 255;
      if (w0 >= 0.5) { q = q0 / w0; lay = near * 2 >= w0 ? 0 : 1; pR[pp] = r0 / w0; }
      else if (dRing[k] > 0) { q = Math.max(0, Math.min(DISK_RAMP.length - 1, (DOPPLER * Math.log2(dRing[k]) + TONE.c) * TONE.k + RING_LIFT)); lay = 2; }
      else if (wa >= 0.5) { q = qa / wa; lay = 2; }
      pLay[pp] = lay;
      if (q < 0) { pTone[pp] = -1; continue; }
      const py = (pp / W) | 0;
      pTone[pp] = toneIndex(q, pp - py * W, py);
    }
    let edges = 0;
    for (let k = 0; k < nDisk; k++) {
      const pp = dPix[k], p3 = pp * 3;
      let t = pTone[pp];
      if (t < 0) { out[p3] = base[p3]; out[p3 + 1] = base[p3 + 1]; out[p3 + 2] = base[p3 + 2]; flat[pp] = flatBase[pp]; continue; }
      const lay = pLay[pp];
      if (lay > 0) {
        // 위·아래·옆 이웃 중 가까운 면이 있고, 그것이 다른 상이거나(층 2) 같은 k 0이라도 반지름이 2M 넘게 차이 나면(겹쳐 가림) → 가림 선
        const py = (pp / W) | 0, px = pp - py * W;
        const nb = (/** @type {number} */ q) => pLay[q] === 0 && pDust[q] === 0 && (lay === 2 || Math.abs(pR[q] - pR[pp]) > 2);
        if ((py > 0 && nb(pp - W)) || (py < H - 1 && nb(pp + W)) || (px > 0 && nb(pp - 1)) || (px < W - 1 && nb(pp + 1))) { t = Math.max(0, t - 2); edges++; }
      }
      const c = RAMP_F[t];
      out[p3] = c[0]; out[p3 + 1] = c[1]; out[p3 + 2] = c[2]; flat[pp] = 1;
    }
    stats.edges = edges; stats.dust = dust; stats.tails = nT; stats.tailDots = tailDots;
    const rr = paintRocks(sec);
    if (rr[1] > rr[0]) { if (rr[0] < ry0) ry0 = rr[0]; if (rr[1] > ry1) ry1 = rr[1]; }
    let y0 = diskY1 > diskY0 ? diskY0 : H, y1 = diskY1 > diskY0 ? diskY1 : 0;
    if (ry1 > ry0) { if (ry0 < y0) y0 = ry0; if (ry1 > y1) y1 = ry1; }
    stats.paintY0 = y1 > y0 ? y0 : 0; stats.paintY1 = y1 > y0 ? y1 : 0;
    stats.diskMs = performance.now() - t0;
  }

  /**
   * 소행성·조각을 out에 덧칠 (먼 것부터). 가림: 블랙홀보다 앞이면 카메라 → 돌 사이에 원반이 있을 때(occ)만 원반 도트에 가려짐,
   * 블랙홀보다 뒤면 그림자에 가려지고, 가까운 면(층 0) 원반이나 occ일 때 원반 도트에 가려짐. 칠한 줄 범위를 돌려줌
   * @param {number} sec @returns {[number, number]}
   */
  function paintRocks(sec) {
    if (!curVF) return [0, 0];
    const S = rockSprites(sec, curVF);
    stats.rocks = S.flying; stats.rocksOn = S.onScreen; stats.breaking = S.breaking; stats.impacts = S.hits;
    let y0 = H, y1 = 0;
    const hidden = (/** @type {number} */ p, /** @type {boolean} */ behind, /** @type {boolean} */ occ) => {
      const isDisk = pTone[p] >= 0;
      if (!behind) return isDisk && occ;
      if (isDisk) return pLay[p] === 0 || occ;
      return vis[p] < 0.5;                            // 그림자
    };
    const put = (/** @type {number} */ p, /** @type {number[]} */ c) => {
      const p3 = p * 3;
      out[p3] = c[0]; out[p3 + 1] = c[1]; out[p3 + 2] = c[2]; flat[p] = 1;
      if (nRock >= rockPix.length) { const g = new Int32Array(rockPix.length * 2); g.set(rockPix); rockPix = g; }
      rockPix[nRock++] = p;
      const py = (p / W) | 0; if (py < y0) y0 = py; if (py >= y1) y1 = py + 1;
    };
    // 원반 빛 단계 t가 −0.3 이상이면 원반 주황 단계, 아니면 별빛 회색 g(0 … 4)
    const colorOf = (/** @type {number} */ t, /** @type {number} */ g, /** @type {number} */ x, /** @type {number} */ y) =>
      t >= -0.3 ? RAMP_F[toneIndex(Math.min(NT - 1, Math.max(0, t)), x, y)] : GREY_F[g < 0 ? 0 : g > 4 ? 4 : g];
    const CR = ROCK.crater;
    for (const s of S.list) {
      if (s.kind === 2) {                             // 번쩍임: 가운데 tone에서 바깥으로 3단계 어두워지는 원 (주황 단계 0.8 이상만, 가장자리 들쭉날쭉)
        const R = Math.max(0.8, s.rad);
        const x0 = Math.max(0, Math.floor(s.x - R)), x1 = Math.min(W - 1, Math.ceil(s.x + R));
        const yA = Math.max(0, Math.floor(s.y - R)), yB = Math.min(H - 1, Math.ceil(s.y + R));
        for (let py = yA; py <= yB; py++) for (let px = x0; px <= x1; px++) {
          const ox = (px + 0.5 - s.x) / R, oy = (py + 0.5 - s.y) / R, rr = ox * ox + oy * oy;
          if (rr > 1) continue;
          const t = s.tone - 3 * rr;
          if (t < 0.8) continue;                      // 식은 바깥은 안 그림 (어두운 원판이 남지 않게)
          if (rr > 0.55 && hash(px * 7919 + py * 104729, s.seed) < 0.45) continue;   // 가장자리는 들쭉날쭉
          const p = py * W + px;
          if (hidden(p, s.behind, s.occ)) continue;
          put(p, RAMP_F[toneIndex(Math.min(NT - 1, Math.max(0, t)), px, py)]);
        }
        continue;
      }
      if (s.kind === 1 || s.rad < 0.75) {             // 조각·부스러기·불티·아주 작은(먼) 소행성: 1도트
        let t = s.tone, g = 2;
        if (s.kind === 0) {                           // 작은 소행성: 보이는 면 중 빛 받는 몫(위상)으로
          const cosA = -s.lz;                         // 소행성 → 블랙홀 방향과 소행성 → 카메라 방향(≈ −z) 사이
          t = rockTone(Math.max(0.05, (1 + cosA) / 2), s.r);
        } else if (t < 0) {                           // 식은 도트: g ≥ 0이면 별빛 회색 g단계(불티·날아오는 돌 꼬리), 아니면 안 그림
          if (s.g < 0) continue;
          g = s.g; t = -1;
        }
        const px = Math.floor(s.x), py = Math.floor(s.y);
        if (px < 0 || px >= W || py < 0 || py >= H) continue;
        const p = py * W + px;
        if (hidden(p, s.behind, s.occ)) continue;
        put(p, colorOf(t, g, px, py));
        continue;
      }
      const R = s.rad;
      const x0 = Math.max(0, Math.floor(s.x - R * 1.3 - 1)), x1 = Math.min(W - 1, Math.ceil(s.x + R * 1.3 + 1));
      const yA = Math.max(0, Math.floor(s.y - R * 1.3 - 1)), yB = Math.min(H - 1, Math.ceil(s.y + R * 1.3 + 1));
      if (x0 > x1 || yA > yB) continue;
      const cr = Math.cos(s.rot), sr = Math.sin(s.rot), ct = Math.cos(s.a1), st = Math.sin(s.a1);
      const ca1 = ct, sa1 = st, ca2 = Math.cos(s.a2), sa2 = Math.sin(s.a2);
      const craters = R >= 3;                         // 반지름 3도트 이상만 크레이터
      const am1 = s.am1, am2 = s.am2, cut1 = s.c1c < 2, cut2 = s.c2c < 2;   // 윤곽 울퉁불퉁 정도, 깨진 면(조각)
      const k1c = Math.cos(s.c1a), k1s = Math.sin(s.c1a), k2c = Math.cos(s.c2a), k2s = Math.sin(s.c2a), hot = s.hot;
      const lxy = 1 / (Math.hypot(s.lx, s.ly) || 1);  // 화면에서 블랙홀 쪽 방향 정규화
      for (let py = yA; py <= yB; py++) for (let px = x0; px <= x1; px++) {
        const ox = (px + 0.5 - s.x) / R, oy = -(py + 0.5 - s.y) / R, rr = ox * ox + oy * oy;
        if (rr > 1.59) continue;                      // 울퉁불퉁해도 반지름 1.26배를 넘지 않음
        // 울퉁불퉁한 돌 윤곽 ρ(θ) = 1 + am1 sin(2θ' + a1) + am2 sin(3θ' + a2), θ' = θ − rot (돌면서 바뀜) — 삼각함수 없이 배각 공식으로
        // (통째 돌 0.16·0.1, 조각·부딪치는 돌은 더 모나게 0.24·0.15)
        const il = rr > 1e-12 ? 1 / Math.sqrt(rr) : 0, cx = ox * il, cy = oy * il;
        const c1 = cx * cr + cy * sr, s1 = cy * cr - cx * sr;
        const rho = 1 + am1 * (2 * s1 * c1 * ca1 + (c1 * c1 - s1 * s1) * sa1) + am2 * ((3 * s1 - 4 * s1 * s1 * s1) * ca2 + (4 * c1 * c1 * c1 - 3 * c1) * sa2);
        const d2 = rr / (rho * rho);
        if (d2 > 1) continue;
        // 깨진 면: 몸 좌표(돌과 같이 돎)의 평면 e·(x, y) > c 쪽을 잘라 냄, 자른 자리 0.2 안은 새로 드러난 면(밝게, 막 깨졌을 땐 달아오름)
        let fresh = false;
        if (cut1) {
          const bx = ox * cr + oy * sr, by = oy * cr - ox * sr;
          const e1 = bx * k1c + by * k1s;
          if (e1 > s.c1c) continue;
          if (s.c1c - e1 < 0.2) fresh = true;
          if (cut2) { const e2 = bx * k2c + by * k2s; if (e2 > s.c2c) continue; if (s.c2c - e2 < 0.2) fresh = true; }
        }
        const p = py * W + px;
        if (hidden(p, s.behind, s.occ)) continue;
        const nx = ox / rho, ny = oy / rho, nz = -Math.sqrt(Math.max(0, 1 - d2));        // 카메라를 향한 면의 법선
        let t = rockTone(nx * s.lx + ny * s.ly + nz * s.lz, s.r);
        if (d2 > 0.6 && (nx * s.lx + ny * s.ly) * lxy > 0.35) t += 1.3;   // 블랙홀(원반) 쪽 가장자리에 도는 빛 (연출)
        // 별빛 회색: 0.5 + 0.5·(n·별빛), 가장자리 한 단계 어둡게
        const sl = nx * STARLIGHT[0] + ny * STARLIGHT[1] + nz * STARLIGHT[2];
        let g = Math.floor((0.5 + 0.5 * sl) * 4.99) - (d2 > 0.8 ? 1 : 0);
        if (fresh) { g++; t += 0.4 + 2.4 * hot; }
        else if (hot > 0) t += 0.6 * hot;
        if (craters && !fresh) {                                // 돌과 같이 도는 표면 좌표의 잡음이 낮은 곳 = 크레이터(한 단계 어둡게)
          const ax = nx * cr + nz * sr, az = -nx * sr + nz * cr;
          const by = ny * ct - az * st, bz = ny * st + az * ct;
          const nv = noise3(ax * CR.k + 11, by * CR.k + 7, bz * CR.k + s.seed * 3.1, 909);
          if (nv < CR.lo) { g--; t -= 0.9; } else if (nv < CR.lo + CR.rim && sl > 0.15) { g++; t += 0.5; }
        }
        put(p, colorOf(t, g, px, py));
      }
    }
    stats.rockDots = nRock;
    return [y0, y1];
  }

  return { out, flat, full, resky, paintDisk, stats, geo, diskPixels: () => nDisk };
}
