// @ts-check
// 앞 실루엣 층(play, 엔진이 빛을 계산하는 층): 신호등 기둥과 가로대, 전봇대와 완금·애자, 전선, 가로등, 노란 신호등, 나무, 낮은 건물.
// 사진의 구도(왼쪽 큰 기둥과 위를 가로지르는 가로대, 가운데 전봇대가 구름 앞을 지나감, 오른쪽 기둥과 켜진 노란 신호등,
// 왼쪽 위 잎이 달린 나무, 아래 나무 띠)를 가로 화면에 다시 짰다(따라 그리지 않음).
// 거의 검은 바탕색에 면 방향(법선)을 넣어 두면, 엔진이 해 진 쪽(왼쪽 앞)의 약한 빛으로 기둥 왼쪽 가장자리를 살짝 밝히고
// 노란 신호등 빛이 상자·가로대·기둥에 비친다.
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, DY, PORT, rng, clamp, lerp, noise1, fbm, hash2 } from './period.js';
import { FORE, TREE, AMBER, LENS_OFF } from './palette.js';
import { lift } from './light.js';

const Z_POLE = 0.40, Z_WIRE = 0.405, Z_TREE_NEAR = 0.38, Z_TREE = 0.43, Z_BLDG = 0.47;

// v1.3 세로 그림(폭 270): 가로 그림의 무리를 도트 크기 그대로 옆으로 모은다(가로에서는 모두 0 → 가로 그림은 그대로).
// a 왼쪽 신호등 기둥·발판·가로대 · b 가운데 전봇대 · c 가로대에 매단 신호등 · d 오른쪽 기둥·가로등·노란 신호등·오른쪽 끝 신호등
// · tree 왼쪽 큰 나무 · bl/bm/br 왼쪽·가운데·오른쪽 낮은 건물. 위에 달린 것(가로대·전선·신호등)은 가로와 같은 높이,
// 땅에 선 것(나무·건물·나무 띠)은 DY만큼 내린다 → 늘어난 가운데 높이는 하늘과 구름이 차지한다.
const SX = PORT ? { a: -62, b: -99, c: -150, d: -209, tree: -40, bl: -54, bm: -140, br: -209 }
  : { a: 0, b: 0, c: 0, d: 0, tree: 0, bl: 0, bm: 0, br: 0 };
const ARM = PORT ? 30 : 47;
/** 세로 그림에서 가운데 전봇대·노란 신호등·전선을 내리는 도트 (위 가로대·매단 신호등은 그대로) → 전선 그물이 화면 위 1/3쯤에 걸린다. 가로 0 */
const MY = PORT ? Math.round(DY * 0.3) : 0;                    // 오른쪽 기둥 가로등 팔 길이 (세로는 가운데 전봇대 가로등과 겹치지 않게 짧게)
/** 아래 나무 띠의 둥근 머리 [가운데 x, 너비, 높이] */
const BUMPS = PORT ? [[150, 40, 14], [238, 28, 9], [20, 34, 8]] : [[236, 40, 14], [378, 28, 9], [58, 34, 8]];

/** 노란 신호등 렌즈 자리 (빛 내는 몸의 가운데, main.js가 점 조명을 둔다) */
export const SIGNAL_LAMP = { x: 455 + SX.d, y: 109 + MY, r: 4 };

/**
 * @returns {{ play: PixelBuf, lamp: { x: number, y: number, r: number, px: number[] }, stats: any }}
 */
