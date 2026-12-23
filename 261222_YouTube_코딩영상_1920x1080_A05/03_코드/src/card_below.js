// @ts-check
// 카드판 '아래 장면' (v-1.14 처음, v-1.15 사용자가 준 사진 구도로 다시 그림, v-1.16 솔잎 입체·기본 화면 장식만, v-1.17 솔잎 5층 각도·장식 없음·리본): 가운데 볼(샴페인)을 튕기면 산타가 바닥으로 뛰어내리고
// 화면도 따라 내려가 닿는 곳. 기본 화면 바로 아래(세계 y H … 2H)에 층 3개(뒤 bback · 뒤 가지 bmid · 앞 bplay)를 붙여 엔진이 같은 빛·팔레트로
// 그린다(card_hi.js가 카메라 y를 0 → H로). 위쪽 몇십 줄 = 기본 화면 아래 끝에서 잘려 있던 가지·볼·뒤 바탕을 같은 씨앗으로 이어 그린 것
// (tree.js paintTreeBelow) → 경계가 그대로 이어진다.
// v-1.15 (사용자 "첨부 사진의 구도가 가장 정확해 장식들 구도도 변경해줘", 사진 = 위에서 내려다본 트리 아랫단 + 헤링본 마루 + 선물 상자 하나):
//   위 절반 = 둥근 지붕 모양으로 퍼진 트리 아랫단(가지 끝이 가운데 아래로 가장 내려옴, 양옆 위로는 마루가 드러남)
//   장식 = 빨강·금·은 작은 볼, 솔방울, 빨간 새틴 리본 둘, 금 구슬 줄 두 가닥(처지며 가로지름), 따뜻한 전구
//   아래 = 헤링본 나무 마루, 가운데에 크림색 바탕·금 눈송이 무늬 상자(빨간 새틴 리본 십자 + 큰 나비 매듭), 위에서 비스듬히 본 마름모 윗면
//   크기·자리는 사진(512칸)에서 재어 도트로 옮김(K). 산타는 상자 왼쪽 마루에 내려선다(LAND)
// v-1.16 (사용자 "솔잎이 입체적이지 않아서 너무 어색해 입체적으로" + "기존 기본화면에 있는 장신구만 사용해서"):
//   가지 = 위에서 본 전나무 깃털 가지를 층 4개로 겹침(fronds). 위층이 아래층을 덮고 그 끝 밖으로 그늘, 가지마다 등마루 밝고 가장자리·밑동 어둡게
//   장식 = 기본 화면에 있는 것만: 금·구리·샴페인·주황 볼, 솔방울, 캔디케인, 눈송이, 전구 줄 (빨강·은 볼, 리본, 구슬 줄은 뺌)
// v-1.17 (사용자 "이부분의 솔잎을 자르고 … 명도 조절한 솔잎을 교차로 5개의 층으로 … 맨위에 층부터 90도 70도 40도 20도 0도처럼" + "리본도 좀 정교하게"
//   + "장신구는 전체 삭제후 솔잎이랑 마루바닥만 보이게" + "솔잎의 모양은 1.5버전이 나은거 같아"): 맨 위 옆으로 누운 가지를 걷어 내고 층 5개(90° 드리움 → 0° 펼침, 명도 번갈아)로 다시 쌓음.
//   솔잎 모양은 기본 화면(v1.5) tree.js paintBranch와 같은 셈.
//   장식·전구 줄·트리 받침 천은 모두 뺌(선물 상자는 리본을 다듬으라 했으므로 둠). 리본 = 띠 광택·두께 그늘·모서리 꺾임, 네모 매듭, 꼬인 꼬리, 리본 그늘
// 빛·그늘은 칠하지 않고(면 방향 + 가림 ao만) 엔진이 계산한다(마루에 번진 따뜻한 빛 점 조명은 card_hi.js가 넣음)
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, PORT, TAU, clamp, hash, rng, mix } from './period.js';
import { paintTreeBelow, ZB, NEEDLE, FROST, MIDN, TWIG } from './tree.js';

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
const PAPER = { top: 0xe8d6ac, left: 0xdcc69c, right: 0xccb48a, rim: 0xf2e4c2, edge: 0x8a7650 };
const GOLDF = { hi: 0xd8b060, lo: 0xb08a3c };                                    // 포장지 금 눈송이
const SATIN = { shine: 0xec6a58, hi: 0xd8443a, mid: 0xb3201f, lo: 0x861418, dark: 0x5e0c10 };     // 빨간 새틴 리본 (선물 상자, shine = 광택 줄)

/** 아랫단 가지 끝이 닿는 타원 위 점 (θ 0 = 오른쪽, π/2 = 앞(아래), π = 왼쪽) @param {number} th @param {number} f 몸통에서 끝까지 0 … 1 */
function hemAt(th, f) {
  const S = SPOT, ry = S.hemY - S.trunkY;
  return [S.cx + S.rx * f * Math.cos(th), S.trunkY + ry * f * Math.sin(th)];
}

/** 도트 하나 (면 방향·깊이) @param {PixelBuf} pb @param {number} x @param {number} y @param {number} c */
function px(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= pb.w || y >= pb.h) return;
  /** @type {any} */ const b = { nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) };
  if (z !== undefined) b.z = z;
  pb.brush(b); pb.put(x, y, c);
}

