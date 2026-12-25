// @ts-check
// 강착원반: 블랙홀 둘레를 도는 뜨거운 가스. 안쪽(ISCO 6M)에서 바깥(23M, v1.2까지 18M)까지 고리 여러 줄로 나눠, 고리마다 케플러 속도로 돈다
// (안쪽일수록 빠름). 고리마다 한 바퀴(T초)에 정수 번 돌아 루프가 이어진다.
// v1.2(사용자 "블랙홀은 색을 너무 많이 쓰지 말고 형태적인 입체감만"): 원반·광자 고리는 한 가지 색(주황)의 5단계만 쓴다.
//   단계 = 밝기의 로그를 5칸으로 나눈 것. 밝기 = 반지름별 방출(얇은 원반 식) × 띠 무늬 × g^DOPPLER
//   (g = 관측 진동수 / 방출 진동수: 중력 적색편이 √(1 − 3M/r)와 회전 속도의 도플러 효과. 다가오는 쪽 g > 1 → 밝음)
//   입체감은 색이 아니라 형태로: 안팎(가운데 쪽이 밝고 바깥 끝이 어둠), 다가오는/멀어지는 쪽, 보이는 면(아래 상 = 원반 반대쪽 면을 본 것 → 한 단계 어둡게),
//   가까운 면이 먼 면을 가리는 곳의 1도트 어두운 선, 1도트 광자 고리. (v1.2의 바깥 끝 바둑판 한 줄은 v1.3에서 흩어진 도트로 바뀜)
//   두 단계 사이는 섞지 않고 경계 근처만 바둑판 점무늬.
// v1.3(사용자 "바깥쪽 경계선이 너무 딱 맞춰져 있는 느낌… 도트들이 모이면서 강착원반을 이루는 느낌"): 꽉 찬 원반은 DUST.r0(15M)까지,
//   그 밖 R_OUT(23M)까지는 원반 위 작은 칸(약 0.3M ≈ 1.4도트)마다 있을지 없을지를 정한다. 있을 확률 = 바깥으로 갈수록 줄어드는 밀도
//   + 같은 빠르기로 도는 고리들이 함께 쓰는 덩어리 잡음 → 경계가 덩어리째 들쭉날쭉하고, 밖으로 갈수록 도트가 듬성듬성 흩어진다.
//   칸은 고리와 함께 돌아(케플러 회전) 흩어진 도트도 원반과 같이 흐른다. 바둑판 반투명 가장자리(v1.2)는 없앴다.
import { T, SPIN, rng, TAU, clamp, hash, sstep } from './period.js';
import { R_IN, R_OUT } from './lens.js';

// 원반 색 5단계 (sRGB, 어두움 → 밝음): 참고 GIF의 주황을 바탕으로, 가장 밝은 단계만 IMG_0613의 흰 복숭앗빛
export const DISK_RAMP = [0x401408, 0x903010, 0xd8601c, 0xffa848, 0xfff0c8];
export const NT = DISK_RAMP.length;
export const DOPPLER = 1.5;                       // 밝기 ∝ g^1.5 (실제 빛의 세기는 g^3~g^4 — 5단계 안에 담으려고 줄인 연출)
export const FACE_DARK = 0.9;                     // 원반 반대쪽 면(빛이 한 번 더 감아 돌아 보이는 상: k 홀수)은 0.9단계 어둡게 (연출)
export const TONE = { k: 1.25, c: 2.4 };           // 단계 = (log₂ 밝기 + c)·k (밝기 2배마다 1.25단계)
export const DITH_W = 0.14;                       // 두 단계 경계(소수 .5) 둘레 이 폭만 바둑판으로 섞음
export const RING_W = 0.3;                        // 고리 한 줄 너비 (M)
export const BAND = 3;                            // 고리 3줄(0.9M ≈ 화면 4도트)이 한 띠: 띠마다 밝기·무늬가 같고, 줄마다 도는 빠르기만 다름(안쪽이 앞서 나가 결이 늘어남)
export const NRING = Math.ceil((R_OUT - R_IN) / RING_W);
const NBAND = Math.ceil(NRING / BAND);
const L = 256;                                    // 한 바퀴 무늬 칸 수

