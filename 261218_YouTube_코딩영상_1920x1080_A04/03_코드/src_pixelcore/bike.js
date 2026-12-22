// @ts-check
// 오토바이와 라이더. 실루엣·재질 색은 제미나이 픽셀 아트에서 잰 표(art.js), 면 방향과 빛은 새로 만든다.
// 부품: 바퀴(코드가 돌린다) · 차체 · 팔다리 · 판초(한 장의 천: 테두리를 통째로 움직여 다시 채운다) · 헬멧
import { PixelBuf } from './engine/pixelcore.js';
import { ART } from './art.js';
import { W, H, T, TAU, PTOT, PER, fract, clamp, sstep, nP, gustAt, mix } from './period.js';
import { SEAMS, ZB } from './world.js';

const AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/!#$%&()*,-:;<=>?@[]^_{|}~';
const RGB = ART.pal.map((/** @type {string} */ h) => parseInt(h, 16));
const SC = 1.5, OX = 114, OY = 69;                                      // 아트 도트 → 화면 도트 1.5배, 그림 왼쪽 위의 화면 자리
const SW = Math.round(ART.w * SC), SH = Math.round(ART.h * SC);
export const REV = 306;                                                 // 한 바퀴(루프)에 바퀴가 도는 횟수
const WHEEL_R = 20.25, RW = [149.25, 173.25], FW = [239.6, 173.4];       // 바퀴 반지름·가운데 (화면 도트)
const Z_WHEEL = 0.41, Z_BODY = 0.40, Z_RIDER = 0.39, Z_PONCHO = 0.375, Z_PACK = 0.37, Z_HEAD = 0.36;

const lum = (/** @type {number} */ c) => 0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);
/** 재질 무리: 1 어두운 선 2 초록 3 갈색·주황 4 청바지 5 은색 6 빨강 @param {number} c */
function group(c) {
  const r = c >> 16, g = (c >> 8) & 255, b = c & 255, ch = Math.max(r, g, b) - Math.min(r, g, b), l = lum(c);
  if (l < 62 && ch < 26) return 1;
  if (r > 150 && g < 90) return 6;
  if (g > r + 4 && g > b + 8) return 2;
  if (r > b + 18) return 3;
  if (b > r + 12 && l < 160) return 4;
  return l < 80 ? 1 : 5;
}

// ---- 아트 → 부품 네 장 (가려진 자리는 5칸 늘려 메운다) → 3배로 이어 준 뒤 2×2 다수결 = 1.5배 ----
function artParts() {
  const { w, h } = ART, lab = new Uint8Array(w * h), L = [0, 1, 2, 3].map(() => new Int16Array(w * h).fill(-1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = ART.px[y][x]; if (c === '.') continue;
    let k = +ART.lb[y][x], v = AL.indexOf(c);
    const ax = ART.x0 + x, ay = ART.y0 + y, g = group(RGB[v]);
    // 거울·바구니·앞 포크는 원본에서 배경과 섞여 일부만 남았다 → 비우고 화면 도트로 다시 그린다
    if (k <= 2 && ay < 78 && ax >= 134 && ax <= 146) continue;
    if (k === 1 && ax >= 149 && ay >= 82 && ay <= 93) continue;
    if (k === 1 && ax >= 152 && ay > 93 && ay <= 97 && g !== 2) continue;
    if (k === 1 && Math.hypot(ax + 0.5 - 159.75, ay + 0.5 - 115.75) < 13.8 && g !== 2) continue;
    if (k <= 2 && ax >= 122 && ax <= 130 && ay >= 95 && ay <= 107 && g !== 2 && lum(RGB[v]) > 112) continue;   // 다리와 차체 사이로 비친 배경
    if (k === 4 && ax < 116) continue;                                   // 헬멧 뒤의 떨어진 흰 점
    lab[y * w + x] = k; L[k - 1][y * w + x] = v;
  }
  for (let k = 1; k < 4; k++) {
    const A = L[k - 1];
    for (let pass = 0; pass < 5; pass++) {
      const B = A.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x; if (A[p] >= 0 || lab[p] <= k) continue;
        for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && A[yy * w + xx] >= 0) { B[p] = A[yy * w + xx]; break; }
        }
      }
      A.set(B);
    }
  }
  return L.map((l) => half(scale3x(l, w, h), w * 3, h * 3));
}
/** @param {Int16Array} src */
function scale3x(src, /** @type {number} */ w, /** @type {number} */ h) {
  const W3 = w * 3, out = new Int16Array(W3 * h * 3), e = new Int16Array(9);
  const at = (/** @type {number} */ x, /** @type {number} */ y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : src[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const A = at(x - 1, y - 1), B = at(x, y - 1), C = at(x + 1, y - 1), D = at(x - 1, y), E = at(x, y), F = at(x + 1, y), G = at(x - 1, y + 1), Q = at(x, y + 1), I = at(x + 1, y + 1);
    e.fill(E);
    if (B !== Q && D !== F) {
      if (D === B) e[0] = D;
      if ((D === B && E !== C) || (B === F && E !== A)) e[1] = B;
      if (B === F) e[2] = F;
      if ((D === B && E !== G) || (D === Q && E !== A)) e[3] = D;
      if ((B === F && E !== I) || (Q === F && E !== C)) e[5] = F;
      if (D === Q) e[6] = D;
      if ((D === Q && E !== I) || (Q === F && E !== G)) e[7] = Q;
      if (Q === F) e[8] = F;
    }
    for (let k = 0; k < 9; k++) out[(y * 3 + ((k / 3) | 0)) * W3 + x * 3 + (k % 3)] = e[k];
  }
  return out;
}
/** @param {Int16Array} s3 */
function half(s3, /** @type {number} */ w3, /** @type {number} */ h3) {
  const out = new Int16Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const q = [s3[2 * y * w3 + 2 * x], s3[2 * y * w3 + 2 * x + 1], s3[(2 * y + 1) * w3 + 2 * x], s3[(2 * y + 1) * w3 + 2 * x + 1]];
    let bn = -1, v = -1;
    for (const c of q) { let n = 0; for (const d of q) if (d === c) n++; if (n > bn || (n === bn && v < 0 && c >= 0)) { bn = n; v = c; } }
    out[y * SW + x] = v;
  }
  return out;
}

