// @ts-check
// 구름 그림(스프라이트) 굽기. 하늘 층(z 1, 빛 계산 없이 색 그대로)에 얹을 그림이라 빛은 여기서 구울 때 계산한다:
//   뭉게구름 = 공(구) 여러 개를 겹친 덩어리. 큰 공(몸통) 위에 중간 공, 그 위에 작은 공을 붙여 꽃양배추 같은 뭉게뭉게를 만든다.
//   도트마다 가장 앞에 있는 공의 면 방향(법선)으로 해(지평선 아래, 보는 사람 뒤 왼쪽)를 받는 정도를 계산하고,
//   공끼리 가리는 그늘(높이맵을 해 쪽으로 따라가 막히는지), 움푹한 곳의 어두움, 가장자리의 얇음(분홍빛),
//   아래쪽일수록 지구 그림자에 가까워 약해지는 햇빛을 곱한 값을 CLOUD 램프의 자리(0 … n−1)로 바꾼다.
//   아래는 하늘에 번지듯 풀리게 점무늬로 덮는 몫을 줄인다(사진처럼 밑이 흩어짐).
// 결과: { w, h, col: Uint32Array(0xRRGGBB), m: Uint8Array(1 = 구름 도트) }. 점무늬는 구름 자신의 좌표에 붙어 있어 구름이 움직여도 끓지 않는다.
import { clamp, lerp, sstep, rng, fbm, noise2, bayer, rampPick } from './period.js';
import { CLOUD, LOW, WISP } from './palette.js';

/** @typedef {{ x: number, y: number, z: number, r: number, k?: number }} Ball  공: 중심 x, y, 앞뒤 z, 반지름 r, 세로 납작 k */
/** @typedef {{ w: number, h: number, col: Uint32Array, m: Uint8Array, name: string, stats?: any }} Sprite */

/** 해가 있는 쪽(화면 좌표, y 아래, z 보는 사람 쪽). 해는 지평선 바로 아래, 보는 사람 뒤 왼쪽 */
export const SUN = norm([-0.55, 0.02, 0.84]);
/** 그늘을 따질 때의 해 방향: 같은 해를 조금 더 옆에서 본 값 (공끼리 가리는 그늘이 짧게 생기도록) */
const SUN_SH = norm([-0.78, -0.08, 0.62]);
function norm(/** @type {number[]} */ v) { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }

/**
 * 큰 공들(몸통) 둘레에 작은 공을 붙인다: 위·옆으로만(아래는 납작하고 흩어지는 면이라 붙이지 않음)
 * @param {Ball[]} base @param {() => number} R @param {{ n: number, size: [number, number], min: number, down?: number }} o
 */
function sprout(base, R, o) {
  /** @type {Ball[]} */ const out = [];
  for (const p of base) {
    const n = Math.max(1, Math.round(p.r / o.n));
    for (let i = 0; i < n; i++) {
      // 각도: 화면 위(−π/2)를 가운데로 양옆까지. down만큼 아래쪽도 허락
      const a = -Math.PI / 2 + (R() * 2 - 1) * (Math.PI / 2 + (o.down ?? 0.25));
      const rc = Math.max(o.min, p.r * lerp(o.size[0], o.size[1], R()));
      const d = p.r - rc * lerp(0.35, 0.7, R());
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * (p.k ?? 1);
      // 앞뒤: 부모 공의 면 위에 반쯤 올라앉게
      const zz = Math.sqrt(Math.max(0, p.r * p.r - d * d));
      out.push({ x, y, z: p.z + zz - rc * 0.75, r: rc, k: p.k });
    }
  }
  return out;
}

/**
 * 공 목록 → 높이맵·법선. 도트마다 덮는 공들의 높이를 부드러운 최댓값(soft max, 폭 k 도트)으로 합친다:
 * 가장 앞의 공만 쓰면 공 경계마다 면이 꺾여 '비눗방울 더미'로 읽힌다 → 경계 가까이에선 두 공의 면이 섞여 골이 부드럽다.
 * 법선 = 덮는 공 법선의 가중 평균(가중치 = soft max의 몫). 바깥 윤곽은 공 모양 그대로 울퉁불퉁하게 남는다.
 * @param {Ball[]} balls @param {number} w @param {number} h @param {number} k
 */
