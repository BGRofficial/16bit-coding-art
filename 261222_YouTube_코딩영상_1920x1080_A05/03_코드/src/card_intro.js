// @ts-check
// A05 크리스마스 카드판의 인트로: 검은 화면 → 종이 결이 빛을 받아 서서히 드러남 → 트리 아이콘(사용자가 준 트리 그림을 64도트로 줄인 것)이
// 0.5초 페이드 인, 장식 점이 조명처럼 번갈아 깜빡임 → 트리를 누르면 트리가 0.5초 페이드 아웃 → 픽셀 황금색 MERRY CHRISTMAS가 0.5초 페이드 인,
// 잠시 머물다 0.5초 페이드 아웃 → 종이가 사라지며 기본 화면(트리 그림)으로 (v-1.6. v-1.5는 글자 → 아이콘이 같이 보이고 누르면 둘 다 사라졌음).
// 그림은 도트 하나 = 기기 픽셀 k개(정수)인 작은 캔버스에 직접 찍고 CSS로 키운다(image-rendering: pixelated). 엔진(pixelcore)은 쓰지 않는다.
// 모든 그림은 시각 t(초)의 함수: 같은 t면 같은 그림(캡처·시험용 ?introt=).
import { clamp, hash, rng, mix } from './period.js';

/** 카드판 버전. 카드 화면(card.html·card.js·card_intro.js, 카드에서 보이는 그림)을 고칠 때만 올린다(v-1.5 → v-1.6 …). 기본 트리 판(v1.x)만 고치면 그대로.
 * v-1.7: 휴대폰 세로면 기본 화면이 세로로 다시 짠 트리 그림(tree.js *_PORT, 가로 그림은 그대로) */
export const CARD_VERSION = 'v-1.7';

// ---- 글자: 직접 그린 12줄 로마 대문자 (굵은 세로획 2도트, 가는 획 1도트, 세리프) ----
/** @type {Record<string, string[]>} */
export const FONT = {
  M: ['###.......###',
      '.##.......##.',
      '.###.....###.',
      '.#.##...#.##.',
      '.#.##...#.##.',
      '.#..##.#..##.',
      '.#..##.#..##.',
      '.#...###..##.',
      '.#...###..##.',
      '.#....#...##.',
      '.#........##.',
      '###......####'],
  E: ['#########',
      '.##....##',
      '.##.....#',
      '.##......',
      '.##...#..',
      '.######..',
      '.##...#..',
      '.##......',
      '.##......',
      '.##.....#',
      '.##....##',
      '#########'],
  R: ['########..',
      '.##....##.',
      '.##.....##',
      '.##.....##',
      '.##....##.',
      '.######...',
      '.##..##...',
      '.##...##..',
      '.##...##..',
      '.##....##.',
      '.##....##.',
      '####....##'],
  Y: ['###.....###',
      '.##......#.',
      '..##....#..',
      '..##....#..',
      '...##..#...',
      '....####...',
      '....##.....',
      '....##.....',
      '....##.....',
      '....##.....',
      '....##.....',
      '...####....'],
  C: ['...####.#',
      '.##....##',
      '##......#',
      '##......#',
      '##.......',
      '##.......',
      '##.......',
      '##.......',
      '##......#',
      '##......#',
      '.##....#.',
      '...####..'],
  H: ['####...####',
      '.##.....##.',
      '.##.....##.',
      '.##.....##.',
      '.##.....##.',
      '.#########.',
      '.##.....##.',
      '.##.....##.',
      '.##.....##.',
      '.##.....##.',
      '.##.....##.',
      '####...####'],
  I: ['####',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '.##.',
      '####'],
  S: ['..#####.#',
      '.##....##',
      '##......#',
      '##.......',
      '.###.....',
      '...####..',
      '......###',
      '.......##',
      '#......##',
      '##.....##',
      '###...##.',
      '#.#####..'],
  T: ['##########',
      '#...##...#',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '....##....',
      '...####...'],
  A: ['.....#.....',
      '....###....',
      '....###....',
      '...#.###...',
      '...#.###...',
      '..#...###..',
      '..#...###..',
      '.#######...',
      '.#.....###.',
      '#......###.',
      '#.......###',
      '###...#####']
};
export const LINES = ['MERRY', 'CHRISTMAS'];
const GAP = 2, LEAD = 6;                     // 글자 사이, 줄 사이 (도트)