// ---- 면 방향: 같은 재질 덩어리를 부풀린 것처럼 (가장자리로 갈수록 바깥을 본다) ----
/** @param {Float32Array} a 상자 흐림 한 번 */
function blur(a, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += x + k >= 0 && x + k < w ? a[y * w + x + k] : 0; t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += y + k >= 0 && y + k < h ? t[(y + k) * w + x] : 0; o[y * w + x] = s / n; }
  return o;
}
/** @param {(i: number) => boolean} inside @param {Float32Array} nx @param {Float32Array} ny */
function inflate(inside, /** @type {number} */ w, /** @type {number} */ h, nx, ny, r = 2, gain = 3.4) {
  const m = new Float32Array(w * h); for (let i = 0; i < w * h; i++) m[i] = inside(i) ? 1 : 0;
  const a = blur(blur(m, w, h, r), w, h, r), b = blur(blur(m, w, h, r * 2 + 1), w, h, r * 2 + 1);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!m[i]) continue;
    nx[i] = -((a[i + 1] - a[i - 1]) + 1.6 * (b[i + 1] - b[i - 1])) * gain; ny[i] = -((a[i + w] - a[i - w]) + 1.6 * (b[i + w] - b[i - w])) * gain;
  }
}
const qn = (/** @type {number} */ v) => clamp(Math.round(v * 4) / 4, -0.85, 0.85);

/** 부품 한 장: 색 + 면 방향 + 스스로 빛나는 정도 @param {Int16Array} idx @param {number} part */
function dress(idx, part) {
  const n = SW * SH, col = new Int32Array(n).fill(-1), nx = new Float32Array(n), ny = new Float32Array(n), em = new Uint8Array(n), g = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (idx[i] >= 0) { col[i] = RGB[idx[i]]; g[i] = group(col[i]); }
  for (const k of [2, 3, 4, 5]) inflate((i) => g[i] === k, SW, SH, nx, ny, k === 5 ? 1 : 2, k === 4 ? 3 : 2.3);
  // 면 방향을 세 단계로만: 빛의 경계가 도트 덩어리로 또렷하게 떨어진다
  for (let i = 0; i < n; i++) { nx[i] = nx[i] > 0.34 ? 0.5 : nx[i] < -0.34 ? -0.5 : 0; ny[i] = ny[i] > 0.4 ? 0.5 : ny[i] < -0.4 ? -0.5 : 0; }
  // 칠해진 명암을 재질 색 쪽으로 눌러 둔다 (밝고 어두움은 엔진의 해가 다시 만든다)
  const MEAN = /** @type {Record<number, number>} */ ({ 2: 0x7c9a6a, 3: 0xa8663a, 4: 0x4e6a80 }), KEEP = /** @type {Record<number, number>} */ ({ 2: 1, 3: 0.95, 4: 0.9 });
  for (let i = 0; i < n; i++) {
    if (col[i] < 0) continue;
    if (g[i] === 3 && lum(col[i]) < 82) { col[i] = mix(0x5a3a26, col[i], 0.7); continue; }              // 부츠·장갑
    if (KEEP[g[i]]) col[i] = mix(MEAN[g[i]], col[i], lum(col[i]) > lum(MEAN[g[i]]) ? KEEP[g[i]] * 0.8 : KEEP[g[i]]);
    if (g[i] === 5) col[i] = mix(0x000000, col[i], 0.82);
    if (g[i] === 6) em[i] = 44;
  }
  if (part === 4) {                                                     // 헬멧: 공. 바이저는 매끈한 판
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x; if (col[i] < 0) continue;
      const ex = (x + OX + 0.5 - 183.4) / 12.5, ey = (y + OY + 0.5 - 87) / 12.5, l = lum(col[i]);
      if (l > 78) { nx[i] = 0.35; ny[i] = -0.2; } else { nx[i] = ex * 0.9; ny[i] = ey * 0.9; }
    }
  }
  return { col, nx, ny, em, g };
}

