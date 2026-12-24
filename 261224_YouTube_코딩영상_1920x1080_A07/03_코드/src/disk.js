// @ts-check
// 강착원반: 블랙홀 둘레를 도는 뜨거운 가스. 안쪽(ISCO 6M)에서 바깥(18M)까지 고리 여러 줄로 나눠, 고리마다 케플러 속도로 돈다
// (안쪽일수록 빠름). 고리마다 한 바퀴(T초)에 정수 번 돌아 루프가 이어진다. 무늬는 고리를 따라 늘어진 결(줄무늬·덩어리).
// 밝기 = 반지름별 방출(얇은 원반 식, 안쪽 끝 근처가 가장 밝음) × 결 × g^DOPPLER (g = 관측 진동수 / 방출 진동수:
//   중력 적색편이 √(1 − 3M/r)와 회전 속도의 도플러 효과를 함께 담은 값. 다가오는 쪽 g > 1 → 밝고 하얗게, 멀어지는 쪽 g < 1 → 어둡고 붉게).
// 색은 밝기 하나로 정한다: 어두운 적갈색 → 빨강 → 주황 → 호박색 → 복숭앗빛 흰색 (뜨겁고 밝을수록 흰색 쪽, 흑체 색의 흐름을 줄인 것).
import { T, SPIN, rng, TAU, clamp, sstep, lerp } from './period.js';
import { R_IN, R_OUT, R_FADE } from './lens.js';

export const DOPPLER = 2.0;                       // 밝기 ∝ g^2 (실제 빛의 세기는 g^3~g^4 — 대비가 너무 커 줄인 연출)
export const RING_W = 0.3;                        // 고리 한 줄 너비 (M)
export const NRING = Math.ceil((R_OUT - R_IN) / RING_W);
const L = 256;                                    // 고리 한 바퀴 무늬 칸 수

// 원반 색 램프 (sRGB, 어두움 → 밝음): GIF의 주황·빨강이 바탕, 가장 뜨거운 곳만 IMG_0613의 흰 복숭앗빛까지
export const DISK_RAMP = [0x0e0303, 0x260605, 0x420a05, 0x621204, 0x861e05, 0xa62e06, 0xc24408, 0xda5c0c, 0xee7814,
  0xf69628, 0xfab446, 0xfdcc70, 0xffdea0, 0xffeccc, 0xfff8ee];

/** 원반 무늬를 굽는다 (고리마다 돌기 횟수·밝기·한 바퀴 무늬) @param {number} seed */
export function bakeDisk(seed = 3) {
  const R = rng(seed);
  const turns = new Int32Array(NRING), base = new Float32Array(NRING), tex = new Float32Array(NRING * L);
  for (let k = 0; k < NRING; k++) {
    const r = R_IN + (k + 0.5) * RING_W;
    turns[k] = Math.max(1, Math.round(SPIN.turnsInner * Math.pow(R_IN / r, 1.5)));   // 케플러: 각속도 ∝ r^−1.5
    base[k] = 0.45 + 0.75 * R() * R() + (R() < 0.14 ? -0.3 : 0);                    // 고리마다 밝기 (가끔 어두운 틈)
    // 한 바퀴 무늬: 정수 배음 몇 개의 합 → 이음매 없이 둥글게 이어짐. 길게 늘어진 밝은 덩어리와 어두운 틈
    const H = 7, amp = [], fr = [], ph = [];
    for (let h = 0; h < H; h++) { fr.push(1 + Math.floor(R() * (3 + h * 4))); amp.push(1 / (1 + h * 0.6)); ph.push(R() * TAU); }
    for (let i = 0; i < L; i++) {
      const a = (i / L) * TAU;
      let s = 0, n = 0;
      for (let h = 0; h < H; h++) { s += amp[h] * Math.sin(fr[h] * a + ph[h]); n += amp[h]; }
      const v = 0.5 + 0.5 * (s / n) * 1.6;
      tex[k * L + i] = clamp(0.32 + 1.2 * sstep(0.2, 0.95, v), 0.25, 1.6);
    }
  }
  return { turns, base, tex };
}

/** 반지름별 방출(얇은 원반, 안쪽 끝에서 0 → r ≈ 8.2M에서 가장 밝음 → 바깥으로 줄어듦), 가장 밝은 곳 = 1 @param {number} r */
export function emission(r) {
  const x = R_IN / r;
  return (x * x * x * (1 - Math.sqrt(x))) / 0.056662;   // 최댓값: x = 36/49일 때 (36/49)^3 · (1 − 6/7) ≈ 0.056662
}

/** 원반의 덮는 정도(불투명도): 안쪽 끝은 또렷하게, 바깥 13–18M에서 흐려짐 @param {number} r */
export function diskAlpha(r) {
  return sstep(R_IN, R_IN + 0.35, r) * (1 - sstep(R_FADE, R_OUT, r));
}

/**
 * 원반 한 점의 관측 밝기 (램프에 넣기 전)
 * @param {ReturnType<typeof bakeDisk>} dk @param {number} r @param {number} phi 원반 위 각도 @param {number} g @param {number} sec 장면 초
 */
export function diskIntensity(dk, r, phi, g, sec) {
  let k = Math.floor((r - R_IN) / RING_W);
  if (k < 0) k = 0; else if (k >= NRING) k = NRING - 1;
  let a = phi / TAU - dk.turns[k] * (sec / T);          // 고리가 돈 만큼 무늬를 되돌려 읽는다
  a -= Math.floor(a);
  const tx = dk.tex[k * L + ((a * L) | 0)];
  const fr = (r - R_IN) / RING_W - k;                    // 고리 안 위치: 가장자리 쪽을 조금 어둡게 (결 사이 가는 틈)
  const edge = 0.82 + 0.18 * Math.sin(fr * Math.PI);
  return emission(r) * dk.base[k] * tx * edge * Math.pow(g, DOPPLER);
}

/** 밝기 → 램프 자리(0 … 14, 실수) @param {number} I */
export function diskQ(I) {
  if (I <= 1e-5) return 0;
  return clamp((Math.log2(I) + 6.5) * 1.9, 0, DISK_RAMP.length - 1);
}

/** 램프 자리 → sRGB(0–1) 세 값 (두 칸 사이는 섞음; 도트 점무늬는 마지막 색 맞춤에서) @param {number} q @param {Float32Array | number[]} o @param {number} k 곱 */
export function rampRGB(q, o, k = 1) {
  const n = DISK_RAMP.length, i = Math.min(n - 2, Math.floor(q)), f = q - i;
  const a = DISK_RAMP[i], b = DISK_RAMP[i + 1];
  o[0] += k * lerp((a >> 16) & 255, (b >> 16) & 255, f) / 255;
  o[1] += k * lerp((a >> 8) & 255, (b >> 8) & 255, f) / 255;
  o[2] += k * lerp(a & 255, b & 255, f) / 255;
}