// ---- 트리 아이콘: 사용자 그림(2048×2048, 투명 바탕)의 불투명 부분을 64줄로 줄여 반을 넘게 덮은 도트만 남김 (v-1.5는 90줄).
// 트리 속 가는 띠(흰 줄)는 둘레가 거의 다 초록인 칸이면 종이로 남겨 끊기지 않게. 줄마다 '.'·'#' 번갈아 이어진 수 (첫 수는 '.'), 0~8줄은 별
const TREE_RLE = '22,1,22/22,1,22/21,3,21/18,9,18/19,7,19/20,5,20/20,5,20/20,2,1,2,20/20,1,3,1,20/22,1,22/21,3,21/21,3,21/20,5,20/20,5,20/19,7,19/19,8,18/18,9,18/17,9,19/16,9,2,2,16/15,9,2,4,15/14,8,3,6,14/13,8,2,9,13/14,3,4,7,1,2,14/19,10,16/16,13,16/15,1,1,13,15/14,2,2,13,14/13,4,2,13,13/12,7,2,12,12/11,9,2,12,11/10,11,3,11,10/10,13,4,8,10/14,12,19/13,17,15/12,17,2,2,12/12,16,2,3,12/11,16,2,5,11/10,16,2,7,10/9,15,2,11,8/7,15,3,13,7/6,14,3,16,6/5,13,3,19,5/6,7,5,21,6/15,19,11/10,23,12/9,22,2,3,9/8,22,2,5,8/7,21,2,8,7/6,20,3,10,6/5,18,4,13,5/6,13,5,18,3/2,3,16,22,2/1,43,1/0,45/2,8,2,21,2,8,2/11,8,2,4,1,8,11/10,6,4,5,4,6,10/20,5,20/20,5,20/20,5,20/20,5,20/20,5,20/17,11,17/14,17,14';
export const TREE = { w: 45, h: 64, star: 9, sx: 22, sy: 4, sr: 4.5 };   // sx, sy: 별 가운데, sr: 별 반지름
/** 장식 점 7개 (원본 구멍 자리를 줄인 것): 중심, 반지름(도트), 무리(0·1이 번갈아 켜짐) */
export const BULBS = [
  { x: 20.3, y: 17.6, r: 0.85, g: 0 }, { x: 26.9, y: 27.0, r: 0.8, g: 1 }, { x: 16.5, y: 36.5, r: 1.25, g: 0 }, { x: 30.5, y: 39.6, r: 1.25, g: 1 },
  { x: 22.0, y: 44.8, r: 0.83, g: 0 }, { x: 12.2, y: 48.3, r: 1.22, g: 1 }, { x: 34.2, y: 49.4, r: 0.83, g: 0 },
];

// ---- 색 ----
// 종이: 빛이 없는 검정 → 따뜻한 상아색 17단 (빛 받은 양으로 고르고 4×4 바이어 무늬로 섞음)
const PAPER = [0x000000, 0x0b0806, 0x17110b, 0x241a11, 0x332518, 0x443220, 0x57412b, 0x6b5237, 0x806445, 0x957754, 0xa98a65, 0xbc9e78, 0xccb08b, 0xdac19e, 0xe6d1b1, 0xf0dfc3, 0xf8ecd6];
// 금박: 그림자 → 빛 (마지막은 반짝 띠)
const GOLD = [0x4a2e0c, 0x7a5418, 0xa77a26, 0xc9993a, 0xe3bb57, 0xf2d47e, 0xfbe9ae, 0xfff8e0];
// 트리 초록 (원본 #1B4129 = 3번째)
const GREEN = [0x0c1d12, 0x132d1c, 0x1b4129, 0x24533a, 0x2f6648];
const BULB_ON = [0xffd04a, 0xffe9a0, 0xfffbe6];   // 테두리 → 속
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bay = (/** @type {number} */ x, /** @type {number} */ y) => BAYER[(y & 3) * 4 + (x & 3)];

