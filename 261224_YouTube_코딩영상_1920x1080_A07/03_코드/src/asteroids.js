// @ts-check
// 소행성 — v1.6(사용자 "소행성이 불규칙적이게 부딧쳐서 쪼개지는 모션도 줘" + "부서진 조각이 원반 위에서 한 바퀴 넘게 가느다란 실(조석 꼬리)로
// 늘어지며 빨려 들게 … 실제 조석 파괴에 더 가까운 모습도 추가해줘"):
//   · 충돌: 주기마다 55 % 확률로(어느 주기·어느 순간·어느 쪽에서인지는 씨앗 난수, 그래서 불규칙) 작은 돌이 화면 밖에서 날아와 부딪친다.
//     번쩍임 + 불티가 부딪친 쪽으로 튀고, 돌은 2–4조각(부피 나눔, 깨진 면이 평평하고 밝은 모난 조각)으로 갈라져 서로 멀어지며 같이 떨어진다.
//   · 조석 꼬리: 원반 바깥에 닿아 부서진 돌(과 조각)은 가느다란 실이 된다. 실 위 자리마다 궤도 반지름이 조금씩 달라(안쪽이 빨리 돎 = 케플러)
//     실이 원반을 따라 늘어나 50초 남짓에 한 바퀴를 넘고, 나선으로 감기며 안쪽으로 빨려 들다 원반 빛에 묻힌다. 꼬리는 원반 면 위라
//     원반과 같은 빛 경로 표로 그린다(render.js paintDisk: 원반 도트의 (r, φ)가 꼬리 위인지 본다) — 블랙홀 뒤에선 원반처럼 휘어 보인다.
// v1.5(사용자 "화면 밖에서 강착원반으로 공전해서 소행성이 들어가면서 원근법을 살리는 형태의 소행성있는 모션을 제작해봐"),
// v1.4("소행성이 원근감있게 합쳐지는 애니메이션")에서 궤도를 바꿈.
// 돌덩이는 카메라 옆·뒤(화면 밖, 블랙홀에서 95–125M)에서 출발해 원반과 같은 방향으로 공전하며 안쪽으로 떨어진다. 카메라(블랙홀에서 80M)
// 곁을 지나 화면 가장자리로 크게 들어오고, 블랙홀 쪽으로 멀어지며 작아지다가 원반 둘레를 돌아 원반 바깥(16.5–19.5M)에 닿을 즈음 부서진다.
// 떨어진 조각 도트는 원반을 따라 돌다 사그라든다(원반에 합쳐짐).
// 원근: 실제 3차원 자리를 카메라로 비춘다 — 크기 ∝ 1/거리, 블랙홀보다 뒤면 원반·그림자에 가려지고 블랙홀 둘레로 밀려 보인다
// (약한 중력 렌즈 식: 아인슈타인 각 θE² = 4M·d_ls/(D·D_s)). 원반 앞·뒤 가림은 카메라 → 돌 사이에 원반(23M 안)이 있는지로 가린다.
// 빛: 원반 쪽 면은 원반 빛(주황 단계, 원반에 가까울수록 밝음), 나머지는 별빛을 받은 따뜻한 회색 5단계 + 크레이터.
// 루프: 자리(슬롯)마다 주기 P(240초를 나누어떨어지게)로 되풀이, 주기마다 다른 궤도(번호 = 주기 차례 mod 240/P) → 0초와 240초가 같다.
import { T, W, H, PORT, TAU, SPIN, hash, clamp } from './period.js';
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
  // v1.6: 나머지 부스러기는 조석 꼬리(tail)로 → 불티만 짧게 (10개, 3초)
  frags: 10, fragLife: 3,
  maxPx: 48,                 // 화면 반지름 상한(도트) — 카메라 곁을 지날 때 (화면 높이 360의 약 1/4 지름)
  // 밝기 = (람베르트 + amb) × (ref/r)² → 단계 = (log₂ 밝기 + c)·k (원반 빛, 연출). amb: 원반 전체가 넓은 빛이라 그늘진 면에도 도는 빛 — 원반에 가까워질수록 붉게 달아오름
  light: { ref: 20, c: 3.2, k: 1.0, amb: 0.22 },
  crater: { k: 4.2, lo: 0.38, rim: 0.05 },   // 크레이터: 돌 표면(돌면서 같이 돎) 3차원 잡음이 lo보다 낮은 곳을 한 단계 어둡게, 그 둘레(lo … lo+rim) 별빛 쪽은 한 단계 밝게
  // v1.6 충돌: p 주기마다 부딪칠 확률, u 부딪치는 순간 후보(날아오는 시간의 몫), px 그때 기본 시점 화면 반지름(도트) 범위,
  // ti 부딪치는 돌이 보이는 시간(초), lenPx 그동안 화면에서 지나오는 거리(도트, 그 깊이에서), size 부딪치는 돌 크기(큰 돌의 몫), n 조각 수,
  // vsep 조각이 서로 멀어지는 빠르기(M/초), tau 멀어짐이 잦아드는 시간(초), spray 불티 수·빠르기(M/초)·수명(초), flash 번쩍임(초)
  hit: { p: 0.55, u: [0.15, 0.62], px: [9, 30], ti: 2.2, lenPx: 240, size: [0.3, 0.5], n: [2, 4], vsep: [1.2, 2.6], tau: 3,
    spray: 28, sprayV: [1.5, 5], sprayLife: [1.2, 2.6], flash: 0.45,
    // v1.7 세로 그림(폭 360): 돌은 카메라 옆(화면 오른쪽 밖)에서 들어와 좁은 세로 화면엔 블랙홀 가까이 와서야 보인다 → 같은 몫(p 0.55)이면
    // 앞 105초 동안 한 번도 안 부딪침. 세로일 땐 더 작을 때(5도트)·더 늦게(u 0.78, 부서지기 0.8 전)까지 고르고 확률 0.8 → 240초에 10번(가로 9번)
    port: { p: 0.8, u1: 0.78, px0: 5 } },
  // v1.6 조석 꼬리: life 수명(초), wh 실 양끝의 궤도 에너지 차를 원궤도 반지름으로 쓴 값(±M, 공전 주기 차 → 늘어나는 빠르기를 정함),
  // wr 실 양끝의 실제 반지름 차(±M — 찌그러진 궤도라 에너지 차보다 작게 보임, 실이 가늘고 길게), wq 수명 끝까지 그 차가 더 벌어지는 양(±M,
  // 앞선 안쪽 끝이 먼저 깊이 빨려 들어 나선이 됨), tg 처음 퍼지는 시간(초), drift 수명 끝까지 안쪽으로
  // 빨려 드는 몫(반지름 × (1 − drift)), dp 빨려 드는 곡선, k0 처음 길이(라디안, 음수 = 안쪽이 앞),
  // 밝기 단계 = min + (tone − min + hot·e^(−나이/2))·(1 − (나이/life)^fade) (처음 달아오름, 오래 밝다가 끝에 min까지 식어 원반에 묻힘),
  // taper 양끝이 가늘게 어두워지는 정도, min 이보다 어두우면 안 그림
  tail: { life: 40, wh: 6, wr: 1, wq: 5, tg: 3, drift: 0.42, dp: 1.4, k0: -0.04, tone: 4.2, hot: 0.7, fade: 3, taper: 1.4, min: 0.6 },
};
// 원반 빛이 약한 면: 별빛만 받는 따뜻한 회색 5단계 (모두 하늘 팔레트에 있는 색)
export const ROCK_GREY = [0x181820, 0x282828, 0x383038, 0x504848, 0x706860];
// 별빛 방향 (카메라 좌표, 왼쪽 위 앞): 회색 면의 명암
const SL = (() => { const v = [-0.45, 0.65, -0.6], l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); })();
export const STARLIGHT = SL;