// ---- 가지 층 (v-1.17) ----
// 가지 하나 = 기본 화면(v1.5) 솔잎 가지와 같은 병솔(frond, 사용자 "솔잎의 모양은 1.5버전이 나은거 같아"; 처음 v-1.17은 위에서 본 깃털 가지였음).
// 사용자 "명도 조절한 솔잎을 교차로 5개의 층으로 배치하고 맨위에 층부터 입체적으로 90도 70도 40도 20도 0도처럼 보이도록":
//   층 5개를 위(기본 화면과 닿는 곳)부터 아래(마루에 닿는 아랫단)로 겹쳐 쌓음. ang = 그 층 가지가 화면에서 누운 각(바깥 아래로):
//   90° = 곧장 아래로 드리움(서 있는 벽처럼) → 70° → 40° → 20° → 0° = 양옆으로 눕듯 펼침(바닥에 깔린 치마). 세로에서 가로로 돌아가며 면이 꺾여 보임
//   왼쪽으로 뻗는 가지·오른쪽으로 뻗는 가지가 가운데에서 엇갈려 지나감. 층 밑동 줄은 화면 양끝에서 위로 올라감(ARCH, 둥근 지붕 → 아래 양 모서리는 마루)
//   위층이 아래층 밑동을 덮고(비늘처럼) 그 끝 바로 밖(빛 반대쪽 = 화면 아래)에 그늘. 층마다 명도를 번갈아(lum: 밝·어·밝·어·밝), 가지 자리도 층마다 반 칸 엇갈림
//   v = 가운데에서 그 층이 차지하는 세로 몫(몸통 → 아랫단). 길이는 v와 각으로 셈(tierLayout)
// 한 가지 안의 밝고 어두움은 기본 화면과 같음(색 짝 + 원통 면 방향 + 뒤쪽 솔잎 ao). 층 사이 틈으로는 더 어두운 뒤 가지(bmid)가 보인다.
// 빛 방향은 기본 화면과 같게 왼쪽 위(엔진). 색 단계는 기본 화면 솔잎(NEEDLE·FROST·MIDN)만 씀
// z는 층마다 세 바이트(1/255) 남짓 떨어뜨림(앞 솔잎 −.004, 뒤 솔잎·줄기 +.004). 맨 위층 앞 솔잎 = 기본 화면 솔잎(.50)과 같은 바이트 → 경계에서 이어 그린 가지가 이김(나중에 그림)
const TIERS_B = [
  { ang: 90, v: 0.31, z: 0.506, lum: 0.12 },
  { ang: 70, v: 0.28, z: 0.518, lum: -0.10 },
  { ang: 40, v: 0.24, z: 0.530, lum: 0.09 },
  { ang: 20, v: 0.18, z: 0.542, lum: -0.10 },
  { ang: 0, v: 0.14, z: 0.554, lum: 0.06 },
];
const ARCH = 0.6;
/** 뒤 가지(bmid) 층 번호 */
const DEEP = 5;
/** @typedef {{ t: number, ax: number, ay: number, dx: number, dy: number, droop: number, w: number, lm: number, seed: number, z: number, lum: number, k?: number, frost?: number, deep?: boolean }} Frond */
/** 층마다 길이·깃털 반폭·처짐·가운데 밑동 줄. 맨 위층 밑동은 화면 위 밖(기본 화면 아래 끝에서 이어 내려옴), 다음 층부터는 위층 끝 안쪽에 밑동이 숨게 차례로 쌓음 */
function tierLayout() {
  const S = SPOT, Dh = S.hemY + 6 * K;
  let y = -6 * K;
  return TIERS_B.map((T, t) => {
    const a = T.ang * Math.PI / 180, sa = Math.sin(a), ca = Math.cos(a);
    const w = (t < 2 ? 15 : 17) * K, droop = [0, 2, 4, 6, 7][t] * K;
    const L = sa > 0.05 ? clamp((T.v * Dh - droop) / sa, 40 * K, 150 * K) : 125 * K;
    const out = { ...T, a, sa, ca, w, droop, L, y0: y };
    y += L * sa + droop + w * ca * 0.8 - 10 * K;
    return out;
  });
}
/** 층마다 가지 자리 (씨앗 고정). 왼쪽으로 뻗는 가지·오른쪽으로 뻗는 가지 두 무리가 가운데에서 서로 겹쳐 지나감(교차, 가운데 틈 없음).
 * 화면 너비를 고르게 나누고 조금씩 흔듦, 길이도 들쭉날쭉 → 층 끝이 물결 모양 @returns {Frond[]} */