// 흩어진 도트(v1.3): r0부터 밀도가 줄어 R_OUT에서 0. cell = 한 칸 둘레 길이(M), clump = 덩어리 잡음 마디 간격(M),
// amp = 덩어리가 경계를 들쭉날쭉하게 하는 폭(밀도 단위), lo·hi = 밀도 → 있을 확률 곡선,
// lift = 듬성한 곳의 낱 도트를 밝히는 단계(있을 확률이 낮을수록 최대 lift만큼: 홀로 떨어진 도트도 어두운 하늘에서 보이게, 빽빽한 경계 쪽은 0이라 원반과 이어짐 — 연출)
// v1.4(사용자 "도트를 더 듬성하게"): 있을 확률을 2.5제곱(x²·√x, 바깥일수록 더 줄어듦) 하고 pmax배(꽉 찬 원반 바로 바깥도 빈칸이 섞임).
// gamma는 콘솔 표시용 — 계산은 빠르게 x²·√x로 고정
export const DUST = { r0: 15, cell: 0.3, clump: 2.2, amp: 0.55, lo: 0.12, hi: 0.88, lift: 0.9, gamma: 2.5, pmax: 0.85 };
// 뜨거운 반복문(dustAt·full)에서는 객체 속성 대신 이 값들을 읽는다 (v1.4: 속성이 9개가 되자 V8에서 full()이 약 2배 느려짐을 잼)
const D_R0 = DUST.r0, D_LO = DUST.lo, D_HI = DUST.hi, D_AMP = DUST.amp, D_LIFT = DUST.lift, D_PMAX = DUST.pmax;

/** 원반 무늬를 굽는다 (고리마다 돌기 횟수, 띠마다 밝기·한 바퀴 무늬, 고리마다 흩어진 도트 칸 수) @param {number} seed */
export function bakeDisk(seed = 3) {
  const R = rng(seed);
  const turns = new Int32Array(NRING), base = new Float32Array(NBAND), tex = new Float32Array(NBAND * L);
  const dustN = new Int32Array(NRING), clumpN = new Int32Array(NRING);
  for (let k = 0; k < NRING; k++) {
    const r = R_IN + (k + 0.5) * RING_W;
    turns[k] = Math.max(1, Math.round(SPIN.turnsInner * Math.pow(R_IN / r, 1.5)));   // 케플러: 각속도 ∝ r^−1.5
    dustN[k] = Math.max(8, Math.round((TAU * r) / DUST.cell));
    // 덩어리 마디 수는 같은 빠르기(같은 turns)로 도는 고리들이 같게 → 그 고리들은 덩어리를 함께 쓰고 함께 돈다(반지름 방향으로 이어진 덩어리)
    const rg = R_IN * Math.pow(SPIN.turnsInner / turns[k], 2 / 3);
    clumpN[k] = Math.max(3, Math.round((TAU * rg) / DUST.clump));
  }
  for (let j = 0; j < NBAND; j++) {
    // 띠 밝기: 대부분 보통, 가끔 밝은 띠·어두운 틈 (단계로 한 칸 안팎)
    const v = R();
    base[j] = Math.pow(2, (v < 0.16 ? -0.75 : v < 0.38 ? 0.35 : 0) + 0.12 * (R() - 0.5));
    // 한 바퀴 무늬: 낮은 배음 몇 개의 합 → 길게 늘어진 밝은 호·어두운 호 세 가지 값 (도트 잡음 대신 덩어리)
    const H = 4, amp = [], fr = [], ph = [];
    for (let h = 0; h < H; h++) { fr.push(1 + Math.floor(R() * (2 + h * 3))); amp.push(1 / (1 + h * 0.5)); ph.push(R() * TAU); }
    for (let i = 0; i < L; i++) {
      const a = (i / L) * TAU;
      let s = 0, n = 0;
      for (let h = 0; h < H; h++) { s += amp[h] * Math.sin(fr[h] * a + ph[h]); n += amp[h]; }
      s /= n;
      tex[j * L + i] = s > 0.42 ? Math.pow(2, 0.5) : s < -0.5 ? Math.pow(2, -0.65) : 1;
    }
  }
  return { turns, base, tex, dustN, clumpN };
}