// ---- 판초 ----
const P0 = [119, 64], FD = [-0.723, 0.691], FN = [0.691, 0.723];         // 어깨, 흐름 방향(어깨 → 자락 끝), 가로 방향 (아트 좌표)
const K1 = PER(2.1), K2 = PER(3.6), K3 = PER(7.3), KPF = PER(1.3), KPD = PER(0.45);
export const POSES = T * 15;                                           // 판초 자세 수: 초당 15장
const PM = 12, PX0 = 118 - PM, PY0 = 78 - PM;                           // 판초 작업판의 화면 자리
const PWD = 92 + 2 * PM, PHT = 66 + 2 * PM;
/** 자유도: 어깨에서 멀수록 크다. 옷깃 둘레 말고는 어디도 0이 아니다 (멈춘 곳이 있으면 '뚝 끊겨' 보인다) */
const freeW = (/** @type {number} */ ax, /** @type {number} */ ay) => Math.max(clamp(((119 - ax) * 0.75 + (ay - 64) * 0.66) / 24), 0.3 * sstep(65, 75, ay));
// ---- 배낭 (v1.1): 원본 그림에서 등에 멘 검은 배낭. 판초 위에 따로 얹고, 몸통을 반 박자 늦게 따라 1~2도트 들썩인다 ----
/** 배낭의 오른쪽 아래 가장자리(멜빵 선): [줄 y, 그 줄에서 배낭이 끝나는 x] (아트 좌표, 픽셀 아트의 밝은 선을 따라 잰 것) */
const PACK_EDGE = [[67, 113.5], [69, 113.5], [70, 112.5], [72, 111.5], [73, 111.5], [75, 110.5], [76, 110.5], [77, 109.5], [78, 108.5], [79, 107.5], [80, 106.5], [81, 105.5], [82, 103.5], [83, 101.5], [83.5, 98]];
/** 아트 좌표의 점이 배낭 안인가 @param {number} ax @param {number} ay */
function inPack(ax, ay) {
  const E = PACK_EDGE; if (ay < 66.5 || ay > E[E.length - 1][0]) return false;
  let k = 0; while (k < E.length - 2 && ay > E[k + 1][0]) k++;
  const [y0, x0] = E[k], [y1, x1] = E[k + 1];
  return ax <= (ay <= y0 ? x0 : x0 + (x1 - x0) * (ay - y0) / (y1 - y0)) + 0.5;
}
/** 배낭에 눌린 정도 0~1 (판초 작업판 위, createBike가 채운다): 배낭 둘레의 천은 덜 움직인다. 0이 되지는 않는다 */
let packSoft = new Float32Array(0);
const packAt = (/** @type {number} */ ax, /** @type {number} */ ay) => { if (!packSoft.length) return 0; const x = Math.round(ax * SC - PX0 - 0.5), y = Math.round(ay * SC - PY0 - 0.5); return x >= 0 && y >= 0 && x < PWD && y < PHT ? packSoft[y * PWD + x] : 0; };
/** 천 위의 한 점이 옮겨 가는 양 (화면 도트) @param {number} ax @param {number} ay @param {number} pt @param {number} g @param {number[]} out */
function sway(ax, ay, pt, g, out) {
  const damp = 1 - 0.65 * packAt(ax, ay), w = freeW(ax, ay), u = (ax - P0[0]) * FD[0] + (ay - P0[1]) * FD[1], A = 3.0 * g, hem = sstep(84, 93, ay) * sstep(98, 104, ax);
  const p1 = TAU * (K1 * pt - u / 42), p2 = TAU * (K2 * pt - u / 25) + 0.3, p3 = TAU * (K3 * pt - u / 17), w2 = Math.pow(w, 1.35) * (1 - 0.15 * hem);
  out[1] = -(w2 * A * (0.72 * Math.sin(p1) + 0.34 * Math.sin(p2)) + Math.pow(w, 4) * 0.6 * Math.sin(p3));
  const stretch = 4 * clamp((g - 0.95) / 0.4) * Math.pow(w, 3) * sstep(106, 97, ax);
  out[0] = w2 * A * (0.34 * Math.sin(p1 + 1.9) + 0.16 * Math.sin(p2 + 1.2)) - stretch;
  out[0] *= damp; out[1] *= damp;
  return out;
}
/** 마스크의 바깥 테두리를 한 바퀴 (도트 모서리를 따라) → 둥글린 다각형 @param {(x: number, y: number) => boolean} inn */
function contour(inn, /** @type {number} */ w, /** @type {number} */ h) {
  /** @type {Map<string, number[][]>} */ const E = new Map();
  const add = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => { const k = a + ',' + b; if (!E.has(k)) E.set(k, []); /** @type {number[][]} */ (E.get(k)).push([c, d]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inn(x, y)) {
    if (!inn(x, y - 1)) add(x, y, x + 1, y); if (!inn(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!inn(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!inn(x - 1, y)) add(x, y + 1, x, y);
  }
  /** @type {number[][]} */ let best = [];
  for (const start of [...E.keys()]) {
    let cur = start.split(',').map(Number); const loop = [];
    for (;;) { const l = E.get(cur.join()); if (!l || !l.length) break; loop.push(cur); cur = /** @type {number[]} */ (l.pop()); if (cur.join() === start) break; }
    if (loop.length > best.length) best = loop;
  }
  const n = best.length;
  return best.map((_, i) => { let sx = 0, sy = 0; for (let k = -2; k <= 2; k++) { const p = best[(i + k + n) % n]; const q = k === 0 ? 2 : 1; sx += p[0] * q; sy += p[1] * q; } return [sx / 6, sy / 6]; });
}

// ---- v1.4 팔: 어깨에서 손으로 내려오는 팔을 판초와 같은 천으로 ----
// 원본 아트는 팔뚝을 카키·올리브 소매로 칠했다. 그대로 옮기면 판초 안의 팔 띠는 가장 밝은 단계(2)로, 손 쪽 소매는 갈색 쪽으로 떨어지고,
// 가장자리라 면도 오른쪽(해 반대)을 봐서 청회색·남색 도트가 섞여 판초 몸판과 따로 논다. 그래서 팔 자리에서는
// 색은 판초 바탕(1) + 어두운 줄(0)만 쓰고, 면은 몸판처럼 거의 정면을 보게 눕힌다. 판초 주름(접힘 면 방향)은 그대로 지나간다
/** 팔 자리의 무게 0~1 (화면 좌표): 몸통 오른쪽 선(x≈181)부터 손목까지, 헬멧 턱 아래(y≈97)부터 허벅지 위(y≈126)까지 @param {number} x @param {number} y */
const armW = (x, y) => sstep(178, 184, x) * sstep(94, 100, y) * (1 - sstep(123, 128, y));
const ARM_FLAT = 0.3;                                                   // 팔 자리에서 남기는 가장자리 부풀림 몫

/**
 * 손 쪽 소매(팔 부품의 카키 도트와 그 둘레 어두운 선)를 판초 천으로 바꾼다. 장갑(붉은 갈색)·핸들(소매에서 2도트 넘게 떨어진 검정)·청바지는 그대로
 * @param {ReturnType<typeof dress>} L 팔 부품 @param {Int16Array} idx 그 부품의 아트 색 번호 @param {number[]} CLOTH 판초 세 색
 */
function sleeveAsCloth(L, idx, CLOTH) {
  const n = SW * SH, kh = new Uint8Array(n), m = new Uint8Array(n), t = new Int8Array(n).fill(-1), nx = new Float32Array(n), ny = new Float32Array(n);
  const inBox = (/** @type {number} */ x, /** @type {number} */ y) => x + OX >= 180 && x + OX < 212 && y + OY >= 104 && y + OY < 127;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const i = y * SW + x; if (idx[i] < 0 || !inBox(x, y)) continue;
    const c = RGB[idx[i]]; if (group(c) === 3 && (c >> 16) - (c & 255) <= 50) kh[i] = 1;                  // 카키 소매 (장갑은 r−b가 50 넘음)
  }
  {                                                                                                    // 소매 한 덩어리만 (장갑 안에 박힌 카키 도트는 장갑 몫)
    const id = new Int32Array(n); let best = 0, bn = 0, k = 0;
    for (let p = 0; p < n; p++) if (kh[p] && !id[p]) { k++; let c = 0; const st = [p]; id[p] = k; while (st.length) { const q = /** @type {number} */ (st.pop()); c++; for (const r of [q - 1, q + 1, q - SW, q + SW]) if (r >= 0 && r < n && kh[r] && !id[r]) { id[r] = k; st.push(r); } } if (c > bn) { bn = c; best = k; } }
    for (let p = 0; p < n; p++) if (kh[p] && id[p] !== best) kh[p] = 0;
  }
  for (let y = 2; y < SH - 2; y++) for (let x = 2; x < SW - 2; x++) {
    const i = y * SW + x; if (idx[i] < 0 || !inBox(x, y)) continue;
    if (kh[i]) { m[i] = 1; t[i] = 1; continue; }
    if (group(RGB[idx[i]]) !== 1) continue;
    let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (kh[i + dy * SW + dx]) { near = true; break; }
    if (near) { m[i] = 1; t[i] = 0; }                                                                  // 소매 둘레의 어두운 선
  }
  for (let y = 1; y < SH - 1; y++) for (let x = 1; x < SW - 1; x++) {             // 판초처럼: 어두운 줄은 2도트 이상 이어진 것만
    const i = y * SW + x; if (t[i] !== 0) continue;
    let same = 0; for (const d of [1, -1, SW, -SW, SW + 1, SW - 1, -SW + 1, -SW - 1]) if (t[i + d] === 0) same++;
    if (same < 2) t[i] = 1;
  }
  inflate((i) => m[i] === 1, SW, SH, nx, ny, 2, 2.6);
  for (let i = 0; i < n; i++) if (m[i]) { L.col[i] = CLOTH[t[i]]; L.nx[i] = nx[i] * ARM_FLAT; L.ny[i] = ny[i] * ARM_FLAT; L.g[i] = 1; L.em[i] = 0; }
}

export function createBike() {
  const raw = artParts(), BODY = dress(raw[0], 1), LIMB = dress(raw[1], 2), HEAD = dress(raw[3], 4);
  const play = new PixelBuf(W, H), PR = raw[2];
  play.needMat();
  const MAT = { glossy: 0 };
  play.brush({ mat: { gloss: 0.5 } }); MAT.glossy = play.matId; play.brush({ mat: null });

  // 판초 바탕: 테두리 다각형 + 천 위 색(세 단계)
  const inP = (/** @type {number} */ x, /** @type {number} */ y) => { const sx = x + PX0 - OX, sy = y + PY0 - OY; return sx >= 0 && sy >= 0 && sx < SW && sy < SH && PR[sy * SW + sx] >= 0; };
  const LINE = contour(inP, PWD, PHT);
  const tone = new Int8Array(PWD * PHT).fill(-1);                        // 0 어두운 주름, 1 바탕, 2 밝은 결 (아트에서)
  for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) if (inP(x, y)) { const l = lum(RGB[PR[(y + PY0 - OY) * SW + x + PX0 - OX]]); tone[y * PWD + x] = l < 41 ? 0 : l < 66 ? 1 : 2; }
  for (let y = 1; y < PHT - 1; y++) for (let x = 1; x < PWD - 1; x++) {    // 혼자 떨어진 색 도트는 이웃 색으로 (주름은 2도트 이상의 줄)
    const i = y * PWD + x, t = tone[i]; if (t < 0) continue;
    let same = 0; for (const d of [1, -1, PWD, -PWD, PWD + 1, PWD - 1, -PWD + 1, -PWD - 1]) if (tone[i + d] === t) same++;
    if (same < 2) tone[i] = 1;
  }
  {                                                                     // v1.4 팔 띠: 밝은 단계 없이. 밝은 띠 사이에 끼어 있던 작은 어두운 덩어리(6도트 미만)도 바탕으로
    const arm = (/** @type {number} */ i) => armW(i % PWD + PX0 + 0.5, Math.floor(i / PWD) + PY0 + 0.5) > 0.5;
    for (let i = 0; i < PWD * PHT; i++) if (tone[i] === 2 && arm(i)) tone[i] = 1;
    const seen = new Uint8Array(PWD * PHT);
    for (let p = 0; p < PWD * PHT; p++) {
      if (tone[p] !== 0 || seen[p] || !arm(p)) continue;
      const all = [p], st = [p]; seen[p] = 1;
      while (st.length) { const q = /** @type {number} */ (st.pop()), qx = q % PWD; for (const d of [-1, 1, -PWD, PWD, -PWD - 1, -PWD + 1, PWD - 1, PWD + 1]) { const r = q + d, rx = r % PWD; if (r < 0 || r >= PWD * PHT || Math.abs(rx - qx) > 1 || seen[r] || tone[r] !== 0) continue; seen[r] = 1; st.push(r); all.push(r); } }
      if (all.length < 6) for (const q of all) tone[q] = 1;
    }
  }
  const CLOTH = [0x232326, 0x3a3b3f, 0x4f4f53];
  sleeveAsCloth(LIMB, raw[1], CLOTH);
  // 배낭: 판초 부품에서 배낭 자리만 떼어 따로 그린다. 그 밑의 천은 바탕색으로 남겨 배낭이 들썩여도 구멍이 나지 않는다
  const PACK = new Uint8Array(PWD * PHT), packTone = new Int8Array(PWD * PHT).fill(-1), pkN = { x: new Float32Array(PWD * PHT), y: new Float32Array(PWD * PHT) };
  for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) if (inP(x, y) && inPack((x + PX0 + 0.5) / SC, (y + PY0 + 0.5) / SC)) PACK[y * PWD + x] = 1;
  {
    const id = new Int32Array(PWD * PHT); let best = 0, bn = 0, nid = 0;                // 가장 큰 덩어리만 (떨어진 도트 없이)
    for (let p = 0; p < PWD * PHT; p++) if (PACK[p] && !id[p]) { nid++; let c = 0; const st = [p]; id[p] = nid; while (st.length) { const q = /** @type {number} */ (st.pop()); c++; for (const r of [q - 1, q + 1, q - PWD, q + PWD]) if (PACK[r] && !id[r]) { id[r] = nid; st.push(r); } } if (c > bn) { bn = c; best = nid; } }
    for (let p = 0; p < PWD * PHT; p++) if (PACK[p] && id[p] !== best) PACK[p] = 0;
    const m = new Float32Array(PWD * PHT); for (let i = 0; i < m.length; i++) m[i] = PACK[i];
    packSoft = blur(blur(m, PWD, PHT, 2), PWD, PHT, 2); for (let i = 0; i < m.length; i++) packSoft[i] = Math.min(1, packSoft[i] * 1.6);
  }
  for (let i = 0; i < PWD * PHT; i++) if (PACK[i]) { packTone[i] = tone[i] < 0 ? 1 : tone[i]; tone[i] = 1; }
  inflate((i) => PACK[i] === 1, PWD, PHT, pkN.x, pkN.y, 2, 2.4);                    // 둥근 가방 면: 왼쪽은 해를 보고 오른쪽은 식는다
  for (let i = 0; i < PWD * PHT; i++) { pkN.x[i] = pkN.x[i] > 0.34 ? 0.5 : pkN.x[i] < -0.34 ? -0.5 : 0; pkN.y[i] = pkN.y[i] > 0.4 ? 0.5 : pkN.y[i] < -0.4 ? -0.5 : 0; }
  const PACKC = [0x1a1b20, 0x2a2c33, 0x474a53];                          // 나일론: 판초보다 조금 더 검고 푸른 기
  const mask = new Uint8Array(PWD * PHT), tmp = new Uint8Array(PWD * PHT), pn = { x: new Float32Array(PWD * PHT), y: new Float32Array(PWD * PHT) }, pc = new Int32Array(PWD * PHT), pa = new Uint8Array(PWD * PHT);
  // 판초 밑의 몸통: 천이 들려도 뒤 풍경이 비치지 않게 하는 어두운 속옷 (자유도가 작은 곳 안쪽만)
  const under = new Uint8Array(PWD * PHT);
  for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) {
    let ok = freeW((x + PX0 + 0.5) / SC, (y + PY0 + 0.5) / SC) < 0.62;
    for (let d = 1; d <= 4 && ok; d++) ok = inP(x - d, y) && inP(x + d, y) && inP(x, y + d) && inP(x, y - d);
    under[y * PWD + x] = ok ? 1 : 0;
  }
  const GX0 = 130, GX1 = 212, GY0 = 112, GY1 = 152, GW = GX1 - GX0, seenGap = new Uint8Array(GW * (GY1 - GY0));
  let poseKey = -1; const stat = { loose: 0, filled: 0, size: 0, pack: [0, 0], body: 0, rider: 0, pose: 0, bump: { f: [0, 0], r: [0, 0] } };

  /** 판초 자세 하나: 테두리를 옮겨 안을 채운다 → 언제나 한 덩어리 @param {number} pose */
  function poncho(pose) {
    if (pose === poseKey) return; poseKey = pose;
    const pt = pose / POSES, g = gustAt(pt), o = [0, 0];
    const V = LINE.map(([x, y]) => { sway((x + PX0) / SC, (y + PY0) / SC, pt, g, o); return [x + o[0], y + o[1]]; }), n = V.length;
    mask.fill(0);
    for (let y = 0; y < PHT; y++) {                                      // 줄마다 감긴 수가 0이 아닌 곳을 채운다
      const yc = y + 0.5; /** @type {number[][]} */ const X = [];
      for (let i = 0; i < n; i++) { const a = V[i], b = V[(i + 1) % n]; if ((a[1] <= yc) !== (b[1] <= yc)) X.push([a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]); }
      X.sort((p, q) => p[0] - q[0]);
      for (let k = 0, wn = 0; k < X.length - 1; k++) { wn += X[k][1]; if (wn !== 0) for (let x = Math.max(0, Math.ceil(X[k][0] - 0.5)); x < Math.min(PWD, X[k + 1][0] - 0.5); x++) mask[y * PWD + x] = 1; }
    }
    // 가는 끝 다듬기: 상하좌우 이웃이 하나 이하인 도트를 지우고, 가장 큰 덩어리만 남기고, 안의 빈칸을 메운다
    for (let pass = 0, gone = 1; gone && pass < 6; pass++) { gone = 0; tmp.set(mask); for (let y = 1; y < PHT - 1; y++) for (let x = 1; x < PWD - 1; x++) { const i = y * PWD + x; if (tmp[i] && tmp[i - 1] + tmp[i + 1] + tmp[i - PWD] + tmp[i + PWD] <= 1) { mask[i] = 0; gone++; } } }
    tmp.fill(0); let best = 0, bn = 0, id = 1; const st = [];
    for (let p = 0; p < PWD * PHT; p++) if (mask[p] && !tmp[p]) {
      id++; let c = 0; tmp[p] = id; st.push(p);
      while (st.length) { const q = /** @type {number} */ (st.pop()); c++; for (const r of [q - 1, q + 1, q - PWD, q + PWD]) if (mask[r] && !tmp[r]) { tmp[r] = id; st.push(r); } }
      if (c > bn) { bn = c; best = id; }
    }
    stat.loose = 0; stat.size = bn;
    for (let p = 0; p < PWD * PHT; p++) if (mask[p] && tmp[p] !== best) { mask[p] = 0; stat.loose++; }
    stat.filled = 0;
    for (let y = 1; y < PHT - 1; y++) for (let x = 1; x < PWD - 1; x++) { const i = y * PWD + x; if (!mask[i] && mask[i - 1] + mask[i + 1] + mask[i - PWD] + mask[i + PWD] >= 3) { mask[i] = 1; stat.filled++; } }
    // 천의 면: 가장자리 부풀림 + 어깨에서 자락으로 뻗는 주름 골·마루 + 자락 쪽으로 흐르는 큰 물결. 빛이 이걸 읽는다
    pn.x.fill(0); pn.y.fill(0); inflate((i) => mask[i] === 1, PWD, PHT, pn.x, pn.y, 2, 2.6);
    for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) { const i = y * PWD + x, f = 1 - (1 - ARM_FLAT) * armW(x + PX0 + 0.5, y + PY0 + 0.5); pn.x[i] *= f; pn.y[i] *= f; }   // v1.4 팔 자리: 몸판처럼 정면 쪽으로
    for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) {
      const i = y * PWD + x; if (!mask[i]) continue;
      let ax = (x + PX0 + 0.5) / SC, ay = (y + PY0 + 0.5) / SC;
      sway(ax, ay, pt, g, o); sway(ax - o[0] / SC, ay - o[1] / SC, pt, g, o); const sx = x - Math.round(o[0]), sy = y - Math.round(o[1]);   // 옮기기 전 천 위의 자리
      ax -= o[0] / SC; ay -= o[1] / SC;
      const u = (ax - P0[0]) * FD[0] + (ay - P0[1]) * FD[1], v = (ax - P0[0]) * FN[0] + (ay - P0[1]) * FN[1];
      const q = v / 7.5 + 0.9 * nP(v / 11 + 40, 999, 5) + 0.24 * Math.sin(TAU * (KPF * pt - u / 34)) + 0.1 * Math.sin(u * 0.21);
      const k = Math.floor(q), uS = 9 + 9 * (0.5 + 0.5 * Math.sin(TAU * KPD * pt + 1.7 * k)), am = sstep(uS, uS + 9, u);   // 주름은 자락 끝에서 자라 올라왔다 물러난다
      const sl = Math.sin(TAU * q) * 0.95 * am, bil = Math.sin(TAU * (K1 * pt - u / 42)) * 0.5 * freeW(ax, ay);
      pn.x[i] += sl * FN[0] + bil * FD[0]; pn.y[i] += sl * FN[1] + bil * FD[1];
      let t = sx >= 0 && sy >= 0 && sx < PWD && sy < PHT ? tone[sy * PWD + sx] : 1; if (t < 0) t = 1;
      pc[i] = CLOTH[t]; pa[i] = am > 0.5 && Math.cos(TAU * q) < -0.82 ? 130 : 0;
    }
  }

  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c, nx = 0, ny = 0, emis = 0, ao = 0, m = 0) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4, a = play.albedo, u = play.aux, mt = /** @type {Uint8Array} */ (play.mat);
    a[i] = c >> 16; a[i + 1] = (c >> 8) & 255; a[i + 2] = c & 255; a[i + 3] = 0;
    u[i] = zb; u[i + 1] = emis; u[i + 2] = Math.round(qn(nx) * 127 + 128); u[i + 3] = Math.round(qn(ny) * 127 + 128);
    mt[i >> 1] = m; mt[(i >> 1) + 1] = ao;
  };
  let zb = 100;
  const Z = (/** @type {number} */ z) => { zb = Math.round(z * 255); };
  const seg = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ c, nx = 0, ny = 0, m = 0) => {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) put(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), c, nx, ny, 0, 0, m);
  };
  /** @param {ReturnType<typeof dress>} L @param {number} dy 위로 드는 도트 */
  const blit = (L, dy) => { for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = y * SW + x; if (L.col[i] >= 0) put(x + OX, y + OY - dy, L.col[i], L.nx[i], L.ny[i], L.em[i], 0, L.g[i] === 5 ? MAT.glossy : 0); } };

  /** 바퀴: 타이어(둥근 고무) · 림 · 살 10개 · 허브 @param {number[]} c @param {number} th */
  function wheel(c, th, front = false) {
    const [cx, cy] = c, Ro = WHEEL_R, Rt = Ro * 0.80, Rr = Ro * 0.715, Rh = front ? 4.6 : 4.2, sp = [];
    for (let k = 0; k < 10; k++) { const a = th + k * TAU / 10, b = a + (k % 2 ? 0.5 : -0.5); sp.push([2.4 * Math.cos(a), 2.4 * Math.sin(a), Rr * Math.cos(b), Rr * Math.sin(b)]); }
    for (let y = Math.floor(cy - Ro); y <= cy + Ro; y++) for (let x = Math.floor(cx - Ro); x <= cx + Ro; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy); if (r >= Ro) continue;
      const ux = dx / (r || 1), uy = dy / (r || 1);
      if (r >= Rt) { const t = (r - Rt) / (Ro - Rt) * 2 - 1; put(x, y, t > 0.35 ? 0x34343b : t < -0.5 ? 0x1f1f25 : 0x2a2a30, ux * t, uy * t); }
      else if (r >= Rr) put(x, y, r < Rr + 0.7 ? 0x5e626c : 0x979aa4, -ux * 0.6, -uy * 0.6, 0, 0, MAT.glossy);
      else if (r < Rh) { const hole = front && r > 2.6 && Math.sin(3 * (Math.atan2(dy, dx) - th)) > 0.75; put(x, y, r < 1.5 ? 0x4a4d56 : hole ? 0x5e626c : 0x868a94, ux * 0.3, uy * 0.3, 0, 0, MAT.glossy); }
      else if (front && r < 8.6) { const ph = (Math.atan2(dy, dx) - th) / TAU * 9, hole = r > 5.6 && r < 7.6 && fract(ph + r * 0.06) < 0.36; if (r > 5 || fract(ph / 3) < 0.4) put(x, y, hole ? 0x565a65 : r > 7.8 ? 0xa4a8b2 : 0x9296a1, 0, 0, 0, 0, MAT.glossy); }
      else if (!front && r < 6.4) put(x, y, r > 5.6 ? 0x5e626c : fract((Math.atan2(dy, dx) - th) / TAU * 6) < 0.25 ? 0x6c707a : 0x868a94, ux * 0.4, uy * 0.4, 0, 0, MAT.glossy);
      else for (const s of sp) {
        const ex = s[2] - s[0], ey = s[3] - s[1], t = clamp(((dx - s[0]) * ex + (dy - s[1]) * ey) / (ex * ex + ey * ey));
        if (Math.hypot(dx - s[0] - ex * t, dy - s[1] - ey * t) < 0.5) { put(x, y, 0x80848e, -0.2, -0.2); break; }
      }
    }
  }
  /** 화면 도트로 다시 그린 부품: 거울 · 앞 포크 · 바구니와 보온병 @param {number} dy */
  function fittings(dy) {
    const y0 = -dy;
    // 앞 포크 (은색 3도트) — 바퀴 축은 땅에 붙어 있고 위쪽만 차체와 같이 움직인다
    for (let k = -1; k <= 1; k++) seg(229 + k, 154 + y0, 239 + k, 172, k < 0 ? 0xb4b7c0 : k > 0 ? 0x747883 : 0x9a9da8, k < 0 ? -0.6 : k > 0 ? 0.6 : 0, 0, MAT.glossy);
    seg(237, 174, 242, 174, 0x54575f); seg(238, 173, 241, 173, 0xc4c6cc, -0.4, -0.4);
    // 머플러: 뒤로 갈수록 굵어지는 은색 통 (둥근 면)
    for (let x = 136; x <= 180; x++) {
      const t = (x - 136) / 44, yt = 172 + 5.2 * t, hh = 6.6 - 3.4 * t;
      for (let k = 0; k <= Math.round(hh); k++) { const v = k / hh, y = Math.round(yt) + k; put(x, y + y0, v > 0.92 ? 0x2c2d34 : x < 138 ? 0x50535c : v < 0.2 ? 0xb9bcc5 : v < 0.6 ? 0x9a9da8 : 0x6d717c, x < 138 ? -0.6 : -0.1, v * 1.5 - 0.8, 0, 0, MAT.glossy); }
      if (x % 14 === 4) put(x, Math.round(yt + hh * 0.45) + y0, 0x5a5d67);
    }
    // 거울 두 개: 타원 + 휜 대
    for (const [mx, my, rx, ry, bx] of [[206, 107, 3.1, 4.6, 211], [214, 104, 2.3, 4.2, 214]]) {
      seg(mx + (mx < 210 ? 2 : 1), my + 4 + y0, bx, 117 + y0, 0x8b8f99, -0.5);
      for (let y = Math.ceil(my - ry); y <= my + ry; y++) for (let x = Math.ceil(mx - rx); x <= mx + rx; x++) { const ex = (x - mx - (my - y) * 0.16) / rx, ey = (y - my) / ry, e = ex * ex + ey * ey; if (e <= 1) put(x, y + y0, e > 0.62 ? 0x5c606c : ey < -0.1 ? 0x939db6 : 0xa39cac, e > 0.62 ? ex * 0.7 : -0.2, ey * 0.3, 0, 0, MAT.glossy); }
    }
    // 보온병 (바구니 안) → 바구니 앞 철사
    for (let y = 121; y <= 141; y++) for (let x = 228; x <= 235; x++) { const sx = x + Math.round((y - 131) * -0.14), cap = y < 127, t = (x - 231.5) / 4; if (cap && (x < 229 || x > 234)) continue; put(sx, y + y0, y === 127 || y === 137 ? 0x434a38 : cap ? 0x8d977c : 0x6f7c58, t * 0.9, cap && y === 121 ? -0.5 : 0); }
    seg(222, 151 + y0, 229, 145 + y0, 0x3a3b42); seg(229, 145 + y0, 241, 145 + y0, 0x3a3b42);
    for (let k = 0; k <= 6; k++) seg(225 + k * 3.5, 129 + y0, 228 + k * 2.6, 143 + y0, 0xb6bac6, -0.2, 0);
    for (const [yy, a, b, c] of [[128, 224, 247, 0xd2d5de], [129, 224, 247, 0x8a8fa0], [134, 225, 246, 0xb6bac6], [139, 226, 245, 0xb6bac6], [143, 228, 244, 0xc8cbd4], [144, 228, 244, 0x7c8092]]) seg(a, yy + y0, b, yy + y0, c, -0.3, yy === 128 ? -0.5 : 0);
  }

  // ---- 출렁임: 엔진 떨림 + 이음매를 앞·뒷바퀴가 넘을 때 튀었다 가라앉음 (직접 짠 판과 같은 식) ----
  const KB = PER(1.6), per4 = PER(0.2), per5 = PER(0.25);
  const kick = (/** @type {number} */ dt) => (dt < 0.7 ? Math.exp(-7 * dt) * Math.sin(TAU * 3.2 * dt + 0.6) * 1.9 : 0);
  const since = (/** @type {number} */ D, /** @type {number} */ xw) => { let b = Infinity; for (const s of SEAMS) { const e = (((D - (s - xw)) % PTOT) + PTOT) % PTOT; if (e < b) b = e; } return b / (PTOT / T); };
  /** 콘솔용: 바퀴가 가장 최근에 넘은 이음매와 그 뒤 지난 초 @param {number} D @param {number} xw @returns {[number, number]} */
  const seamInfo = (D, xw) => { let b = Infinity, k = 0; SEAMS.forEach((s, j) => { const e = (((D - (s - xw)) % PTOT) + PTOT) % PTOT; if (e < b) { b = e; k = j; } }); return [b / (PTOT / T), k]; };
  // 차체 초록 견본: 차체에서 가장 많이 쓴 초록 (재질 색)
  /** @type {Map<number, number>} */ const gc = new Map();
  for (let i = 0; i < BODY.col.length; i++) if (BODY.g[i] === 2 && BODY.col[i] >= 0) gc.set(BODY.col[i], (gc.get(BODY.col[i]) || 0) + 1);
  const swatch = { green: [...gc].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0x7c9a6a, cloth: CLOTH[1], pack: PACKC[1] };
  const heave = (/** @type {number} */ tau) => { const D = fract(tau) * PTOT; return 0.55 * Math.sin(TAU * KB * tau) * (0.4 + 0.8 * nP(fract(tau) * per4, per4, 62)) + 0.8 * kick(since(D, FW[0] - W / 2)) + 0.8 * kick(since(D, RW[0] - W / 2)); };

  return { play, stat, poncho, swatch, get mask() { return mask; }, ponchoSize: [PWD, PHT], under, pack: PACK,
    /** @param {number} tau */
    draw(tau) {
      const b = heave(tau), lag = heave(fract(tau - 0.09 / T) + (tau < 0.09 / T ? 0 : 0)), bodyDy = Math.round(b), riderDy = Math.round(0.9 * lag + 0.35 * Math.sin(TAU * KB * tau - 0.9));
      const headDy = riderDy + Math.round(0.45 * Math.sin(TAU * KB * tau - 1.8) * nP(fract(tau) * per5, per5, 63));
      play.aux.fill(0); play.albedo.fill(0); /** @type {Uint8Array} */ (play.mat).fill(0);
      const th = TAU * fract(REV * tau);                                  // 오른쪽으로 달린다: 화면에서 시계 방향 (y 아래로 +)
      Z(Z_WHEEL); wheel(RW, th); wheel(FW, th, true);
      Z(Z_BODY); blit(BODY, bodyDy); fittings(bodyDy);
      Z(Z_RIDER); blit(LIMB, riderDy);
      for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) if (under[y * PWD + x]) put(x + PX0, y + PY0 - riderDy, 0x1d1d21);
      const pose = Math.floor(fract(tau) * POSES + 1e-6) % POSES, Dw = fract(tau) * PTOT;
      poncho(pose);
      stat.body = bodyDy; stat.rider = riderDy; stat.pose = pose; stat.bump = { f: seamInfo(Dw, FW[0] - W / 2), r: seamInfo(Dw, RW[0] - W / 2) };
      // 판초가 닿는 자리의 그늘: 자락 바로 아래 2도트
      const mt = /** @type {Uint8Array} */ (play.mat);
      for (let y = 1; y < PHT - 3; y++) for (let x = 0; x < PWD; x++) if (mask[y * PWD + x] && !mask[(y + 1) * PWD + x]) for (let d = 1; d <= 2; d++) { const i = (y + PY0 - riderDy + d) * W + x + PX0; if (play.aux[i * 4]) mt[i * 2 + 1] = d === 1 ? 200 : 110; }
      Z(Z_PONCHO);
      for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) { const i = y * PWD + x; if (mask[i]) put(x + PX0, y + PY0 - riderDy, pc[i], pn.x[i], pn.y[i], 0, pa[i]); }
      // 자락이 들릴 때 시트와 천 사이에 생기는 작은 틈(12도트 이하)은 천 안쪽 그늘로 메운다. 팔 밑의 큰 빈 곳은 그대로 둔다
      // 배낭: 몸통을 따라가되 반 박자(0.31초) 늦은 움직임이 6할 섞인다 (몸통과 차이 2도트 이하). 센 돌풍에는 뒤로 1도트 밀린다
      const torso = 0.9 * lag + 0.35 * Math.sin(TAU * KB * tau - 0.9), late = 0.9 * heave(fract(tau - 0.40 / T)) + 0.35 * Math.sin(TAU * KB * tau - 0.9 - Math.PI);
      const packDy = riderDy + clamp(Math.round(torso + 0.6 * (late - torso)) - riderDy, -2, 2);
      const packDx = Math.round(-0.75 * clamp((gustAt(fract(tau)) - 0.95) / 0.4));
      Z(Z_PACK);
      for (let y = 0; y < PHT; y++) for (let x = 0; x < PWD; x++) { const i = y * PWD + x; if (PACK[i]) put(x + PX0 + packDx, y + PY0 - packDy, PACKC[packTone[i]], pkN.x[i], pkN.y[i]); }
      stat.pack = [packDx, packDy - riderDy];
      Z(Z_RIDER); seenGap.fill(0);
      for (let y = GY0; y < GY1; y++) for (let x = GX0; x < GX1; x++) {
        if (play.aux[(y * W + x) * 4] || seenGap[(y - GY0) * GW + x - GX0]) continue;
        const q = [y * W + x], all = []; let open = false; seenGap[(y - GY0) * GW + x - GX0] = 1;
        while (q.length) {
          const p = /** @type {number} */ (q.pop()), px = p % W, py = (p - px) / W; all.push(p);
          for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]]) {
            if (nx < GX0 || nx >= GX1 || ny < GY0 || ny >= GY1) { open = true; continue; }
            const k = (ny - GY0) * GW + nx - GX0; if (!seenGap[k] && !play.aux[(ny * W + nx) * 4]) { seenGap[k] = 1; q.push(ny * W + nx); }
          }
        }
        if (!open && all.length <= 12) for (const p of all) put(p % W, (p / W) | 0, 0x1d1d21, 0.25, 0.25);
      }
      Z(Z_HEAD); blit(HEAD, headDy);
    },
    /**
     * 길 위 그림자: 낮은 해(왼쪽 뒤)에서 본 실루엣을 바닥에 눕힌다. 그 도트는 해를 못 받는다(occ = 그늘 깊이)
     * @param {any} back @param {{ w: number, h: number, ux0: number, uy0: number }} [R] v1.3: 뒤 버퍼가 원래 그림 좌표 (ux0, uy0)에서 시작하는 w×h
     */
    shadow(back, R = { w: W, h: H, ux0: 0, uy0: 0 }) {
      const u = play.aux, a = back.albedo, bu = back.aux, zr = Math.round(ZB.road * 255), BW = R.w;
      const at = (/** @type {number} */ x, /** @type {number} */ y) => ((y - R.uy0) * BW + (x - R.ux0)) * 4;
      for (let y = 66; y < 196; y++) for (let x = 108; x < 276; x++) {
        if (!u[(y * W + x) * 4]) continue;
        const h = 194 - y, gx = Math.round(x + h * 0.62), gy = Math.round(193 + h * 0.125);
        for (let k = 0; k < 2; k++) { const i = at(gx, gy + k); if (gx < R.ux0 + BW && gy + k < R.uy0 + R.h && bu[i] === zr) a[i + 3] = 255; }
      }
      // 바퀴가 닿는 자리: 짙은 접지 그늘
      for (const [cx] of [RW, FW]) for (let y = 192; y <= 195; y++) for (let x = -[9, 12, 10, 6][y - 192]; x <= [11, 15, 14, 10][y - 192]; x++) { const i = at(Math.round(cx + x), y); if (bu[i] === zr) { a[i] *= 0.72; a[i + 1] *= 0.72; a[i + 2] *= 0.74; a[i + 3] = 255; } }
    } };
}