function fronds() {
  const S = SPOT, R = rng(PORT ? 8181 : 8080), out = /** @type {Frond[]} */ ([]);
  tierLayout().forEach((T, t) => {
    const sp = (t ? 26 : 20) * K / (0.25 + 0.75 * T.sa), rows = T.sa < 0.2 ? 2 : 1, ov = Math.max(10 * K, 0.6 * T.L * T.ca);
    for (const side of [-1, 1]) for (let row = 0; row < rows; row++) {
      // 이 무리의 밑동 범위: 뻗는 쪽 화면 끝 밖 … 가운데를 ov만큼 넘어 반대쪽
      const xa = side > 0 ? S.cx - ov : -8 - T.L * T.ca, xb = side > 0 ? W + 8 + T.L * T.ca : S.cx + ov;
      const n = Math.ceil((xb - xa) / sp), ph = ((t % 2) + row) * 0.5 + (side > 0 ? 0.25 : 0);
      const c0 = 0.5 * T.L * T.ca + 8 * K;
      for (let i = 0; i < n; i++) for (const half of [0, 0.5]) {
        // 가운데 가까이 밑동을 둔 가지는 더 곧게 드리움 (앞 가운데 가지는 보는 쪽으로 뻗어 화면에선 아래로): 두 무리가 갈라지는 곳에 빈 세모가 안 생김.
        // 각이 바뀌는 곳은 끝이 벌어지므로 가지를 두 배로 (반 칸 사이에 하나 더)
        const x = xa + (i + half + ph + (R() - 0.5) * 0.6) * sp;
        if (half && Math.abs(x - S.cx) > c0 * 1.4) continue;
        const u = clamp((x - S.cx) / (W / 2), -1, 1), L = T.L * (t ? 0.85 + 0.25 * R() : 0.75 + 0.4 * R());
        const y = T.y0 * (1 - ARCH * u * u) + (rows > 1 ? (row - 0.5) * T.w * 0.9 : 0) + (t ? (R() - 0.5) * 3 * K : R() * 22 * K);   // 맨 위층은 밑동을 들쭉날쭉 (경계가 일자로 안 보이게)
        // 곧게 세운 만큼 짧게 (세로로 차지하는 폭은 그 층 그대로)
        const f = Math.pow(clamp(1 - Math.abs(x - S.cx) / c0), 1.5), a = T.a + (Math.PI / 2 - T.a) * f;
        const La = Math.min(L, Math.max(L * T.sa, 1.6 * T.w) / Math.max(0.05, Math.sin(a)));
        out.push({ t, ax: x, ay: y, dx: side * La * Math.cos(a), dy: La * Math.sin(a), droop: T.droop, w: T.w * (0.85 + 0.3 * R()), lm: 1,
          seed: 600 + t * 300 + (side > 0 ? 1000 : 0) + row * 150 + i * 2 + (half ? 1 : 0), z: T.z, lum: T.lum - 0.02 * t,
          k: (t ? 0.82 : 0.9) + 0.18 * R() });
      }
    }
  });
  return out;
}
/** 뒤 가지 (bmid): 층 사이 틈을 메우는 어두운 가지 (트리 속 그늘), 몸통에서 바닥 쪽으로 펼침 @returns {Frond[]} */
function deepFronds() {
  const S = SPOT, ry = S.hemY - S.trunkY, R = rng(PORT ? 8282 : 8383), out = /** @type {Frond[]} */ ([]);
  const q = clamp(ry / S.rx, 0.5, 1), arc = Math.PI * 0.86 * S.rx, n = Math.max(9, Math.round(arc / (44 * K)));
  for (let i = 0; i < n; i++) {
    const th = (-0.05 + 1.1 * (i + R()) / n) * Math.PI, r1 = 0.62 + 0.1 * R(), ct = Math.cos(th), st = Math.sin(th);
    out.push({ t: DEEP, ax: S.cx + S.rx * 0.04 * ct, ay: S.trunkY + ry * 0.04 * st, dx: S.rx * (r1 - 0.04) * ct, dy: ry * (r1 - 0.04) * st,
      droop: 16 * K, w: 0.7 * arc / n, lm: Math.hypot(st, q * ct), seed: 900 + i, z: ZB.mid, lum: 0, k: 0.95, deep: true });
  }
  return out;
}
/**
 * 가지 하나를 도트로 (그리기 전 단계: emit으로 넘김). 줄기 = 밑동 (ax, ay)에서 (dx, dy)만큼 + 끝으로 갈수록 처짐(droop).
 * v-1.17 (사용자 "솔잎의 모양은 1.5버전이 나은거 같아 그걸로 해줘"): 솔잎 모양은 기본 화면(v1.5 트리) tree.js paintBranch와 같은 셈.
 * 병솔처럼 줄기 둘레로 솔잎이 빽빽이(한 걸음 1.2도트마다 4개, 줄기 방향에서 앞쪽으로 비스듬히), 끝은 별처럼 퍼진 다발, 줄기 옆 곁가지 끝엔 둥근 다발.
 * 색 짝·길이·휨·면 방향·가림(ao)도 같고, 다른 것은 깊이(층마다 z, 앞·뒤 솔잎은 한 바이트씩)와 층 명도(lum: 색 단계를 그만큼 밝게·어둡게, 소수 몫은 도트마다 섞음)뿐.
 * 뒤 가지(deep)는 기본 화면 뒤 가지(mid)와 같은 셈(MIDN, 3개, 1.6도트)
 * @param {Frond} fr @param {(x:number,y:number,c:number,nx:number,ny:number,ao:number,z:number)=>void} emit
 */
