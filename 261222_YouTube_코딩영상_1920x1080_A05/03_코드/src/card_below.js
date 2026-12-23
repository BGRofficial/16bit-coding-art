// @ts-check
// 카드판 v-1.14 '아래 장면': 가운데 볼(샴페인)을 튕기면 산타가 바닥으로 뛰어내리고 화면도 따라 내려가 닿는 곳.
// 기본 화면 바로 아래(세계 y H … 2H)에 층 3개(뒤 bback · 뒤 가지 bmid · 앞 bplay)를 붙여 엔진이 같은 빛·팔레트로 그린다(card_hi.js가 카메라 y를 0 → H로).
// 위쪽 몇십 줄 = 기본 화면 아래 끝에서 잘려 있던 가지·볼·뒤 바탕을 같은 씨앗으로 이어 그린 것(tree.js paintTreeBelow) → 경계가 그대로 이어진다.
// 그 아래 = 위에서 비스듬히 내려다본 트리 맨 아랫단: 몸통에서 옆·앞으로 퍼진 큰 가지(끝이 하얀 솔잎)와 그 끝을 따라 늘어진 전구 줄,
// 가지 밑으로 빨간 트리 스커트(흰 털 단), 그 바깥은 나무 마루(멀수록 좁아지는 널). 마루 가운데 오른쪽에 선물 상자 하나(빨간 상자·금 리본).
// 산타는 상자 왼쪽(화면 가운데쯤)에 내려선다(LAND). 빛·그늘은 칠하지 않고(가림 ao만) 엔진이 계산한다(전구 점 조명은 card_hi.js가 넣음)
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, PORT, clamp, hash, rng, mix } from './period.js';
import { paintTreeBelow, paintBranchesBelow, ZB, BULB } from './tree.js';

const TAU = Math.PI * 2;
/** 자리 (아래 장면 좌표, 0줄 = 화면 H줄): 몸통 · 아랫단 가지 끝이 가장 내려온 줄 · 스커트 끝 · 상자 · 산타 내려설 곳 */
export const SPOT = (() => {
  const cx = Math.round(W / 2), trunkY = Math.round(H * (PORT ? 0.06 : 0.08));
  const hemY = Math.round(H * (PORT ? 0.44 : 0.43)), skirtY = hemY + Math.round(H * (PORT ? 0.05 : 0.07));
  const bw = PORT ? 72 : 78, fh = PORT ? 34 : 36, td = PORT ? 26 : 28;                     // 상자 너비 · 앞면 높이 · 윗면 깊이(화면 줄)
  const landX = Math.round(W * (PORT ? 0.34 : 0.45)), gy1 = Math.round(H * (PORT ? 0.7 : 0.82));
  return { cx, trunkY, hemY, skirtY, rx: Math.round(W * (PORT ? 0.74 : 0.62)), bw, fh, td, gx: landX + 22 + Math.round(bw / 2), gy1, landX, landY: gy1 + 1 };
})();

// ---- 색 (palette.js 256색 안쪽에 가까운 값) ----
const FLOOR = [0x48230b, 0x4f260d, 0x402a0e, 0x4c3311, 0x462e0f, 0x533812];   // 마루널 바탕 (널마다 하나, 어둑한 방)
const FLOOR_GAP = 0x1b0a03, FLOOR_LIT = 0x703814;
const SKIRT = { red: [0x631010, 0x841411, 0x951815, 0xa31b18], fur: [0xc0b59d, 0xd7bf95, 0xe4cda5, 0xefd49f] };
const BOX = { top: 0xc3221e, topHi: 0xd12921, front: 0x951815, side: 0x73100e, edge: 0x420606 };
const RIB = { lo: 0x9a6023, mid: 0xc69039, hi: 0xeab65b, top: 0xfccd41 };

/** 아랫단 가지 끝이 닿는 타원 위 점 (θ 0 = 오른쪽, π/2 = 앞(아래), π = 왼쪽) @param {number} th @param {number} f 몸통에서 끝까지 0 … 1 */
function hemAt(th, f) {
  const S = SPOT, ry = S.hemY - S.trunkY;
  return [S.cx + S.rx * f * Math.cos(th), S.trunkY + ry * f * Math.sin(th)];
}

