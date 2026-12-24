// 팔레트 고르기 (한 번 돌려 palette.js의 SKYPAL을 만든 도구): 여러 시점·블랙홀 자리에서 은하수 하늘 색을 모아
// Oklab에서 k-평균으로 SKY_N색을 고르고 16비트(RGB555, 채널마다 8 단위)로 맞춘다. 원반 램프·검정·별 흰색은 palette.js에 따로 있다.
// 쓰기 (03_코드/src에서): node tools/make-palette.mjs [색 수] > /tmp/skypal.txt
globalThis.performance ??= /** @type {any} */ ({ now: () => Date.now() });
import { buildLens, buildInverse } from '../lens.js';
import { bakeSky } from '../sky.js';
import { bakeDisk } from '../disk.js';
import { makeRays, viewFrame, VIEW0, DEG } from '../view.js';
import { createRenderer } from '../render.js';
import { W, H, BH, skyAt } from '../period.js';

const SKY_N = Number(process.argv[2] || 44);
const lens = buildLens(), sky = bakeSky(), disk = bakeDisk(), rays = makeRays();
const R = createRenderer({ lens, inv: buildInverse(lens), sky, disk, rays });
const lin = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const ok = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ b) => {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
/** @type {number[][]} */ const pts = [];
// v1.2: 블랙홀은 가운데 고정 → 하늘 회전 시각 6개 × 기본 시점 + 돌린 시점 3개
const shots = [[0, VIEW0], [40, VIEW0], [90, VIEW0], [150, VIEW0], [200, VIEW0],
  [0, { ...VIEW0, el: 50 * DEG }], [60, { ...VIEW0, az: VIEW0.az + 120 * DEG }], [120, { ...VIEW0, az: VIEW0.az + 220 * DEG, el: -30 * DEG }]];
for (const [sec, v] of shots) {
  R.full(BH, viewFrame(/** @type {any} */ (v), skyAt(Number(sec) * 60).psi), 0);
  for (let p = 0; p < W * H; p += 3) {
    if (R.flat[p]) continue;                          // 원반·별 도트(팔레트 색 그대로)는 빼고 하늘만
    const r = R.out[p * 3], g = R.out[p * 3 + 1], b = R.out[p * 3 + 2];
    pts.push(ok(Math.min(1, r), Math.min(1, g), Math.min(1, b)));
  }
}
// k-평균 (밝기 쪽에 가중을 조금: 어두운 남색이 대부분이라 밝은 띠·별 색이 묻히지 않게 뽑을 때 고르게)
let C = []; for (let k = 0; k < SKY_N; k++) C.push(pts[Math.floor((k + 0.5) / SKY_N * pts.length * 0.999)].slice());
pts.sort((a, b) => a[0] - b[0]);
C = []; for (let k = 0; k < SKY_N; k++) C.push(pts[Math.floor(Math.pow((k + 0.5) / SKY_N, 0.6) * (pts.length - 1))].slice());
for (let it = 0; it < 18; it++) {
  const sum = C.map(() => [0, 0, 0, 0]);
  for (const q of pts) {
    let best = 0, bd = 1e9;
    for (let k = 0; k < SKY_N; k++) { const c = C[k], d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (d < bd) { bd = d; best = k; } }
    const w = 0.35 + q[0];
    sum[best][0] += q[0] * w; sum[best][1] += q[1] * w; sum[best][2] += q[2] * w; sum[best][3] += w;
  }
  C = C.map((c, k) => (sum[k][3] > 0 ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : c));
}
// Oklab → sRGB → RGB555
const toHex = (/** @type {number[]} */ c) => {
  const [L, a, b] = c;
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const g = (/** @type {number} */ x) => { x = Math.max(0, Math.min(1, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
  return rgb.map((x) => Math.min(248, Math.round(g(x) * 255 / 8) * 8));
};
const hex = [...new Set(C.sort((a, b) => a[0] - b[0]).map(toHex).map(([r, g, b]) => (r << 16) | (g << 8) | b))];
console.log(`// ${hex.length}색 (${pts.length}점)`);
console.log('[' + hex.map((h) => '0x' + h.toString(16).padStart(6, '0')).join(', ') + ']');
