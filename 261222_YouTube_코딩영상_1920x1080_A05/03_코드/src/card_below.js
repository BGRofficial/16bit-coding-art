// @ts-check
// 카드판 '아래 장면' (v-1.14 처음, v-1.15 사용자가 준 사진 구도로 다시 그림): 가운데 볼(샴페인)을 튕기면 산타가 바닥으로 뛰어내리고
// 화면도 따라 내려가 닿는 곳. 기본 화면 바로 아래(세계 y H … 2H)에 층 3개(뒤 bback · 뒤 가지 bmid · 앞 bplay)를 붙여 엔진이 같은 빛·팔레트로
// 그린다(card_hi.js가 카메라 y를 0 → H로). 위쪽 몇십 줄 = 기본 화면 아래 끝에서 잘려 있던 가지·볼·뒤 바탕을 같은 씨앗으로 이어 그린 것
// (tree.js paintTreeBelow) → 경계가 그대로 이어진다.
// v-1.15 (사용자 "첨부 사진의 구도가 가장 정확해 장식들 구도도 변경해줘", 사진 = 위에서 내려다본 트리 아랫단 + 헤링본 마루 + 선물 상자 하나):
//   위 절반 = 둥근 지붕 모양으로 퍼진 트리 아랫단(가지 끝이 가운데 아래로 가장 내려옴, 양옆 위로는 마루가 드러남)
//   장식 = 빨강·금·은 작은 볼, 솔방울, 빨간 새틴 리본 둘, 금 구슬 줄 두 가닥(처지며 가로지름), 따뜻한 전구
//   아래 = 헤링본 나무 마루, 가운데에 크림색 바탕·금 눈송이 무늬 상자(빨간 새틴 리본 십자 + 큰 나비 매듭), 위에서 비스듬히 본 마름모 윗면
//   크기·자리는 사진(512칸)에서 재어 도트로 옮김(K). 산타는 상자 왼쪽 마루에 내려선다(LAND)
// 빛·그늘은 칠하지 않고(면 방향 + 가림 ao만) 엔진이 계산한다(전구 점 조명은 card_hi.js가 넣음)
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, PORT, clamp, hash, rng, mix } from './period.js';
import { paintTreeBelow, paintBranchesBelow, paintCone, ZB, BULB } from './tree.js';

/** 사진 한 칸(512칸 기준) = 도트. 가로 화면은 높이, 세로 화면은 너비에 맞춤 */
const K = (PORT ? W : H) / 512;

/** 자리 (아래 장면 좌표, 0줄 = 화면 H줄): 몸통 · 가지 끝이 가장 내려온 줄 · 퍼진 너비 · 상자(마름모 윗면 B 뒤 · L 왼 · R 오 · F 앞, 옆면 높이) · 산타 내려설 곳 */
export const SPOT = (() => {
  const cx = Math.round(W / 2), trunkY = Math.round(H * (PORT ? 0.04 : 0.05));
  const hemY = Math.round(H * (PORT ? 0.48 : 0.47)), BK = PORT ? 1.2 : 1;           // 세로 화면은 아래가 길어 상자를 조금 크게
  const bw = Math.round(219 * K * BK), dh = Math.round(136 * K * BK), side = Math.round(74 * K * BK), top = hemY + Math.round(18 * K);
  const box = { B: [cx + 4, top], L: [cx - bw / 2, top + dh / 2], R: [cx + bw / 2, top + dh / 2], F: [cx - 4, top + dh], side };
  // 산타 내려설 곳: 가로 = 상자 왼쪽 마루, 세로(옆이 좁음) = 상자 왼 옆면 바로 앞
  const landX = PORT ? Math.round(cx - bw * 0.3) : Math.round(cx - bw / 2 - 22);
  const landY = PORT ? Math.round(top + dh / 2 + side + (dh / 2) * (landX - box.L[0]) / (box.F[0] - box.L[0]) + 20) : Math.round(top + dh / 2 + side + 2);
  return { cx, trunkY, hemY, rx: Math.round(W * 0.62), bw, dh, side, top, box, gy1: top + dh + side, landX, landY };
})();

