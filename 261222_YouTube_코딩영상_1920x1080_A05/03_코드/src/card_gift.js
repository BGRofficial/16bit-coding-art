// @ts-check
// 카드판 v-1.23 선물 상자 (사용자: "선물 박스에 리본을 삭제하고 트리 장식중에 홀리라는 장식을 만들어서 상자에 가운데에 배치 해줘.
// 그리고 상자를 클릭하면 상자 위가 터지면서 안에 있는 장식과 함께 종이 카드가 튀어 나오게 해줘. 그리고 검은색 펜글씨로 랜덤으로 된
// 응원 메세지가 나오도록 … 종이카드는 10초간 강제로 앞에 둥둥 떠다니고 거기에서 랜덤 메세지가 임의로 정해서 나가게 해줘. 메세지는 md파일로 줄께")
// 아래 장면에서 산타가 마루에 내려선 뒤 상자(윗면·옆면 육각형)를 누르면 (누른 뒤 초):
//   0.00  상자 속이 환해짐 (점 조명이 커지고 화면이 살짝 떨림)
//   0.14  펑: 뚜껑 칸을 열린 그림(찢긴 포장지 테 + 상자 속, card_below.js bakeLid)으로 바꿔 올림. 번쩍이는 빛 · 화면 흔들림 0.23초.
//         트리 장식(볼 4색·눈송이·솔방울·캔디케인, 기본 화면 것의 2배 크기)과 뚜껑 가운데 있던 홀리, 찢긴 포장지 조각, 금빛 불꽃이
//         위로 솟았다가 상자 둘레 마루에 떨어져 한 번 통 튀고 멈춤 (상자 · 산타 · 솔잎 밑 · 화면 밖은 피함, 땅에 그림자)
//   0.25  종이 카드가 상자 속에서 솟아오름 → 0.95부터 앞으로 날아와 화면 가운데에서 커짐 (뒤는 어둡게)
//   1.55  카드가 앞에 떠서 위아래·좌우로 둥둥, 둘레에 금빛 반짝임. 검은 펜글씨(card_pen.js) 응원 메시지가 한 글자씩 쓰임.
//         메시지는 사용자가 준 200개(card_msgs.js) 중 무작위 (다 나올 때까지 겹치지 않게 섞은 주머니에서 하나씩)
//  11.55  10초 뒤 카드가 다시 작아지며 상자 속으로 → 조각들이 깜빡이며 사라지고 → 12.25 뚜껑이 닫힌 그림으로 돌아오며 반짝 → 12.85 끝
//   그동안 누름·키는 막음(강제 10초). 끝나면 다시 누를 수 있음. 움직임 줄이기면 터짐·날기 없이 바로 열린 상자 + 둘레 장식 + 앞의 카드, 10초 뒤 닫힘.
// v-1.24 (사용자: "카드에 위아래로 여백을 좀더 주고 응원글 아래엔 From. 벌그래한 산타로부터 라는 문구를 적어줘"):
//   카드 위 여백 26 → 40도트(홀리와 글 사이), 아래 12 → 26도트. 응원글 다음 줄에 서명(card_msgs.js SIGN, 쓴 그대로)을 오른쪽 맞춤으로,
//   응원글을 다 쓴 뒤 이어서 한 글자씩 씀.
// v-1.25 (사용자: "표준 맞춤법 '벌그레한'으로 바꾸고 from으로 하지말고 언더바 (-)로 바꿔줘"): 서명 = "- 벌그레한 산타로부터"
// 움직임은 누른 뒤 시간의 식이라 화면 빠르기와 상관없고, 캡처 때 아무 순간이나 바로 그릴 수 있다(?box=<초>&msg=<번호>).
import { makeStyle, hexToLinear } from './engine/pixelcore.js';
import { W, H, PORT, rng, hash } from './period.js';
import { CANE_C } from './tree.js';
import { hollySprite, HOLLY_S } from './card_below.js';
import { PEN, penGlyph, penWrap, penWidth } from './card_pen.js';
import { MSGS, SIGN } from './card_msgs.js';
import { LAMP_COLOR } from './light.js';

const K = (PORT ? W : H) / 512;
/** 시각(초) · 카드 크기(도트) · 쓰는 빠르기(글자/초) */
export const GIFT = { pre: 0.14, rise: 0.25, zoom: 0.95, front: 1.55, hold: 10, back: 0.7, restore: 0.6, shake: 0.23, write: 22, cardW: 330, margin: 14 };
/** 카드 안 여백(도트, v-1.24): 위(홀리 포함) · 응원글과 서명 사이 · 아래 · 글 양옆 */
export const CARD_PAD = { top: 40, sign: 12, bottom: 26, side: 22 };
const T_POP = GIFT.pre, T_BACK = GIFT.front + GIFT.hold, T_IN = T_BACK + GIFT.back, T_END = T_IN + GIFT.restore;
export const GIFT_T = { pop: T_POP, front: GIFT.front, back: T_BACK, in: T_IN, end: T_END };

