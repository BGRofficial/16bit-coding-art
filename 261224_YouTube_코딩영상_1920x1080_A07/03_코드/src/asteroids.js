// @ts-check
// 소행성 — v1.5(사용자 "화면 밖에서 강착원반으로 공전해서 소행성이 들어가면서 원근법을 살리는 형태의 소행성있는 모션을 제작해봐"),
// v1.4("소행성이 원근감있게 합쳐지는 애니메이션")에서 궤도를 바꿈.
// 돌덩이는 카메라 옆·뒤(화면 밖, 블랙홀에서 95–125M)에서 출발해 원반과 같은 방향으로 공전하며 안쪽으로 떨어진다. 카메라(블랙홀에서 80M)
// 곁을 지나 화면 가장자리로 크게 들어오고, 블랙홀 쪽으로 멀어지며 작아지다가 원반 둘레를 돌아 원반 바깥(16.5–19.5M)에 닿을 즈음 부서진다.
// 떨어진 조각 도트는 원반을 따라 돌다 사그라든다(원반에 합쳐짐).
// 원근: 실제 3차원 자리를 카메라로 비춘다 — 크기 ∝ 1/거리, 블랙홀보다 뒤면 원반·그림자에 가려지고 블랙홀 둘레로 밀려 보인다
// (약한 중력 렌즈 식: 아인슈타인 각 θE² = 4M·d_ls/(D·D_s)). 원반 앞·뒤 가림은 카메라 → 돌 사이에 원반(23M 안)이 있는지로 가린다.
// 빛: 원반 쪽 면은 원반 빛(주황 단계, 원반에 가까울수록 밝음), 나머지는 별빛을 받은 따뜻한 회색 5단계 + 크레이터.
// 루프: 자리(슬롯)마다 주기 P(240초를 나누어떨어지게)로 되풀이, 주기마다 다른 궤도(번호 = 주기 차례 mod 240/P) → 0초와 240초가 같다.
import { T, W, H, TAU, SPIN, hash, clamp } from './period.js';
import { D, F, R_IN, R_OUT } from './lens.js';
import { viewFrame, VIEW0 } from './view.js';

export const ROCK = {
  // 자리마다 주기(초)와 시작 어긋남(초). 주기는 240의 약수
  slots: [{ P: 60, off: 0 }, { P: 80, off: 23 }, { P: 48, off: 9 }, { P: 120, off: 61 }, { P: 60, off: 41 }, { P: 40, off: 17 }],
  fly: 0.78,                 // 주기 가운데 날아오는 몫 (나머지는 조각이 사그라들고 빈 시간)
  // 시작 반지름, 합쳐지는 반지름, 시작 각(기본 시점 카메라 방위에서 뺀 값, 라디안: 카메라 왼쪽 뒤), 시작 높이(±), 반지름(M)
  r0: [95, 125], r1: [16.5, 19.5], dphi: [-1.5, -0.3], z0: [1, 12], size: [0.8, 1.6],
  fall: 1.7,                 // r(u) = r1 + (r0 − r1)·(1 − u)^fall: 처음엔 빨리 떨어지고 원반 가까이에선 원궤도에 내려앉음
  spinUp: 0.6,               // 각속도 = 케플러 Ω(r)·(r/r1)^spinUp: 바깥에서도 눈에 띄게 공전, 원반에 닿을 땐 원반과 같은 빠르기
  minDist: 8,                // 카메라와 가장 가까운 거리(M) 하한 — 이보다 가까이 오는 궤도는 다시 뽑음
  breakAt: 0.8,              // 날아오는 시간의 이 몫부터 부서지며 작아짐
  // 조각 수, 조각이 원반을 따라 돌다 사그라드는 시간(초). 마지막 조각이 사라질 때까지가 가장 짧은 주기(40초) 안에 끝나야 이음매가 없음
  // (몸통은 0.78P에 끝, 40·(1−0.78) = 8.8초 > 6초)
  frags: 22, fragLife: 6,
  maxPx: 48,                 // 화면 반지름 상한(도트) — 카메라 곁을 지날 때 (화면 높이 360의 약 1/4 지름)
  // 밝기 = (람베르트 + amb) × (ref/r)² → 단계 = (log₂ 밝기 + c)·k (원반 빛, 연출). amb: 원반 전체가 넓은 빛이라 그늘진 면에도 도는 빛 — 원반에 가까워질수록 붉게 달아오름
  light: { ref: 20, c: 3.2, k: 1.0, amb: 0.22 },
  crater: { k: 4.2, lo: 0.38, rim: 0.05 },   // 크레이터: 돌 표면(돌면서 같이 돎) 3차원 잡음이 lo보다 낮은 곳을 한 단계 어둡게, 그 둘레(lo … lo+rim) 별빛 쪽은 한 단계 밝게
};
// 원반 빛이 약한 면: 별빛만 받는 따뜻한 회색 5단계 (모두 하늘 팔레트에 있는 색)
export const ROCK_GREY = [0x181820, 0x282828, 0x383038, 0x504848, 0x706860];
// 별빛 방향 (카메라 좌표, 왼쪽 위 앞): 회색 면의 명암
const SL = (() => { const v = [-0.45, 0.65, -0.6], l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); })();
export const STARLIGHT = SL;