// ---- 색 (palette.js 256색 안쪽에 가까운 값) ----
const OAK = [0x5a3c20, 0x624222, 0x52381c, 0x684826, 0x5c3e20, 0x6c4c28];      // 헤링본 널 바탕 (널마다 하나, 사진처럼 붉지 않은 중간 갈색)
const OAK_GAP = 0x3a2616, OAK_DARK = 0x46301c, OAK_LIT = 0x84603c;
const FELT = [0x2a1a10, 0x3a2416, 0x4a2e1a];                                     // 트리 받침 (짙은 갈색 천)
const PAPER = { top: 0xe8d6ac, left: 0xdcc69c, right: 0xccb48a, rim: 0xf2e4c2, edge: 0x8a7650 };
const GOLDF = { hi: 0xd8b060, lo: 0xb08a3c };                                    // 포장지 금 눈송이
const SATIN = { hi: 0xd8443a, mid: 0xb3201f, lo: 0x861418, dark: 0x5e0c10 };     // 빨간 새틴 리본
const BALL_K = {
  red: { base: 0xa0181c, hi: 0xd04048, lo: 0x5a0c10 },
  gold: { base: 0xae8c48, hi: 0xd4b468, lo: 0x6e5226 },
  silver: { base: 0x9c9e9e, hi: 0xd8dad6, lo: 0x55585a },
};
const BEAD = { hi: 0xf6dc90, base: 0xd0a854, lo: 0x8a6a30 };

/** 아랫단 가지 끝이 닿는 타원 위 점 (θ 0 = 오른쪽, π/2 = 앞(아래), π = 왼쪽) @param {number} th @param {number} f 몸통에서 끝까지 0 … 1 */
function hemAt(th, f) {
  const S = SPOT, ry = S.hemY - S.trunkY;
  return [S.cx + S.rx * f * Math.cos(th), S.trunkY + ry * f * Math.sin(th)];
}

/** 아랫단 큰 가지들 (몸통에서 옆·앞으로, 끝으로 갈수록 처짐, 길이가 들쭉날쭉해 가장자리가 고르지 않음). 씨앗 300번대 = 기본 화면 가지(1~43·100~)와 안 겹침 */
function hemBranches() {
  const R = rng(4242), out = /** @type {any[]} */ ([]);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const th = (0.05 + 0.9 * (i + 0.5) / n + (R() - 0.5) * 0.03) * Math.PI;
    const reach = 0.9 + 0.16 * R(), side = 1 - Math.sin(th);                  // 옆으로 가는 가지일수록 더 처짐
    const pts = [0, 0.38, 0.72, 1].map((f) => { const [x, y] = hemAt(th, 0.06 + (reach - 0.06) * f); return [x, y + (8 + 18 * side) * Math.sin(Math.PI * f * 0.9) + (f === 1 ? 4 * side : 0)]; });
    out.push({ pts, seed: 300 + i, len: (PORT ? 1.25 : 1.15) + 0.15 * R(), frost: 0.12 + 0.12 * R(), front: 0.3 });
  }
  // 몸통 바로 앞을 가로지르는 가지 둘 (위 경계 바로 밑, 트리 속이 구멍처럼 비어 보이지 않게)
  const S = SPOT;
  for (const s of [-1, 1]) {
    const y0 = S.trunkY * (0.55 + 0.3 * R()), span = W * (PORT ? 0.62 : 0.5);
    const pts = [0, 0.33, 0.66, 1].map((f) => [S.cx + s * (span * (1 - f) - W * 0.06), y0 + 10 * f + 6 * Math.sin(Math.PI * f)]);
    out.push({ pts, seed: 320 + (s > 0 ? 1 : 0), len: 1.0, frost: 0.1, front: 0.25 });
  }
  // 사이를 메우는 짧은 가지 (앞 층)
  for (let i = 0; i < n - 1; i++) {
    const th = (0.05 + 0.9 * (i + 1) / n) * Math.PI;
    const pts = [0, 0.5, 1].map((f) => { const [x, y] = hemAt(th + (R() - 0.5) * 0.04, 0.2 + 0.58 * f); return [x, y + 6 * Math.sin(Math.PI * f)]; });
    out.push({ pts, seed: 330 + i, len: 0.9 + 0.15 * R(), frost: 0.1, front: 0.2 });
  }
  return out;
}
function midBranches() {
  const R = rng(4343), out = /** @type {any[]} */ ([]);
  const n = PORT ? 8 : 12;
  for (let i = 0; i < n; i++) {
    const th = (0.02 + 0.96 * i / (n - 1)) * Math.PI;
    const pts = [0, 0.5, 1].map((f) => { const [x, y] = hemAt(th + (R() - 0.5) * 0.05, 0.1 + 0.85 * f); return [x, y + 5 * Math.sin(Math.PI * f)]; });
    out.push({ pts, seed: 360 + i, len: 1.05 + 0.15 * R(), layer: 'mid' });
  }
  // 몸통 둘레 (뒤·옆으로도): 가운데 위가 트리 속 구멍처럼 비어 보이지 않게
  for (let i = 0; i < 7; i++) {
    const th = (-0.25 + 1.5 * i / 6) * Math.PI, S = SPOT;
    const pts = [0, 1].map((f) => [S.cx + Math.cos(th) * (6 + f * W * 0.22), S.trunkY + Math.sin(th) * (4 + f * 26) + 6 * f]);
    out.push({ pts, seed: 380 + i, len: 0.85 + 0.1 * R(), layer: 'mid' });
  }
  return out;
}