const BALL_COL = [0xae8c48, 0x8c4a22, 0xb4a088, 0x9c5424];        // 금·구리·샴페인·주황 (tree.js BALL_C 바탕색, card_burst.js와 같음)
const FLAKE = 0xd6dce2, FLAKE_TIP = 0xf0f3f5, CONE = [0x3a2111, 0x6e4323, 0x8c5a2e], CAP = 0xa89868, CAP_HI = 0xd8c890, SPARK = 0xffd86a;
const SCRAP = [0xf7e5c1, 0xeedab6, 0xe6d0a8, 0xddaf38, 0xfccd41];  // 찢긴 포장지 (크림·금박)
const ZP = 0.39;                                                    // 조각 깊이: 산타(.38) 바로 뒤, 상자(.44)·솔잎 앞
const S_ROUND = makeStyle({ z: ZP, occ: 0, emis: 6, emisGI: null, outline: null, shade: 'round' });
const S_FLAT = makeStyle({ z: ZP, occ: 0, emis: 6, emisGI: null, outline: null, shade: 'flat' });
const S_SPARK = makeStyle({ z: ZP, occ: 0, emis: 255, emisGI: null, outline: null, shade: 'flat' });
const S_SHADOW = makeStyle({ z: 0.9, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });   // 마루(.92) 바로 앞
const LAMP = hexToLinear(LAMP_COLOR);
// 캔디케인 판 (card_burst.js와 같은 모양, 여기선 한 칸을 2×2로)
const CANE = [[0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], [0, -1], [0, -2], [0, -3], [1, -4], [2, -5], [3, -5], [4, -4], [4, -3]];
// 종이 카드 색
const CARD = { paper: 0xfaf3e3, speck: 0xeee3c9, fold: 0xe8dabd, border: 0xad2a2e, gold: 0xd9b257, goldHi: 0xfff0b0, ink: 0x1b1511, mid: 0x9b9081, shadow: 0x000000, dim: 0x05030a, spark: 0xfff4c4 };

const clamp = (/** @type {number} */ x) => Math.min(1, Math.max(0, x));
const ease = (/** @type {number} */ x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const easeOut = (/** @type {number} */ x) => 1 - (1 - clamp(x)) ** 3;
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ u) => a + (b - a) * u;

/**
 * 조각 하나: 종류 0 볼 · 1 눈송이 · 2 솔방울 · 3 캔디케인 · 4 불꽃 · 5 홀리 · 6 포장지. 마루 위 자리(gx, gy, 아래 장면 도트)와 높이 h로 날아감
 * @typedef {{ kind: number, v: number, t0: number, gx0: number, gy0: number, gx1: number, gy1: number, h0: number, vz: number, g: number, tf: number, hop: number, ang: number, spin: number, wob: number, life: number }} Piece
 */

/**
 * @param {{ app: any, view: HTMLCanvasElement, reduce: boolean, hi: { prepare: () => any, landed: () => boolean, feet: () => ({ x: number, y: number } | null) } }} o
 */