function frond(fr, emit) {
  const R = rng(fr.seed * 977), mid = !!fr.deep, k = fr.k ?? 1;
  const G = mid ? MIDN : NEEDLE, top = G.length - 1, RB = 24 * k;                   // RB: 병솔 반지름(도트)
  const lumF = fr.lum * top;                                                          // 층 명도 (색 단계 몫)
  const zf = fr.z - (mid ? 0 : 0.004), zb = fr.z + (mid ? 0 : 0.004);                // 앞 솔잎 · 뒤 솔잎·줄기 (한 바이트씩)
  /** 줄기 위 점 (s 0 … 1) @param {number} s */
  const P = (s) => [fr.ax + fr.dx * s, fr.ay + fr.dy * s + fr.droop * s * s];
  /** 줄기 위 걸음 (s, 자리, 방향) @param {number} step */
  const walkP = (step) => {
    const N = 64, pts = []; let total = 0; const acc = [0];
    for (let i = 1; i <= N; i++) { const [x0, y0] = P((i - 1) / N), [x1, y1] = P(i / N); total += Math.hypot(x1 - x0, y1 - y0); acc.push(total); }
    for (let d = 0, i = 1; d <= total; d += step) {
      while (i < N && acc[i] < d) i++;
      const f = acc[i] > acc[i - 1] ? (d - acc[i - 1]) / (acc[i] - acc[i - 1]) : 0, s = (i - 1 + f) / N;
      const [x0, y0] = P((i - 1) / N), [x1, y1] = P(i / N), L = Math.hypot(x1 - x0, y1 - y0) || 1;
      const [x, y] = P(s);
      pts.push({ x, y, tx: (x1 - x0) / L, ty: (y1 - y0) / L, s: total ? d / total : 0 });
    }
    return { pts, total };
  };
  /** 색 단계 + 층 명도 @param {number} i */
  const lit = (i) => G[clamp(i + (mid ? 0 : Math.floor(lumF + R())), 0, top)];
  /** 솔잎 한 가닥 (tree.js paintBranch nd와 같음) */
  const nd = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ dx, /** @type {number} */ dy, /** @type {number} */ len, /** @type {number} */ bend, /** @type {number[]} */ ramp, /** @type {number} */ tip, /** @type {number} */ z, /** @type {number} */ ao) => {
    const px = -ay, py = ax, c0 = lit(ramp[0]), c1 = lit(ramp[1]);
    for (let s = 0; s < len; s++) {
      const f = s / len, x = x0 + dx * s + px * bend * f * f * 3, y = y0 + dy * s + py * bend * f * f * 3;
      const a = clamp(((x - x0) * px + (y - y0) * py) / RB, -1, 1);
      const c = f < 0.18 ? c0 : f < 0.8 || !tip ? c1 : tip;
      emit(x, y, c, px * a * 0.8 + ax * 0.15 * f, py * a * 0.8 + ay * 0.15 * f - 0.1, Math.round(ao * (1 - 0.6 * Math.abs(a))), z);
    }
  };
  const ramps = mid ? [[0, 1], [1, 2], [1, 3], [0, 2], [2, 4]] : [[1, 3], [2, 4], [3, 5], [2, 5], [3, 6], [1, 4]];
  const front = 0.15, frostP = fr.frost ?? 0;
  const { pts, total } = walkP(mid ? 1.6 : 1.2);
  for (const p of pts) {
    const tipEnd = sstep(0.85, 1, p.s);
    for (let j = 0; j < (mid ? 3 : 4); j++) {
      const side = R() < 0.5 ? -1 : 1, th = (0.35 + 1.05 * R()) * side;
      const phi = R() * TAU, fwd = Math.sin(phi);
      const ca = Math.cos(th), sa = Math.sin(th), dx = p.tx * ca - p.ty * sa, dy = p.tx * sa + p.ty * ca;
      const len = Math.round((15 + 13 * R()) * k * (0.45 + 0.55 * Math.abs(Math.cos(phi))) * (1 - 0.35 * tipEnd) * (mid ? 1.05 : 1));
      if (len < 3) continue;
      const ramp = ramps[Math.floor(R() * ramps.length)];
      const frost = !mid && frostP && R() < frostP * (0.3 + 0.7 * p.s) ? FROST[Math.floor(R() * 3)] : 0;
      const z = mid ? fr.z : fwd > 0.55 && R() < front * 2 ? zf : fwd > -0.2 ? fr.z : zb;
      nd(p.x, p.y, p.tx, p.ty, dx, dy, len, (R() - 0.4) * 0.8, ramp, frost, z, mid ? 0 : fwd < 0 ? 150 : 40);
    }
  }
  // 줄기 (2도트, 속 주황 갈색이 군데군데) — 앞 솔잎보다 뒤
  for (const p of walkP(1).pts) {
    if (p.s > 0.94) continue;
    const px = -p.ty, py = p.tx;
    for (const w of [0, 1]) {
      const c = mid ? G[0] : hash(Math.round(p.s * 400), fr.seed) > 0.7 ? TWIG[2] : w ? TWIG[0] : TWIG[1];
      emit(p.x + px * w, p.y + py * w, c, px * (w ? 0.5 : -0.5), py * (w ? 0.5 : -0.5), 0, zb);
    }
  }
  // 끝 다발: 별처럼 퍼진 솔잎
  const [ex, ey] = P(1), [qx, qy] = P(0.9), el = Math.hypot(ex - qx, ey - qy) || 1, tx = (ex - qx) / el, ty = (ey - qy) / el;
  const nTip = mid ? 34 : 58;
  for (let j = 0; j < nTip; j++) {
    const ang = (j / (nTip - 1) - 0.5) * 3.0 + (R() - 0.5) * 0.12, ca = Math.cos(ang), sa = Math.sin(ang);
    const dx = tx * ca - ty * sa, dy = tx * sa + ty * ca, len = Math.round((14 + 11 * R()) * k * (1 - 0.3 * Math.abs(ang) / 1.5));
    const ramp = ramps[Math.floor(R() * ramps.length)];
    const frost = !mid && frostP && R() < frostP ? FROST[1 + Math.floor(R() * 2)] : 0;
    nd(ex - tx * 5, ey - ty * 5, tx, ty, dx, dy, len, 0, ramp, frost, mid ? fr.z : R() < 0.4 ? zf : fr.z, 0);
  }
  // 곁가지 다발: 줄기 양옆 짧은 곁가지 끝에 둥글게 퍼진 솔잎 덩어리 (앞 가지 80도트마다, 뒤 가지 120도트마다)
  const all = walkP(1).pts, every = mid ? 120 : 80;
  for (let at = every * (0.55 + 0.3 * R()); at < total - 30; at += every * (0.8 + 0.4 * R())) {
    const p = all[Math.min(all.length - 1, Math.floor(at))], side = R() < 0.5 ? -1 : 1, off = RB * (0.55 + 0.25 * R());
    const ang = side * (0.9 + 0.35 * R()), ca = Math.cos(ang), sa = Math.sin(ang);
    const ux = p.tx * ca - p.ty * sa, uy = p.tx * sa + p.ty * ca, cx = p.x + ux * off, cy = p.y + uy * off;
    for (let s = 0; s < off; s++) emit(p.x + ux * s, p.y + uy * s, mid ? G[0] : TWIG[s % 3 ? 0 : 1], -uy * 0.4, ux * 0.4, 0, zb);
    const n = mid ? 30 : 46, rr = (10 + 6 * R()) * k;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + (R() - 0.5) * 0.25, dx = Math.cos(a), dy = Math.sin(a);
      const len = Math.round(rr * (0.65 + 0.45 * R())), ramp = ramps[Math.floor(R() * ramps.length)];
      const frost = !mid && frostP && R() < frostP * 0.7 ? FROST[1 + Math.floor(R() * 2)] : 0;
      const z = mid ? fr.z : dy < 0.2 && R() < 0.45 ? zf : fr.z, c0 = lit(ramp[0]), c1 = lit(ramp[1]);
      for (let s = 1; s < len; s++) {
        const f = s / len, c = f < 0.2 ? c0 : f < 0.82 || !frost ? c1 : frost;
        emit(cx + dx * s, cy + dy * s, c, dx * (0.25 + 0.6 * f), dy * (0.25 + 0.6 * f) - 0.1, mid ? 0 : dy > 0.3 ? 90 : 0, z);
      }
    }
  }
}
/** @param {number} a @param {number} b @param {number} x */
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 트리 속 바닥 (bmid 맨 뒤): 둥근 지붕 안을 짙은 솔잎 그늘로 채움 → 가지 사이 틈이 검은 구멍이 아니라 깊은 그늘로 읽힘 @param {PixelBuf} mid */
function paintCarpet(mid) {
  const S = SPOT, ry = S.hemY - S.trunkY;
  mid.brush({ z: ZB.mid + 0.008, occ: 0, emis: 0, mat: null, ao: 70 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - S.cx) / S.rx, dy = (y - S.trunkY) / ry, e = dx * dx + dy * dy;
    if (e >= edgeAt(Math.atan2(dy, dx)) + 0.04) continue;
    const h = hash(x >> 1, y >> 1), g = hash(x, y);
    mid.brush({ nx: (g - 0.5) * 0.5, ny: (h - 0.5) * 0.5 });
    mid.put(x, y, MIDN[h > 0.75 ? 2 : g > 0.5 ? 1 : 0]);
  }
  mid.brush({ ao: 0 });
}
/** 가지 층 전부 그리기: 1) 모든 도트를 모으며 화면 칸마다 가장 위층 번호를 적고 2) 아래층 도트는 위층이 빛 쪽(화면 위)에서 덮고 있으면 그늘(ao)
 * @param {PixelBuf} play @param {PixelBuf} mid */