/** 도트 하나 (면 방향·깊이) @param {PixelBuf} pb @param {number} x @param {number} y @param {number} c */
function px(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= pb.w || y >= pb.h) return;
  /** @type {any} */ const b = { nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) };
  if (z !== undefined) b.z = z;
  pb.brush(b); pb.put(x, y, c);
}

/** 트리 속(뒤 바탕)이 끝나는 둥근 지붕 경계: 이 값보다 안쪽(e 작음)은 트리 속 @param {number} th */
const edgeAt = (th) => 0.72 + 0.05 * Math.sin(th * 13 + 1) + 0.03 * Math.sin(th * 29);

/** 헤링본: 널(너비 HB.w 도트, 길이 HB.n배)을 45°로 엇갈려 깐 마루. 화면 (x, y) → 널 번호 · 널 길이 방향 0…1 · 너비 방향 0…1.
 * 칸 격자(45° 돌린 좌표)에서 가로 널 = 칸 (k, 0), 세로 널 = 칸 (n, 1−n+k), 둘 다 격자 (1,1)·(n,−n)마다 되풀이 (모든 칸이 꼭 한 널에 듦, 노드로 확인) */
const HB = { w: PORT ? 11 : 12, n: 4 };
/** @param {number} x @param {number} y */
function herring(x, y) {
  const s = Math.SQRT1_2 / HB.w, yy = y * 1.12;                                    // 비스듬히 내려다봐 세로가 조금 줄어 보임 → 마루 좌표로 늘림
  const u = (x + yy) * s + 0.37, v = (x - yy) * s + 0.21, i = Math.floor(u), j = Math.floor(v), n = HB.n;
  for (let k = 0; k < n; k++) {
    let dx = i - k, dy = j;
    if (((dx + dy) & 1) === 0 && (dx - dy) % (2 * n) === 0) {
      const a = (dx + dy) / 2, b = (dx - dy) / (2 * n), ox = a + n * b, oy = a - n * b;
      return { id: a * 131 + b * 977, along: (u - ox) / n, across: v - oy };
    }
    dx = i - n; dy = j - (1 - n + k);
    if (((dx + dy) & 1) === 0 && (dx - dy) % (2 * n) === 0) {
      const a = (dx + dy) / 2, b = (dx - dy) / (2 * n), ox = a + n * b, oy = a - n * b;
      return { id: a * 131 + b * 977 + 57, along: (v - (oy + 1 - n)) / n, across: u - (ox + n) };
    }
  }
  return { id: 0, along: 0.5, across: 0.5 };
}

/** 뒤 층: 둥근 지붕 바깥 = 헤링본 마루 (+ 트리 받침 천, 가지 그늘·상자 그늘·가장자리 어둑함은 ao). 안쪽은 paintTreeBelow가 그린 트리 속 그대로 @param {PixelBuf} pb */
function paintFloor(pb) {
  const S = SPOT, ry = S.hemY - S.trunkY, m = pb.needMat();
  const baseY = S.hemY - Math.round(55 * K), baseRx = Math.round(70 * K * (PORT ? 1 : 1.3)), baseRy = Math.round(22 * K);   // 받침 (가지 끝 사이로 조금 보임)
  pb.brush({ z: ZB.back - 0.01, occ: 0, ztest: false, emis: 0, nx: 0, ny: 0 });
  for (let y = 0; y < pb.h; y++) for (let x = 0; x < W; x++) {
    const dx = (x - S.cx) / S.rx, dy = (y - S.trunkY) / ry, e = dx * dx + dy * dy, edge = edgeAt(Math.atan2(dy, dx));
    const bx = (x - S.cx) / baseRx, by = (y - baseY) / baseRy, eb = bx * bx + by * by;
    let c, ao = 0;
    if (eb < 1) {                                                                    // 받침: 짙은 갈색 천, 가장자리로 둥글게
      c = FELT[eb > 0.8 ? 0 : hash(x >> 1, y) > 0.6 ? 2 : 1];
      pb.brush({ nx: bx * 0.4, ny: by * 0.4 });
      ao = 90;
    } else if (e < edge) continue;                                                   // 트리 속
    else {
      const h = herring(x, y), base = OAK[Math.floor(hash(h.id & 0xffff, 13) * OAK.length)];
      const g = hash(h.id & 0xffff, Math.floor(h.across * 7) + 3), wob = Math.sin(h.along * 9 + g * 6) * 0.5 + 0.5;   // 나뭇결: 널 따라 가는 가는 줄
      const gapX = h.across * HB.w, gapY = h.along * HB.w * HB.n;
      c = gapX < 0.9 || gapY < 0.9 ? OAK_GAP : g > 0.82 && wob > 0.4 ? mix(base, OAK_DARK, 0.3) : g < 0.12 ? mix(base, OAK_LIT, 0.25) : base;
      pb.brush({ nx: 0, ny: (hash(h.id & 0xffff, 5) - 0.5) * 0.12 });
      const far = clamp(((x - S.cx) / (W * 0.62)) ** 2 + ((y - H * 0.72) / (H * 0.75)) ** 2 - 0.3);   // 화면 끝으로 갈수록 어둑 (빛은 트리 전구에서)
      ao = Math.round(Math.max(clamp((edge + 0.45 - e) / 0.45) * 150, far * 130));  // 가지 그늘 + 가장자리
    }
    pb.put(x, y, c);
    if (ao) m[(y * W + x) * 2 + 1] = Math.max(m[(y * W + x) * 2 + 1], Math.min(255, ao));
  }
  // 상자 밑 붙은 그늘: 아래 윤곽(L → F → R의 옆면 아래 끝) 바로 밖
  const { L, F, R, side } = S.box;
  const yb = (/** @type {number} */ x) => x <= F[0] ? L[1] + side + (F[1] - L[1]) * (x - L[0]) / (F[0] - L[0]) : F[1] + side + (R[1] - F[1]) * (x - F[0]) / (R[0] - F[0]);
  for (let x = Math.floor(L[0]) - 6; x <= R[0] + 8; x++) for (let k = -4; k <= 8; k++) {
    if (x < 0 || x >= W) continue;
    const xc = clamp(x, L[0], R[0]), y = Math.round(yb(xc) + k), out = x < L[0] ? L[0] - x : x > R[0] ? x - R[0] : 0;
    if (y < 0 || y >= pb.h) continue;
    const v = Math.round(210 * clamp(1 - (Math.max(0, k) / 8 + out / 7)));
    const i = (y * W + x) * 2 + 1; if (v > m[i]) m[i] = v;
  }
}