/** 아랫단 큰 가지들 (몸통에서 옆·앞으로, 끝으로 갈수록 처짐). 씨앗 300번대 = 기본 화면 가지(1~43·100~)와 안 겹침 */
function hemBranches() {
  const R = rng(4242), out = /** @type {any[]} */ ([]);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const th = (0.05 + 0.9 * (i + 0.5) / n + (R() - 0.5) * 0.03) * Math.PI;
    const reach = 0.98 + 0.08 * R(), side = 1 - Math.sin(th);                  // 옆으로 가는 가지일수록 더 처짐
    const pts = [0, 0.38, 0.72, 1].map((f) => { const [x, y] = hemAt(th, 0.06 + (reach - 0.06) * f); return [x, y + (8 + 18 * side) * Math.sin(Math.PI * f * 0.9) + (f === 1 ? 4 * side : 0)]; });
    out.push({ pts, seed: 300 + i, len: (PORT ? 1.25 : 1.15) + 0.15 * R(), frost: 0.55 + 0.35 * R(), front: 0.3 });
  }
  // 몸통 바로 앞을 가로지르는 가지 둘 (위 경계 바로 밑, 트리 속이 구멍처럼 비어 보이지 않게)
  const S = SPOT;
  for (const s of [-1, 1]) {
    const y0 = S.trunkY * (0.55 + 0.3 * R()), span = W * (PORT ? 0.62 : 0.5);
    const pts = [0, 0.33, 0.66, 1].map((f) => [S.cx + s * (span * (1 - f) - W * 0.06), y0 + 10 * f + 6 * Math.sin(Math.PI * f)]);
    out.push({ pts, seed: 320 + (s > 0 ? 1 : 0), len: 1.0, frost: 0.4, front: 0.25 });
  }
  // 사이를 메우는 짧은 가지 (앞 층) + 그 뒤의 짙은 가지 (뒤 층)
  for (let i = 0; i < n - 1; i++) {
    const th = (0.05 + 0.9 * (i + 1) / n) * Math.PI;
    const pts = [0, 0.5, 1].map((f) => { const [x, y] = hemAt(th + (R() - 0.5) * 0.04, 0.2 + 0.58 * f); return [x, y + 6 * Math.sin(Math.PI * f)]; });
    out.push({ pts, seed: 330 + i, len: 0.9 + 0.15 * R(), frost: 0.35, front: 0.2 });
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

/** 뒤 층 아래쪽: 나무 마루 + 트리 스커트 (그 위쪽은 paintTreeBelow가 그린 트리 속 어둠 그대로) @param {PixelBuf} pb */
function paintFloor(pb) {
  const S = SPOT, hy = -1.6 * H, K = (2.6 * H) ** 2 / (PORT ? 150 : 120), pw = W / (PORT ? 8 : 14);
  const ry = S.hemY - S.trunkY, sry = S.skirtY - S.trunkY, srx = S.rx * 1.1;
  const m = pb.needMat();
  pb.brush({ z: ZB.back - 0.01, occ: 0, ztest: false, emis: 0, nx: 0, ny: 0 });
  for (let y = 0; y < pb.h; y++) {
    const d = K / (y - hy), d1 = K / (y + 1 - hy);                                  // 마루 위 거리 (아래로 갈수록 가까움)
    for (let x = 0; x < W; x++) {
      const e = ((x - S.cx) / S.rx) ** 2 + ((y - S.trunkY) / ry) ** 2;              // 아랫단 타원 (1 = 가지 끝)
      const es = ((x - S.cx) / srx) ** 2 + ((y - S.trunkY) / sry) ** 2;             // 스커트 타원
      if (y < S.trunkY + 0.35 * ry && e < 1.1) continue;                            // 트리 몸통 가까이 = 뒤 바탕(트리 속) 그대로
      const ang = Math.atan2(y - S.trunkY, x - S.cx);
      const edge = 1 + 0.012 * Math.sin(ang * 23) + 0.01 * Math.sin(ang * 9 + 1);    // 털 단의 둥근 굴곡
      let c, ao = 0;
      if (es <= edge * edge) {
        // 스커트: 빨간 벨벳(방사로 주름) + 바깥 끝 흰 털 단(보송한 점)
        const rr = Math.sqrt(es) / edge;
        if (rr > 0.9) {
          const v = hash(x * 3 + 1, y * 5 + 2), q = rr > 0.985 ? 0 : v > 0.7 ? 3 : v > 0.35 ? 2 : 1;
          c = SKIRT.fur[q];
          pb.brush({ nx: (x - S.cx) / srx * 0.4, ny: 0.25 + (v - 0.5) * 0.4 });
        } else {
          const fold = Math.sin(ang * 26 + 2 * Math.sin(ang * 5)), q = fold > 0.55 ? 3 : fold > -0.1 ? 2 : fold > -0.7 ? 1 : 0;
          c = SKIRT.red[q];
          pb.brush({ nx: fold * 0.35 * Math.sin(ang), ny: -fold * 0.35 * Math.cos(ang) });
        }
        ao = Math.round(clamp((1.25 - e) / 0.5) * 150);                             // 가지 그늘
      } else {
        // 마루: 널 경계는 멀리 한 점으로 모임 (원근), 널마다 길이 방향 이음매
        const u = (x - S.cx) * (H - hy) / (y - hy) / pw + 0.5, p = Math.floor(u), fu = u - p;
        const off = hash(p + 40, 7), seam = Math.floor(d + off * 3) !== Math.floor(d1 + off * 3);
        const base = FLOOR[Math.floor(hash(p + 11, 3) * FLOOR.length)];
        const g = hash(p * 31 + Math.floor(fu * 16), Math.floor(d * 2.2 + hash(p, Math.floor(fu * 16)) * 7) + 5);   // 나뭇결 (널 따라 가는 가는 줄)
        c = fu < 0.03 || fu > 0.98 || seam ? FLOOR_GAP : g > 0.9 ? mix(base, FLOOR_GAP, 0.22) : g < 0.07 ? mix(base, FLOOR_LIT, 0.2) : base;
        pb.brush({ nx: 0, ny: 0 });
        // 어둑함(ao): 스커트·트리 가까이 + 화면 아래·양옆 끝으로 갈수록 (빛은 트리 전구에서 오므로 멀수록 어둡다)
        const far = clamp(((x - S.cx) / (W * 0.55)) ** 2 + ((y - S.gy1 + 20) / (H * 0.62)) ** 2 - 0.25);
        ao = Math.round(Math.max(clamp((1.45 - es) / 0.45) * 120, far * 150));
      }
      pb.put(x, y, c);
      if (ao) m[(y * W + x) * 2 + 1] = Math.max(m[(y * W + x) * 2 + 1], Math.min(255, ao));
    }
  }
  // 상자 밑 붙은 그늘
  const x0 = S.gx - S.bw / 2, x1 = S.gx + S.bw / 2;
  for (let y = S.gy1 - 3; y <= S.gy1 + 5; y++) for (let x = Math.floor(x0 - 4); x <= x1 + 6; x++) {
    if (x < 0 || x >= W || y < 0 || y >= pb.h) continue;
    const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = Math.max(0, y - S.gy1);
    const v = Math.round(200 * clamp(1 - (dx / 6 + dy / 6)));
    const i = (y * W + x) * 2 + 1; if (v > m[i]) m[i] = v;
  }
}

/** 전구 줄: 아랫단 가지 끝을 따라 늘어짐 (가지 사이로 처진 곡선), 26~32도트마다 전구. 반환: 전구 네모(층 좌표) + 줄(번갈아 켜짐)
 * @param {PixelBuf} pb */
function paintWire(pb) {
  const S = SPOT, R = rng(5151), bulbs = /** @type {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} */ ([]);
  const pts = [];
  const hooks = PORT ? 6 : 8;
  for (let a = 0.03; a <= 0.97; a += 0.0015) {
    const th = a * Math.PI, [x, y] = hemAt(th, 0.84);
    const sag = 7 * Math.abs(Math.sin(a * hooks * Math.PI));                       // 가지에 걸린 곳 사이로 처짐
    pts.push([x, y + sag]);
  }
  pb.brush({ occ: 0, mat: null, emis: 0 });
  let acc = 0, n = 0;
  for (let k = 1; k < pts.length; k++) {
    const [x, y] = pts[k], [qx, qy] = pts[k - 1], L = Math.hypot(x - qx, y - qy) || 1, tx = (x - qx) / L, ty = (y - qy) / L;
    if (x < 0 || x >= W || y < 0 || y >= pb.h) continue;
    px(pb, x, y, 0x161a12, -ty * 0.5, tx * 0.5 - 0.3, ZB.wire);
    acc += L;
    if (acc < 26 + (n % 3) * 3) continue;
    acc = 0; n++;
    const side = n % 2 ? -1 : 1, tilt = (R() - 0.5) * 0.9;
    const dx0 = -ty * side, dy0 = tx * side, dx = dx0 * Math.cos(tilt) - dy0 * Math.sin(tilt), dy = dx0 * Math.sin(tilt) + dy0 * Math.cos(tilt);
    const cx = x + dx * 4.2, cy = y + dy * 4.2;
    if (cx < 3 || cx > W - 4 || cy < 3 || cy > pb.h - 4) continue;
    pb.brush({ emis: 0 });
    px(pb, x + dx * 0.6, y + dy * 0.6, 0x1e2a18, dx * 0.5, dy * 0.5, ZB.bulb + 0.002);
    px(pb, x + dx * 1.5, y + dy * 1.5, 0x26341e, dx * 0.5, dy * 0.5, ZB.bulb + 0.002);
    const cand = [];
    for (let yy = Math.floor(cy - 4); yy <= cy + 4; yy++) for (let xx = Math.floor(cx - 4); xx <= cx + 4; xx++) {
      const ux = xx + 0.5 - cx, uy = yy + 0.5 - cy, a = ux * dx + uy * dy, b = -ux * dy + uy * dx;
      const e = (a / 2.9) ** 2 + (b / 1.9) ** 2;
      if (e <= 1) cand.push([xx, yy, e]);
    }
    cand.sort((u, v) => u[2] - v[2]);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    cand.forEach(([xx, yy], j) => {
      const core = j < 3;
      pb.brush({ emis: core ? BULB.emisCore : BULB.emisBody });
      px(pb, xx, yy, core ? BULB.core : BULB.body, 0, 0, ZB.bulb);
      x0 = Math.min(x0, xx); y0 = Math.min(y0, yy); x1 = Math.max(x1, xx); y1 = Math.max(y1, yy);
    });
    if (cand.length) bulbs.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tier: n % 2, cx, cy });
  }
  pb.brush({ emis: 0 });
  return bulbs;
}