function heightField(balls, w, h, k = 2.5) {
  const N = w * h, Hf = new Float32Array(N).fill(-1e9), S = new Float32Array(N);
  const NX = new Float32Array(N), NY = new Float32Array(N), NZ = new Float32Array(N);
  const own = new Int16Array(N).fill(-1);
  /** @param {(i: number, hz: number, nx: number, ny: number, nz: number, bi: number) => void} f */
  const each = (f) => balls.forEach((b, bi) => {
    const kk = b.k ?? 1, ry = b.r * kk;
    const x0 = Math.max(0, Math.floor(b.x - b.r)), x1 = Math.min(w - 1, Math.ceil(b.x + b.r));
    const y0 = Math.max(0, Math.floor(b.y - ry)), y1 = Math.min(h - 1, Math.ceil(b.y + ry));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - b.x) / b.r, dy = (y + 0.5 - b.y) / ry, d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const dz = Math.sqrt(1 - d2);
      f(y * w + x, b.z + dz * b.r, dx, dy * kk, dz, bi);
    }
  });
  each((i, hz, nx, ny, nz, bi) => { if (hz > Hf[i]) { Hf[i] = hz; own[i] = bi; } });
  each((i, hz, nx, ny, nz) => {
    const wgt = Math.exp((hz - Hf[i]) / k);
    S[i] += wgt; NX[i] += wgt * nx; NY[i] += wgt * ny; NZ[i] += wgt * nz;
  });
  for (let i = 0; i < N; i++) if (own[i] >= 0) {
    Hf[i] += k * Math.log(S[i]);
    const l = Math.hypot(NX[i], NY[i], NZ[i]) || 1; NX[i] /= l; NY[i] /= l; NZ[i] /= l;
  }
  return { Hf, NX, NY, NZ, own };
}

/** 안쪽 도트가 바깥(빈 곳)에서 몇 도트 떨어졌나 (8방향 거리, 두 번 훑기) @param {Int16Array} own @param {number} w @param {number} h */
function insideDist(own, w, h) {
  const D = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) D[i] = own[i] >= 0 ? 1e6 : 0;
  const s2 = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!D[i]) continue;
    let d = D[i];
    d = Math.min(d, x > 0 ? D[i - 1] + 1 : 1, y > 0 ? D[i - w] + 1 : 1, x > 0 && y > 0 ? D[i - w - 1] + s2 : s2, x < w - 1 && y > 0 ? D[i - w + 1] + s2 : s2);
    D[i] = d;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!D[i]) continue;
    let d = D[i];
    d = Math.min(d, x < w - 1 ? D[i + 1] + 1 : 1, y < h - 1 ? D[i + w] + 1 : 1, x < w - 1 && y < h - 1 ? D[i + w + 1] + s2 : s2, x > 0 && y < h - 1 ? D[i + w - 1] + s2 : s2);
    D[i] = d;
  }
  return D;
}

/** 높이맵 상자 흐림 (움푹한 곳 찾기용). 빈 곳은 0 @param {Float32Array} Hf @param {Int16Array} own @param {number} w @param {number} h @param {number} r */
function boxBlur(Hf, own, w, h, r) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { const i = y * w + x; row += own[i] >= 0 ? Hf[i] : 0; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xa = Math.max(0, x - r), xb = Math.min(w, x + r + 1), ya = Math.max(0, y - r), yb = Math.min(h, y + r + 1);
    out[y * w + x] = (I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa]) / ((xb - xa) * (yb - ya));
  }
  return out;
}