/** 전구 줄 둘: 아랫단 가지 위 두 고리(0.5 · 0.84)를 따라 처짐, 22~30도트마다 전구. 줄은 솔잎 색에 묻힘(사진처럼 불빛만 보이게)
 * @param {PixelBuf} pb */
function paintWire(pb) {
  const R = rng(5151), bulbs = /** @type {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} */ ([]);
  let n = 0;
  for (const [ring, hooks] of [[0.5, PORT ? 4 : 5], [0.84, PORT ? 6 : 8]]) {
    const pts = [];
    for (let a = 0.03; a <= 0.97; a += 0.0015) {
      const [x, y] = hemAt(a * Math.PI, ring);
      pts.push([x, y + 6 * Math.abs(Math.sin(a * hooks * Math.PI))]);               // 가지에 걸린 곳 사이로 처짐
    }
    pb.brush({ occ: 0, mat: null, emis: 0 });
    let acc = 0;
    for (let k = 1; k < pts.length; k++) {
      const [x, y] = pts[k], [qx, qy] = pts[k - 1], L = Math.hypot(x - qx, y - qy) || 1, tx = (x - qx) / L, ty = (y - qy) / L;
      if (x < 0 || x >= W || y < 18 || y >= pb.h) continue;
      px(pb, x, y, 0x101a0e, -ty * 0.5, tx * 0.5 - 0.3, ZB.wire);
      acc += L;
      if (acc < 22 + (n % 3) * 4) continue;
      acc = 0; n++;
      const side = n % 2 ? -1 : 1, tilt = (R() - 0.5) * 0.9;
      const dx0 = -ty * side, dy0 = tx * side, dx = dx0 * Math.cos(tilt) - dy0 * Math.sin(tilt), dy = dx0 * Math.sin(tilt) + dy0 * Math.cos(tilt);
      const cx = x + dx * 3.6, cy = y + dy * 3.6;
      if (cx < 3 || cx > W - 4 || cy < 3 || cy > pb.h - 4) continue;
      pb.brush({ emis: 0 });
      px(pb, x + dx * 0.6, y + dy * 0.6, 0x1e2a18, dx * 0.5, dy * 0.5, ZB.bulb + 0.002);
      const cand = [];
      for (let yy = Math.floor(cy - 3); yy <= cy + 3; yy++) for (let xx = Math.floor(cx - 3); xx <= cx + 3; xx++) {
        const ux = xx + 0.5 - cx, uy = yy + 0.5 - cy, a = ux * dx + uy * dy, b = -ux * dy + uy * dx;
        if ((a / 2.4) ** 2 + (b / 1.6) ** 2 <= 1) cand.push([xx, yy, (a / 2.4) ** 2 + (b / 1.6) ** 2]);
      }
      cand.sort((p, q) => p[2] - q[2]);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      cand.forEach(([xx, yy], j) => {
        const core = j < 2;
        pb.brush({ emis: core ? BULB.emisCore : BULB.emisBody });
        px(pb, xx, yy, core ? BULB.core : BULB.body, 0, 0, ZB.bulb);
        x0 = Math.min(x0, xx); y0 = Math.min(y0, yy); x1 = Math.max(x1, xx); y1 = Math.max(y1, yy);
      });
      if (cand.length) bulbs.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tier: n % 2, cx, cy });
    }
  }
  pb.brush({ emis: 0 });
  return bulbs;
}