const OMEGA0 = (SPIN.turnsInner * TAU) / T;   // 안쪽 고리(R_IN) 각속도(라디안/초) — 원반과 같은 케플러 빠르기
/** @param {number} r */
const omega = (r) => OMEGA0 * Math.pow(R_IN / r, 1.5);
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

// 기본 시점에서 카메라가 원반 위 어느 방위에 있는가 (궤도 시작 각의 기준 — 시점을 끌어도 궤도는 세계에 고정)
const VF0 = viewFrame(VIEW0, 0);
const PHI_CAM = Math.atan2(-D * VF0.Y[2], -D * VF0.X[2]);

/** @typedef {{ r0: number, r1: number, z0: number, phi0: number, size: number, spin: number, a1: number, a2: number, seed: number }} Orbit */
/** @type {Map<number, Orbit>} */
const orbitCache = new Map();

/**
 * 자리 i의 이번 주기 궤도 (주기마다 다름). 기본 시점에서 출발 자리가 화면 밖이고 카메라에 너무 가까이 오지 않는 것을 고름(최대 12번 다시 뽑음)
 * @param {number} i @param {number} k 주기 차례 (0 … 240/P − 1) @param {number} Lf 날아오는 시간(초)
 */
function orbitOf(i, k, Lf) {
  const key = i * 1000 + k;
  const c = orbitCache.get(key);
  if (c) return c;
  const P = new Float64Array(3);
  /** @type {Orbit | null} */
  let o = null;
  for (let tr = 0; tr < 12; tr++) {
    const h = (/** @type {number} */ j) => hash(i * 977 + k * 131 + tr * 50021 + j * 7919, 4242);
    const z = lerp(ROCK.z0[0], ROCK.z0[1], h(3)) * (h(4) < 0.5 ? -1 : 1);
    o = { r0: lerp(ROCK.r0[0], ROCK.r0[1], h(1)), r1: lerp(ROCK.r1[0], ROCK.r1[1], h(2)), z0: z,
      phi0: PHI_CAM + lerp(ROCK.dphi[0], ROCK.dphi[1], h(5)),
      size: lerp(ROCK.size[0], ROCK.size[1], h(6)), spin: (h(7) - 0.5) * 2.4, a1: h(8) * TAU, a2: h(9) * TAU, seed: i * 31 + k };
    // 출발 자리: 기본 시점 화면 밖(돌 크기까지)
    const s0 = stateAt(o, 0, Lf), p0 = project(toCam(s0.r, s0.phi, s0.z, VF0, P));
    const r0px = Math.min(ROCK.maxPx, (o.size * F) / p0.dist) * 1.3 + 2;
    const off = p0.x + r0px < 0 || p0.x - r0px > W || p0.y + r0px < 0 || p0.y - r0px > H;
    // 카메라와 가장 가까운 거리
    let dmin = 1e9;
    for (let j = 0; j <= 40; j++) {
      const st = stateAt(o, j / 40, Lf);
      dmin = Math.min(dmin, project(toCam(st.r, st.phi, st.z, VF0, P)).dist);
    }
    if (off && dmin >= ROCK.minDist) break;
  }
  orbitCache.set(key, /** @type {Orbit} */ (o));
  return /** @type {Orbit} */ (o);
}

/** 반지름 r(u) @param {Orbit} o @param {number} u */
const radiusAt = (o, u) => o.r1 + (o.r0 - o.r1) * Math.pow(Math.max(0, 1 - u), ROCK.fall);