/** 글자·아이콘 페이드 인·아웃 길이 (초, 사용자 요청 0.5초) */
export const FADE = 0.5;
/** 때 (초) */
export const TL = {
  black: 0.5,                 // 처음 검은 화면
  paper: [0.5, 3.4],          // 종이에 빛이 번져 오는 동안 (오른쪽 위부터)
  icon: 3.0,                  // 트리 아이콘 페이드 인 시작 (FADE초)
  ready: 3.5,                 // 이때부터 트리를 누르면 넘어감 (그 전에 누르면 이때까지 5배로 빨리 감기)
  star: 3.5, blink: 3.8,      // 별이 반짝이기 시작, 그 뒤 장식 점이 조명처럼
  hint: 6.0,                  // 누르기 전까지 트리 뒤 빛이 숨 쉬듯
  // ↓ 누른 뒤 지난 초(enter) 기준
  iconOut: 0,                 // 트리 아이콘 페이드 아웃 (장식 점은 다 켜진 채)
  text: 0.5,                  // 그다음 금박 MERRY CHRISTMAS 페이드 인
  shine: 1.1,                 // 글씨에 반짝 띠가 한 번 지나감 (1초)
  textOut: 2.6,               // 글씨 페이드 아웃
  paperOut: 3.1,              // 종이가 FADE초에 걸쳐 투명해지며 아래 기본 화면 (card.js)
  enter: 3.6,                 // 누른 뒤 인트로가 다 사라지는 때
};
export const BLINK = { half: 1.2, fade: 0.18 };   // 장식 점: 한 무리가 켜져 있는 시간, 바뀌는 페이드

/** 0~1 → 0~1 부드럽게 */
const ease = (/** @type {number} */ x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const rgba = (/** @type {number} */ c) => 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);   // 0xRRGGBB → 리틀엔디언 ABGR

function decodeTree() {
  const rows = TREE_RLE.split('/'), m = new Uint8Array(TREE.w * TREE.h);
  rows.forEach((row, y) => { let x = 0, on = 0; for (const n of row.split(',').map(Number)) { if (on) m.fill(1, y * TREE.w + x, y * TREE.w + x + n); x += n; on ^= 1; } });
  return m;
}

/** 값 잡음 (격자 위 해시를 부드럽게 이음) @param {number} x @param {number} y @param {number} seed */
function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const h = (/** @type {number} */ i, /** @type {number} */ j) => hash(Math.imul(i, 73856093) ^ Math.imul(j, 19349663), seed);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

/**
 * 크기 lw×lh 도트의 인트로 그림을 미리 계산해 둔다 (종이 결·빛, 글자·트리 자리)
 * @param {number} lw @param {number} lh
 */