/**
 * 공 덩어리를 빛을 받은 구름 그림으로.
 * 빛 = 바탕(하늘빛) + 햇빛 × 자리 세기 glow × (면 방향 몫 + 속 깊이 몫) × 그늘 × 움푹함.
 *   면 방향 몫: 법선과 해 방향 (구름 면이 해를 보는 만큼, 감싸는 빛)
 *   속 깊이 몫: 윤곽에서 안쪽으로 들어갈수록 빛이 안에서 퍼져 환하다(사진의 '안에서 빛나는' 살구빛 속)
 * @param {string} name @param {Ball[]} balls @param {number} w @param {number} h
 * @param {{ ramp: number[], seed: number, sun: number, amb: number, base: number, skirt: number, glow: (xn: number, yn: number) => number,
 *           thin?: number, rose?: number, gamma?: number, face?: number, deep?: number, soft?: number, streak?: number }} o
 *   base: 밑면 y(도트) · skirt: 밑이 풀리는 길이 · glow(xn, yn): 자리마다 햇빛 세기(0~1) · rose: 가장자리가 끌려가는 램프 자리(0~1)
 *   face·deep: 면 방향 몫과 속 깊이 몫 (합 1) · deep 거리: soft 도트에서 다 참
 * @returns {Sprite}
 */
export function shadeBalls(name, balls, w, h, o) {
  const { Hf, NX, NY, NZ, own } = heightField(balls, w, h, 2.0);
  const D = insideDist(own, w, h);
  const Bl = boxBlur(Hf, own, w, h, 5);
  const col = new Uint32Array(w * h), m = new Uint8Array(w * h);
  const ramp = o.ramp, n = ramp.length, face = o.face ?? 0.55, deep = o.deep ?? 0.45, soft = o.soft ?? 22;
  const lxy = Math.hypot(SUN_SH[0], SUN_SH[1]), sx = SUN_SH[0] / lxy, sy = SUN_SH[1] / lxy, gain = SUN_SH[2] / lxy;
  let lit = 0, cnt = 0, maxQ = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (own[i] < 0) continue;
    // 밑이 풀림: 열마다 밑선이 조금씩 다르고(잡음), 세로로 긴 줄무늬 잡음이 섞여 비처럼 흩어진다
    const yb = o.base + (fbm(x * 0.06, 3.1, o.seed + 7, 3) - 0.5) * 20;
    const streak = (fbm(x * 0.13, y * 0.022, o.seed + 9, 3) - 0.5) * (o.streak ?? 10);
    const a = 1 - sstep(yb - o.skirt * 0.45, yb + o.skirt * 0.55, y + streak);
    if (a <= 0.03) continue;
    // 덮는 몫 = a. 문턱은 바이어 격자에 가로로 긴 작은 잡음을 조금 섞음 → 구멍이 시작되는 선이 반듯한 줄로 보이지 않는다
    if (a < 0.995 && a < clamp(0.3 * noise2(x * 0.3, y * 0.95, o.seed + 13) + 0.7 * bayer(x, y))) continue;
    // 색은 구멍이 나기 전부터 어두운 분홍으로 내려가 있다 → 구멍 난 곳과 하늘의 차이가 작아 경계선이 안 보인다
    const fade = 1 - sstep(yb - o.skirt * 1.2, yb + o.skirt * 0.55, y + streak);
    const h0 = Hf[i];
    // 해를 받는 정도 (부드럽게 감싸는 빛: 구름은 빛을 퍼뜨린다)
    const ndl = NX[i] * SUN[0] + NY[i] * SUN[1] + NZ[i] * SUN[2];
    const diff = clamp((ndl + 0.5) / 1.5);
    // 공끼리 가리는 그늘: 해 쪽으로 따라가며 앞 공이 광선을 막는지
    let sh = 0;
    for (let k = 1; k <= 16; k++) {
      const px = Math.round(x + sx * k), py = Math.round(y + sy * k);
      if (px < 0 || py < 0 || px >= w || py >= h) break;
      const j = py * w + px; if (own[j] < 0) continue;
      const over = Hf[j] - (h0 + gain * k);
      if (over > 0) sh = Math.max(sh, clamp(over / 5) * (1 - k / 18));
    }
    // 움푹한 곳 (둘레 평균보다 낮으면 어두움)
    const cav = clamp((Bl[i] - h0) / 8);
    // 가장자리의 얇음 (바깥에서 3도트 안쪽까지) · 속 깊이
    const thin = 1 - sstep(0, 3.5, D[i]), core = sstep(0, soft, D[i]);
    const g = o.glow((x + 0.5) / w, (y + 0.5) / h);
    let e = o.amb + o.sun * g * (face * diff * (1 - 0.65 * sh) + deep * core * (1 - 0.3 * sh)) * (1 - 0.6 * cav);
    e = Math.pow(clamp(e), o.gamma ?? 1);
    // 얇은 가장자리는 분홍빛(램프 가운데)으로 끌려간다, 밑으로 풀리는 곳은 어두운 분홍으로
    e = lerp(e, Math.min(e, o.rose ?? 0.42), (o.thin ?? 0.5) * thin);
    e *= lerp(0.4, 1, fade);
    const q = e * (n - 1);
    col[i] = rampPick(ramp, q, x, y); m[i] = 1;
    lit += e; cnt++; if (q > maxQ) maxQ = q;
  }
  return { w, h, col, m, name, stats: { px: cnt, meanE: cnt ? +(lit / cnt).toFixed(3) : 0, maxQ: +maxQ.toFixed(2), balls: balls.length } };
}