/** 선물 상자 (앞에서 조금 위로 본 모습: 윗면 + 앞면, 금 리본 십자 + 나비 매듭) @param {PixelBuf} pb */
function paintGift(pb) {
  const S = SPOT, z = ZB.flake, b1 = S.gy1, b0 = b1 - S.fh, t0 = b0 - S.td;      // 앞면 아래·위 끝, 윗면 뒤 끝
  const half = (/** @type {number} */ y) => (y >= b0 ? S.bw / 2 : (S.bw / 2) * (0.9 + 0.1 * (y - t0) / S.td));   // 윗면은 뒤로 갈수록 조금 좁음
  const rib = PORT ? 4 : 5;                                                          // 리본 반너비
  pb.brush({ occ: 0, mat: { receive: 1, gloss: 0.1 }, emis: 0, ao: 0 });
  for (let y = t0; y <= b1; y++) {
    const hw = half(y), top = y < b0;
    for (let x = Math.ceil(S.gx - hw); x <= Math.floor(S.gx + hw); x++) {
      const ex = x - (S.gx - hw) < 1 || (S.gx + hw) - x < 1, dx = x - S.gx;
      // 리본: 앞면은 가운데 세로 띠, 윗면은 앞뒤 띠(원근으로 좁아짐) + 좌우 띠(윗면 가운데 깊이)
      const rw = top ? rib * (0.9 + 0.1 * (y - t0) / S.td) : rib;
      const midY = t0 + S.td * 0.55, onV = Math.abs(dx) <= rw, onH = top && Math.abs(y - midY) <= rib * 0.75;
      let c, nx = 0, ny = top ? -0.65 : 0.05;
      if (y === t0 || y === b1 || ex) c = BOX.edge;
      else if (y === b0) c = onV ? RIB.hi : BOX.topHi;                                // 윗면 앞 모서리 (빛 받는 선)
      else if (onV || onH) {
        const edgeR = onV ? Math.abs(dx) > rw - 1 : Math.abs(y - midY) > rib * 0.75 - 1;
        c = edgeR ? RIB.lo : top ? RIB.hi : RIB.mid;
        if (onV && !top && Math.abs(dx) <= 1) c = RIB.hi;
        nx = onV ? dx / (rw + 1) * 0.5 : 0;
      } else {
        c = top ? BOX.top : BOX.front;
        if (!top && x > S.gx + hw - 5) { c = BOX.side; nx = 0.5; }                  // 오른쪽 끝은 그늘진 모서리
        if (top && hash(x, y) > 0.93) c = BOX.topHi;
      }
      px(pb, x, y, c, nx, ny, z);
    }
  }
  // 나비 매듭: 윗면 십자 위에 고리 둘 + 가운데 매듭 + 앞으로 늘어진 꼬리 둘
  const kx = S.gx, ky = Math.round(t0 + S.td * 0.55), lw = PORT ? 11 : 13, lh = PORT ? 7 : 8;
  const zb = ZB.flake - 0.008;
  for (const s of [-1, 1]) {
    const ox = kx + s * (lw * 0.55), oy = ky - lh * 0.55;
    for (let y = Math.floor(oy - lh); y <= oy + lh; y++) for (let x = Math.floor(ox - lw); x <= ox + lw; x++) {
      const u = (x + 0.5 - ox) / lw, v = (y + 0.5 - oy) / lh, d = u * u + v * v;
      if (d > 1 || (s < 0 ? x > kx : x < kx)) continue;
      const hole = d < 0.28;                                                         // 고리 안쪽 (뚫린 곳 = 상자 윗면이 보임)
      if (hole) continue;
      const c = d > 0.8 ? RIB.lo : v < -0.25 ? RIB.top : v < 0.3 ? RIB.hi : RIB.mid;
      px(pb, x, y, c, u * 0.7, v * 0.7, zb);
    }
    // 꼬리: 매듭에서 앞 모서리 너머로 비스듬히
    for (let k = 0; k < S.td * 0.55 + 6; k++) {
      const tx = kx + s * (2 + k * 0.35), ty = ky + 2 + k;
      for (let w = -1; w <= 1; w++) px(pb, tx + w, ty, w === s ? RIB.lo : k % 5 === 0 ? RIB.hi : RIB.mid, s * 0.3, ty < b0 ? -0.5 : 0.1, zb);
      if (k === Math.floor(S.td * 0.55 + 5)) { px(pb, tx - s, ty + 1, RIB.lo, 0, 0.3, zb); px(pb, tx + s, ty + 1, RIB.lo, 0, 0.3, zb); }   // 꼬리 끝 V
    }
  }
  for (let y = ky - 3; y <= ky + 2; y++) for (let x = kx - 3; x <= kx + 3; x++) px(pb, x, y, Math.abs(x - kx) === 3 || y === ky - 3 || y === ky + 2 ? RIB.lo : RIB.hi, (x - kx) * 0.15, (y - ky) * 0.2 - 0.3, zb - 0.004);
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
  paintGift(play);
  // 점 조명: 전구 줄을 따라 고르게 5~6개 (세계 좌표). 줄은 전구처럼 번갈아
  /** @type {{x:number,y:number,tier:number}[]} */ const lights = [];
  const nL = PORT ? 4 : 5;
  for (let i = 0; i < nL; i++) {
    const want = (i + 0.5) / nL * W;
    let best = bulbs[0];
    for (const u of bulbs) if (Math.abs(u.cx - want) < Math.abs(best.cx - want)) best = u;
    if (best && !lights.some((l) => Math.abs(l.x - best.cx) < 20)) lights.push({ x: best.cx, y: best.cy + H + 3, tier: best.tier });
  }
  // 산타가 내려설 곳·상자 둘레에 퍼진 따뜻한 빛 (전구 줄 빛이 마루에 고인 것, 심 없는 부드러운 빛)
  lights.push({ x: SPOT.landX + 20, y: SPOT.gy1 - 16 + H, tier: -1 });
  const layers = [back.toLayer('bback', ZB.back, [1, 1], 0, H), mid.toLayer('bmid', ZB.mid, [1, 1], 0, H), play.toLayer('bplay', 0.45, [1, 1], 0, H)];
  return { layers, bulbs, lights, spot: SPOT, ms: performance.now() - t0 };
}