const OMEGA0 = (SPIN.turnsInner * TAU) / T;   // 안쪽 고리(R_IN) 각속도(라디안/초) — 원반과 같은 케플러 빠르기
export const OM15 = OMEGA0 * R_IN * Math.sqrt(R_IN);   // Ω(r) = OM15 · r^−1.5
/** @param {number} r */
const omega = (r) => OMEGA0 * Math.pow(R_IN / r, 1.5);
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

// 기본 시점에서 카메라가 원반 위 어느 방위에 있는가 (궤도 시작 각의 기준 — 시점을 끌어도 궤도는 세계에 고정)
const VF0 = viewFrame(VIEW0, 0);
const PHI_CAM = Math.atan2(-D * VF0.Y[2], -D * VF0.X[2]);

/** @typedef {{ frac: number, size: number, dr: number, ds: number, dz: number, spin: number, a1: number, a2: number,
 *               c1a: number, c1c: number, c2a: number, c2c: number, seed: number }} Chunk 쪼개진 조각 (dr·ds·dz: 멀어지는 빠르기의 반지름·궤도 방향·높이 성분) */
/** @typedef {{ uc: number, tImp: number, Pc: number[], dI: number[], L: number, sI: number, a1: number, a2: number, spin: number,
 *               chunks: Chunk[], spray: { v: number[], life: number }[] }} Hit 부딪침 계획 (Pc 부딪치는 자리·dI 날아오는 방향, 원반 좌표) */