/** @typedef {[number, number, number, number]} Ell  타원 [중심 x, 중심 y, 반지름 x, 반지름 y] (상자 몫 0~1) */
/** 타원 합집합 안쪽 정도: > 0 안 (1 = 가운데), < 0 밖 @param {Ell[]} env @param {number} xn @param {number} yn */
function envIn(env, xn, yn) {
  let best = -1e9;
  for (const [cx, cy, rx, ry] of env) { const d = Math.hypot((xn - cx) / rx, (yn - cy) / ry); best = Math.max(best, 1 - d); }
  return best;
}

/**
 * 큰 뭉게구름(적운): 겉모양(타원 몇 개의 합집합) 안을 큰 공으로 채우고, 윤곽 가까운 공 위·옆에만 중간 공, 그 위에 작은 공.
 * 공 앞뒤(z)는 겉모양 가운데가 앞으로 나온 둥근 지붕 → 덩어리 전체가 왼쪽은 밝고 오른쪽은 어두운 큰 면을 가진다.
 * @param {{ name: string, w: number, h: number, seed: number, env: Ell[], cell?: number,
 *           sun?: number, amb?: number, glowX?: number, glowY?: number, ramp?: number[], base?: number, skirt?: number }} o
 *   env: 겉모양 타원들 · cell: 큰 공 간격(상자 너비 몫) · base: 밑면(상자 높이 몫)
 */
export function cumulus(o) {
  const { w, h } = o, R = rng(o.seed), cell = (o.cell ?? 0.12) * w;
  /** @type {Ball[]} */ const big = [];
  const dome = Math.min(w, h) * 0.32;
  for (let gy = cell * 0.5; gy < h; gy += cell * 0.78) for (let gx = cell * 0.5; gx < w; gx += cell * 0.8) {
    const x = gx + (R() - 0.5) * cell * 0.7, y = gy + (R() - 0.5) * cell * 0.6;
    const r = cell * lerp(0.75, 1.15, R());
    const inside = envIn(o.env, x / w, y / h);
    if (inside < (r * 0.55) / Math.min(w, h) * 1.6) continue;          // 공이 겉모양 밖으로 많이 나가지 않게
    const zc = dome * Math.sqrt(clamp(inside * 1.6));
    big.push({ x, y, z: zc + (R() - 0.5) * cell * 0.4, r });
  }
  // 윤곽 가까운 큰 공(겉모양 가장자리 몫 0.22 안)에만 혹을 붙인다 — 속은 매끈하게
  const rim = big.filter((b) => envIn(o.env, b.x / w, b.y / h) < 0.3);
  const mid = sprout(rim, R, { n: 4.5, size: [0.3, 0.5], min: 3.5, down: 0.35 });
  const baseY = (o.base ?? 0.8) * h;
  const small = sprout(mid.filter((b) => b.y < baseY - 10), R, { n: 3, size: [0.32, 0.55], min: 2, down: 0.1 });
  const balls = [...big, ...mid, ...small];
  const gx = o.glowX ?? 0.38, gy = o.glowY ?? 0.36;
  return shadeBalls(o.name, balls, w, h, {
    ramp: o.ramp ?? CLOUD, seed: o.seed, sun: o.sun ?? 0.86, amb: o.amb ?? 0.12, base: baseY, skirt: (o.skirt ?? 0.16) * h,
    // 햇빛: 왼쪽 위 가운데(사진의 살구빛 속)가 가장 세고, 아래로 갈수록(지구 그림자 쪽)·오른쪽으로 갈수록 약하다
    glow: (xn, yn) => clamp(1.05 - 0.9 * Math.hypot((xn - gx) * 0.9, (yn - gy) * 1.1) - 0.35 * sstep(0.55, 1.0, yn)),
    thin: 0.55, rose: 0.45, gamma: 1.12, face: 0.5, deep: 0.5, soft: 26,
  });
}