/** 반지름별 방출(얇은 원반, 안쪽 끝에서 0 → r ≈ 8.2M에서 가장 밝음 → 바깥으로 줄어듦), 가장 밝은 곳 = 1 @param {number} r */
export function emission(r) {
  const x = R_IN / r;
  return (x * x * x * (1 - Math.sqrt(x))) / 0.056662;   // 최댓값: x = 36/49일 때 (36/49)^3 · (1 − 6/7) ≈ 0.056662
}

/** 반지름 → 고리 번호 @param {number} r */
function ringOf(r) {
  const ri = Math.floor((r - R_IN) / RING_W);
  return ri < 0 ? 0 : ri >= NRING ? NRING - 1 : ri;
}

/**
 * 흩어진 도트가 이 원반 점에 있는가: 없으면 −1, 있으면 그 도트를 밝힐 단계(0 … DUST.lift). DUST.r0 안쪽은 늘 있음(0), R_OUT 밖은 없음.
 * 칸 = (고리, 고리가 돈 만큼 되돌린 각의 칸) → 칸이 고리와 함께 돈다. 0초와 T초는 고리마다 정수 바퀴라 같은 칸.
 * @param {ReturnType<typeof bakeDisk>} dk @param {number} r @param {number} phi 원반 위 각도 @param {number} sec 장면 초
 */
export function dustAt(dk, r, phi, sec) {
  if (r < D_R0) return 0;
  if (r >= R_OUT) return -1;
  const ri = ringOf(r), tr = dk.turns[ri];
  let a = phi / TAU - tr * (sec / T);
  a -= Math.floor(a);
  const ca = (a * dk.dustN[ri]) | 0;
  const h = hash(ca + ri * 65537, 101);
  if (h >= D_PMAX) return -1;                    // 확률 상한보다 크면 밀도를 볼 것도 없이 빈칸
  // 덩어리 잡음: 고리 둘레를 따라 마디 nc개(한 바퀴에 이어지게)의 값 잡음, 씨앗 = 도는 빠르기(turns)
  const nc = dk.clumpN[ri], x = a * nc, i0 = x | 0, f = x - i0, i1 = i0 + 1 === nc ? 0 : i0 + 1;
  const h0 = hash(i0 + tr * 4099, 71), h1 = hash(i1 + tr * 4099, 71);
  const cl = h0 + (h1 - h0) * f * f * (3 - 2 * f);
  // 밀도: 안쪽 1 → 바깥 0, 덩어리가 ±amp/2만큼 밀어 경계가 들쭉날쭉. 칸마다 난수가 확률보다 작으면 도트
  const s = (r - D_R0) / (R_OUT - D_R0);
  const d = sstep(D_LO, D_HI, 1 - s + (cl - 0.5) * D_AMP);
  const p = D_PMAX * d * d * Math.sqrt(d);
  return h < p ? D_LIFT * (1 - p) : -1;
}

/**
 * 원반 한 점의 단계(0 … NT−1, 실수)
 * @param {ReturnType<typeof bakeDisk>} dk @param {number} r @param {number} phi 원반 위 각도 @param {number} g @param {number} sec 장면 초 @param {number} k 원반을 만난 차례(홀수 = 반대쪽 면)
 */
export function diskTone(dk, r, phi, g, sec, k) {
  const ri = ringOf(r);
  const j = (ri / BAND) | 0;
  let a = phi / TAU - dk.turns[ri] * (sec / T);         // 고리가 돈 만큼 무늬를 되돌려 읽는다
  a -= Math.floor(a);
  const I = emission(r) * dk.base[j] * dk.tex[j * L + ((a * L) | 0)] * Math.pow(g, DOPPLER);
  if (I <= 1e-6) return 0;
  return clamp((Math.log2(I) + TONE.c) * TONE.k - (k & 1 ? FACE_DARK : 0), 0, NT - 1);
}

/** 실수 단계 → 정수 단계: 소수가 .5 둘레 DITH_W 안이면 바둑판(x + y 홀짝)으로 위·아래 @param {number} q @param {number} x @param {number} y */
export function toneIndex(q, x, y) {
  const i = Math.floor(q), f = q - i;
  if (Math.abs(f - 0.5) < DITH_W * 0.5) return Math.min(NT - 1, i + ((x + y) & 1));
  return Math.min(NT - 1, f < 0.5 ? i : i + 1);
}