/** u(0 … 1)에서 반지름·각·높이 @param {Orbit} o @param {number} u @param {number} Lf 날아오는 시간(초) */
function stateAt(o, u, Lf) {
  // 각 = φ₀ + ∫ Ω(r)·(r/r1)^spinUp dt (가운데 값 24걸음)
  let phi = o.phi0;
  const n = 24, du = u / n;
  for (let j = 0; j < n; j++) {
    const rm = radiusAt(o, (j + 0.5) * du);
    phi += omega(rm) * Math.pow(rm / o.r1, ROCK.spinUp) * du * Lf;
  }
  return { r: radiusAt(o, u), phi, z: o.z0 * (1 - u) * (1 - u) };
}

/**
 * 원반 좌표 (r, φ, z) → 블랙홀 기준 카메라 좌표 @param {number} r @param {number} phi @param {number} z
 * @param {{ X: number[], Y: number[], N: number[] }} vf @param {Float64Array} o
 */
function toCam(r, phi, z, vf, o) {
  const c = Math.cos(phi) * r, s = Math.sin(phi) * r;
  o[0] = c * vf.X[0] + s * vf.Y[0] + z * vf.N[0];
  o[1] = c * vf.X[1] + s * vf.Y[1] + z * vf.N[1];
  o[2] = c * vf.X[2] + s * vf.Y[2] + z * vf.N[2];
  return o;
}

/**
 * 블랙홀 기준 카메라 좌표 → 화면 (등거리 투영 + 블랙홀 뒤면 약한 렌즈로 바깥쪽으로 밀림). 카메라 뒤(qz < 0)는 90° 넘게 → 화면 밖
 * @param {Float64Array} P
 */
function project(P) {
  const qx = P[0], qy = P[1], qz = D + P[2];              // 카메라가 원점, 블랙홀은 (0, 0, D)
  const dist = Math.hypot(qx, qy, qz), s = Math.hypot(qx, qy) || 1e-9;
  let th = Math.acos(clamp(qz / dist, -1, 1));
  const behind = P[2] > 0;
  if (behind) {                                           // 렌즈 식 β = θ − θE²/θ 의 바깥 상 θ = (β + √(β² + 4θE²))/2
    const te2 = (4 * P[2]) / (D * qz);
    th = (th + Math.sqrt(th * th + 4 * te2)) / 2;
  }
  return { x: W / 2 + (qx / s) * th * F, y: H / 2 - (qy / s) * th * F, dist, behind };
}

/**
 * 카메라 → 돌 사이에서 원반(23M 안)을 지나는가 — 그렇다면 원반 도트가 돌을 가린다
 * @param {Float64Array} P 블랙홀 기준 카메라 좌표 @param {number} z 돌의 원반 면 높이 @param {{ N: number[] }} vf
 */
function diskBetween(P, z, vf) {
  const hc = -D * vf.N[2];                                // 카메라의 원반 면 높이
  if (Math.abs(z) < 0.3 || z * hc >= 0) return false;     // 같은 쪽(또는 면 위)이면 원반이 사이에 없음
  const s = hc / (hc - z);                                // 카메라 → 돌 선분이 면을 지나는 몫 (0 … 1)
  const cx = s * P[0], cy = s * P[1], cz = s * (D + P[2]) - D;   // 지나는 점 (블랙홀 기준)
  return Math.hypot(cx, cy, cz) < R_OUT;
}

/**
 * 원반 빛 단계 (블랙홀 쪽을 향한 정도 lam, 블랙홀까지 거리 r)
 * @param {number} lam @param {number} r
 */
export function rockTone(lam, r) {
  const L = ROCK.light;
  lam = Math.max(0, lam) + L.amb;
  const I = lam * (L.ref / r) * (L.ref / r);
  return (Math.log2(I) + L.c) * L.k;
}

/**
 * 지금(sec) 그릴 소행성·조각·부스러기 목록, 먼 것부터
 * @param {number} sec @param {{ X: number[], Y: number[], N: number[] }} vf
 */