/** 작은 유광 볼 (위에서 비스듬히 봄: 왼쪽 위 밝음, 작은 창 반사, 위에 금 뚜껑) @param {PixelBuf} pb @param {number} x @param {number} y @param {number} r @param {'red'|'gold'|'silver'} kind */
function paintBall(pb, x, y, r, kind) {
  const C = BALL_K[kind];
  pb.brush({ occ: 0, mat: { receive: 0.8, gloss: 0.1 }, emis: 0, ao: 0 });
  for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
    const nx = (xx + 0.5 - x) / r, ny = (yy + 0.5 - y) / r, d2 = nx * nx + ny * ny;
    if (d2 > 1) continue;
    const d = nx * 0.55 + ny * 0.83;
    let c = d < -0.5 ? C.hi : d < 0.15 ? C.base : d < 0.6 ? mix(C.base, C.lo, 0.5) : C.lo, e = 0;
    if (d2 > 0.8 && d > -0.3) c = mix(c, C.lo, 0.5);
    const wx = (nx + 0.38) / 0.2, wy = (ny + 0.42) / 0.14;
    if (wx * wx + wy * wy <= 1) { c = mix(C.hi, 0xfff4e0, 0.65); e = 40; }
    pb.brush({ emis: e });
    px(pb, xx, yy, c, nx * 0.95, ny * 0.95, ZB.ball - 0.02 * Math.sqrt(1 - d2));
  }
  pb.brush({ emis: 0, mat: { receive: 0.9, gloss: 0.6 } });
  const cw = Math.max(2, Math.round(r * 0.3)), top = Math.round(y - r) - 1;           // 금 뚜껑 (2줄)
  for (let k = -cw; k <= cw; k++) { px(pb, x + k, top, k % 2 ? 0xa8883c : 0xc8a850, k / cw * 0.6, -0.5, ZB.cap); px(pb, x + k, top + 1, 0x8c6e30, k / cw * 0.6, 0, ZB.cap); }
  px(pb, x, top - 1, 0xb89848, 0, -0.7, ZB.cap);
  pb.brush({ mat: null });
}

/** 새틴 나비 리본 (고리 둘 + 가운데 매듭 + 아래로 늘어진 꼬리 둘). 상자 위의 큰 리본과 트리의 작은 리본에 같이 씀
 * @param {PixelBuf} pb @param {number} cx @param {number} cy @param {number} s 고리 한쪽 너비(도트) @param {number} z */