export function createPainter(lw, lh) {
  const N = lw * lh, R = rng(1225);
  // ---- 종이: 높이(결) → 면 방향 → 오른쪽 위 낮은 빛. 섬유 결은 짧은 선, 고운 입자, 큰 굴곡 ----
  const hgt = new Float32Array(N), alb = new Float32Array(N).fill(1);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const i = y * lw + x;
    hgt[i] = 0.5 * vnoise(x / 30, y / 30, 11) + 0.22 * vnoise(x / 7, y / 7, 12) + 0.16 * hash(i, 13);
    alb[i] = 0.97 + 0.04 * (vnoise(x / 16, y / 16, 14) - 0.5) + 0.025 * (hash(i, 15) - 0.5);
  }
  const fibers = Math.round(N / 70);
  for (let f = 0; f < fibers; f++) {                 // 섬유: 4~14도트 짧은 선 (아주 조금 솟고, 몇 개는 조금 어두움)
    let x = R() * lw, y = R() * lh; const a = R() * Math.PI, len = 4 + R() * 10, up = 0.12 + 0.12 * R(), dark = R() < 0.12;
    for (let s = 0; s < len; s++) {
      const xi = Math.round(x), yi = Math.round(y);
      if (xi >= 0 && yi >= 0 && xi < lw && yi < lh) { const i = yi * lw + xi; hgt[i] += up; if (dark) alb[i] -= 0.035; }
      x += Math.cos(a); y += Math.sin(a) + (R() - 0.5) * 0.4;
    }
  }
  // 빛: 오른쪽 위에서 낮게 (결이 보이게), 오른쪽 위에 둥근 빛 웅덩이(사진처럼), 모서리는 어둡게
  const L = [0.55, -0.45, 0.70], Ln = Math.hypot(L[0], L[1], L[2]);
  const lx = L[0] / Ln, ly = L[1] / Ln, lz = L[2] / Ln;
  const base = new Float32Array(N), delay = new Float32Array(N);
  const cx = lw * 0.74, cy = lh * 0.16, sig = Math.max(lw, lh) * 0.62, diag = Math.hypot(lw, lh);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const i = y * lw + x;
    const hx = (hgt[y * lw + Math.min(lw - 1, x + 1)] - hgt[y * lw + Math.max(0, x - 1)]) * 0.5;
    const hy = (hgt[Math.min(lh - 1, y + 1) * lw + x] - hgt[Math.max(0, y - 1) * lw + x]) * 0.5;
    const nx = -hx * 1.1, ny = -hy * 1.1, nl = Math.hypot(nx, ny, 1);
    const dif = Math.max(0, (nx * lx + ny * ly + lz) / nl) / lz;
    const spot = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * sig * sig));
    const vig = 1 - 0.35 * Math.pow(Math.hypot((x / lw - 0.5) * 2, (y / lh - 0.5) * 2) / Math.SQRT2, 2.2);
    base[i] = alb[i] * dif * (0.30 + 0.80 * spot) * vig;            // 0.2 ~ 1.05 쯤
    delay[i] = Math.hypot(x - lw * 1.05, y + lh * 0.1) / diag;     // 빛이 오른쪽 위에서 번져 옴 (0.1 ~ 1.1)
  }
  // ---- 자리: 글자 두 줄 + 트리, 화면 가운데에 한 덩어리 ----
  const lineW = LINES.map((ln) => [...ln].reduce((s, c) => s + FONT[c][0].length + GAP, -GAP));
  // 트리와 글씨는 따로 나오므로 둘 다 화면 가운데(조금 위)
  const top = Math.max(2, Math.round((lh - (24 + LEAD)) / 2 - lh * 0.03));
  /** @type {{x:number,y:number,row:number,letter:number,edge:number}[]} */ const text = [];
  const isText = new Uint8Array(N);
  let letter = 0;
  LINES.forEach((ln, li) => {
    let x = Math.round((lw - lineW[li]) / 2); const y0 = top + li * (12 + LEAD);
    for (const ch of ln) {
      const g = FONT[ch];
      for (let r = 0; r < 12; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') {
        const X = x + c, Y = y0 + r; if (X < 0 || X >= lw || Y < 0 || Y >= lh) continue;
        text.push({ x: X, y: Y, row: r, letter, edge: 0 }); isText[Y * lw + X] = 1;
      }
      x += g[0].length + GAP; letter++;
    }
  });
  const tb = { x0: Math.round((lw - lineW[1]) / 2), y0: top, x1: Math.round((lw + lineW[1]) / 2), y1: top + 24 + LEAD };
  for (const p of text) {                                           // 빛(오른쪽 위)을 향한 가장자리 밝게, 반대쪽 어둡게 → 눌러 찍은 금박
    const up = p.y > 0 && !isText[(p.y - 1) * lw + p.x], right = p.x < lw - 1 && !isText[p.y * lw + p.x + 1];
    const dn = p.y < lh - 1 && !isText[(p.y + 1) * lw + p.x], left = p.x > 0 && !isText[p.y * lw + p.x - 1];
    p.edge = (up || right ? 1 : 0) - (dn || left ? 1 : 0);
  }
  const tree = decodeTree(), tx = Math.round((lw - TREE.w) / 2), ty = Math.max(2, Math.round((lh - TREE.h) / 2 - lh * 0.03));
  const isTree = new Uint8Array(N);
  for (let y = 0; y < TREE.h; y++) for (let x = 0; x < TREE.w; x++) if (tree[y * TREE.w + x]) {
    const X = tx + x, Y = ty + y; if (X >= 0 && X < lw && Y >= 0 && Y < lh) isTree[Y * lw + X] = y < TREE.star ? 2 : 1;
  }
  const treeBox = { x0: tx - 4, y0: ty - 4, x1: tx + TREE.w + 4, y1: ty + TREE.h + 4, cx: tx + TREE.w / 2, cy: ty + TREE.h * 0.55 };
  const sparkR = rng(77);
  const sparks = Array.from({ length: 24 }, () => text[Math.floor(sparkR() * text.length)]);   // 금박 위 반짝임 자리

  /** 종이 한 도트의 색 번호 (0~16) @param {number} i @param {number} x @param {number} y @param {number} lit 빛 0~1 */
  const paperIdx = (i, x, y, lit) => Math.max(0, Math.min(16, Math.floor(base[i] * lit * 15.4 + bay(x, y))));

  /** 글자(a)·트리 아이콘(b)이 보이는 몫(0~1): 아이콘 0.5초 페이드 인 → (누르면) 아이콘 0.5초 페이드 아웃 → 글자 0.5초 페이드 인 → 머묾 → 글자 0.5초 페이드 아웃
   * @param {number} t @param {number} enter */
  function alphas(t, enter) {
    const b = ease((t - TL.icon) / FADE);
    if (enter < 0) return { a: 0, b };
    return { a: ease((enter - TL.text) / FADE) * (1 - ease((enter - TL.textOut) / FADE)), b: b * (1 - ease((enter - TL.iconOut) / FADE)) };
  }

  /**
   * t초의 그림을 buf(Uint32, lw×lh, ABGR)에 찍는다
   * @param {Uint32Array} buf @param {number} t @param {{ enter: number, full?: boolean }} st enter: 누른 뒤 지난 초 (−1 = 아직) · full: 종이가 처음부터 다 밝음 (기본 화면에서 돌아왔을 때)
   */
  function draw(buf, t, st) {
    const enter = st.enter, { a, b } = alphas(t, enter);
    const lightT = st.full ? () => 1 : (/** @type {number} */ i) => ease((t - TL.paper[0] - delay[i] * 1.3) / 1.5);
    const all = enter >= 0 ? 1 : 0;
    const hintK = t > TL.hint && enter < 0 ? 0.5 - 0.5 * Math.cos(((t - TL.hint) / 2.4) * Math.PI * 2) : 0;
    const glowK = (0.10 * hintK + 0.25 * all * ease(enter / 0.3)) * b;
    // 종이 + 트리 뒤 숨 쉬는 빛 + 글자·트리 그림자(빛 반대쪽 왼쪽 아래 1도트, 글자·아이콘과 같이 페이드)
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const i = y * lw + x;
      let lit = lightT(i);
      if (glowK > 0) { const d = Math.hypot(x - treeBox.cx, (y - treeBox.cy) * 0.8) / (TREE.h * 0.75); if (d < 1) lit *= 1 + glowK * (1 - d * d); }
      const k = paperIdx(i, x, y, lit);
      let c = PAPER[k];
      const sx = x + 1, sy = y - 1;                                 // 그림자: 오른쪽 위 이웃이 글자·트리면 이 도트는 그늘
      if (sx < lw && sy >= 0) {
        const j = sy * lw + sx;
        if (isText[j] && a > 0) c = mix(c, PAPER[Math.max(0, k - 6)], a);
        else if (isTree[j] && b > 0) c = mix(c, PAPER[Math.max(0, k - 3)], b);
      }
      buf[i] = rgba(c);
    }
    // 금박 글자 (종이 위에 a만큼)
    const shineP = a < 1 ? -1 : (enter - TL.shine) / 1.0;
    if (a > 0) for (const p of text) {
      const i = p.y * lw + p.x;
      let g = p.row < 3 ? 4 : p.row < 6 ? 3 : p.row < 9 ? 3 : 2;   // 위가 밝은 금박 (종이가 밝아 조금 깊은 금색)
      if ((p.row === 2 || p.row === 5 || p.row === 8) && bay(p.x, p.y) < 0.5) g--;   // 단 사이를 바이어로 섞음
      g += p.edge;
      if (shineP >= 0 && shineP <= 1.4) {                            // 비스듬한 반짝 띠가 왼쪽 → 오른쪽
        const u = (p.x - tb.x0) / (tb.x1 - tb.x0) + (p.y - tb.y0) / (tb.y1 - tb.y0) * 0.22 - (shineP * 1.3 - 0.15);
        if (Math.abs(u) < 0.025) g = 7; else if (Math.abs(u) < 0.07) g += 2;
      }
      const G = GOLD[clamp(g, 0, 7)], k = a * lightT(i);             // 금박도 빛이 닿은 만큼만
      buf[i] = rgba(k >= 0.999 ? G : mix(abgr2rgb(buf[i]), G, k));
    }
    // 금박 위 작은 반짝임 (+ 모양, 0.55초마다 한 곳) — 글자가 다 보일 때만
    const sp0 = TL.text + FADE;
    if (enter > sp0 && a >= 1) {
      const n = Math.floor((enter - sp0) / 0.55), ph = ((enter - sp0) % 0.55) / 0.45;
      if (ph < 1) {
        const s = sparks[n % sparks.length], v = Math.sin(ph * Math.PI), arm = v > 0.66 ? 2 : v > 0.25 ? 1 : 0;
        put(buf, s.x, s.y, GOLD[7], 1);
        for (let d = 1; d <= arm; d++) { const c = GOLD[d === arm ? 5 : 6]; put(buf, s.x + d, s.y, c, 1); put(buf, s.x - d, s.y, c, 1); put(buf, s.x, s.y + d, c, 1); put(buf, s.x, s.y - d, c, 1); }
      }
    }
    // 트리 아이콘 (b만큼) — 초록, 빛 쪽(오른쪽·위) 가장자리 밝게. 별은 금박
    const twinkle = t < TL.star ? 0 : 0.5 - 0.5 * Math.cos((t - TL.star) * Math.PI * 2 / 2.4);
    if (b > 0) for (let y = 0; y < TREE.h; y++) for (let x = 0; x < TREE.w; x++) {
      const X = tx + x, Y = ty + y; if (X < 0 || Y < 0 || X >= lw || Y >= lh) continue;
      const i = Y * lw + X, kind = isTree[i];
      if (!kind) continue;
      const up = !isTree[i - lw], right = !isTree[i + 1], dn = !isTree[i + lw], left = !isTree[i - 1];
      const C = kind === 2 ? GOLD[clamp(3 + Math.round(twinkle * 2 + all * 2) + (up || right ? 1 : 0) - (dn || left ? 1 : 0), 0, 7)]
        : GREEN[2 + (up || right ? 1 : 0) - (dn || left ? 1 : 0)];
      buf[i] = rgba(b >= 1 ? C : mix(abgr2rgb(buf[i]), C, b));
    }
    // 별 끝 반짝임 (밝을 때 네 갈래)
    if (b > 0 && (twinkle > 0.8 || all)) {
      const sx = Math.round(tx + TREE.sx), sy = Math.round(ty + TREE.sy), arm = all ? 3 : twinkle > 0.95 ? 2 : 1, R = Math.round(TREE.sr);
      for (let d = 1; d <= arm; d++) { const c = GOLD[d < arm ? 6 : 5]; put(buf, sx + d + R, sy, c, b); put(buf, sx - d - R, sy, c, b); put(buf, sx, sy - d - R, c, b); }
    }
    // 장식 점 = 조명: 두 무리가 번갈아 (꺼지면 원래 그림처럼 종이색 점), 누르면 다 켜짐
    if (b > 0) for (const bl of BULBS) {
      const X = tx + bl.x, Y = ty + bl.y;
      const lv = all ? 1 : t < TL.blink ? 0 : bulbLevel(bl.g, t - TL.blink);
      const rr = Math.max(1.6, bl.r + 0.4), glow = rr + 2.5;
      for (let y = Math.floor(Y - glow); y <= Y + glow; y++) for (let x = Math.floor(X - glow); x <= X + glow; x++) {
        if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
        const d = Math.hypot(x + 0.5 - X, y + 0.5 - Y), i = y * lw + x;
        if (d <= rr) {
          const paper = PAPER[paperIdx(i, x, y, lightT(i))];
          const c = lv <= 0.02 ? paper : mix(paper, BULB_ON[d < rr * 0.55 ? 2 : d < rr * 0.85 ? 1 : 0], lv);
          buf[i] = rgba(mix(abgr2rgb(buf[i]), c, b));
        } else if (lv > 0.05) {                                      // 둘레 빛 번짐: 바이어로 섞음
          const k = lv * b * (1 - (d - rr) / (glow - rr)) * 0.55;
          if (k > bay(x, y) * 0.55) buf[i] = rgba(mix(abgr2rgb(buf[i]), 0xffd36a, k));
        }
      }
    }
  }
  /** (x, y)에 색 c를 al만큼 @param {Uint32Array} buf @param {number} x @param {number} y @param {number} c @param {number} al */
  function put(buf, x, y, c, al) { if (x >= 0 && y >= 0 && x < lw && y < lh) { const i = y * lw + x; buf[i] = rgba(al >= 1 ? c : mix(abgr2rgb(buf[i]), c, al)); } }
  return { lw, lh, draw, treeBox, textBox: tb, count: { text: text.length, fibers } };
}
/** 무리 g의 밝기 0~1 (s = 깜빡이기 시작한 뒤 초) @param {number} g @param {number} s */
export function bulbLevel(g, s) {
  const p = (s / BLINK.half + g) % 2, f = BLINK.fade / BLINK.half;   // 0~1: 켜짐, 1~2: 꺼짐
  if (p < f) return p / f;
  if (p < 1) return 1;
  if (p < 1 + f) return 1 - (p - 1) / f;
  return 0;
}
const abgr2rgb = (/** @type {number} */ c) => ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