/** @typedef {{ r0: number, r1: number, z0: number, phi0: number, size: number, spin: number, a1: number, a2: number, seed: number, hit: Hit | null }} Orbit */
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
      size: lerp(ROCK.size[0], ROCK.size[1], h(6)), spin: (h(7) - 0.5) * 2.4, a1: h(8) * TAU, a2: h(9) * TAU, seed: i * 31 + k, hit: null };
    // 출발 자리: 기본 시점 화면 밖(돌 크기까지)
    const s0 = stateAt(o, 0, Lf), p0 = project(toCam(s0.r, s0.phi, s0.z, VF0, P));
    const r0px = Math.min(ROCK.maxPx, (o.size * F) / p0.dist) * 1.3 + 2;
    // v1.7 세로 그림이면 가로 화면(640×360) 밖이기도 해야 함 → 궤도는 가능한 한 가로와 같고, 어느 방향에서도 화면 안에서 생겨나지 않음
    const outOf = (/** @type {number} */ w, /** @type {number} */ h) => { const x = p0.x - W / 2 + w / 2, y = p0.y - H / 2 + h / 2; return x + r0px < 0 || x - r0px > w || y + r0px < 0 || y - r0px > h; };
    const off = outOf(W, H) && (!PORT || outOf(640, 360));
    // 카메라와 가장 가까운 거리
    let dmin = 1e9;
    for (let j = 0; j <= 40; j++) {
      const st = stateAt(o, j / 40, Lf);
      dmin = Math.min(dmin, project(toCam(st.r, st.phi, st.z, VF0, P)).dist);
    }
    if (off && dmin >= ROCK.minDist) break;
  }
  const oo = /** @type {Orbit} */ (o);
  oo.hit = planHit(oo, i, k, Lf);
  orbitCache.set(key, oo);
  return oo;
}