function paintBow(pb, cx, cy, s, z) {
  const lw = s, lh = s * 0.44, tail = s * 1.3, tw = Math.max(2, s * 0.2);
  pb.brush({ occ: 0, mat: { receive: 1, gloss: 0.06 }, emis: 0, ao: 0 });
  // 꼬리 (먼저: 고리·매듭이 덮음). 매듭에서 아래 바깥으로, 끝은 V로 잘림
  for (const sd of [-1, 1]) {
    const ang = Math.PI / 2 + sd * 0.55, ex = Math.cos(ang), ey = Math.sin(ang);
    for (let k = 0; k <= tail; k += 0.5) {
      const w = tw * (1 - 0.15 * k / tail), qx = cx + ex * k + sd * 1.5, qy = cy + 2 + ey * k;
      for (let a = -w; a <= w; a += 0.5) {
        const vcut = k > tail - w * 1.2 && Math.abs(a) < (k - (tail - w * 1.2)) * 0.9;   // 끝 V자
        if (vcut) continue;
        const q = a / w, c = Math.abs(q) > 0.75 ? SATIN.lo : (q * sd < -0.2 ? SATIN.hi : SATIN.mid);
        px(pb, qx - ey * a, qy + ex * a, c, sd * 0.3 + q * 0.3, 0.2, z + 0.002);
      }
    }
  }
  // 고리 둘: 매듭에서 옆 위로 기운 타원 띠, 안쪽(접힌 뒷면)은 어둡게
  for (const sd of [-1, 1]) {
    const ox = cx + sd * lw * 0.6, oy = cy - lh * 0.35, rot = sd * -0.22, ca = Math.cos(rot), sa = Math.sin(rot);
    for (let y = Math.floor(oy - lh - 2); y <= oy + lh + 2; y++) for (let x = Math.floor(ox - lw - 2); x <= ox + lw + 2; x++) {
      const qx = x + 0.5 - ox, qy = y + 0.5 - oy, u = (qx * ca + qy * sa) / lw, v = (-qx * sa + qy * ca) / lh, d = u * u + v * v;
      if (d > 1 || (sd < 0 ? x > cx : x < cx)) continue;
      // 고리 안쪽(접힌 뒷면)은 바깥 끝 쪽에 납작한 어둠, 위 테는 밝고 아래 테는 어둡게, 매듭 쪽으로 주름
      const hole = (u * sd - 0.12) ** 2 / 0.3 + (v + 0.05) ** 2 / 0.12 < 1 && u * sd > -0.2;
      let c = hole ? SATIN.dark : d > 0.8 ? (v < 0 ? SATIN.mid : SATIN.lo) : v < -0.25 ? SATIN.hi : v < 0.4 ? SATIN.mid : SATIN.lo;
      if (!hole && Math.abs(u * sd + 0.55) < 0.07) c = SATIN.lo;                       // 매듭 쪽 주름
      px(pb, x, y, c, hole ? -u * 0.5 : u * 0.6, hole ? -0.4 : v * 0.7 - 0.25, z - (hole ? 0 : 0.002));
    }
  }
  // 매듭
  const kr = Math.max(2, Math.round(s * 0.28));
  for (let y = cy - kr; y <= cy + kr; y++) for (let x = cx - kr; x <= cx + kr; x++) {
    const u = (x - cx) / (kr + 0.5), v = (y - cy) / (kr + 0.5);
    if (u * u + v * v > 1) continue;
    px(pb, x, y, u * u + v * v > 0.6 ? SATIN.lo : v < 0 ? SATIN.hi : SATIN.mid, u * 0.5, v * 0.5 - 0.2, z - 0.004);
  }
  pb.brush({ mat: null });
}

/** 금 구슬 줄 한 가닥: 고리 ring 위 걸이 점들 사이로 처짐. 구슬 3도트(십자 + 가운데 밝음), 3.4도트마다
 * @param {PixelBuf} pb @param {number} ring @param {number[]} anchors θ/π @param {number} sag */
function paintGarland(pb, ring, anchors, sag) {
  pb.brush({ occ: 0, mat: { receive: 0.9, gloss: 0.5 }, emis: 0, ao: 0 });
  const z = ZB.bulb - 0.004;
  for (let a = 0; a + 1 < anchors.length; a++) {
    const [x0, y0] = hemAt(anchors[a] * Math.PI, ring), [x1, y1] = hemAt(anchors[a + 1] * Math.PI, ring);
    const L = Math.hypot(x1 - x0, y1 - y0), nb = Math.floor(L / 3.6);
    for (let b = 0; b <= nb; b++) {
      const t = b / nb, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
      if (y < 20 || x < 1 || x > W - 2) continue;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const corner = i !== 0 && j !== 0, c = i + j < -1 ? BEAD.hi : i + j < 1 ? BEAD.base : BEAD.lo;
        if (corner && i + j === 0) continue;                                         // 왼아래·오른위 모서리는 비움 (둥글게)
        px(pb, x + i, y + j, i === 0 && j === 0 ? BEAD.hi : c, i * 0.7, j * 0.7 - 0.2, z - (i === 0 && j === 0 ? 0.001 : 0));
      }
    }
  }
  pb.brush({ mat: null });
}

/** 장식 자리 (씨앗 고정): 리본 둘은 사진 자리, 나머지는 둥근 지붕 안에 서로 떨어지게 */
function placeOrn() {
  const R = rng(PORT ? 7272 : 7171), out = /** @type {{kind:string,x:number,y:number}[]} */ ([]);
  for (const [th, f] of [[0.5, 0.62], [0.7, 0.3]]) { const [x, y] = hemAt(th * Math.PI, f); out.push({ kind: 'bow', x, y }); }
  const kinds = ['red', 'cone', 'gold', 'silver', 'red', 'cone', 'gold', 'red', 'silver', 'cone', 'red', 'gold', 'cone', 'silver', 'red', 'cone', 'gold', 'silver', 'red', 'cone'];
  const minD = PORT ? 40 : 38;
  let tries = 0, ki = 0;
  while (ki < kinds.length && tries < 6000) {
    tries++;
    const th = (0.04 + 0.92 * R()) * Math.PI, f = 0.24 + 0.68 * Math.sqrt(R()), [x, y] = hemAt(th, f);
    if (x < 12 || x > W - 12 || y < 24 || y > SPOT.hemY - 8) continue;
    if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.2) < (o.kind === 'bow' ? minD * 1.15 : minD))) continue;
    out.push({ kind: kinds[ki++], x, y });
  }
  return out;
}

