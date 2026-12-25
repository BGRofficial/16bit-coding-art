// @ts-check
// 소행성 (v1.4, 사용자 "도트를 더 듬성하게 깔고 소행성이 원근감있게 합쳐지는 애니메이션을 적용해줘"):
// 원반 밖(42–68M, 원반 면 위·아래 4–15M)에서 나타난 돌덩이가 원반과 같은 방향으로 나선을 그리며 안쪽으로 떨어지고, 높이도 줄어
// 원반 면에 내려앉는다. 원반 바깥(16.5–19.5M)에 닿을 즈음 부서져 작아지고, 떨어진 조각 도트는 원반을 따라 돌다 사그라든다(원반에 합쳐짐).
// 원근감: 실제 3차원 자리를 카메라로 비춘다 — 카메라에 가까울수록 크게(크기 ∝ 1/거리), 블랙홀보다 뒤에 있으면 원반·그림자에 가려지고
// 블랙홀 둘레로 밀려 보인다(약한 중력 렌즈 식: 아인슈타인 각 θE² = 4M·d_ls/(D·D_s)). 빛은 원반에서 온다: 블랙홀 쪽 면이 밝고(주황 단계),
// 가까이 갈수록 밝아지며, 반대쪽은 어두운 돌색.
// 루프: 자리(슬롯)마다 주기 P(240초를 나누어떨어지게)로 되풀이, 주기마다 다른 궤도(번호 = 주기 차례 mod 240/P) → 0초와 240초가 같다.
import { T, W, H, TAU, SPIN, hash, clamp } from './period.js';
import { D, F, R_IN } from './lens.js';

export const ROCK = {
  // 자리마다 주기(초)와 시작 어긋남(초). 주기는 240의 약수
  slots: [{ P: 40, off: 0 }, { P: 60, off: 17 }, { P: 48, off: 31 }, { P: 30, off: 9 }, { P: 80, off: 52 }, { P: 40, off: 26 }],
  fly: 0.78,                 // 주기 가운데 날아오는 몫 (나머지는 조각이 사그라들고 빈 시간)
  // 시작 반지름, 합쳐지는 반지름, 시작 높이, 반지름(M). 시작 반지름이 카메라 거리(80M)에 가까우면 카메라 바로 앞에서 크게 나타나 멀어지며 작아짐
  r0: [42, 68], r1: [16.5, 19.5], z0: [4, 15], size: [0.6, 1.6],
  breakAt: 0.8,              // 날아오는 시간의 이 몫부터 부서지며 작아짐
  // 조각 수, 조각이 원반을 따라 돌다 사그라드는 시간(초). 마지막 조각이 사라질 때까지가 가장 짧은 주기(30초) 안에 끝나야 이음매가 없음
  // (몸통은 0.78P에 끝, 30·(1−0.78) = 6.6초 > 6초)
  frags: 22, fragLife: 6,
  maxPx: 14,                 // 화면 반지름 상한(도트)
  // 밝기 = (람베르트 + amb) × (ref/r)² → 단계 = (log₂ 밝기 + c)·k (원반 빛, 연출). amb: 원반 전체가 넓은 빛이라 그늘진 면에도 도는 빛 — 원반에 가까워질수록 붉게 달아오름
  light: { ref: 20, c: 3.2, k: 1.0, amb: 0.22 },
};
export const ROCK_DARK = [0x383848, 0x202028];   // 원반 빛이 닿지 않는 면: 가운데·가장자리 (별빛만 받는 돌, 하늘 팔레트에 있는 회색)

const OMEGA0 = (SPIN.turnsInner * TAU) / T;   // 안쪽 고리(R_IN) 각속도(라디안/초) — 원반과 같은 케플러 빠르기
/** @param {number} r */
const omega = (r) => OMEGA0 * Math.pow(R_IN / r, 1.5);
const ease = (/** @type {number} */ u) => u * u * (3 - 2 * u);      // 천천히 → 빠르게 → 원궤도에 내려앉으며 천천히
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/**
 * 자리 i의 이번 주기 궤도 (주기마다 다름)
 * @param {number} i @param {number} k 주기 차례 (0 … 240/P − 1)
 */
function orbitOf(i, k) {
  const h = (/** @type {number} */ j) => hash(i * 977 + k * 131 + j * 7919, 4242);
  const z = lerp(ROCK.z0[0], ROCK.z0[1], h(3)) * (h(4) < 0.5 ? -1 : 1);
  return { r0: lerp(ROCK.r0[0], ROCK.r0[1], h(1)), r1: lerp(ROCK.r1[0], ROCK.r1[1], h(2)), z0: z, phi0: h(5) * TAU,
    size: lerp(ROCK.size[0], ROCK.size[1], h(6)), spin: (h(7) - 0.5) * 2.4, a1: h(8) * TAU, a2: h(9) * TAU, seed: i * 31 + k };
}