export function rockSprites(sec, vf) {
  /** @type {{ kind: 0 | 1, x: number, y: number, rad: number, dist: number, behind: boolean, occ: boolean, z: number, r: number,
   *           lx: number, ly: number, lz: number, rot: number, a1: number, a2: number, tone: number, seed: number }[]} */
  const out = [];
  const P = new Float64Array(3);
  let flying = 0, breaking = 0, onScreen = 0;
  for (let i = 0; i < ROCK.slots.length; i++) {
    const sl = ROCK.slots[i], nCyc = Math.round(T / sl.P);
    const tt = (((sec + sl.off) % T) + T) % T;
    const k = Math.floor(tt / sl.P) % nCyc, tc = tt - Math.floor(tt / sl.P) * sl.P;   // 이번 주기 차례, 주기 안 시각
    const Lf = sl.P * ROCK.fly;
    const o = orbitOf(i, k, Lf);
    // 몸통
    if (tc < Lf) {
      const u = tc / Lf;
      const st = stateAt(o, u, Lf);
      toCam(st.r, st.phi, st.z, vf, P);
      const pr = project(P);
      // 나타날 때 1.5초 동안 커짐(기본 시점에선 화면 밖이라 안 보임, 끌어 돌린 시점용), 부서질 때 작아짐
      const grow = clamp(tc / 1.5), shrink = u > ROCK.breakAt ? Math.pow(1 - (u - ROCK.breakAt) / (1 - ROCK.breakAt), 0.8) : 1;
      const rad = Math.min(ROCK.maxPx, (o.size * F) / pr.dist) * grow * shrink;
      const inv = 1 / Math.hypot(P[0], P[1], P[2]);
      out.push({ kind: 0, x: pr.x, y: pr.y, rad, dist: pr.dist, behind: pr.behind, occ: diskBetween(P, st.z, vf), z: st.z, r: st.r,
        lx: -P[0] * inv, ly: -P[1] * inv, lz: -P[2] * inv, rot: o.spin * tc, a1: o.a1, a2: o.a2, tone: 0, seed: o.seed });
      flying++;
      if (pr.x + rad > 0 && pr.x - rad < W && pr.y + rad > 0 && pr.y - rad < H) onScreen++;
      if (u > ROCK.breakAt) breaking++;
      // 부서지기 직전부터 떨어져 나가는 부스러기 (지나온 자리에 1도트씩)
      if (u > 0.55) {
        const nTr = u > ROCK.breakAt ? 3 : 2;
        for (let j = 1; j <= nTr; j++) {
          const uj = u - j * 0.012;
          if (uj <= 0) break;
          const sj = stateAt(o, uj, Lf);
          toCam(sj.r, sj.phi + (hash(o.seed * 17 + j, 9) - 0.5) * 0.02, sj.z, vf, P);
          const pj = project(P);
          out.push({ kind: 1, x: pj.x, y: pj.y, rad: 0, dist: pj.dist, behind: pj.behind, occ: diskBetween(P, sj.z, vf), z: sj.z, r: sj.r,
            lx: 0, ly: 0, lz: 0, rot: 0, a1: 0, a2: 0, tone: rockTone(0.7, sj.r) - 0.6 * j, seed: 0 });
        }
      }
    }
    // 조각: 부서지는 동안 하나씩 떨어져 나와 원반 면을 따라 돌다 사그라듦
    for (let j = 0; j < ROCK.frags; j++) {
      const uj = ROCK.breakAt + (1 - ROCK.breakAt) * ((j + 0.5) / ROCK.frags);
      const tRel = uj * Lf, age = tc - tRel;
      if (age < 0 || age > ROCK.fragLife) continue;
      const sj = stateAt(o, uj, Lf);
      const hj = (/** @type {number} */ m) => hash(o.seed * 101 + j * 13 + m, 77);
      const rf = sj.r + (hj(1) - 0.5) * 2.2 + (hj(2) - 0.3) * 1.4 * (age / ROCK.fragLife);
      const phf = sj.phi + (hj(3) - 0.5) * 0.1 + omega(rf) * age;   // 안쪽 조각이 더 빨리 돌아 조각들이 원반을 따라 호로 늘어남
      const zf = sj.z * Math.exp(-age / 0.7);
      toCam(rf, phf, zf, vf, P);
      const pj = project(P);
      const fade = Math.pow(age / ROCK.fragLife, 1.5);       // 0 → 1: 처음엔 달아오른 흰빛(+1.2, 0.4초), 오래 밝다가 끝에 어두워져 사라짐
      out.push({ kind: 1, x: pj.x, y: pj.y, rad: 0, dist: pj.dist, behind: pj.behind, occ: diskBetween(P, zf, vf), z: zf, r: rf,
        lx: 0, ly: 0, lz: 0, rot: 0, a1: 0, a2: 0, tone: rockTone(1, rf) + 0.3 + 1.2 * Math.exp(-age / 0.4) - 2.6 * fade, seed: 0 });
    }
  }
  out.sort((a, b) => b.dist - a.dist);
  return { list: out, flying, breaking, onScreen };
}