/** 선물 상자: 위에서 비스듬히 본 마름모 윗면 + 왼·오른 옆면. 크림색 포장지에 금 눈송이, 빨간 새틴 리본 십자(옆면으로 이어 내려감), 큰 나비 매듭
 * @param {PixelBuf} pb */
function paintGift(pb) {
  const S = SPOT, { B, L, R, F, side } = S.box;
  const ux = R[0] - B[0], uy = R[1] - B[1], vx = L[0] - B[0], vy = L[1] - B[1], det = ux * vy - uy * vx;
  const lenU = Math.hypot(ux, uy), lenV = Math.hypot(vx, vy), lenLF = Math.hypot(F[0] - L[0], F[1] - L[1]), lenFR = Math.hypot(R[0] - F[0], R[1] - F[1]);
  const RW = 0.085, z = ZB.flake;                                                    // 리본 반너비 (면 비율)
  /** 포장지 금 눈송이 (면 위 도트 좌표 X·Y, 13도트 칸마다 하나, 줄마다 반 칸 엇갈림) @param {number} X @param {number} Y */
  const flake = (X, Y) => {
    const cy = Math.floor(Y / 13), off = cy % 2 ? 6.5 : 0, cxn = Math.floor((X + off) / 13);
    const fx = cxn * 13 - off + 6.5 + (hash(cxn, cy) - 0.5) * 3, fy = cy * 13 + 6.5 + (hash(cy, cxn + 9) - 0.5) * 3;
    const dx = X - fx, dy = Y - fy, r = Math.hypot(dx, dy);
    if (r > 3.3) return hash(Math.floor(X), Math.floor(Y)) > 0.985 ? 1 : 0;
    const l0 = Math.abs(dy), l1 = Math.abs(dx * 0.866 - dy * 0.5), l2 = Math.abs(dx * 0.866 + dy * 0.5);
    return Math.min(l0, l1, l2) < 0.55 ? (r < 1 ? 2 : 1) : 0;
  };
  pb.brush({ occ: 0, mat: { receive: 1, gloss: 0.12 }, emis: 0, ao: 0 });
  for (let y = Math.floor(B[1]); y <= F[1] + side; y++) for (let x = Math.floor(L[0]); x <= R[0]; x++) {
    const qx = x + 0.5 - B[0], qy = y + 0.5 - B[1], s = (qx * vy - qy * vx) / det, t = (ux * qy - uy * qx) / det;
    let face = '', a = 0, b = 0;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) { face = 'top'; a = s; b = t; }
    else {
      const aL = (x + 0.5 - L[0]) / (F[0] - L[0]), aR = (x + 0.5 - F[0]) / (R[0] - F[0]);
      if (aL >= 0 && aL <= 1) { const ye = L[1] + aL * (F[1] - L[1]); if (y + 0.5 >= ye && y + 0.5 <= ye + side) { face = 'left'; a = aL; b = (y + 0.5 - ye) / side; } }
      if (!face && aR >= 0 && aR <= 1) { const ye = F[1] + aR * (R[1] - F[1]); if (y + 0.5 >= ye && y + 0.5 <= ye + side) { face = 'right'; a = aR; b = (y + 0.5 - ye) / side; } }
    }
    if (!face) continue;
    // 리본: 윗면 두 띠(s·t 가운데) → 왼 옆면은 s 띠가, 오른 옆면은 t 띠가 이어 내려감
    const ra = face === 'top' ? Math.min(Math.abs(a - 0.5), Math.abs(b - 0.5)) : Math.abs(a - 0.5);
    const along = face === 'top' ? (Math.abs(a - 0.5) < Math.abs(b - 0.5) ? (a - 0.5) : (b - 0.5)) : (a - 0.5);
    const nx = face === 'left' ? -0.45 : face === 'right' ? 0.45 : 0, ny = face === 'top' ? -0.35 : 0.35;
    let c;
    if (ra < RW) {
      const q = along / RW;                                                          // −1 … 1 (리본 너비 방향)
      c = Math.abs(q) > 0.78 ? SATIN.lo : face === 'right' ? SATIN.mid : q < -0.1 && q > -0.55 ? SATIN.hi : SATIN.mid;
      if (face === 'right' && Math.abs(q) < 0.3) c = SATIN.hi;
      px(pb, x, y, c, nx + q * 0.25, ny, z - 0.001);
      continue;
    }
    const X = face === 'top' ? a * lenU : face === 'left' ? a * lenLF : a * lenFR, Y = face === 'top' ? b * lenV : b * side;
    const fl = flake(X + (face === 'right' ? 5 : 0), Y);
    c = face === 'top' ? PAPER.top : face === 'left' ? PAPER.left : PAPER.right;
    if (fl) c = fl === 2 ? GOLDF.hi : GOLDF.lo;
    // 모서리: 윗면 앞 두 모서리는 밝은 테, 옆면이 만나는 세로 모서리·아래 끝은 어두운 선
    if (face === 'top' && (a > 1 - 1.2 / lenU || b > 1 - 1.2 / lenV)) c = PAPER.rim;
    if (face !== 'top' && (b > 1 - 1 / side || (face === 'left' && a > 1 - 0.8 / lenLF) || (face === 'right' && a < 0.8 / lenFR))) c = PAPER.edge;
    if ((face === 'left' && a < 0.8 / lenLF) || (face === 'right' && a > 1 - 0.8 / lenFR)) c = PAPER.edge;
    if (face === 'top' && (a < 0.9 / lenU || b < 0.9 / lenV)) c = mix(c, PAPER.edge, 0.45);
    px(pb, x, y, c, nx, ny, z);
  }
  // 큰 나비 매듭 (윗면 가운데)
  const kx = Math.round(B[0] + 0.5 * ux + 0.5 * vx), ky = Math.round(B[1] + 0.5 * uy + 0.5 * vy);
  paintBow(pb, kx, ky - 1, Math.round(S.bw * 0.21), ZB.flake - 0.012);
  pb.brush({ mat: null });
}