/**
 * 낮은 조각구름(층적운 조각): 납작한 공(세로 0.5배)을 옆으로 늘어놓고 윗면에 작은 혹. 지구 그림자 안이라 어둡고 윗면만 살짝 분홍,
 * 밑은 점무늬로 풀린다.
 * @param {{ name: string, w: number, h: number, seed: number, n: number }} o
 */
export function scrap(o) {
  const { w, h } = o, R = rng(o.seed);
  /** @type {Ball[]} */ const big = [];
  for (let i = 0; i < o.n; i++) {
    const t = o.n === 1 ? 0.5 : i / (o.n - 1), bump = Math.sin(t * Math.PI);
    const r = w * lerp(0.1, 0.15, R()) * (0.65 + 0.45 * bump);
    big.push({ x: w * lerp(0.12, 0.88, t) + (R() - 0.5) * w * 0.05, y: h * 0.62 - bump * h * 0.16 + (R() - 0.5) * 3, z: r * 0.3 * bump, r, k: 0.5 });
  }
  const mid = sprout(big, R, { n: 3.5, size: [0.3, 0.5], min: 2.5, down: 0.05 });
  return shadeBalls(o.name, [...big, ...mid], w, h, {
    ramp: LOW, seed: o.seed, sun: 0.85, amb: 0.1, base: h * 0.74, skirt: h * 0.3, streak: 6,
    glow: (xn, yn) => clamp(1.15 - 1.6 * sstep(0.2, 0.62, yn)),   // 윗면만 해가 닿음 (지구 그림자 위로 살짝 나온 곳)
    thin: 0.3, rose: 0.35, face: 0.75, deep: 0.25, soft: 8,
  });
}

/**
 * 높은 새털구름 한 가닥: 1도트 줄을 여러 겹 쌓은 렌즈, 양끝은 한 줄 꼬리로 가늘어진다(점무늬 없이 계단).
 * @param {{ name: string, w: number, h: number, seed: number, rows: number }} o
 */
export function wisp(o) {
  const { w, h } = o, R = rng(o.seed);
  const col = new Uint32Array(w * h), m = new Uint8Array(w * h);
  const cy = Math.floor(h / 2), rows = o.rows;
  let px = 0;
  for (let r = 0; r < rows; r++) {
    const yy = cy - Math.floor(rows / 2) + r;
    const c = (r + 0.5) / rows, span = Math.sin(c * Math.PI);            // 가운데 줄이 가장 길다
    const len = w * (0.25 + 0.7 * span) * lerp(0.85, 1.05, R());
    const x0 = Math.round((w - len) / 2 + (R() - 0.5) * w * 0.12 + (c - 0.5) * w * 0.18);   // 위아래로 비스듬히 밀림
    for (let x = Math.max(0, x0); x < Math.min(w, x0 + len); x++) {
      const u = (x - x0) / len, edge = Math.min(u, 1 - u);
      const lv = Math.min(1, edge * 5) * (0.55 + 0.45 * span) * (0.8 + 0.4 * fbm(x * 0.08, yy * 0.5, o.seed + 3, 2));
      const q = lv * (WISP.length - 1);
      if (q < 0.4) continue;
      const i = yy * w + x; col[i] = rampPick(WISP, q, x, yy); m[i] = 1; px++;
    }
  }
  return { w, h, col, m, name: o.name, stats: { px } };
}