export function createGift({ app, view, reduce, hi }) {
  let t0 = -1, fixed = -1, seed = 11, lidOpen = false;
  /** @type {Piece[]} */ let P = [];
  /** @type {string[]} */ let lines = [];
  /** @type {string[]} */ let sign = [];
  let msgI = -1, want = -1;
  /** @type {number[]} */ let bag = [];
  /** @type {number[][] | null} */ let holly = null;
  /** @type {number[][] | null} */ let cardHolly = null;
  const vis = { x0: 0, y0: 0, x1: W, y1: H };
  const spot = () => hi.prepare().spot;
  const lid = () => hi.prepare().lid;

  /** 보이는 그림 범위 (화면 도트): card_hi.js visible()과 같은 셈 */
  function visible() {
    const L = app.renderer.layout;
    if (!L || !L.scale) return vis;
    vis.x0 = Math.max(0, Math.ceil(-L.x / L.scale)); vis.y0 = Math.max(0, Math.ceil(-L.y / L.scale));
    vis.x1 = Math.min(W, Math.floor((view.width - L.x) / L.scale)); vis.y1 = Math.min(H, Math.floor((view.height - L.y) / L.scale));
    return vis;
  }
  /** 상자 육각형 (아래 장면 도트): 뒤 B → 오른 R → 오른 아래 → 앞 아래 → 왼 아래 → 왼 L */
  function hexagon() {
    const { B, L, R, F, side } = spot().box;
    return [[B[0], B[1]], [R[0], R[1]], [R[0], R[1] + side], [F[0], F[1] + side], [L[0], L[1] + side], [L[0], L[1]]];
  }
  /** (x, y)가 상자 육각형 안인가 (margin 도트만큼 넓혀서) @param {number} x @param {number} y @param {number} margin */
  function inBox(x, y, margin) {
    const hx = hexagon(), S = spot(), cx = S.cx, cy = S.top + S.dh / 2 + S.side / 2;
    for (let i = 0; i < hx.length; i++) {
      const [ax, ay] = hx[i], [bx, by] = hx[(i + 1) % hx.length];
      const ex = bx - ax, ey = by - ay, len = Math.hypot(ex, ey) || 1;
      // 바깥 쪽 법선 (가운데에서 먼 쪽)
      let nx = ey / len, ny = -ex / len;
      if (nx * (cx - ax) + ny * (cy - ay) > 0) { nx = -nx; ny = -ny; }
      if (nx * (x - ax) + ny * (y - ay) > margin) return false;
    }
    return true;
  }
  /** 뚜껑 칸을 열림/닫힘 그림으로 바꿔 올림 (bplay 층의 CPU 배열을 고친 뒤 그 칸만) @param {boolean} open */
  function setLid(open) {
    if (lidOpen === open) return;
    const b = hi.prepare(), L = b.lid, pb = b.play, src = open ? L.open : L.closed, m = pb.needMat();
    for (let y = 0; y < L.h; y++) {
      const i = (L.y + y) * W + L.x;
      pb.albedo.set(src.a.subarray(y * L.w * 4, (y + 1) * L.w * 4), i * 4);
      pb.aux.set(src.u.subarray(y * L.w * 4, (y + 1) * L.w * 4), i * 4);
      m.set(src.m.subarray(y * L.w * 2, (y + 1) * L.w * 2), i * 2);
    }
    app.renderer.updateLayerRect('bplay', L.x, L.y, L.w, L.h);
    lidOpen = open;
  }
  /** 다음 메시지 번호: 200개를 섞은 주머니에서 하나씩 (다 쓰면 다시 섞음, 방금 것과 겹치지 않게) */
  function nextMsg() {
    if (want >= 0) { const w = want % MSGS.length; want = -1; return w; }
    if (!bag.length) {
      bag = MSGS.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[bag.length - 1] === msgI && bag.length > 1) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    return /** @type {number} */ (bag.pop());
  }
  /** 카드 크기·줄 (보이는 너비에 맞춤) */
  function cardBox() {
    const v = visible(), cw = Math.min(GIFT.cardW, v.x1 - v.x0 - 2 * GIFT.margin);
    lines = penWrap(MSGS[msgI] || '', cw - 2 * CARD_PAD.side);
    sign = penWrap(SIGN, cw - 2 * CARD_PAD.side);
    const ch = CARD_PAD.top + (lines.length + sign.length) * PEN.line + CARD_PAD.sign + CARD_PAD.bottom;
    return { cw, ch, cx: (v.x0 + v.x1) / 2, cy: (v.y0 + v.y1) / 2 + (PORT ? -10 : 0) };
  }

  /** 조각을 만듦 (누를 때 한 번, 같은 seed면 같은 조각) */
  function build() {
    const S = spot(), R = rng(seed * 7717 + 3), v = visible(), side = S.side;
    const ox = S.box.B[0] + (S.box.R[0] + S.box.L[0] - 2 * S.box.B[0]) / 2, oy = S.box.B[1] + (S.box.R[1] + S.box.L[1] - 2 * S.box.B[1]) / 2;   // 윗면 가운데 (화면)
    const gcx = ox, gcy = oy + side;                                                  // 그 아래 마루 (땅 자리)
    const feet = hi.feet(), floorTop = S.hemY + Math.round(22 * K);
    /** 마루에 떨어질 자리 하나: 상자 둘레 타원 고리, 피할 곳은 다시 뽑음 @param {number} a0 @param {number} far */
    const target = (a0, far) => {
      for (let k = 0; k < 24; k++) {
        const a = a0 + (k ? (R() - 0.5) * 2.4 : 0), f = far * (0.8 + 0.4 * R());
        const rx = S.bw / 2 + (14 + 48 * f) * (PORT ? 0.8 : 1), ry = S.dh / 2 + (10 + 36 * f);
        const x = gcx + Math.cos(a) * rx, y = gcy + Math.sin(a) * ry;
        if (x < v.x0 + 8 || x > v.x1 - 8 || y < floorTop || y > v.y1 - 6) continue;
        if (inBox(x, y, 7)) continue;
        if (feet && Math.abs(x - feet.x) < 20 && y > feet.y - 36 && y < feet.y + 16) continue;
        return [x, y];
      }
      return [gcx + (R() < 0.5 ? -1 : 1) * (S.bw / 2 + 20), Math.min(v.y1 - 8, gcy + S.dh / 2 + 10)];
    };
    /** @type {Piece[]} */ const out = [];
    /** @param {number} kind @param {number} vv @param {number} a @param {number} far @param {number} lift @param {number} tf @param {number} dt */
    const add = (kind, vv, a, far, lift, tf, dt) => {
      const [gx1, gy1] = target(a, far);
      const h0 = side, Hp = lift * K;
      const s = (Math.sqrt(2 * Hp) + Math.sqrt(2 * Hp + 2 * h0)) / tf;                // 떨어지는 시각이 tf가 되게: 중력 g = s², 처음 솟는 빠르기 vz = s·√(2Hp)
      out.push({ kind, v: vv, t0: T_POP + dt, gx0: gcx + (R() - 0.5) * S.bw * 0.22, gy0: gcy + (R() - 0.5) * S.dh * 0.22, gx1, gy1, h0, vz: s * Math.sqrt(2 * Hp), g: s * s, tf, hop: 4 + 5 * R(), ang: R() * Math.PI * 2, spin: (R() < 0.5 ? -1 : 1) * (5 + 7 * R()), wob: R() * 6.28, life: 0 });
    };
    // 트리 장식 11개 + 홀리 1개 (사방으로 고르게, 조금씩 흩뜨림)
    const kinds = [0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 0, 5];
    for (let j = 0; j < kinds.length; j++) {
      const a = (j / kinds.length) * Math.PI * 2 + (R() - 0.5) * 0.5 + 0.3;
      add(kinds[j], kinds[j] === 0 ? j % 4 : Math.floor(R() * 2), a, R(), 70 + 60 * R(), 0.8 + 0.3 * R(), 0.03 * R());
    }
    // 찢긴 포장지 조각 (가볍게 팔랑이며 천천히)
    for (let j = 0; j < 26; j++) add(6, Math.floor(R() * SCRAP.length), R() * Math.PI * 2, R() * 1.2, 40 + 50 * R(), 1.2 + 0.8 * R(), 0.06 * R());
    // 금빛 불꽃 (땅에 떨어지지 않고 솟았다 사라짐)
    for (let j = 0; j < 30; j++) {
      const a = R() * Math.PI * 2, sp = 20 + 50 * R();
      out.push({ kind: 4, v: 0, t0: T_POP + 0.04 * R(), gx0: gcx + Math.cos(a) * 6, gy0: gcy + Math.sin(a) * 4, gx1: gcx + Math.cos(a) * sp, gy1: gcy + Math.sin(a) * sp * 0.6, h0: side, vz: (120 + 120 * R()) * K + 60, g: 140, tf: 0.5 + 0.6 * R(), hop: 0, ang: 0, spin: 0, wob: 0, life: 0.5 + 0.6 * R() });
    }
    P = out;
  }
  /** 조각 j의 τ초 자리: [땅 x, 땅 y, 높이, 각, 땅에 닿았나] @param {Piece} p @param {number} tau */
  function where(p, tau) {
    const t = tau - p.t0;
    if (p.kind === 4) {                                                               // 불꽃: 공기 저항 + 약한 중력, 땅 자리는 바깥으로 미끄러짐
      const e = 1 - Math.exp(-2.6 * t), u = clamp(t / p.tf);
      return [lerp(p.gx0, p.gx1, e), lerp(p.gy0, p.gy1, e), p.h0 + (p.vz / 2.6) * e - 0.5 * p.g * t * t * u, 0, 0];
    }
    if (t < p.tf) {
      const u = t / p.tf, h = p.h0 + p.vz * t - 0.5 * p.g * t * t;
      let gx = lerp(p.gx0, p.gx1, u), gy = lerp(p.gy0, p.gy1, u);
      if (p.kind === 6) gx += 5 * Math.sin(7 * t + p.wob) * clamp(u * 3);          // 포장지는 팔랑팔랑
      return [gx, gy, Math.max(0, h), p.ang + p.spin * t, 0];
    }
    const tb = 0.26, b = t - p.tf, dx = (p.gx1 - p.gx0) * 0.08, dy = (p.gy1 - p.gy0) * 0.08, ang = p.ang + p.spin * p.tf;
    if (b < tb && p.kind !== 6) {                                                     // 한 번 통 튐
      const u = b / tb;
      return [p.gx1 + dx * u, p.gy1 + dy * u, p.hop * 4 * u * (1 - u), ang + p.spin * 0.3 * b, 0];
    }
    return [p.gx1 + (p.kind !== 6 ? dx : 0), p.gy1 + (p.kind !== 6 ? dy : 0), 0, p.kind === 6 ? ang : ang + p.spin * 0.3 * tb, 1];
  }
  /** 조각 그리기 (엔진 batch, 세계 좌표 = 아래 장면 + H) @param {any} B @param {Piece} p @param {number} x @param {number} y @param {number} ang @param {number} t */
  function piece(B, p, x, y, ang, t) {
    const px = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => B.pixel(a, b, c);
    if (p.kind === 0) {                                                               // 볼 (반지름 8, 금빛 뚜껑 + 걸이 고리)
      B.style(S_ROUND); B.circle(x, y, 8, BALL_COL[p.v]);
      B.style(S_FLAT); B.rect(x - 2, y - 10, 5, 2, CAP); B.rect(x - 1, y - 10, 2, 1, CAP_HI); px(x, y - 11, CAP); px(x - 1, y - 12, CAP); px(x + 1, y - 12, CAP);
    } else if (p.kind === 1) {                                                        // 눈송이: 가지 6개(길이 9) + 곁가지
      B.style(S_FLAT);
      for (let m = 0; m < 6; m++) {
        const c = Math.cos(ang + (m * Math.PI) / 3), s = Math.sin(ang + (m * Math.PI) / 3);
        for (let d = 1; d <= 9; d++) px(x + Math.round(c * d), y + Math.round(s * d), d >= 7 ? FLAKE_TIP : FLAKE);
        for (const sg of [-1, 1]) {
          const c2 = Math.cos(ang + (m * Math.PI) / 3 + sg * 0.9), s2 = Math.sin(ang + (m * Math.PI) / 3 + sg * 0.9);
          for (let d = 1; d <= 2; d++) px(x + Math.round(c * 5 + c2 * d), y + Math.round(s * 5 + s2 * d), FLAKE);
        }
      }
      B.rect(x - 1, y - 1, 3, 3, FLAKE_TIP);
    } else if (p.kind === 2) {                                                        // 솔방울: 갈색 타원 + 비늘
      B.style(S_ROUND); B.ellipse(x, y, 6, 9, ang, CONE[1]);
      B.style(S_FLAT); const c = Math.cos(ang), s = Math.sin(ang);
      for (const d of [-6, -3, 0, 3, 6]) for (const w of [-3, 0, 3]) {
        const q = d + (w ? 1.5 : 0);
        px(x + Math.round(-s * q + c * w), y + Math.round(c * q + s * w), CONE[0]);
        px(x + Math.round(-s * (q - 1) + c * (w + 1)), y + Math.round(c * (q - 1) + s * (w + 1)), CONE[2]);
      }
    } else if (p.kind === 3) {                                                        // 캔디케인: 빨강·흰 줄, 90°씩 돌며 (한 칸 = 2×2)
      B.style(S_FLAT); const rot = ((Math.round((ang / Math.PI) * 2) % 4) + 4) % 4, flip = p.v ? -1 : 1;
      for (let m = 0; m < CANE.length; m++) {
        let cx = CANE[m][0] * flip, cy = CANE[m][1];
        for (let rr = 0; rr < rot; rr++) { const tt = cx; cx = -cy; cy = tt; }
        B.rect(x + cx * 2, y + cy * 2, 2, 2, (m >> 1) % 2 ? CANE_C.white : CANE_C.red);
        B.rect(x + cx * 2 + (rot % 2 ? 0 : 2), y + cy * 2 + (rot % 2 ? 2 : 0), 2, 2, (m >> 1) % 2 ? CANE_C.white : CANE_C.edge);
      }
    } else if (p.kind === 5) {                                                        // 홀리 (뚜껑 가운데 있던 것 그대로)
      if (!holly) holly = hollySprite(HOLLY_S());
      B.style(S_FLAT);
      for (const [rx, ry, n, c] of holly) B.rect(x + rx, y + ry, n, 1, c);
    } else if (p.kind === 6) {                                                        // 포장지 조각: 뒤집히며 너비가 1~3
      B.style(S_FLAT); const w = 1 + Math.round(2 * Math.abs(Math.cos(t * 9 + p.wob)));
      B.rect(x - (w >> 1), y, w, 2, SCRAP[p.v]);
    }
  }
  /** 땅 그림자 (조각 아래, 높을수록 작게, 상자 위엔 안 그림) @param {any} B @param {Piece} p @param {number} gx 아래 장면 도트 @param {number} gy 아래 장면 도트 @param {number} h */
  function shadow(B, p, gx, gy, h) {
    if (p.kind === 4 || p.kind === 6) return;
    const base = p.kind === 0 ? 14 : p.kind === 5 ? 18 : 12, w = Math.round(base * (1 - Math.min(0.6, h / 160)));
    if (w < 3 || inBox(gx, gy, 0)) return;
    B.style(S_SHADOW);
    const yy = Math.round(gy) + H + (p.kind === 0 ? 8 : 4);
    B.rect(Math.round(gx - w / 2), yy, w, 1, 0x1e0f05);
    B.rect(Math.round(gx - w / 2) + 2, yy + 1, w - 4, 1, 0x2b1408);
  }

  /** 누른 뒤 초 (캡처 고정이면 그 값) @param {number} now */
  const tauAt = (now) => (fixed >= 0 ? fixed : (now - t0) / 1000);
  const endT = () => (reduce ? GIFT.hold : T_END);
  /** 지금 열려 있나 (누른 뒤 끝나기 전) @param {number} [now] */
  const busy = (now = performance.now()) => t0 >= 0 && tauAt(now) < endT();

  /** 앞에 뜬 카드 (UI 층, 화면 도트). k = 크기(1 = 다 큼), 글씨는 k가 1일 때만, 그보다 작으면 글씨 줄을 가는 회색 줄로
   * @param {any} ui @param {number} cx @param {number} cy @param {number} k @param {number} tau @param {number} reveal 보이는 글자 수 (−1 = 다) */
  function drawCard(ui, cx, cy, k, tau, reveal) {
    const bx = cardBox(), w = Math.max(6, Math.round(bx.cw * k)), h = Math.max(4, Math.round(bx.ch * k));
    const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
    ui.rect(x + Math.max(1, Math.round(3 * k)), y + Math.max(1, Math.round(4 * k)), w, h, CARD.shadow, 0.32);     // 그림자
    ui.rect(x, y, w, h, CARD.paper);
    if (k < 0.98) {                                                                   // 작을 때: 테·글씨 줄만 흉내
      const ins = Math.max(1, Math.round(5 * k));
      if (w > 10) { ui.rect(x + ins, y + ins, w - 2 * ins, 1, CARD.border); ui.rect(x + ins, y + h - ins - 1, w - 2 * ins, 1, CARD.border); ui.rect(x + ins, y + ins, 1, h - 2 * ins, CARD.border); ui.rect(x + w - ins - 1, y + ins, 1, h - 2 * ins, CARD.border); }
      for (let i = 0; i < lines.length + sign.length && k > 0.18; i++) {                // 응원글은 가운데, 서명은 오른쪽
        const isSign = i >= lines.length, lw = Math.round(penWidth(isSign ? sign[i - lines.length] : lines[i]) * k);
        const ly = y + Math.round((CARD_PAD.top + PEN.asc - 6 + i * PEN.line + (isSign ? CARD_PAD.sign : 0)) * k);
        const lx = isSign ? x + w - Math.round(CARD_PAD.side * k) - lw : Math.round(cx - lw / 2);
        if (ly < y + h - 2) ui.rect(lx, ly, lw, Math.max(1, Math.round(2 * k)), 0x6a6258);
      }
      ui.rect(Math.round(cx) - 2, y + Math.max(1, Math.round(4 * k)), 4, Math.max(1, Math.round(3 * k)), 0x2a6431);   // 홀리 흉내
      ui.rect(Math.round(cx), y + Math.max(1, Math.round(5 * k)), 2, Math.max(1, Math.round(2 * k)), 0xc0242b);
      return;
    }
    // 종이 결 (옅은 얼룩) · 오른쪽 아래 접힌 그늘
    for (let i = 0; i < 46; i++) { const sx = x + 2 + Math.floor(hash(i, 701) * (w - 4)), sy = y + 2 + Math.floor(hash(i, 702) * (h - 4)); ui.rect(sx, sy, 1 + (i % 3 === 0 ? 1 : 0), 1, CARD.speck); }
    ui.rect(x + 1, y + h - 2, w - 2, 1, CARD.fold); ui.rect(x + w - 2, y + 1, 1, h - 2, CARD.fold);
    // 빨간 테 (두 줄) + 금 모서리 점
    for (const [ins, c] of /** @type {[number, number][]} */ ([[5, CARD.border], [8, CARD.gold]])) {
      ui.rect(x + ins, y + ins, w - 2 * ins, 1, c); ui.rect(x + ins, y + h - ins - 1, w - 2 * ins, 1, c);
      ui.rect(x + ins, y + ins, 1, h - 2 * ins, c); ui.rect(x + w - ins - 1, y + ins, 1, h - 2 * ins, c);
    }
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const qx = ox ? x + w - 8 : x + 4, qy = oy ? y + h - 8 : y + 4;
      ui.rect(qx, qy, 4, 4, CARD.gold); ui.rect(qx + 1, qy + 1, 2, 2, CARD.goldHi);
    }
    // 홀리 가지 (위 가운데, 테 위에 걸침)
    if (!cardHolly) cardHolly = hollySprite(6);
    for (const [rx, ry, n, c] of cardHolly) ui.rect(Math.round(cx) + rx, y + 9 + ry, n, 1, c);
    // 펜글씨: 응원글은 줄마다 가운데 맞춤, 그 아래 서명은 오른쪽 맞춤. 한 글자씩 (쓰는 중인 글자는 왼쪽부터 드러남, 서명은 응원글 다음)
    let shown = 0;
    const all = lines.concat(sign);
    for (let i = 0; i < all.length; i++) {
      const isSign = i >= lines.length, lw = penWidth(all[i]), base = y + CARD_PAD.top + PEN.asc + i * PEN.line + (isSign ? CARD_PAD.sign : 0);
      let gx = isSign ? x + w - CARD_PAD.side - lw : Math.round(cx - lw / 2);
      for (const c of all[i]) {
        const g = penGlyph(c);
        if (!g) { gx += Math.round(PEN.size * 0.5); continue; }
        if (c !== ' ') {
          const f = reveal < 0 ? 1 : clamp(reveal - shown);
          shown++;
          if (f > 0 && g.w > 0) {
            const qx = gx + g.x, qy = base + g.y;
            if (f < 1) ui.clip(qx, qy, Math.max(1, Math.round(g.w * f)), g.h);
            ui.bitmap(g.mid, g.w, g.h, qx, qy, CARD.mid);
            ui.bitmap(g.ink, g.w, g.h, qx, qy, CARD.ink);
            if (f < 1) ui.unclip();
          }
        }
        gx += g.adv;
      }
    }
    // 둘레 반짝임 (자리마다 엇갈려 깜빡)
    for (let i = 0; i < 12; i++) {
      const per = 2 * (w + h), d = hash(i, 703) * per, ph = (tau * 0.9 + hash(i, 704)) % 1;
      if (ph > 0.45) continue;
      const a = Math.sin((ph / 0.45) * Math.PI), out = 5 + Math.floor(hash(i, 705) * 6);
      let sx, sy;
      if (d < w) { sx = x + d; sy = y - out; } else if (d < w + h) { sx = x + w + out; sy = y + d - w; } else if (d < 2 * w + h) { sx = x + w - (d - w - h); sy = y + h + out; } else { sx = x - out; sy = y + h - (d - 2 * w - h); }
      sx = Math.round(sx); sy = Math.round(sy);
      ui.rect(sx, sy, 1, 1, CARD.spark, a);
      if (a > 0.5) { ui.rect(sx - 1, sy, 1, 1, CARD.spark, a * 0.6); ui.rect(sx + 1, sy, 1, 1, CARD.spark, a * 0.6); ui.rect(sx, sy - 1, 1, 1, CARD.spark, a * 0.6); ui.rect(sx, sy + 1, 1, 1, CARD.spark, a * 0.6); }
      if (a > 0.85) { ui.rect(sx - 2, sy, 1, 1, CARD.spark, 0.35); ui.rect(sx + 2, sy, 1, 1, CARD.spark, 0.35); ui.rect(sx, sy - 2, 1, 1, CARD.spark, 0.35); ui.rect(sx, sy + 2, 1, 1, CARD.spark, 0.35); }
    }
  }
  /** 끝: 뚜껑 닫고 처음 상태로 */
  function reset() { t0 = -1; fixed = -1; P = []; if (lidOpen) setLid(false); }

  return {
    /** 상자를 엶 (산타가 마루에 서 있고 열려 있지 않을 때). 열었으면 true @param {number} now */
    open(now) {
      if (busy(now) || !hi.landed()) return false;
      msgI = nextMsg(); seed++; t0 = now; fixed = -1;
      build(); cardBox();
      if (reduce) setLid(true);
      return true;
    },
    /** 누른 곳이 상자인가 (화면 이벤트 → 아래 장면 도트, orn.js toFrame과 같은 셈) @param {PointerEvent | MouseEvent} e */
    hit(e) {
      const r = view.getBoundingClientRect(), L = app.renderer.layout;
      if (!L || !L.scale) return false;
      const fx = ((e.clientX - r.left) * (view.width / r.width) - L.x) / L.scale, fy = ((e.clientY - r.top) * (view.height / r.height) - L.y) / L.scale;
      return inBox(fx, fy, 4);
    },
    busy,
    /** 누른 뒤 초 (닫혀 있으면 −1): 산타가 같이 점프 */
    age() { return t0 < 0 ? -1 : tauAt(performance.now()); },
    reset,
    /** 캡처용: 누른 뒤 s초 장면에 고정 (−1 = 풀기), msg = 메시지 번호 @param {number} s @param {number} [msg] */
    fix(s, msg) {
      if (s < 0) { reset(); return; }
      fixed = s; t0 = 0; seed = 11; msgI = msg !== undefined && msg >= 0 ? msg % MSGS.length : 0; P = [];
    },
    /** 다음에 열 때 쓸 메시지 번호 (시험용) @param {number} i */
    nextMessage(i) { want = i; },
    /** @param {any} r @param {number} now */
    render(r, now) {
      if (t0 < 0) return;
      const tau = tauAt(now);
      if (tau >= endT() && fixed < 0) { reset(); return; }
      if (!P.length) { build(); cardBox(); }
      const open = reduce ? tau < GIFT.hold : tau >= T_POP && tau < T_IN + 0.05;
      setLid(open);
      const S = spot(), ox = S.box.B[0] + (S.box.R[0] + S.box.L[0] - 2 * S.box.B[0]) / 2, oy = S.box.B[1] + (S.box.R[1] + S.box.L[1] - 2 * S.box.B[1]) / 2;
      // 빛: 열기 전 상자 속이 환해짐 → 펑 번쩍 → 열려 있는 동안 은은하게
      if (!reduce) {
        if (tau < T_POP) r.addLight({ x: ox, y: oy + H, color: LAMP, intensity: 0.9 * (tau / T_POP), radius: 70, kind: 'point', soft: true, gi: 0.2, name: 'gift-glow' });
        else if (tau < T_IN) {
          const fl = tau - T_POP, glow = 0.45 * Math.min(1, (T_IN - tau) / 0.4);
          r.addLight({ x: ox, y: oy + H - 6, color: LAMP, intensity: glow + 1.7 * Math.exp(-fl / 0.16), radius: 70 + 90 * Math.exp(-fl / 0.3), kind: 'point', soft: true, gi: 0.3, name: 'gift-glow' });
        }
        // 화면 흔들림: 열기 전 1도트 떨림, 펑 뒤 0.23초 동안 잦아듦 (엔진은 매 장 0으로 되돌림)
        if (tau < T_POP) app.renderer.setScreenShake(Math.round(Math.sin(tau * 140)), 0);
        else if (tau < T_POP + GIFT.shake) { const a = 2.6 * (1 - (tau - T_POP) / GIFT.shake); app.renderer.setScreenShake(Math.round(a * Math.sin(tau * 95)), Math.round(a * 0.6 * Math.cos(tau * 77))); }
      } else if (tau < GIFT.hold) r.addLight({ x: ox, y: oy + H - 6, color: LAMP, intensity: 0.45, radius: 70, kind: 'point', soft: true, gi: 0.3, name: 'gift-glow' });
      // 조각
      const B = r.batch, gone = reduce ? tau >= GIFT.hold : tau >= T_IN + 0.1;
      if (gone) return;
      const blink0 = T_BACK + 0.25;
      for (let j = 0; j < P.length; j++) {
        const p = P[j], t = reduce ? 99 : tau;
        if (p.kind === 4 && reduce) continue;
        if (t < p.t0) continue;
        if (p.kind === 4 && t - p.t0 > p.life) continue;
        if (!reduce && tau > blink0 && (Math.floor(tau * 14) + j) % 2) continue;      // 끝날 때 깜빡이며 사라짐
        const [gx, gy, h, ang] = where(p, t);
        if (p.kind === 4) {
          B.style(S_SPARK);
          const sx = Math.round(gx), sy = Math.round(gy - h) + H;
          B.rect(sx, sy, 2, 2, SPARK);
          const [qx, qy, qh] = where(p, Math.max(p.t0, t - 0.03));
          B.pixel(Math.round(qx), Math.round(qy - qh) + H + 1, SPARK);
          continue;
        }
        shadow(B, p, gx, gy, h);
        piece(B, p, Math.round(gx), Math.round(gy - h) + H, ang, t - p.t0);
      }
      // 닫힐 때 뚜껑 위 반짝임
      if (!reduce && tau >= T_IN && tau < T_END) {
        const u = (tau - T_IN) / GIFT.restore;
        B.style(S_SPARK);
        for (let i = 0; i < 10; i++) {
          if ((Math.floor(tau * 12) + i) % 3 === 0) continue;
          const a = hash(i, 801) * Math.PI * 2, rr = (0.35 + 0.3 * hash(i, 802)) * (1 + 0.5 * u);
          B.pixel(Math.round(ox + Math.cos(a) * S.bw * 0.4 * rr), Math.round(oy + Math.sin(a) * S.dh * 0.4 * rr - 6 * u) + H, SPARK);
        }
      }
    },
    /** 종이 카드와 뒤 어둡게 (UI 층, 화면 도트 = 아래 장면 도트) @param {any} ui */
    drawUi(ui) {
      if (t0 < 0) return;
      const now = performance.now(), tau = tauAt(now), v = visible(), S = spot();
      if (tau >= endT() && fixed < 0) return;
      const bx = cardBox();
      const ox = S.box.B[0] + (S.box.R[0] + S.box.L[0] - 2 * S.box.B[0]) / 2, oy = S.box.B[1] + (S.box.R[1] + S.box.L[1] - 2 * S.box.B[1]) / 2;
      const bob = (/** @type {number} */ t) => [Math.round(2 * Math.sin(t * 1.9 + 1)), Math.round(3 * Math.sin(t * 2.8))];
      if (reduce) {
        if (tau >= GIFT.hold) return;
        ui.rect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, CARD.dim, 0.42);
        drawCard(ui, bx.cx, bx.cy, 1, 0, -1);
        return;
      }
      if (tau < GIFT.rise || tau >= T_IN) return;
      // 뒤 어둡게: 앞으로 날아오는 동안 짙어지고 돌아갈 때 옅어짐
      const dim = 0.42 * Math.min(ease((tau - GIFT.zoom) / (GIFT.front - GIFT.zoom)), 1 - ease((tau - T_BACK) / GIFT.back));
      if (dim > 0.01) ui.rect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, CARD.dim, dim);
      const k0 = 0.1, kUp = 0.26, upY = oy - 58 * K;
      if (tau < GIFT.zoom) {                                                           // 상자 속에서 솟아오름 (살짝 흔들리며)
        const u = easeOut((tau - GIFT.rise) / (GIFT.zoom - GIFT.rise));
        drawCard(ui, ox + 2 * Math.sin(tau * 14) * (1 - u), lerp(oy, upY, u), lerp(k0, kUp, u), tau, 0);
        return;
      }
      const [dx, dy] = bob(tau);
      if (tau < GIFT.front) {                                                          // 앞으로 날아와 커짐
        const u = ease((tau - GIFT.zoom) / (GIFT.front - GIFT.zoom));
        drawCard(ui, lerp(ox, bx.cx + dx, u), lerp(upY, bx.cy + dy, u), lerp(kUp, 1, u * u), tau, 0);
        return;
      }
      if (tau < T_BACK) {                                                              // 10초 둥둥 + 한 글자씩 쓰기
        drawCard(ui, bx.cx + dx, bx.cy + dy, 1, tau, (tau - GIFT.front - 0.15) * GIFT.write);
        return;
      }
      const u = ease((tau - T_BACK) / GIFT.back);                                       // 다시 작아지며 상자 속으로
      drawCard(ui, lerp(bx.cx + dx, ox, u), lerp(bx.cy + dy, oy, u), lerp(1, k0, Math.sqrt(u)), tau, -1);
    },
    state: () => ({ open: t0 >= 0, tau: t0 >= 0 ? +tauAt(performance.now()).toFixed(2) : -1, busy: busy(), lid: lidOpen, msg: msgI, lines: lines.slice(), sign: sign.slice(), pieces: P.length }),
  };
}