function paintFronds(play, mid) {
  const n0 = 1 << 19;
  let X = new Int16Array(n0), Y = new Int16Array(n0), C = new Uint32Array(n0), NX = new Float32Array(n0), NY = new Float32Array(n0), AO = new Uint8Array(n0), Z = new Float32Array(n0), T = new Uint8Array(n0), n = 0;
  const cov = new Uint8Array(W * H).fill(9);
  /** @param {number} t */
  const collect = (t) => /** @type {(x:number,y:number,c:number,nx:number,ny:number,ao:number,z:number)=>void} */ ((x, y, c, nx, ny, ao, z) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (n === X.length) {
      const g = (/** @type {any} */ A) => { const B = new A.constructor(A.length * 2); B.set(A); return B; };
      X = g(X); Y = g(Y); C = g(C); NX = g(NX); NY = g(NY); AO = g(AO); Z = g(Z); T = g(T);
    }
    X[n] = x; Y[n] = y; C[n] = c; NX[n] = nx; NY[n] = ny; AO[n] = Math.min(255, ao); Z[n] = z; T[n] = t; n++;
    if (t < DEEP && t < cov[y * W + x]) cov[y * W + x] = t;
  });
  for (const fr of deepFronds()) frond(fr, collect(DEEP));
  for (const fr of fronds()) frond(fr, collect(fr.t));
  const SH = [[0, -2, 55], [-1, -4, 46], [-1, -7, 38], [-2, -10, 30], [-2, -13, 22], [-3, -16, 14]];   // 위층 그늘: 화면 위쪽(빛 쪽)을 보고 위층이 있으면 어둡게
  // 위 화면과 이어지는 맨 윗줄 가까이는 위쪽 트리 그늘 속: 아래로 갈수록 밝아짐 (위 화면 아랫단의 어두운 띠와 이음매가 덜 끊겨 보이게)
  const topR = Math.round(36 * K);
  play.brush({ occ: 0, emis: 0, mat: null }); mid.brush({ occ: 0, emis: 0, mat: null });
  for (let i = 0; i < n; i++) {
    const x = X[i], y = Y[i], t = T[i];
    const dk = y < topR ? (1 - y / topR) ** 1.5 : 0;
    let ao = AO[i] + Math.round(110 * dk), c = C[i];
    for (const [ox, oy, w] of SH) { const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && xx < W && cov[yy * W + xx] < t) ao += w; }
    if (dk > 0.1) { const k = NEEDLE.indexOf(c); if (k > 0) c = NEEDLE[Math.max(0, k - Math.round(3 * dk))]; }   // 색도 몇 단계 어둡게 (같은 솔잎 색 안에서)
    const pb = t === DEEP ? mid : play;
    pb.brush({ nx: clamp(NX[i], -1, 1), ny: clamp(NY[i], -1, 1), z: Z[i], ao: Math.min(230, ao) });
    pb.put(x, y, c);
  }
  play.brush({ ao: 0 }); mid.brush({ ao: 0 });
  return n;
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