const norm3 = (/** @type {number[]} */ v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot3 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {{ x: number, y: number }} pr @param {number} m */
const offScreen = (pr, m) => pr.x + m < 0 || pr.x - m > W || pr.y + m < 0 || pr.y - m > H;

/**
 * 이번 주기에 부딪칠지·언제·어디서·어느 쪽에서·몇 조각인지 (씨앗 난수, 주기마다 한 번). 부딪치는 순간은 기본 시점에서 돌이 화면 안
 * (가장자리·블랙홀 둘레 빼고)에 반지름 5–28도트로 보일 때 중에서 고른다. 부딪치는 돌은 기본 시점 화면 밖에서 출발하는 방향을 고름(최대 8번)
 * @param {Orbit} o @param {number} i @param {number} k @param {number} Lf
 * @returns {Hit | null}
 */
function planHit(o, i, k, Lf) {
  const HT = ROCK.hit;
  const hh = (/** @type {number} */ j) => hash(i * 613 + k * 389 + j * 104729, 5151);
  if (hh(0) >= (PORT ? HT.port.p : HT.p)) return null;
  const P = new Float64Array(3);
  /** @type {number[]} */
  const cands = [];
  const u1 = PORT ? HT.port.u1 : HT.u[1], px0 = PORT ? HT.port.px0 : HT.px[0];
  for (let u = HT.u[0]; u <= u1 + 1e-9; u += 0.02) {
    if (u * Lf < HT.ti + 0.5) continue;
    const st = stateAt(o, u, Lf), pr = project(toCam(st.r, st.phi, st.z, VF0, P));
    const rad = Math.min(ROCK.maxPx, (o.size * F) / pr.dist);
    if (pr.behind || rad < px0 || rad > HT.px[1]) continue;
    if (pr.x < 30 || pr.x > W - 30 || pr.y < 24 || pr.y > H - 24 || Math.hypot(pr.x - W / 2, pr.y - H / 2) < 70) continue;
    cands.push(u);
  }
  if (!cands.length) return null;
  const uc = cands[Math.min(cands.length - 1, Math.floor(hh(1) * cands.length))];
  const st = stateAt(o, uc, Lf), cp = Math.cos(st.phi), sp = Math.sin(st.phi);
  const Pc = [st.r * cp, st.r * sp, st.z];
  const cam = [-D * VF0.X[2], -D * VF0.Y[2], -D * VF0.N[2]];
  const lv = [Pc[0] - cam[0], Pc[1] - cam[1], Pc[2] - cam[2]], dist = Math.hypot(lv[0], lv[1], lv[2]), los = norm3(lv);
  const L = (HT.lenPx * dist) / F;                       // 화면에서 약 240도트를 지나오는 길이(M)
  /** @type {number[] | null} */
  let dI = null;
  for (let tr = 0; tr < 8; tr++) {
    const h = (/** @type {number} */ j) => hash(i * 7717 + k * 211 + tr * 3301 + j * 61, 6161);
    let v = [h(1) - 0.5, h(2) - 0.5, h(3) - 0.5];
    const dl = dot3(v, los);
    v = norm3([v[0] - los[0] * dl, v[1] - los[1] * dl, v[2] - los[2] * dl]);   // 시선에 거의 수직 (화면을 가로질러 옴)
    const lz = (h(4) - 0.5) * 0.5;
    v = norm3([v[0] + los[0] * lz, v[1] + los[1] * lz, v[2] + los[2] * lz]);
    let ok = true;                                       // 블랙홀 곁(10M 안)을 지나지 않게
    for (let j = 0; j <= 8; j++) {
      const s = (L * j) / 8;
      if (Math.hypot(Pc[0] - v[0] * s, Pc[1] - v[1] * s, Pc[2] - v[2] * s) < 10) { ok = false; break; }
    }
    if (!ok) continue;
    dI = v;
    if (offScreen(project(toCamC(Pc[0] - v[0] * L, Pc[1] - v[1] * L, Pc[2] - v[2] * L, VF0, P)), 8)) break;
  }
  if (!dI) return null;
  const d = dI;
  // 조각: 부피를 무작위로 나눔(큰 것부터), 반지름 = 크기 × 몫^(1/3). 멀어지는 방향은 부딪친 쪽으로 밀림(운동량)
  const n = HT.n[0] + Math.min(HT.n[1] - HT.n[0], Math.floor(hh(2) * (HT.n[1] - HT.n[0] + 1)));
  const w = [];
  for (let j = 0; j < n; j++) w.push(0.25 + hh(10 + j));
  w.sort((a, b) => b - a);
  const ws = w.reduce((a, b) => a + b, 0);
  /** @type {Chunk[]} */
  const chunks = [];
  for (let j = 0; j < n; j++) {
    const frac = w[j] / ws;
    const dv = norm3([hh(20 + j * 3) - 0.5 + d[0] * 0.7, hh(21 + j * 3) - 0.5 + d[1] * 0.7, hh(22 + j * 3) - 0.5 + d[2] * 0.7]);
    const vs = lerp(HT.vsep[0], HT.vsep[1], hh(40 + j)) * (1.3 - 0.6 * frac);   // 작은 조각일수록 빨리 튐
    const c1a = hh(50 + j) * TAU;
    chunks.push({ frac, size: o.size * Math.cbrt(frac),
      dr: (dv[0] * cp + dv[1] * sp) * vs, ds: (-dv[0] * sp + dv[1] * cp) * vs, dz: dv[2] * vs,
      spin: o.spin + (hh(60 + j) - 0.5) * 5, a1: hh(70 + j) * TAU, a2: hh(80 + j) * TAU,
      // 깨진 면: 돌을 평면으로 자른 자리(몸 좌표, 돌과 같이 돎). 가장 큰 조각은 한 면, 나머지는 두 면(쐐기 모양). c ≥ 2 = 없음
      c1a, c1c: 0.18 + 0.3 * hh(51 + j), c2a: c1a + 1.4 + 2.2 * hh(52 + j), c2c: j === 0 ? 9 : 0.2 + 0.3 * hh(53 + j),
      seed: o.seed * 7 + j + 1 });
  }
  const spray = [];
  for (let j = 0; j < HT.spray; j++) {
    const h = (/** @type {number} */ m) => hash(o.seed * 131 + j * 17 + m, 8181);
    const v = norm3([h(1) - 0.5 + d[0] * 1.2, h(2) - 0.5 + d[1] * 1.2, h(3) - 0.5 + d[2] * 1.2]), sp2 = lerp(HT.sprayV[0], HT.sprayV[1], h(4));
    spray.push({ v: [v[0] * sp2, v[1] * sp2, v[2] * sp2], life: lerp(HT.sprayLife[0], HT.sprayLife[1], h(5)) });
  }
  return { uc, tImp: uc * Lf, Pc, dI: d, L, sI: o.size * lerp(HT.size[0], HT.size[1], hh(3)), a1: hh(4) * TAU, a2: hh(5) * TAU,
    spin: (hh(6) - 0.5) * 6, chunks, spray };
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
  return toCamC(Math.cos(phi) * r, Math.sin(phi) * r, z, vf, o);
}
/** 원반 직교 좌표 (x, y, z) → 블랙홀 기준 카메라 좌표 @param {number} x @param {number} y @param {number} z
 * @param {{ X: number[], Y: number[], N: number[] }} vf @param {Float64Array} o */
function toCamC(x, y, z, vf, o) {
  o[0] = x * vf.X[0] + y * vf.Y[0] + z * vf.N[0];
  o[1] = x * vf.X[1] + y * vf.Y[1] + z * vf.N[1];
  o[2] = x * vf.X[2] + y * vf.Y[2] + z * vf.N[2];
  return o;
}

/**
 * 몸(통째 돌 또는 조각)의 자리. 조각 = 원래 궤도 + 멀어짐(τ로 잦아듦). 높이 차는 원반에 닿을 때 0으로, 반지름 차는 40 %까지 줄어듦
 * @param {Orbit} o @param {Chunk | null} c @param {number} u @param {number} Lf
 */
function bodyState(o, c, u, Lf) {
  const st = stateAt(o, Math.min(1, u), Lf);
  if (!c || !o.hit) return st;
  const h = o.hit, a = Math.max(0, (u - h.uc) * Lf), tau = ROCK.hit.tau;
  const S = tau * (1 - Math.exp(-a / tau)), w = clamp((1 - u) / (1 - h.uc));
  return { r: st.r + c.dr * S * (0.4 + 0.6 * w), phi: st.phi + (c.ds * S) / st.r, z: st.z + c.dz * S * w * w };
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

/** @typedef {{ kind: 0 | 1 | 2, x: number, y: number, rad: number, dist: number, behind: boolean, occ: boolean, z: number, r: number,
 *     lx: number, ly: number, lz: number, rot: number, a1: number, a2: number, am1: number, am2: number,
 *     c1a: number, c1c: number, c2a: number, c2c: number, hot: number, tone: number, g: number, seed: number }} Sprite
 * kind 0 돌(통째·조각·부딪치는 돌), 1 낱 도트(부스러기·불티, g ≥ 0이면 어두워진 뒤 회색 g단계), 2 번쩍임(원, 가운데 tone에서 바깥으로 어두워짐).
 * am1·am2 윤곽 울퉁불퉁(2·3배 각), c1·c2 깨진 면(각, 자르는 자리 — 2 이상이면 없음), hot 깨진 직후 달아오름 */

/** 같은 모양의 그림 목록 항목 (V8이 한 모양으로 다루게 모든 칸을 채움) @returns {Sprite} */
function sprite(/** @type {0 | 1 | 2} */ kind, /** @type {{ x: number, y: number, dist: number, behind: boolean }} */ pr, /** @type {boolean} */ occ,
  /** @type {number} */ z, /** @type {number} */ r, /** @type {number} */ rad, /** @type {number} */ tone) {
  return { kind, x: pr.x, y: pr.y, rad, dist: pr.dist, behind: pr.behind, occ, z, r, lx: 0, ly: 0, lz: 0, rot: 0, a1: 0, a2: 0, am1: 0, am2: 0,
    c1a: 0, c1c: 9, c2a: 0, c2c: 9, hot: 0, tone, g: -1, seed: 0 };
}

/** 자리 i의 지금 주기 (차례 k, 주기 안 시각 tc) @param {number} i @param {number} sec */
function cycleOf(i, sec) {
  const sl = ROCK.slots[i], nCyc = Math.round(T / sl.P);
  const tt = (((sec + sl.off) % T) + T) % T;
  const n = Math.floor(tt / sl.P);
  return { k: n % nCyc, tc: tt - n * sl.P, nCyc, P: sl.P, Lf: sl.P * ROCK.fly };
}

/**
 * 지금(sec) 그릴 소행성·조각·부딪치는 돌·번쩍임·불티·부스러기 목록, 먼 것부터
 * @param {number} sec @param {{ X: number[], Y: number[], N: number[] }} vf
 */
export function rockSprites(sec, vf) {
  /** @type {Sprite[]} */
  const out = [];
  const P = new Float64Array(3);
  const HT = ROCK.hit;
  let flying = 0, breaking = 0, onScreen = 0, hits = 0;
  /** 돌 하나(통째·조각) @param {Orbit} o @param {Chunk | null} c @param {number} tc @param {number} Lf */
  const pushBody = (o, c, tc, Lf) => {
    const u = tc / Lf;
    const st = bodyState(o, c, u, Lf);
    toCam(st.r, st.phi, st.z, vf, P);
    const pr = project(P);
    // 나타날 때 1.5초 동안 커짐(기본 시점에선 화면 밖이라 안 보임, 끌어 돌린 시점용), 부서질 때 작아짐
    const grow = clamp(tc / 1.5), shrink = u > ROCK.breakAt ? Math.pow(1 - (u - ROCK.breakAt) / (1 - ROCK.breakAt), 0.8) : 1;
    const size = c ? c.size : o.size;
    const rad = Math.min(ROCK.maxPx, (size * F) / pr.dist) * grow * shrink;
    const inv = 1 / Math.hypot(P[0], P[1], P[2]);
    const e = sprite(0, pr, diskBetween(P, st.z, vf), st.z, st.r, rad, 0);
    e.lx = -P[0] * inv; e.ly = -P[1] * inv; e.lz = -P[2] * inv;
    if (c && o.hit) {
      const a = tc - o.hit.tImp;
      e.rot = o.spin * o.hit.tImp + c.spin * a; e.a1 = c.a1; e.a2 = c.a2; e.am1 = 0.24; e.am2 = 0.15;
      e.c1a = c.c1a; e.c1c = c.c1c; e.c2a = c.c2a; e.c2c = c.c2c; e.hot = Math.exp(-a / 1.0); e.seed = c.seed;
    } else { e.rot = o.spin * tc; e.a1 = o.a1; e.a2 = o.a2; e.am1 = 0.16; e.am2 = 0.1; e.seed = o.seed; }
    out.push(e);
    flying++;
    if (!offScreen(pr, rad)) onScreen++;
    if (u > ROCK.breakAt) breaking++;
    // 부서지기 직전부터 떨어져 나가는 부스러기 (지나온 자리에 1도트씩) — 통째 돌과 가장 큰 조각만
    if (u > 0.55 && (!c || c === /** @type {Hit} */ (o.hit).chunks[0])) {
      const nTr = u > ROCK.breakAt ? 3 : 2;
      for (let j = 1; j <= nTr; j++) {
        const uj = u - j * 0.012;
        if (uj <= 0) break;
        const sj = bodyState(o, c, uj, Lf);
        toCam(sj.r, sj.phi + (hash(o.seed * 17 + j, 9) - 0.5) * 0.02, sj.z, vf, P);
        out.push(sprite(1, project(P), diskBetween(P, sj.z, vf), sj.z, sj.r, 0, rockTone(0.7, sj.r) - 0.6 * j));
      }
    }
  };
  for (let i = 0; i < ROCK.slots.length; i++) {
    const { k, tc, Lf } = cycleOf(i, sec);
    const o = orbitOf(i, k, Lf), H0 = o.hit;
    // 몸통 (부딪친 뒤면 조각들)
    if (tc < Lf) {
      if (!H0 || tc < H0.tImp) pushBody(o, null, tc, Lf);
      else for (const c of H0.chunks) pushBody(o, c, tc, Lf);
    }
    if (H0) {
      // 부딪치는 돌: 화면 밖에서 곧게 날아와 tImp에 큰 돌에 닿음 (앞쪽으로 1도트 꼬리 2개)
      const left = H0.tImp - tc;
      if (left > 0 && left < HT.ti) {
        for (let j = 2; j >= 0; j--) {
          const s = (H0.L * (left + j * 0.05)) / HT.ti;
          const x = H0.Pc[0] - H0.dI[0] * s, y = H0.Pc[1] - H0.dI[1] * s, z = H0.Pc[2] - H0.dI[2] * s;
          toCamC(x, y, z, vf, P);
          const pr = project(P), rr = Math.hypot(x, y);
          if (j > 0) { const e = sprite(1, pr, diskBetween(P, z, vf), z, rr, 0, -1); e.g = 3 - j; out.push(e); continue; }
          const rad = Math.min(ROCK.maxPx, (H0.sI * F) / pr.dist) * clamp((HT.ti - left) / 0.25);
          const inv = 1 / Math.hypot(P[0], P[1], P[2]);
          const e = sprite(0, pr, diskBetween(P, z, vf), z, rr, rad, 0);
          e.lx = -P[0] * inv; e.ly = -P[1] * inv; e.lz = -P[2] * inv;
          e.rot = H0.spin * tc; e.a1 = H0.a1; e.a2 = H0.a2; e.am1 = 0.22; e.am2 = 0.14; e.seed = o.seed + 500;
          out.push(e);
        }
      }
      const ag = tc - H0.tImp;
      if (ag >= 0 && ag < HT.sprayLife[1]) {
        hits++;
        const st = stateAt(o, tc / Lf, Lf), cx = st.r * Math.cos(st.phi), cy = st.r * Math.sin(st.phi);
        // 번쩍임: 부딪친 자리에서 0.45초 동안 퍼지며 식음 (흰빛 → 주황 → 사라짐)
        if (ag < HT.flash) {
          toCamC(cx, cy, st.z, vf, P);
          const pr = project(P), a = ag / HT.flash;
          const e = sprite(2, pr, diskBetween(P, st.z, vf), st.z, st.r, Math.min(ROCK.maxPx, (o.size * F) / pr.dist) * (0.7 + 1.6 * a), 4.6 - 5.5 * a);
          e.dist -= o.size * 2; e.seed = o.seed;           // 조각보다 앞에 그림, 가장자리 무늬 씨앗
          out.push(e);
        }
        // 불티: 부딪친 쪽으로 튀어 흩어짐 (흰 → 주황 → 회색 → 사라짐)
        for (const sp of H0.spray) {
          if (ag >= sp.life) continue;
          const x = cx + sp.v[0] * ag, y = cy + sp.v[1] * ag, z = st.z + sp.v[2] * ag;
          toCamC(x, y, z, vf, P);
          const a = ag / sp.life, t = 4.4 - 6 * a;
          const e = sprite(1, project(P), diskBetween(P, z, vf), z, Math.hypot(x, y), 0, t);
          e.g = a < 0.85 ? 3 : 2;
          out.push(e);
        }
      }
    }
    // 불티 조각: 원반에 닿아 부서지는 동안 하나씩 떨어져 나와 원반 면을 따라 돌다 사그라듦 (나머지는 조석 꼬리 — tailsAt)
    const bodies = H0 ? H0.chunks : [null];
    for (const c of bodies) {
      const nf = c ? Math.max(3, Math.round(ROCK.frags * c.frac)) : ROCK.frags;
      for (let j = 0; j < nf; j++) {
        const uj = ROCK.breakAt + (1 - ROCK.breakAt) * ((j + 0.5) / nf);
        const tRel = uj * Lf, age = tc - tRel;
        if (age < 0 || age > ROCK.fragLife) continue;
        const sj = bodyState(o, c, uj, Lf);
        const hj = (/** @type {number} */ m) => hash((c ? c.seed : o.seed) * 101 + j * 13 + m, 77);
        const rf = sj.r + (hj(1) - 0.5) * 2.2 + (hj(2) - 0.3) * 1.4 * (age / ROCK.fragLife);
        const phf = sj.phi + (hj(3) - 0.5) * 0.1 + omega(rf) * age;   // 안쪽 조각이 더 빨리 돌아 원반을 따라 호로 늘어남
        const zf = sj.z * Math.exp(-age / 0.7);
        toCam(rf, phf, zf, vf, P);
        const fade = Math.pow(age / ROCK.fragLife, 1.5);       // 0 → 1: 처음엔 달아오른 흰빛(+1.2, 0.4초), 끝에 어두워져 사라짐
        out.push(sprite(1, project(P), diskBetween(P, zf, vf), zf, rf, 0, rockTone(1, rf) + 0.3 + 1.2 * Math.exp(-age / 0.4) - 2.6 * fade));
      }
    }
  }
  out.sort((a, b) => b.dist - a.dist);
  return { list: out, flying, breaking, onScreen, hits };
}

// ---- 조석 꼬리 ----
// 실 위 자리 q(−1 … 1)마다 궤도 에너지가 달라 공전 빠르기가 Ω(re + q·wh)로 다르다 → 실이 원반을 따라 늘어남(안쪽 q < 0이 앞섬).
// 반지름 r(q) = (rc + q·wr·g)·f: rc = 실 가운데(부서지는 동안은 몸을 따라감), wr < wh(찌그러진 궤도라 반지름 차는 작음 — 실이 가늘고 길게),
// g = 1 − e^(−나이/tg)(처음엔 뭉쳐 있다 퍼짐), f = 빨려 드는 몫.
// 각 φ(q) = φc + q·k0·g + (Ω(re + q·wh) − Ω(re))·G, G = ∫ f^−1.5 dt (빨려 들수록 빨리 돎). 그리는 쪽(render.js)이 원반 도트의 (r, φ)에서
// q = (r/f − rc)/(wr·g)를 풀고 그 각까지의 화면 거리를 잰다.
export const TAIL_STRIDE = 12;
const TAIL_MAX = 64;
/** 꼬리마다 [rmin, rmax, f, rc, wr·g, φc, k0·g, G, wh, re, 밝기 단계, re^−1.5] */
export const TAIL_BUF = new Float64Array(TAIL_MAX * TAIL_STRIDE);

/**
 * 지금(sec) 있는 조석 꼬리를 TAIL_BUF에 채우고 수를 돌려줌 (시점과 무관 — 원반 좌표). 앞 주기에 부서진 돌의 꼬리도 남아 있음
 * @param {number} sec
 */
export function tailsAt(sec) {
  const TL = ROCK.tail;
  let n = 0;
  for (let i = 0; i < ROCK.slots.length; i++) {
    const cy = cycleOf(i, sec), Lf = cy.Lf;
    const tB = ROCK.breakAt * Lf, aEnd = (1 - ROCK.breakAt) * Lf;
    const mMax = Math.ceil((tB + TL.life) / cy.P);
    for (let m = 0; m <= mMax; m++) {
      const a = cy.tc + m * cy.P - tB;                 // 꼬리 나이(초)
      if (a < 0 || a > TL.life) continue;
      const o = orbitOf(i, (((cy.k - m) % cy.nCyc) + cy.nCyc) % cy.nCyc, Lf);
      // G = ∫ f^−1.5 dt, f = 1 (부서지는 동안) → 1 − drift·((a − aEnd)/(life − aEnd))^dp
      let G = Math.min(a, aEnd), f = 1;
      if (a > aEnd) {
        const span = TL.life - aEnd, ns = 12, da = (a - aEnd) / ns;
        for (let j = 0; j < ns; j++) G += Math.pow(1 - TL.drift * Math.pow(((j + 0.5) * da) / span, TL.dp), -1.5) * da;
        f = 1 - TL.drift * Math.pow((a - aEnd) / span, TL.dp);
      }
      const g = Math.max(0.06, 1 - Math.exp(-a / TL.tg));
      // 꼬리는 통째 돌, 부딪쳤으면 가장 큰 조각만 (작은 조각까지 실을 만들면 원반 바깥이 실로 차서 흩어진 도트가 안 보임)
      const bodies = o.hit ? [o.hit.chunks[0]] : [null];
      for (const c of bodies) {
        if (n >= TAIL_MAX) break;
        const end = bodyState(o, c, 1, Lf), re = end.r;
        let rc, phc;
        if (a <= aEnd) { const st = bodyState(o, c, ROCK.breakAt + a / Lf, Lf); rc = st.r; phc = st.phi; }
        else { rc = re; phc = end.phi + OM15 * Math.pow(re, -1.5) * (G - aEnd); }
        const sc = c ? 0.55 + 0.45 * c.frac : 1, wh = TL.wh * sc, wr = (TL.wr + TL.wq * (a / TL.life)) * sc;
        const tone = TL.min + (TL.tone - TL.min + TL.hot * Math.exp(-a / 2)) * (1 - Math.pow(a / TL.life, TL.fade)) - (c ? 0.6 * (1 - c.frac) : 0);
        if (tone < TL.min) continue;
        const b = n * TAIL_STRIDE;
        TAIL_BUF[b] = (rc - wr * g) * f; TAIL_BUF[b + 1] = (rc + wr * g) * f; TAIL_BUF[b + 2] = f; TAIL_BUF[b + 3] = rc;
        TAIL_BUF[b + 4] = wr * g; TAIL_BUF[b + 5] = phc; TAIL_BUF[b + 6] = TL.k0 * g; TAIL_BUF[b + 7] = G;
        TAIL_BUF[b + 8] = wh; TAIL_BUF[b + 9] = re; TAIL_BUF[b + 10] = tone; TAIL_BUF[b + 11] = Math.pow(re, -1.5);
        n++;
      }
    }
  }
  return n;
}