/** u(0 … 1)에서 반지름·각·높이 @param {ReturnType<typeof orbitOf>} o @param {number} u @param {number} Lf 날아오는 시간(초) */
function stateAt(o, u, Lf) {
  // 각 = φ₀ + ∫ Ω(r) dt (가운데 값 16걸음)
  let phi = o.phi0;
  const n = 16, du = u / n;
  for (let j = 0; j < n; j++) phi += omega(lerp(o.r0, o.r1, ease((j + 0.5) * du))) * du * Lf;
  const r = lerp(o.r0, o.r1, ease(u));
  const zz = o.z0 * (1 - u) * (1 - u);
  return { r, phi, z: zz };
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
 * 블랙홀 기준 카메라 좌표 → 화면 (등거리 투영 + 블랙홀 뒤면 약한 렌즈로 바깥쪽으로 밀림)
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
  /** @type {{ kind: 0 | 1, x: number, y: number, rad: number, dist: number, behind: boolean, z: number, r: number,
   *           lx: number, ly: number, lz: number, rot: number, a1: number, a2: number, tone: number }[]} */
  const out = [];
  const P = new Float64Array(3);
  let flying = 0, breaking = 0;
  for (let i = 0; i < ROCK.slots.length; i++) {
    const sl = ROCK.slots[i], nCyc = Math.round(T / sl.P);
    const tt = (((sec + sl.off) % T) + T) % T;
    const k = Math.floor(tt / sl.P) % nCyc, tc = tt - Math.floor(tt / sl.P) * sl.P;   // 이번 주기 차례, 주기 안 시각
    const Lf = sl.P * ROCK.fly;
    const o = orbitOf(i, k);
    // 몸통
    if (tc < Lf) {
      const u = tc / Lf;
      const st = stateAt(o, u, Lf);
      toCam(st.r, st.phi, st.z, vf, P);
      const pr = project(P);
      // 나타날 때 1.5초 동안 커짐(멀리서 다가오는 느낌), 부서질 때 작아짐
      const grow = clamp(tc / 1.5), shrink = u > ROCK.breakAt ? Math.pow(1 - (u - ROCK.breakAt) / (1 - ROCK.breakAt), 0.8) : 1;
      const rad = Math.min(ROCK.maxPx, (o.size * F) / pr.dist) * grow * shrink;
      const inv = 1 / Math.hypot(P[0], P[1], P[2]);
      out.push({ kind: 0, x: pr.x, y: pr.y, rad, dist: pr.dist, behind: pr.behind, z: st.z, r: st.r,
        lx: -P[0] * inv, ly: -P[1] * inv, lz: -P[2] * inv, rot: o.spin * tc, a1: o.a1, a2: o.a2, tone: 0 });
      flying++;
      if (u > ROCK.breakAt) breaking++;
      // 부서지기 직전부터 떨어져 나가는 부스러기 (지나온 자리에 1도트씩, 가까울수록 많이)
      if (u > 0.55) {
        const nTr = u > ROCK.breakAt ? 3 : 2;
        for (let j = 1; j <= nTr; j++) {
          const uj = u - j * 0.012;
          if (uj <= 0) break;
          const sj = stateAt(o, uj, Lf);
          toCam(sj.r, sj.phi + (hash(o.seed * 17 + j, 9) - 0.5) * 0.02, sj.z, vf, P);
          const pj = project(P);
          out.push({ kind: 1, x: pj.x, y: pj.y, rad: 0, dist: pj.dist, behind: pj.behind, z: sj.z, r: sj.r,
            lx: 0, ly: 0, lz: 0, rot: 0, a1: 0, a2: 0, tone: rockTone(0.7, sj.r) - 0.6 * j });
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
      out.push({ kind: 1, x: pj.x, y: pj.y, rad: 0, dist: pj.dist, behind: pj.behind, z: zf, r: rf,
        lx: 0, ly: 0, lz: 0, rot: 0, a1: 0, a2: 0, tone: rockTone(1, rf) + 0.3 + 1.2 * Math.exp(-age / 0.4) - 2.6 * fade });
    }
  }
  out.sort((a, b) => b.dist - a.dist);
  return { list: out, flying, breaking };
}