/** 뒤 층: 둥근 지붕 바깥 = 헤링본 마루 (가지 그늘·상자 그늘·가장자리 어둑함은 ao. v-1.17: 트리 받침 천은 뺌 — 솔잎과 마루만). 안쪽은 paintTreeBelow가 그린 트리 속 그대로 @param {PixelBuf} pb */
function paintFloor(pb) {
  const S = SPOT, ry = S.hemY - S.trunkY, m = pb.needMat();
  pb.brush({ z: ZB.back - 0.01, occ: 0, ztest: false, emis: 0, nx: 0, ny: 0 });
  for (let y = 0; y < pb.h; y++) for (let x = 0; x < W; x++) {
    const dx = (x - S.cx) / S.rx, dy = (y - S.trunkY) / ry, e = dx * dx + dy * dy, edge = edgeAt(Math.atan2(dy, dx));
    if (e < edge) continue;                                                          // 트리 속
    const h = herring(x, y), base = OAK[Math.floor(hash(h.id & 0xffff, 13) * OAK.length)];
    const g = hash(h.id & 0xffff, Math.floor(h.across * 7) + 3), wob = Math.sin(h.along * 9 + g * 6) * 0.5 + 0.5;   // 나뭇결: 널 따라 가는 가는 줄
    const gapX = h.across * HB.w, gapY = h.along * HB.w * HB.n;
    const c = gapX < 0.9 || gapY < 0.9 ? OAK_GAP : g > 0.82 && wob > 0.4 ? mix(base, OAK_DARK, 0.3) : g < 0.12 ? mix(base, OAK_LIT, 0.25) : base;
    pb.brush({ nx: 0, ny: (hash(h.id & 0xffff, 5) - 0.5) * 0.12 });
    const far = clamp(((x - S.cx) / (W * 0.62)) ** 2 + ((y - H * 0.72) / (H * 0.75)) ** 2 - 0.3);   // 화면 끝으로 갈수록 어둑 (빛은 트리 전구에서)
    const ao = Math.round(Math.max(clamp((edge + 0.45 - e) / 0.45) * 150, far * 130));  // 가지 그늘 + 가장자리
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

/**
 * 새틴 나비 리본 (v-1.17 사용자 "리본도 좀 정교하게"): 꼬리 둘(상자 윗면에 눕고 중간에 한 번 꼬여 뒷면이 보임, 끝은 V로 잘림) →
 * 고리 둘(매듭 쪽은 오므라들고 바깥은 부풂, 겉면 위쪽에 광택 줄, 안쪽 구멍엔 고리 안쪽 면이 어둡게, 매듭에서 퍼지는 주름) → 매듭(감아 묶은 띠: 공 대신 네모난 매듭, 위아래 주름).
 * 그린 도트를 모아 그 오른쪽 아래(빛 반대쪽) 포장지에 리본 그늘(ao)을 깔아 상자 위에 떠 있는 두께가 보이게
 * @param {PixelBuf} pb @param {number} cx @param {number} cy @param {number} s 고리 한쪽 너비(도트) @param {number} z
 */
function paintBow(pb, cx, cy, s, z) {
  const lh = s * 0.5, tail = s * 1.3, tw = Math.max(2, s * 0.2), drawn = new Set(), m = pb.needMat();
  /** @param {number} x @param {number} y @param {number} c @param {number} nx @param {number} ny @param {number} zz */
  const put = (x, y, c, nx, ny, zz) => { x = Math.round(x); y = Math.round(y); px(pb, x, y, c, nx, ny, zz); drawn.add(y * W + x); };
  pb.brush({ occ: 0, mat: { receive: 1, gloss: 0.1 }, emis: 0, ao: 0 });
  // 꼬리 (먼저: 고리·매듭이 덮음). 매듭 아래에서 앞(화면 아래)으로 벌어지며 눕고, 0.42 … 0.56 사이에서 꼬여 뒷면(어두움)이 좁게 보임
  for (const sd of [-1, 1]) {
    const ang = Math.PI / 2 + sd * 0.5, ex = Math.cos(ang), ey = Math.sin(ang);
    for (let k = 0; k <= tail; k += 0.5) {
      const g = k / tail, twist = clamp(1 - Math.abs(g - 0.49) / 0.09), back = g > 0.49 && g < 0.56;
      const w = tw * (1 - 0.12 * g) * (1 - 0.65 * twist), bend = Math.sin(g * Math.PI) * sd * s * 0.08;
      const qx = cx + ex * k + sd * 1.5 + bend * -ey, qy = cy + 2 + ey * k + bend * ex;
      for (let a = -w; a <= w; a += 0.5) {
        if (g > 1 - (tw * 1.1) / tail && Math.abs(a) < (k - (tail - tw * 1.1)) * 0.95) continue;   // 끝 V자
        const q = a / Math.max(0.5, w), edge = Math.abs(q) > 0.72;
        const c = back ? (edge ? SATIN.dark : SATIN.lo) : edge ? (q * sd > 0 ? SATIN.dark : SATIN.lo) : q * sd < -0.15 ? SATIN.hi : SATIN.mid;
        put(qx - ey * a, qy + ex * a, c, sd * 0.3 + q * 0.3, back ? 0.5 : 0.15, z + 0.003);
      }
    }
  }
  // 고리 둘: 매듭에서 옆 위로 기운 고리. 매듭 쪽(uu → 0)은 높이가 오므라들고 바깥 끝은 둥글게 부풂
  for (const sd of [-1, 1]) {
    const ox = cx + sd * s * 0.58, oy = cy - lh * 0.32, rot = sd * -0.24, ca = Math.cos(rot), sa = Math.sin(rot);
    for (let y = Math.floor(oy - lh - 3); y <= oy + lh + 3; y++) for (let x = Math.floor(ox - s - 3); x <= ox + s + 3; x++) {
      if (sd < 0 ? x > cx : x < cx) continue;
      const qx = x + 0.5 - ox, qy = y + 0.5 - oy, u = (qx * ca + qy * sa) / s, uu = (u * sd + 1) / 2;   // uu 0 = 매듭 쪽, 1 = 바깥 끝
      const pinch = 0.42 + 0.58 * Math.sin(Math.PI / 2 * clamp(uu / 0.55)), v = (-qx * sa + qy * ca) / (lh * pinch), d = u * u + v * v;
      if (d > 1) continue;
      // 구멍 (고리 안쪽 면): 바깥 끝 가까이 가운데 조금 아래, 좁은 틈. 위 테만 한 줄 덜 어둡게
      const hu = (uu - 0.64) / 0.2, hv = (v - 0.08) / 0.24, hole = hu * hu + hv * hv < 1;
      let c, nx = u * sd * 0.6, ny = v * 0.7 - 0.25, zz = z - 0.002;
      if (hole) { c = hv < -0.55 ? SATIN.lo : SATIN.dark; nx = -u * sd * 0.5; ny = -0.4; zz = z; }
      else {
        c = d > 0.82 ? (v < 0 ? SATIN.mid : SATIN.lo) : v < -0.3 ? SATIN.hi : v < 0.42 ? SATIN.mid : SATIN.lo;
        if (v > -0.62 && v < -0.44 && uu > 0.18 && uu < 0.86) c = SATIN.shine;                     // 광택 줄 (겉면 위쪽, 고리 따라)
        if (uu < 0.34 && (Math.abs(v - 0.34) < 0.08 || Math.abs(v + 0.1) < 0.07)) c = SATIN.lo;       // 매듭에서 퍼지는 주름 둘
        if (hu * hu + hv * hv < 1.6 && hv > 0.5) c = SATIN.lo;                                        // 구멍 아래 테 (안으로 말려 들어가는 그늘)
      }
      put(x, y, c, nx, ny, zz);
    }
  }
  // 매듭: 고리 둘을 감아 묶은 짧은 띠 (둥근 모서리 네모). 왼쪽 밝고 오른쪽 어둡게, 위·아래 끝은 주름 줄, 가운데 세로로 살짝 패임
  const kw = Math.max(3, Math.round(s * 0.24)), kh = Math.max(3, Math.round(lh * 0.62));
  for (let y = cy - kh; y <= cy + kh; y++) for (let x = cx - kw; x <= cx + kw; x++) {
    const u = (x - cx) / (kw + 0.5), v = (y - cy) / (kh + 0.5);
    if (u * u * u * u + v * v * v * v > 1) continue;
    let c = u < -0.35 ? SATIN.hi : u < 0.4 ? SATIN.mid : SATIN.lo;
    if (Math.abs(v) > 0.72) c = SATIN.lo;
    if (Math.abs(u - 0.05) < 0.14 && Math.abs(v) < 0.55) c = SATIN.lo;
    if (u < -0.35 && u > -0.62 && Math.abs(v) < 0.5) c = SATIN.shine;
    put(x, y, c, u * 0.55, v * 0.45 - 0.2, z - 0.005);
  }
  // 리본 그늘: 그린 도트의 오른쪽 아래(빛 반대쪽)에 포장지가 있으면 ao
  for (const i of drawn) {
    const x = i % W, y = (i - x) / W;
    for (const [ox, oy, v] of [[2, 3, 150], [1, 2, 110], [3, 5, 80]]) {
      const xx = x + ox, yy = y + oy, j = yy * W + xx;
      if (xx < W && yy < pb.h && !drawn.has(j) && pb.has(xx, yy) && v > m[j * 2 + 1]) m[j * 2 + 1] = v;
    }
  }
  pb.brush({ mat: null });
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
      // v-1.17: 띠 = 가장자리 접힘(한쪽 어둡게) · 광택 줄 · 넓은 면. 윗면 앞 모서리·옆면 위 끝에서는 모서리를 넘어 꺾이는 곳이 밝음
      const q = along / RW, rim = face === 'top' ? Math.max(a, b) > 1 - 1.6 / Math.min(lenU, lenV) : b < 1.4 / side;   // −1 … 1 (리본 너비 방향)
      if (face === 'top') c = q > 0.8 ? SATIN.dark : q < -0.82 ? SATIN.lo : q > -0.62 && q < -0.4 ? SATIN.shine : q < -0.15 ? SATIN.hi : SATIN.mid;
      else if (face === 'left') c = q > 0.78 ? SATIN.dark : q < -0.8 ? SATIN.lo : q > -0.5 && q < -0.15 ? SATIN.hi : SATIN.mid;
      else c = Math.abs(q) > 0.78 ? SATIN.dark : q > -0.3 && q < 0.1 ? SATIN.mid : SATIN.lo;
      if (rim && Math.abs(q) < 0.78) c = face === 'right' ? SATIN.mid : SATIN.shine;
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
    // 띠 두께 그늘: 띠 바로 오른쪽(빛 반대쪽) 한 줄 (v-1.17)
    if (ra < RW + 1.3 / (face === 'top' ? Math.min(lenU, lenV) : face === 'left' ? lenLF : lenFR) && along > 0) c = mix(c, PAPER.edge, 0.4);
    px(pb, x, y, c, nx, ny, z);
  }
  // 큰 나비 매듭 (윗면 가운데)
  const kx = Math.round(B[0] + 0.5 * ux + 0.5 * vx), ky = Math.round(B[1] + 0.5 * uy + 0.5 * vy);
  paintBow(pb, kx, ky - 1, Math.round(S.bw * 0.21), ZB.flake - 0.012);
  pb.brush({ mat: null });
}

/**
 * 아래 장면을 굽는다 (기본 화면 굽기와 별개, 카드판에서 한 번)
 * @returns {{ layers: any[], bulbs: {x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[], lights: {x:number,y:number,tier:number,i?:number,r?:number}[], spot: typeof SPOT, dots: number, ms: number }}
 */
export function bakeBelow() {
  const t0 = performance.now();
  const back = new PixelBuf(W, H), mid = new PixelBuf(W, H), play = new PixelBuf(W, H);
  paintCarpet(mid);
  const dots = paintFronds(play, mid);                      // 가지 층 (먼저: 경계에서 이어 그린 가지가 같은 깊이에선 이김)
  // 경계에서 이어지는 트리 (v-1.17: 가지는 맨 위 몇 줄만, 끝은 성기게). 경계에 걸친 기본 화면 볼(가로 화면 주황)은 맨 위 솔잎 층(90°) 뒤로 숨김:
  // 내려가는 동안 볼 아래가 칼로 자른 듯 끊겨 보이지 않고 늘어진 솔잎 뒤로 들어감 (아래 장면 장식은 없음)
  paintTreeBelow(back, mid, play, SPOT.trunkY, Math.round(14 * K), 0.1);
  paintFloor(back);
  paintGift(play);
  // 점 조명 (v-1.17: 장식·전구 줄을 다 뺐으니 깜빡이는 전구 빛도 없음): 트리 속 전구 빛이 아랫단 밑으로 새어 마루에 번진 것만 (늘 켜짐, 부드럽게)
  /** @type {{x:number,y:number,tier:number,i?:number,r?:number}[]} */ const lights = [];
  for (const f of PORT ? [0.22, 0.78] : [0.2, 0.8]) lights.push({ x: Math.round(W * f), y: SPOT.hemY - Math.round(6 * K) + H, tier: -1, i: 0.3, r: 90 });
  // 산타가 내려설 곳·상자 둘레에 퍼진 따뜻한 빛 (전구 빛이 마루에 고인 것, 심 없는 부드러운 빛)
  lights.push({ x: SPOT.landX + 40, y: SPOT.landY - 30 + H, tier: -1 });
  const layers = [back.toLayer('bback', ZB.back, [1, 1], 0, H), mid.toLayer('bmid', ZB.mid, [1, 1], 0, H), play.toLayer('bplay', 0.45, [1, 1], 0, H)];
  return { layers, bulbs: /** @type {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} */ ([]), lights, spot: SPOT, dots, ms: performance.now() - t0 };
}