/**
 * 아래 장면을 굽는다 (기본 화면 굽기와 별개, 카드판에서 한 번)
 * @returns {{ layers: any[], bulbs: {x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[], lights: {x:number,y:number,tier:number}[], spot: typeof SPOT, ms: number }}
 */
export function bakeBelow() {
  const t0 = performance.now();
  const back = new PixelBuf(W, H), mid = new PixelBuf(W, H), play = new PixelBuf(W, H);
  paintTreeBelow(back, mid, play);                         // 경계에서 이어지는 트리 (위 몇십 줄)
  paintFloor(back);
  mid.brush({ z: ZB.mid, occ: 0 }); paintBranchesBelow(mid, midBranches());
  play.brush({ z: ZB.needle, occ: 0 }); paintBranchesBelow(play, hemBranches());
  const bulbs = paintWire(play);
  paintGarland(play, 0.4, PORT ? [0.08, 0.5, 0.92] : [0.07, 0.5, 0.93], 16 * K * 1.4);
  paintGarland(play, 0.74, PORT ? [0.05, 0.35, 0.65, 0.95] : [0.04, 0.33, 0.67, 0.96], 12 * K * 1.4);
  const sz = PORT ? 0.95 : 1;
  for (const o of placeOrn()) {
    if (o.kind === 'bow') paintBow(play, Math.round(o.x), Math.round(o.y), Math.round(15 * sz), ZB.flake - 0.004);
    else if (o.kind === 'cone') paintCone(play, { x: Math.round(o.x), y: Math.round(o.y - 9), len: Math.round(17 * sz), wid: Math.round(12 * sz), frost: false, thread: 3 });
    else paintBall(play, Math.round(o.x), Math.round(o.y), Math.round((9 + hash(Math.round(o.x), 3) * 2) * sz), /** @type {'red'|'gold'|'silver'} */ (o.kind));
  }
  paintGift(play);
  // 점 조명: 전구 줄을 따라 고르게 (세계 좌표). 줄은 전구처럼 번갈아
  /** @type {{x:number,y:number,tier:number}[]} */ const lights = [];
  const nL = PORT ? 4 : 5;
  const low = bulbs.filter((u) => u.cy > SPOT.hemY * 0.55);                        // 아래 고리 전구 (마루에 가까움)
  for (let i = 0; i < nL && low.length; i++) {
    const want = (i + 0.5) / nL * W;
    let best = low[0];
    for (const u of low) if (Math.abs(u.cx - want) < Math.abs(best.cx - want)) best = u;
    if (!lights.some((l) => Math.abs(l.x - best.cx) < 20)) lights.push({ x: best.cx, y: best.cy + H + 3, tier: best.tier });
  }
  // 산타가 내려설 곳·상자 둘레에 퍼진 따뜻한 빛 (전구 빛이 마루에 고인 것, 심 없는 부드러운 빛)
  lights.push({ x: SPOT.landX + 40, y: SPOT.landY - 30 + H, tier: -1 });
  const layers = [back.toLayer('bback', ZB.back, [1, 1], 0, H), mid.toLayer('bmid', ZB.mid, [1, 1], 0, H), play.toLayer('bplay', 0.45, [1, 1], 0, H)];
  return { layers, bulbs, lights, spot: SPOT, ms: performance.now() - t0 };
}