export function bakeFore() {
  const pb = new PixelBuf(W, H);
  const R = rng(4242);
  /** 한 도트 (법선 nx, ny: −1~1) */
  const dot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c, nx = 0, ny = 0, z = Z_POLE) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    pb.brush({ z, occ: 255, nx, ny, emis: 0 }).put(x, y, lift(c));
  };
  /** 세로 원기둥 (x0 … x0+w, 위 y0 → 아래 y1). 가운데가 앞을 보고 양옆은 옆을 본다. taper: 위로 갈수록 좁아지는 도트 */
  const pole = (/** @type {number} */ x0, /** @type {number} */ w, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ c, taper = 0, z = Z_POLE) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0), ww = w - taper * (1 - t), xl = x0 + (w - ww) / 2;
      for (let x = Math.floor(xl); x < Math.ceil(xl + ww); x++) { const u = ((x + 0.5 - xl) / ww) * 2 - 1; dot(x, y, c, clamp(u) * 0.95, 0, z); }
    }
  };
  /** 굵은 선 (가로대·버팀대): 두께 방향 단면이 둥근 막대 */
  const bar = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ th, /** @type {number} */ c, z = Z_POLE) => {
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, px = -uy, py = ux;
    const xa = Math.floor(Math.min(x0, x1) - th), xb = Math.ceil(Math.max(x0, x1) + th), ya = Math.floor(Math.min(y0, y1) - th), yb = Math.ceil(Math.max(y0, y1) + th);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - x0, dy = y + 0.5 - y0, along = dx * ux + dy * uy, across = dx * px + dy * py;
      if (along < 0 || along > len || Math.abs(across) > th / 2) continue;
      const u = (across / (th / 2)) * 0.9;
      dot(x, y, c, px * u, py * u, z);
    }
  };
  /** 상자 (신호등 몸통 등): 가장자리 1도트는 옆을 보는 면 */
  const box = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ c, z = Z_POLE) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const nx = x === x0 ? -0.7 : x === x0 + w - 1 ? 0.7 : 0, ny = y === y0 ? -0.7 : y === y0 + h - 1 ? 0.7 : 0;
      dot(x, y, c, nx, ny, z);
    }
  };
  /** 전선: 두 점 사이 늘어진 줄(현수선 비슷한 포물선), 1도트, 빈틈 없이 */
  /**
   * 전선 (늘어진 줄, 두께 1도트 고정): 줄을 촘촘히 따라가며 도트를 모은 뒤, 계단 모서리에 생기는 군더더기 도트(ㄴ자 꺾임의 가운데)를
   * 빼서 어디서나 한 도트 두께로 이어지게 한다(픽셀 퍼펙트 선). 같은 이유로 줄에 매듭·덧칠 도트를 달지 않는다.
   */
  const wire = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ sag, c = FORE[0]) => {
    const n = Math.ceil(Math.abs(x1 - x0) * 2 + Math.abs(y1 - y0) * 2 + 4);
    /** @type {[number, number][]} */ const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, rx = Math.round(lerp(x0, x1, t)), ry = Math.round(lerp(y0, y1, t) + sag * 4 * t * (1 - t));
      const q = pts[pts.length - 1];
      if (q && q[0] === rx && q[1] === ry) continue;
      pts.push([rx, ry]);
    }
    /** @type {[number, number][]} */ const keep = [];
    for (let i = 0; i < pts.length; i++) {
      const a = keep[keep.length - 1], b = pts[i], d = pts[i + 1];
      // a와 d가 대각선으로 붙어 있고 b가 둘 모두와 옆으로 붙어 있으면 b는 꺾임의 군더더기 → 뺀다
      if (a && d && Math.abs(a[0] - d[0]) === 1 && Math.abs(a[1] - d[1]) === 1 && (b[0] === a[0] || b[1] === a[1]) && (b[0] === d[0] || b[1] === d[1])) continue;
      keep.push(b);
    }
    for (const [x, y] of keep) dot(x, y, c, 0, 0, Z_WIRE);
  };
  /**
   * 무리 사이 전선 (v1.3): 두 끝을 그 무리의 자리로 옮기고(세로는 MY만큼 아래로), 줄 길이가 줄면 처짐도 같은 비율로 줄인다(가로에서는 그대로).
   * 무리 'L'·'R' = 화면 왼쪽·오른쪽 밖
   * @param {string} ga @param {number} x0 @param {number} y0 @param {string} gb @param {number} x1 @param {number} y1 @param {number} sag
   */
  const link = (ga, x0, y0, gb, x1, y1, sag, c = FORE[0]) => {
    const mx = (/** @type {string} */ g, /** @type {number} */ x) => (g === 'L' ? x : g === 'R' ? x - 480 + W : x + /** @type {any} */ (SX)[g]);
    const ax = mx(ga, x0), bx = mx(gb, x1);
    wire(ax, y0 + MY, bx, y1 + MY, PORT ? (sag * Math.abs(bx - ax)) / Math.max(1, Math.abs(x1 - x0)) : sag, c);
  };

  // ---- 아래: 낮은 건물 (나무 뒤) ----
  box(108 + SX.bl, 178 + DY, 56, 92, FORE[2], Z_BLDG);
  for (let x = 108; x < 164; x += 4) dot(x + SX.bl, 176 + DY, FORE[2], 0, -0.5, Z_BLDG), dot(x + SX.bl, 177 + DY, FORE[2], 0, 0, Z_BLDG);   // 옥상 난간 기둥
  for (let x = 108; x < 164; x++) dot(x + SX.bl, 175 + DY, FORE[2], 0, -0.6, Z_BLDG);
  box(436 + SX.br, 186 + DY, 44, 84, FORE[2], Z_BLDG);
  box(300 + SX.bm, 196 + DY, 40, 74, FORE[2], Z_BLDG);

  // ---- 기둥과 가로대 ----
  // 왼쪽 신호등 기둥 (굵은 강철, 위는 화면 밖) + 이음 띠
  const a = SX.a, c0 = SX.c, d = SX.d, b = SX.b;
  pole(84 + a, 15, 0, H, FORE[4]);
  for (const y of [42, 128]) for (let x = 83; x < 100; x++) dot(x + a, y, FORE[5], (x - 91.5) / 9, -0.4);
  // 기둥 위 점검 발판 난간 (사진 왼쪽 위 철망 같은 구조)
  for (let x = 40; x <= 84; x += 11) bar(x + a, 30, x + a, 76, 1.6, FORE[3]);
  bar(40 + a, 30, 84 + a, 30, 2, FORE[3]); bar(40 + a, 52, 84 + a, 52, 1.4, FORE[3]); bar(40 + a, 76, 84 + a, 76, 2, FORE[3]);
  bar(40 + a, 30, 34 + a, 36, 1.4, FORE[3]);
  for (let k = 0; k < 4; k++) bar(40 + k * 11 + a, 76, 51 + k * 11 + a, 52, 1.2, FORE[3]);   // 대각 보강
  // 가로대 (왼쪽 기둥 → 오른쪽 끝, 오른쪽으로 갈수록 살짝 가늘어짐) + 버팀대 + 위 당김줄
  for (let x = 92 + a; x < W; x++) { const th = lerp(6, 4, (x - 92 - a) / (W - 92 - a)); for (let y = 0; y < th; y++) dot(x, 12 + y, FORE[4], 0, (y / (th - 1)) * 1.8 - 0.9); }
  bar(98 + a, 46, 168 + a, 17, 3, FORE[4]);
  wire(96 + a, 4, 250 + a, 13, 0, FORE[3]);                    // 가로대 위 당김줄 (전선처럼 한 도트 두께)
  // 가로대에 매단 신호등 (꺼짐, 가로 3구)
  for (const bx of [294, 338]) bar(bx + c0, 17, bx + c0, 21, 2, FORE[3]);
  box(284 + c0, 20, 64, 15, FORE[3]);
  for (let k = 0; k < 3; k++) {
    const cx = 295 + k * 21 + c0, cy = 27;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 18) dot(cx + x, cy + y, k === 0 ? LENS_OFF[0] : k === 2 ? LENS_OFF[1] : AMBER.off, x / 5, y / 5);
    for (let x = -5; x <= 5; x++) dot(cx + x, cy - 5, FORE[5], 0, -0.9), dot(cx + x, cy - 6, FORE[5], 0, -0.9);   // 차양
  }
  // 오른쪽 끝 신호등 (반쯤 화면 밖)
  bar(466 + d, 17, 466 + d, 30, 2, FORE[3]);
  box(456 + d, 30, 30, 16, FORE[3]);
  // 오른쪽 기둥 (가늘고 높음) + 가로등 팔과 등
  pole(412 + d, 9, 0, H, FORE[4]);
  for (let i = 0; i <= 40; i++) { const t = i / 40, x = lerp(413 + d, 413 - ARM + d, t), y = 58 - Math.sin(t * Math.PI * 0.5) * 10; bar(x, y, x - 1.2, y - 0.2, 2.4, FORE[4]); }
  box(413 - ARM - 12 + d, 46, 16, 5, FORE[3]); for (let x = 413 - ARM - 10; x < 413 - ARM + 2; x++) dot(x + d, 51, FORE[5], 0, 0.9);
  // 노란 신호등 (켜짐): 기둥 오른쪽 팔 + 가로 3구 상자 + 아래 작은 카메라
  bar(420 + d, 106 + MY, 434 + d, 106 + MY, 3, FORE[4]);
  box(432 + d, 100 + MY, 47, 18, FORE[3]);
  /** @type {number[]} */ const lampPx = [];
  for (let k = 0; k < 3; k++) {
    const cx = 441 + k * 14 + d, cy = 109 + MY;
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d2 = x * x + y * y;
      if (d2 > 22) continue;
      if (k === 1) {   // 켜진 노란 렌즈: 빛 내는 몸 (emissive 속 130 · 몸 110 · 테 70, 점멸은 main.js의 스위치가 이 값을 0~1배로)
        lampPx.push(cx + x, cy + y);
        pb.brush({ z: Z_POLE - 0.002, occ: 0, nx: x / 6, ny: y / 6, emis: d2 <= 6 ? 130 : d2 <= 14 ? 110 : 70 }).put(cx + x, cy + y, d2 <= 6 ? AMBER.core : d2 <= 14 ? AMBER.body : AMBER.rim);
      }
      else dot(cx + x, cy + y, k === 0 ? LENS_OFF[0] : LENS_OFF[1], x / 6, y / 6);
    }
    for (let x = -6; x <= 6; x++) dot(cx + x, cy - 6, FORE[5], 0, -0.9), dot(cx + x, cy - 7, FORE[6], 0, -0.9);
  }
  bar(426 + d, 122 + MY, 426 + d, 128 + MY, 2, FORE[3]); box(420 + d, 127 + MY, 14, 6, FORE[3]); box(431 + d, 128 + MY, 4, 4, FORE[2]);
  // 가운데 전봇대 (콘크리트, 위로 갈수록 가늘다) + 완금 2개 + 애자 + 발판 볼트 + 꼭대기 가로등 팔
  pole(195 + b, 8, 56 + MY, H, FORE[5], 2);
  for (let y = 132 + MY; y < 200 + MY; y += 9) { dot(193 + b, y, FORE[5], -0.8, 0); dot(203 + b, y + 4, FORE[5], 0.8, 0); }
  bar(160 + b, 86 + MY, 238 + b, 86 + MY, 3.4, FORE[4]);
  bar(178 + b, 113 + MY, 220 + b, 113 + MY, 3, FORE[4]);
  bar(185 + b, 95 + MY, 196 + b, 87 + MY, 1.4, FORE[3]); bar(212 + b, 95 + MY, 201 + b, 87 + MY, 1.4, FORE[3]);   // 완금 버팀
  for (const x of [165, 178, 216, 232]) { box(x - 1 + b, 81 + MY, 3, 3, FORE[5]); dot(x + b, 80 + MY, FORE[5], 0, -0.8); }
  for (const x of [182, 214]) { box(x - 1 + b, 108 + MY, 3, 3, FORE[5]); dot(x + b, 107 + MY, FORE[5], 0, -0.8); }
  for (let i = 0; i <= 30; i++) { const t = i / 30, x = lerp(199 + b, 230 + b, t), y = 62 + MY - Math.sin(t * Math.PI * 0.55) * 9; bar(x, y, x + 1, y, 2, FORE[4]); }
  box(226 + b, 51 + MY, 11, 4, FORE[3]);
  // 변압기 (전봇대 옆 원통)
  for (let y = 124 + MY; y < 146 + MY; y++) for (let x = 204; x < 214; x++) dot(x + b, y, FORE[3], ((x - 208.5) / 5), y === 124 + MY ? -0.8 : 0);

  // ---- 전선 (1도트, 가장 어두움) ----
  link('b', 160, 86, 'L', -2, 102, 6); link('b', 165, 82, 'L', -2, 74, 4);
  link('b', 238, 86, 'R', 482, 100, 12); link('b', 232, 82, 'd', 412, 70, 8); link('d', 412, 70, 'R', 482, 66, 2);
  link('b', 178, 113, 'L', -2, 152, 6); link('b', 220, 113, 'd', 412, 156, 14); link('d', 412, 156, 'R', 482, 162, 3);
  link('a', 99, 50, 'd', 412, 132, 20);                         // 왼쪽 기둥에서 구름 앞을 비스듬히 건너가는 긴 줄 (옆 줄과 겹쳐 굵어 보이지 않게 띄움)
  link('a', 99, 66, 'b', 178, 113, 6);
  if (!PORT) wire(214, 108, 300, 200, 10);                     // 늘어진 인입선 (가운데 건물로. 세로 그림은 건물이 멀리 내려가 300도트 넘는 곧은 줄이 돼서 뺌)
  link('d', 420, 112, 'R', 482, 132, 3);

  // ---- 나무 ----
  /**
   * 잎 뭉치 나무: 겉모양 안을 둥근 잎 뭉치(반지름 2~7도트)로 채운다(겹친 원의 합집합 → 가리비 같은 윤곽).
   * 속은 빈틈 없이 어둡고, 윤곽 가까운 뭉치일수록 작아져 사이로 하늘이 조금 비친다. 뭉치마다 둥근 면(윗면이 위를 봄)이라
   * 엔진의 약한 빛에 윗면만 아주 살짝 밝다. 노이즈 얼룩(곰팡이처럼 보임)은 쓰지 않는다.
   * @param {(x: number, y: number) => number} inside 도트 단위 안쪽 깊이 (0 = 윤곽) @param {number[]} bx [x0, y0, x1, y1] @param {number} seed @param {number} z
   */
  const crown = (inside, bx, seed, z) => {
    const Rr = rng(seed);
    const [x0, y0, x1, y1] = bx;
    let n = 0;
    /** @type {[number, number, number][]} */ const cl = [];
    for (let gy = y0; gy < y1; gy += 3.2) for (let gx = x0; gx < x1; gx += 3.2) {
      const x = gx + (Rr() - 0.5) * 3, y = gy + (Rr() - 0.5) * 3, v = inside(x, y);
      if (v < -1.5) continue;
      const r = v > 10 ? 4 + Rr() * 3 : v > 4 ? 3 + Rr() * 2.5 : 1.8 + Rr() * 2;
      if (v < 3 && Rr() < 0.25) continue;            // 윤곽에서 몇 개는 빠져 틈
      cl.push([x, y, r]);
    }
    // 안쪽(깊은) 것부터 → 윤곽 뭉치가 위에 칠해져 가장자리 면이 산다
    cl.sort((p, q) => inside(q[0], q[1]) - inside(p[0], p[1]));
    for (const [cx, cy, r] of cl) {
      const deep = clamp(inside(cx, cy) / 12), c = TREE[deep > 0.6 ? 1 : 2 + (Rr() < 0.3 ? 1 : 0)];
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        dot(x, y, d2 > 0.55 && dy > 0.2 ? TREE[1] : c, dx * 0.4, dy * 0.3 - 0.5, z);   // 뭉치 아래 가장자리는 한 단계 어둡게
      }
      n++;
    }
    return n;
  };
  /** 잎 달린 잔가지: 살짝 휘는 1도트 가지에 3도트마다 잎(2×4 타원)이 양쪽으로 번갈아 @param {number} x0 @param {number} y0 @param {number} ang @param {number} len @param {number} bend @param {number} seed */
  const sprig = (x0, y0, ang, len, bend, seed) => {
    const Rr = rng(seed);
    let x = x0, y = y0, a = ang;
    for (let s = 0; s < len; s++) {
      dot(x, y, TREE[1], 0, 0, Z_TREE);
      if (s > 3 && s % 3 === 0) {
        const side = (s / 3) % 2 ? 1 : -1, la = a + side * (0.9 + Rr() * 0.4) + 0.35;     // 잎은 조금 처진다
        const lx = x + Math.cos(la) * 2.5, ly = y + Math.sin(la) * 2.5;
        for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) {
          const u = xx * Math.cos(la) + yy * Math.sin(la), v = -xx * Math.sin(la) + yy * Math.cos(la);
          if ((u / 2.6) ** 2 + (v / 1.15) ** 2 <= 1) dot(lx + xx, ly + yy, TREE[2], Math.cos(la) * 0.5, Math.sin(la) * 0.5 - 0.3, Z_TREE);
        }
      }
      a += bend; x += Math.cos(a); y += Math.sin(a);
    }
  };
  // 왼쪽 위 큰 나무 (기둥 뒤): 큰 덩어리 + 오른쪽으로 뻗은 가지 끝 덩어리, 가지 끝에 잎 달린 잔가지가 구름 쪽으로
  // 세로 그림은 땅에 선 나무라 DY만큼 내리고 옆으로 tx만큼 (가로 0)
  const tx = SX.tree, ty = DY;
  const lt0 = (/** @type {number} */ x, /** @type {number} */ y) => {
    const d1 = (1 - Math.hypot((x - 26) / 66, (y - 120) / 64)) * 40, d2 = (1 - Math.hypot((x - 96) / 34, (y - 146) / 22)) * 22;
    const d3 = (1 - Math.hypot((x - 6) / 44, (y - 62) / 24)) * 22;
    return Math.max(d1, d2, d3) + (noise1(x * 0.09 + y * 0.04, 77) - 0.5) * 10;
  };
  const lt = PORT ? (/** @type {number} */ x, /** @type {number} */ y) => lt0(x - tx, y - ty) : lt0;
  bar(70 + tx, 186 + ty, 118 + tx, 150 + ty, 2.2, TREE[1], Z_TREE); bar(96 + tx, 160 + ty, 124 + tx, 136 + ty, 1.6, TREE[1], Z_TREE);   // 가지 (덩어리 사이로 보이는)
  const nLeft = crown(lt, [0 + tx, 28 + ty, 140 + tx, 205 + ty], 501, Z_TREE);
  sprig(120 + tx, 140 + ty, -0.35, 26, 0.035, 61); sprig(124 + tx, 150 + ty, 0.25, 20, 0.05, 62); sprig(110 + tx, 128 + ty, -0.9, 18, 0.06, 63); sprig(60 + tx, 60 + ty, -0.3, 20, 0.04, 64);
  // 아래 나무 띠: 가운데 하나가 조금 높고, 왼쪽·오른쪽에도 둥근 머리 (몰리지 않게 고르게)
  const band = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [b0, b1, b2] = BUMPS;
    const top = 210 + DY - b0[2] * Math.exp(-(((x - b0[0]) / b0[1]) ** 2)) - b1[2] * Math.exp(-(((x - b1[0]) / b1[1]) ** 2)) - b2[2] * Math.exp(-(((x - b2[0]) / b2[1]) ** 2))
      + (noise1(x * 0.06, 88) - 0.5) * 12;
    return y - top;
  };
  const nBand = crown(band, [0, 180 + DY, W, H], 502, Z_TREE_NEAR);
  for (let y = 222 + DY; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, y > 250 + DY ? TREE[0] : TREE[1], 0, -0.2, Z_TREE_NEAR + 0.005);   // 아래는 빈틈 없이
  return { play: pb, lamp: { ...SIGNAL_LAMP, px: lampPx }, stats: { clustersLeft: nLeft, clustersBand: nBand, rand: R() } };
}
