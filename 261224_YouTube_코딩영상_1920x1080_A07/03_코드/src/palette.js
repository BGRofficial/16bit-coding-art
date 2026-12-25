// @ts-check
// 색: 모든 도트는 아래 팔레트의 색 중 하나다 (RGB555, 채널마다 8 단위). 계산한 하늘 색(빛 휘어짐)은 quant.js가
// 경계 둘레만 바둑판으로 흔든 뒤 Oklab에서 가장 가까운 팔레트 색으로 맞춘다 (엔진의 팔레트 맞춤과 같은 기준이라 엔진을 거쳐도 그대로).
// 원반·광자 고리(주황 5단계)와 별 도트(13색)는 팔레트 색을 그대로 칠한다.
import { DISK_RAMP } from './disk.js';
import { STAR_COLORS } from './stars.js';

const r5 = (/** @type {number} */ c) => {
  const f = (/** @type {number} */ s) => Math.min(248, Math.round(((c >> s) & 255) / 8) * 8);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
const R = (/** @type {number[]} */ a) => a.map(r5);

// 하늘(은하수·우주): tools/make-palette.mjs 64가 여러 시점·하늘 회전 시각의 하늘 색을 모아 Oklab k-평균으로 고른 35색 (v1.2, 별 도트·원반은 빼고)
export const SKYPAL = [0x000000, 0x000008, 0x000808, 0x080808, 0x080810, 0x081018, 0x101018, 0x101020, 0x101820, 0x181820, 0x181828,
  0x201820, 0x202028, 0x202030, 0x282028, 0x282828, 0x282838, 0x302830, 0x303030, 0x303040, 0x303048, 0x383038, 0x383848, 0x403840,
  0x404050, 0x504848, 0x484860, 0x604860, 0x605850, 0x605878, 0x706860, 0x787898, 0x907870, 0xb09898, 0xe0c0b0];
// 손으로 더한 색: 밝은 띠(은하 중심 크림색·바깥 푸른 흰색), 분홍 성운, 청록 성운, 그림자 검정 — k-평균에서는 넓이가 작아 빠지는 것들
export const ACCENT = R([0xb8a890, 0xd0c0a0, 0xe8d8b8, 0x98a0b8, 0xb8c0d8, 0xd0d8f0, 0x683848, 0x885068, 0xb06880, 0xd090a8,
  0x305058, 0x508088, 0x000000]);
// 강착원반 5단계 (disk.js DISK_RAMP를 RGB555로)
export const DISK = R(DISK_RAMP);

/** 팔레트: 위 색 전부 (중복 없이, 최대 256) */
export const COLORS = [...new Set([...SKYPAL, ...ACCENT, ...DISK, ...STAR_COLORS])];
