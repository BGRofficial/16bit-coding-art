// @ts-check
// 카드판 '아래 장면' (v-1.14 처음, v-1.15 사용자가 준 사진 구도로 다시 그림, v-1.16 솔잎 입체·기본 화면 장식만, v-1.17 솔잎 5층 각도·장식 없음·리본, v-1.18 기본 화면 솔잎을 끊김 없이 이어 불규칙하게·선물 상자 세밀하게, v-1.19 밝은 솔잎 30 %·어두운 솔잎 40 %까지만, v-1.20 밝은 솔잎이 양끝 위로 갈수록 많게): 가운데 볼(샴페인)을 튕기면 산타가 바닥으로 뛰어내리고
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
// v-1.18 (사용자 "맨 윗부분이 기본화면과 자연스럽게 이어지도록 기본 화면 솔잎을 이어주는 솔잎을 맨위에 배치 하고 아래층부턴 자연스럽게 솔잎을 불규칙하게 배치"
//   + "가장 중요한건 자연스러움" + "선물상자는 좀 더 사실적으로 … 32bit로 좀더 디테일하게"): 5층 띠를 걷어 냄.
//   맨 위 = 기본 화면 아래 끝에서 잘려 있던 가지·볼을 자르지 않고 끝까지 이어 그림(tree.js paintTreeBelow, 같은 씨앗) → 내려가는 동안 경계가 안 보임.
//   그 아래 = 기본 화면 fillBranches와 같은 방식(가장 빈 칸에 가지를 하나씩, 덮인 비율 0.9까지)으로 불규칙하게. 아래로 갈수록 몸통에서 바깥으로 퍼지는 가지가 많아짐.
//   선물 상자 = 색 단계를 늘려 바이어로 섞음(면 안 그러데이션·종이 결·모서리 테·포장지 이음·금박 눈송이 곁가지·새틴 리본 말림과 광택)
// v-1.19 (사용자 "핸드폰에서 보이는 솔잎 중에 밝은 솔잎은 모양은 그대로 전체 화면 비율에서 30%까지만 채우고 어두운 솔잎은 40%까지만 채워줘"):
//   + "핸드폰 화면뿐만 아니라 데스크탑에도 같이 적용해줘": 세로·가로 모두. 솔잎 끝이 내려오는 높이를 막음 — 밝은 솔잎(앞 가지) 화면 높이 30 %, 어두운 솔잎(뒤 가지·트리 속) 40 % (FILLP·capAt). 아랫단·상자도 그만큼 올라감
// v-1.20 (사용자 "밝은 솔잎은 양끝 상단으로 갈수록 많아지게 배치해줘"): 빈 곳 채우기 가지가 밝은 가지가 될 몫을 자리마다 다르게(FRONT·frontAt: 가운데 아래 적게 … 양끝 위 많이)
//   + 양끝 위에 밝은 가지를 더 놓음(CORNER·paintCorners, 맨 위는 세로 결로 성기게 해 기본 화면과 맞닿는 줄이 곧게 잘리지 않음). 30 %·40 % 선은 그대로
// v-1.21 (사용자가 휴대폰 아래 장면 화면에 빨간·파란 삼각형을 그려 줌, "[우선 편집] 붉은색 삼각형 영역엔 밝은 솔잎을 더 듬성듬성 추가(전체 비율 +70%),
//   왼쪽에 밝은 솔잎은 살짝만 줄여서 듬성듬성(-30%), 파란 삼각형 영역에는 밝은 솔잎(+40%) 조금 더"): ACCENT·paintAccents·thinLeft.
//   빨간·파란 = 작은 앞 가지를 가장 성긴 자리부터 하나씩 더해 몫을 ×1.7·×1.4까지(90 %가 끝), 왼쪽 위 = 앞 가지를 통째로 어두운 가지로 바꿔 ×0.7
// 빛·그늘은 칠하지 않고(면 방향 + 가림 ao만) 엔진이 계산한다(마루에 번진 따뜻한 빛 점 조명은 card_hi.js가 넣음)
import { PixelBuf } from './engine/pixelcore.js';
import { W, H, PORT, clamp, hash, rng, mix, sstep } from './period.js';
import { paintTreeBelow, paintBranchesBelow, ZB, MIDN, NEEDLE } from './tree.js';

/** 사진 한 칸(512칸 기준) = 도트. 가로 화면은 높이, 세로 화면은 너비에 맞춤 */
const K = (PORT ? W : H) / 512;

/** 자리 (아래 장면 좌표, 0줄 = 화면 H줄): 몸통 · 가지 끝이 가장 내려온 줄 · 퍼진 너비 · 상자(마름모 윗면 B 뒤 · L 왼 · R 오 · F 앞, 옆면 높이) · 산타 내려설 곳 */
export const SPOT = (() => {
  const cx = Math.round(W / 2), trunkY = Math.round(H * (PORT ? 0.04 : 0.05));
  // v-1.19: 아랫단(어두운 솔잎 끝)을 화면 높이 FILLP.dark 바로 위로 올림(v-1.18 세로 .48·가로 .47) → 상자·산타 자리·마루 빛도 같이 올라감
  const hemY = Math.round(H * 0.39), BK = PORT ? 1.2 : 1;                         // 세로 화면은 아래가 길어 상자를 조금 크게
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

/** 도트 하나 (면 방향·깊이) @param {PixelBuf} pb @param {number} x @param {number} y @param {number} c */
function px(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= pb.w || y >= pb.h) return;
  /** @type {any} */ const b = { nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) };
  if (z !== undefined) b.z = z;
  pb.brush(b); pb.put(x, y, c);
}

// ---- 솔잎 (v-1.18) ----
// 사용자 "맨 윗부분이 기본화면과 자연스럽게 이어지도록 기본 화면 솔잎을 이어주는 솔잎을 맨위에 배치하고 아래층부턴 자연스럽게 솔잎을 불규칙하게 배치해줘.
// 가장 중요한건 자연스러움이야": 층(띠) 대신 기본 화면과 같은 방식으로 채움.
//   1) 맨 위 = 기본 화면 아래 끝에서 잘려 있던 가지를 같은 씨앗으로 끝까지 이어 그림(tree.js paintTreeBelow, 자르지 않음)
//   2) 그 아래 = 기본 화면 FILL과 같은 셈: 화면을 칸으로 나눠 가장 빈 칸에 가지를 하나씩 더 놓음(트리 둥근 지붕 안만, 덮는 몫 FILLB.target까지).
//      가지 그리기도 기본 화면 그대로(tree.js paintBranch: 뒤 가지 = 흐린 MIDN, 다섯에 하나쯤 = 앞 가지 NEEDLE).
//      위쪽은 기본 화면처럼 비스듬히 아무 방향, 아래로 갈수록 몸통에서 바깥(아랫단 끝)으로 뻗는 가지가 많아짐(섞는 비율이 줄에 따라 바뀜, 가지마다 무작위) →
//      띠나 줄이 보이지 않고 위에서 아래로 차츰 펼쳐짐. 길이·굵기(len)·휨·방향이 가지마다 다름
//   3) 앞 가지가 빛 쪽(왼쪽 위)에 있으면 그 아래 뒤 가지·바탕에 그늘(ao): 기본 화면은 엔진 해 그림자가 하는 일(아래 장면엔 해 그림자 지도가 없음)
export const FILLB = { target: 0.9, cell: 16, max: 420 };
/** v-1.19 (사용자 "핸드폰에서 보이는 솔잎 중에 밝은 솔잎은 모양은 그대로 전체 화면 비율에서 30%까지만 채우고 어두운 솔잎은 40%까지만"):
 * (이어서 "데스크탑에도 같이") 세로·가로 모두 솔잎이 내려오는 끝을 화면 높이 비율로 막음 — 밝은 솔잎(앞 가지) 30 %, 어두운 솔잎(뒤 가지) 40 %. 가지 모양·길이 셈은 그대로:
 * 끝이 밝은 선을 조금 넘을 앞 가지는 모양 그대로 넘는 만큼 위로 옮기고 많이 넘으면 뒤 가지(어두움)로, 어두운 선을 넘을 가지는 넘는 만큼 위로 옮김.
 * → 밝은 층이 먼저 끝나고 그 아래로 어두운 층이 조금 더 내려옴. 선이 곧은 가로줄로 보이지 않게, 비율은 가장 내려온 곳(가운데)의 값이고
 * 옆으로 갈수록 조금 올라가며(둥근 아랫단) 물결처럼 들쭉날쭉(capAt). 앞 가지 몫은 v-1.19에서 어디서나 .4로 올렸고(v-1.18은 .18 + .12 × 깊이) v-1.20부터 자리마다 다름(FRONT·frontAt) */
export const FILLP = { bright: 0.3, dark: 0.4, reach: 25 };
/** x 자리에서 솔잎 끝이 내려와도 되는 줄 (cap = 화면 높이 비율). 가운데 가장 낮고(= cap) 옆으로 세로 3.5 %·가로 11 %까지, 물결 0 … 3 % 올라감 @param {number} cap @param {number} x */
const capAt = (cap, x) => {
  const s = (x - W / 2) / (W / 2), w = 0.5 + 0.3 * Math.sin(x * 0.037 + cap * 31) + 0.2 * Math.sin(x * 0.091 + cap * 17);
  return H * (cap - (PORT ? 0.035 : 0.11) * s * s - 0.03 * clamp(w));          // 가로는 넓어 옆을 더 올려 둥근 아랫단
};
/** v-1.20 (사용자 "밝은 솔잎은 양끝 상단으로 갈수록 많아지게 배치해줘"): 빈 곳 채우기 가지가 앞 가지(밝은 솔잎)가 될 몫을 자리마다 다르게.
 * e = 가운데 0 … 양끝 1, v = 밝은 선(capAt) 0 … 맨 위 1 → 몫 = base + top·v + side·e^pe·(½ + ½v): 가운데 아래 .1 · 가운데 위 .22 · 양끝 위 .92.
 * v-1.19까지는 어디서나 .4 (그래서 밝은 솔잎이 가운데 위에 몰리고 양끝 위는 성겼음: 세로 화면 맨 윗줄 양끝 11 %·17 %) */
export const FRONT = { base: 0.1, top: 0.12, side: 0.7, pe: 1.2 };
/** v-1.21 (사용자가 휴대폰 아래 장면 화면에 삼각형을 그려 줌, "[우선 편집] 붉은색 삼각형 영역엔 밝은 솔잎을 더 듬성듬성 추가(전체 비율 +70%) 해주고
 * 왼쪽에 밝은 솔잎은 살짝만 줄여서 듬성듬성(-30%) 나올수 있게 해줘. 파란 삼각형 영역에는 밝은 솔잎(+40%) 조금 더 추가해줘"):
 * 꼭짓점은 화면 너비·높이 비율(스크린샷에서 잼, 가로 화면도 같은 비율 자리). red = 오른쪽 위, blue = 가운데 위(맨 위 가운데가 꼭짓점), left = 왼쪽 위 네모(파란 삼각형 뺌).
 * 몫 = 그 칸에서 밝은 솔잎(앞 가지 play)이 덮는 비율. red·blue는 v-1.20 몫 × (1 + gain)까지 작은 앞 가지를 하나씩 더함(넘치면 max까지):
 * 가지마다 후보 자리 cand개 중 밝은 솔잎이 가장 성긴 곳(반지름 rad 안 몫이 가장 작은 곳)에 놓아 한곳에 몰리지 않고 듬성듬성. 길이 len + lenR·무작위(K)로 짧게.
 * 가지는 고른 자리에서 바깥쪽(몸통 반대)으로 뻗고, 빨간 삼각형에 더한 가지가 파란 삼각형으로 넘어가 그 몫을 spill 넘게 넘기면 안 놓음(파란 쪽 +40 %를 지킴, 반대도).
 * left는 v-1.20 몫의 drop(30 %)만큼 밝은 가지를 통째로 어두운 가지로 바꿈: 그 칸에 대부분(inside 이상) 들어 있는 앞 가지(빈 곳 채우기·양끝 위 가지)를
 * 무작위 순서로 골라, 그 가지에서 보이는 도트를 뒤 가지 층(bmid)에 같은 단계의 어두운 색(MIDN)으로 옮김 → 가지 모양은 그대로, 밝은 가지가 듬성듬성 남음.
 * (처음엔 도트를 얼룩으로 골라 옮겼는데 솔잎 결이 깨져 잡음처럼 보였음) 기본 화면에서 이어 그린 가지는 그대로(맞닿는 줄이 안 바뀌게)
 * v-1.22 (사용자 "[우선편집] 파란 삼각형 영역도 50%까지 밝은 솔잎의 비율을 높여"): 파란 삼각형 몫이 min(0.5) 아래면 0.5까지(×1.4가 더 크면 그대로).
 * 빨간 삼각형을 채울 때 파란 쪽으로 넘치는 한도는 v-1.21 몫(×1.4) 그대로 둬서 빨간 쪽 가지는 v-1.21과 같고, 파란 쪽만 가지가 더 붙음.
 * 왼쪽 위를 줄일 때 파란 삼각형에 도트가 2 % 넘게 걸친 앞 가지는 고르지 않음(파란 쪽 몫이 도로 줄지 않게) */
export const ACCENT = {
  red: { tri: [[0.606, 0.014], [0.983, 0.013], [0.922, 0.3]], gain: 0.7 },
  blue: { tri: [[0.508, 0.013], [0.217, 0.21], [0.703, 0.18]], gain: 0.4, min: 0.5 },   // v-1.22: 몫이 0.5 아래면 0.5까지
  left: { x: 0.3, y: 0.33, drop: 0.3, inside: 0.6 },
  max: 0.9, len: 50, lenR: 40, cand: 24, rad: 18, tries: 160, spill: 0.015,
};
/** 점 (화면 비율 u, v)이 삼각형 안인지 @param {number[][]} t @param {number} u @param {number} v */
const inTri = (t, u, v) => {
  const s = (/** @type {number[]} */ a, /** @type {number[]} */ b) => (u - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (v - b[1]);
  const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
/** 왼쪽 위 칸인지 (아래 장면 도트) @param {number} x @param {number} y */
const inLeft = (x, y) => x < W * ACCENT.left.x && y < H * ACCENT.left.y && !inTri(ACCENT.blue.tri, x / W, y / H);
/** @param {number} x @param {number} y (가지 가운데) */
const frontAt = (x, y) => {
  const e = Math.abs(x - W / 2) / (W / 2), v = clamp(1 - y / capAt(FILLP.bright, x));
  return clamp(FRONT.base + FRONT.top * v + FRONT.side * Math.pow(e, FRONT.pe) * (0.5 + 0.5 * v));
};
/** v-1.20: 양끝 위에 앞 가지(밝은 솔잎)를 더 놓음. 그 자리는 기본 화면에서 이어 그린 뒤 가지(어두움)가 이미 덮고 있어 빈 곳 채우기가 거의 안 가므로
 * 몫(frontAt)만 바꿔서는 밝아지지 않음. 자리 = 무게 e^pe · v^pv (e < min은 안 놓음)로 뽑고, 방향은 몸통에서 바깥으로(양끝 아래쪽) 조금씩 흔들어,
 * 솔잎 끝은 밝은 선(capAt)을 넘지 않게 넘는 만큼 위로(40K 넘게 넘으면 다시 뽑음). 줄기 맨 위는 top·K 아래.
 * 개수 n은 세로 화면 한쪽 몫, 가로는 wide배. 길이(len + lenR·무작위)·top·fade는 K(사진 한 칸) 단위 */
export const CORNER = { n: 9, wide: 1.5, min: 0.25, pe: 1.6, pv: 1, len: 100, lenR: 85, top: 6, fade: 30 };
/** @param {PixelBuf} play @returns {number} 놓은 가지 수 */
function paintCorners(play) {
  const S = SPOT, R = rng(PORT ? 7171 : 7070), n = Math.round(CORNER.n * (PORT ? 1 : CORNER.wide)), oy = S.trunkY - 40 * K, list = [];
  for (const side of [-1, 1]) for (let k = 0, tries = 0; k < n && tries < n * 60; tries++) {
    const e = CORNER.min + (1 - CORNER.min) * R(), x = W / 2 + side * e * W / 2, cap = capAt(FILLP.bright, x), y = R() * cap;
    const w = Math.pow((e - CORNER.min) / (1 - CORNER.min), CORNER.pe) * Math.pow(1 - y / cap, CORNER.pv);
    if (R() > w) continue;
    const a = Math.atan2(y - oy, x - S.cx) + (R() - 0.5) * 1.1, L = (CORNER.len + CORNER.lenR * R()) * K, bend = (R() - 0.5) * 20;
    const dx = Math.cos(a), dy = Math.sin(a), pts = [];
    for (let j = 0; j < 4; j++) { const g = j / 3 - 0.5, b = bend * (1 - 4 * g * g); pts.push([x + dx * L * g - dy * b, y + dy * L * g + dx * b]); }
    const top = Math.min(...pts.map((p) => p[1]));
    if (top < CORNER.top * K) for (const p of pts) p[1] += CORNER.top * K - top;
    const lo = pts.reduce((m, p) => (p[1] > m[1] ? p : m)), ob = lo[1] + FILLP.reach * K - capAt(FILLP.bright, lo[0]);
    if (ob > 40 * K) continue;
    if (ob > 0) for (const p of pts) p[1] -= ob;
    list.push({ pts, seed: 8000 + list.length, len: 0.85 + 0.3 * R(), layer: /** @type {'play'} */ ('play') });
    k++;
  }
  stampFront(play, list);
  const tmp = /** @type {PixelBuf} */ (TMP);
  list.forEach((br, j) => {                                                         // v-1.21: 어느 가지 도트인지 (나중 가지가 이김)
    tmp.clear(); paintBranchesBelow(tmp, [br]);
    const pad = 60 * K, xs = br.pts.map((p) => p[0]), ys = br.pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), x1 = Math.min(W, Math.ceil(Math.max(...xs) + pad));
    for (let y = Math.max(0, Math.floor(Math.min(...ys) - pad)); y < Math.min(H, Math.ceil(Math.max(...ys) + pad)); y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, o = i * 4;
      if (!tmp.aux[o] || tmp.aux[o] !== play.aux[o]) continue;
      if (tmp.albedo[o] === play.albedo[o] && tmp.albedo[o + 1] === play.albedo[o + 1] && tmp.albedo[o + 2] === play.albedo[o + 2]) OWN[i] = 10000 + j;
    }
  });
  return list.length;
}
/** 앞 가지들을 임시 버퍼에 그려 play에 옮김. 맨 위 fade·K 줄은 세로 결 무늬로 차츰 성기게 → 화면이 내려가는 동안 기본 화면 아래 끝과 맞닿는 줄이
 * 곧게 잘려 보이지 않음. 앞에 있는 것(이어 그린 볼 등)은 그대로. dry면 옮기지 않고 새로 밝아질 도트 번호만 셈(v-1.21)
 * @param {PixelBuf} play @param {any[]} list @param {boolean} [dry] @returns {number[]} 새로 밝아진(dry면 밝아질) 도트 번호 */
function stampFront(play, list, dry = false) {
  const tmp = TMP || (TMP = new PixelBuf(W, H)), F = CORNER.fade * K, pad = 60 * K;
  tmp.clear();
  paintBranchesBelow(tmp, list);
  const xs = list.flatMap((b) => b.pts.map((/** @type {number[]} */ p) => p[0])), ys = list.flatMap((b) => b.pts.map((/** @type {number[]} */ p) => p[1]));
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), x1 = Math.min(W, Math.ceil(Math.max(...xs) + pad));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), y1 = Math.min(H, Math.ceil(Math.max(...ys) + pad));
  const tm = tmp.mat, pm = tm && !dry ? play.needMat() : null, lit = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4, z = tmp.aux[i];
    if (!z || (y < F && 0.7 * hash(x, 77) + 0.3 * hash(x * 991 + y, 78) > y / F)) continue;   // 세로 줄 결로 성기게(솔잎 끝처럼)
    const d = play.aux[i];
    if (d && d < z) continue;
    if (!d) lit.push(i >> 2);
    if (dry) continue;
    for (let c = 0; c < 4; c++) { play.albedo[i + c] = tmp.albedo[i + c]; play.aux[i + c] = tmp.aux[i + c]; }
    if (tm && pm) { pm[i >> 1] = tm[i >> 1]; pm[(i >> 1) + 1] = tm[(i >> 1) + 1]; }
  }
  return lit;
}
/** @type {PixelBuf | null} 임시 버퍼 (한 번 만들어 다시 씀) */ let TMP = null;
/** v-1.21: play 도트마다 그것을 그린 앞 가지 번호 (−1 = 기본 화면에서 이어 그린 것 등, 바꾸지 않음). 빈 곳 채우기 = added, 양끝 위 = 10000 + 차례 */
let OWN = new Int32Array(0);
/** 가지 하나를 그리기 전 play 범위를 적어 두고(before), 그린 뒤 바뀐 도트를 그 가지 것으로 (after) */
const own = {
  /** @type {{ x0: number, y0: number, x1: number, y1: number, alb: Uint8Array, aux: Uint8Array } | null} */ snap: null,
  /** @param {PixelBuf} play @param {number[][]} pts */
  before(play, pts) {
    const pad = 60 * K, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), x1 = Math.min(W, Math.ceil(Math.max(...xs) + pad));
    const y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), y1 = Math.min(H, Math.ceil(Math.max(...ys) + pad));
    const n = Math.max(0, x1 - x0) * Math.max(0, y1 - y0), alb = new Uint8Array(n * 4), aux = new Uint8Array(n * 4);
    for (let y = y0, k = 0; y < y1; y++, k += (x1 - x0) * 4) { const o = (y * W + x0) * 4; alb.set(play.albedo.subarray(o, o + (x1 - x0) * 4), k); aux.set(play.aux.subarray(o, o + (x1 - x0) * 4), k); }
    this.snap = { x0, y0, x1, y1, alb, aux };
  },
  /** @param {PixelBuf} play @param {number} id */
  after(play, id) {
    const S = this.snap; if (!S) return;
    for (let y = S.y0, k = 0; y < S.y1; y++) for (let x = S.x0; x < S.x1; x++, k += 4) {
      const o = (y * W + x) * 4;
      if (!play.aux[o]) continue;
      let ch = false;
      for (let c = 0; c < 4 && !ch; c++) ch = play.albedo[o + c] !== S.alb[k + c] || play.aux[o + c] !== S.aux[k + c];
      if (ch) OWN[o >> 2] = id;
    }
    this.snap = null;
  },
};
/** v-1.21: 빨간·파란 삼각형에 작은 앞 가지를 하나씩 더해 밝은 솔잎 몫을 v-1.20의 (1 + gain)배까지 (ACCENT). 놓은 가지 수와 몫(전·후)을 돌려줌
 * @param {PixelBuf} play */
function paintAccents(play) {
  const S = SPOT, R = rng(PORT ? 7373 : 7272), oy = S.trunkY - 40 * K, rad = ACCENT.rad * K;
  /** 칸 = 삼각형 안 도트 번호 @param {number[][]} tri */
  const cellsOf = (tri) => {
    const xs = tri.map((p) => p[0] * W), ys = tri.map((p) => p[1] * H), out = [];
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.ceil(Math.max(...ys))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(W, Math.ceil(Math.max(...xs))); x++) if (inTri(tri, (x + 0.5) / W, (y + 0.5) / H)) out.push(y * W + x);
    return out;
  };
  const reg = { red: cellsOf(ACCENT.red.tri), blue: cellsOf(ACCENT.blue.tri) };
  const inReg = { red: new Uint8Array(W * H), blue: new Uint8Array(W * H) };
  for (const k of /** @type {const} */ (['red', 'blue'])) for (const i of reg[k]) inReg[k][i] = 1;
  const lit = (/** @type {number[]} */ cells) => { let c = 0; for (const i of cells) if (play.aux[i * 4]) c++; return c; };
  const before = { red: lit(reg.red) / reg.red.length, blue: lit(reg.blue) / reg.blue.length };
  const goal = { red: Math.min(ACCENT.max, before.red * (1 + ACCENT.red.gain)), blue: Math.min(ACCENT.max, Math.max(ACCENT.blue.min, before.blue * (1 + ACCENT.blue.gain))) };
  const room = { red: goal.red, blue: Math.min(ACCENT.max, before.blue * (1 + ACCENT.blue.gain)) };   // 다른 삼각형으로 넘쳐도 되는 끝 (빨간 쪽 차례엔 v-1.21 파란 몫)
  let n = 0;
  for (const key of /** @type {const} */ (['red', 'blue'])) {
    const cells = reg[key], other = key === 'red' ? 'blue' : 'red';
    /** 반지름 rad 안 밝은 몫 (2칸마다 하나씩 봄) @param {number} cx @param {number} cy */
    const local = (cx, cy) => {
      let a = 0, b = 0;
      for (let y = Math.max(0, Math.round(cy - rad)); y < Math.min(H, cy + rad); y += 2) for (let x = Math.max(0, Math.round(cx - rad)); x < Math.min(W, cx + rad); x += 2) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > rad * rad) continue;
        b++; if (play.aux[(y * W + x) * 4]) a++;
      }
      return a / Math.max(1, b);
    };
    let have = lit(cells), haveO = lit(reg[other]);
    for (let t = 0; t < ACCENT.tries && have < goal[key] * cells.length; t++) {
      let bx = 0, by = 0, bv = 2;
      for (let c = 0; c < ACCENT.cand; c++) {
        const i = cells[Math.floor(R() * cells.length)], x = i % W, y = Math.floor(i / W), v = local(x, y) + 0.04 * R();
        if (v < bv) { bv = v; bx = x; by = y; }
      }
      const a = Math.atan2(by - oy, bx - S.cx) + (R() - 0.5) * 1.3, L = (ACCENT.len + ACCENT.lenR * R()) * K, bend = (R() - 0.5) * 16, len = 0.7 + 0.25 * R();
      const dx = Math.cos(a), dy = Math.sin(a), pts = [];
      for (let j = 0; j < 4; j++) { const g = j / 3 - 0.5, b = bend * (1 - 4 * g * g); pts.push([bx + dx * L * (g + 0.35) - dy * b, by + dy * L * (g + 0.35) + dx * b]); }   // 고른 자리에서 바깥쪽으로 뻗음
      const top = Math.min(...pts.map((p) => p[1]));
      if (top < CORNER.top * K) for (const p of pts) p[1] += CORNER.top * K - top;
      const lo = pts.reduce((m, p) => (p[1] > m[1] ? p : m)), ob = lo[1] + FILLP.reach * K - capAt(FILLP.bright, lo[0]);
      if (ob > 40 * K) continue;
      if (ob > 0) for (const p of pts) p[1] -= ob;
      const br = [{ pts, seed: 9600 + n, len, layer: 'play' }];
      const add = stampFront(play, br, true);
      let gain = 0, spill = 0;
      for (const i of add) { if (inReg[key][i]) gain++; if (inReg[other][i]) spill++; }
      if (!gain || (haveO + spill) / reg[other].length > room[other] + ACCENT.spill) continue;   // 다른 삼각형 몫을 넘기면 안 놓음
      if ((have + gain) / cells.length > goal[key] + ACCENT.spill) continue;                       // 제 몫을 크게 넘겨도 다른 자리로
      stampFront(play, br);
      have += gain; haveO += spill; n++;
    }
  }
  return { n, before, goal, after: { red: lit(reg.red) / reg.red.length, blue: lit(reg.blue) / reg.blue.length } };
}
/** v-1.21: 왼쪽 위 칸의 밝은 솔잎이 base(v-1.20 도트 수)의 (1 − drop)이 될 때까지 앞 가지를 통째로 어두운 가지로 (ACCENT.left)
 * @param {PixelBuf} mid @param {PixelBuf} play @param {number} base @returns {{ before: number, after: number, moved: number, branches: number }} */
function thinLeft(mid, play, base) {
  const A = ACCENT.left, inC = new Map(), all = new Map(), inB = new Map();
  let now = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!play.aux[i * 4]) continue;
    const L = inLeft(x, y), id = OWN[i];
    if (L) now++;
    if (id < 0) continue;
    all.set(id, (all.get(id) || 0) + 1);
    if (L) inC.set(id, (inC.get(id) || 0) + 1);
    else if (inTri(ACCENT.blue.tri, (x + 0.5) / W, (y + 0.5) / H)) inB.set(id, (inB.get(id) || 0) + 1);
  }
  const want = Math.max(0, now - Math.round(base * (1 - A.drop)));
  const cand = [...inC.keys()].filter((id) => inC.get(id) / all.get(id) >= A.inside && (inB.get(id) || 0) <= 0.02 * all.get(id)).sort((p, q) => hash(p, 4303) - hash(q, 4303));
  /** @type {Set<number>} */ const pick = new Set();
  let moved = 0;
  for (const id of cand) {
    if (moved >= want) break;
    const c = inC.get(id);
    if (moved + c > want + Math.max(150, want * 0.08)) continue;                     // 크게 넘치는 가지는 건너뜀 (작은 것으로)
    pick.add(id); moved += c;
  }
  const mm = mid.needMat(), pmat = play.mat, zb = Math.round(ZB.mid * 255);
  for (let i = 0; i < W * H; i++) {
    if (!pick.has(OWN[i]) || !play.aux[i * 4]) continue;
    const o = i * 4, r = play.albedo[o], g = play.albedo[o + 1], b = play.albedo[o + 2];
    let best = 0, bd = 1e9;                                                         // 가장 가까운 솔잎 색 단계 → 뒤 가지 같은 단계
    for (let k = 0; k < NEEDLE.length; k++) { const c = NEEDLE[k], d = Math.abs(r - (c >> 16)) + Math.abs(g - ((c >> 8) & 255)) + Math.abs(b - (c & 255)); if (d < bd) { bd = d; best = k; } }
    const c = bd > 90 ? (r << 16) | (g << 8) | b : MIDN[Math.round((best * (MIDN.length - 1)) / (NEEDLE.length - 1))];   // 솔잎 색이 아니면(하얀 끝) 그대로
    mid.albedo[o] = c >> 16; mid.albedo[o + 1] = (c >> 8) & 255; mid.albedo[o + 2] = c & 255; mid.albedo[o + 3] = play.albedo[o + 3];
    for (let k = 0; k < 4; k++) mid.aux[o + k] = play.aux[o + k];
    mid.aux[o] = zb; mm[i * 2] = 0; mm[i * 2 + 1] = 0;
    for (let k = 0; k < 4; k++) { play.albedo[o + k] = 0; play.aux[o + k] = 0; }
    if (pmat) { pmat[i * 2] = 0; pmat[i * 2 + 1] = 0; }
  }
  return { before: now, after: now - moved, moved, branches: pick.size };
}
/** 트리 둥근 지붕 안인지 (아래 장면 좌표) @param {number} x @param {number} y */
const inDome = (x, y) => {
  const S = SPOT, dx = (x - S.cx) / S.rx, dy = (y - S.trunkY) / (S.hemY - S.trunkY);
  return dx * dx + dy * dy < edgeAt(Math.atan2(dy, dx));
};
/** @param {PixelBuf} mid @param {PixelBuf} play @returns {{ cover: number, added: number }} */
function paintNeedles(mid, play) {
  const S = SPOT, C = FILLB.cell, cw = Math.ceil(W / C), ch = Math.ceil(H / C), R = rng(PORT ? 9191 : 9090);
  const dome = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dome[y * W + x] = inDome(x, y) ? 1 : 0;
  const empty = new Int32Array(cw * ch), area = new Int32Array(cw * ch);
  /** @param {number} c 칸 번호 */
  const recount = (c) => {
    const x0 = (c % cw) * C, y0 = Math.floor(c / cw) * C;
    let e = 0, a = 0;
    for (let y = y0; y < Math.min(H, y0 + C); y++) for (let x = x0; x < Math.min(W, x0 + C); x++) {
      const i = y * W + x;
      if (!dome[i]) continue;
      a++; if (!mid.aux[i * 4] && !play.aux[i * 4]) e++;
    }
    empty[c] = e; area[c] = a;
  };
  for (let c = 0; c < cw * ch; c++) recount(c);
  let tot = 0, emp = 0;
  for (let c = 0; c < cw * ch; c++) { tot += area[c]; emp += empty[c]; }
  const oy = S.trunkY - 40 * K;                                                    // 바깥으로 뻗는 가지의 중심(몸통 조금 위)
  let added = 0;
  while (1 - emp / tot < FILLB.target && added < FILLB.max) {
    let best = -1, bv = -1;
    for (let c = 0; c < cw * ch; c++) if (area[c] > C * C * 0.3 && empty[c] > bv) { bv = empty[c]; best = c; }
    if (best < 0) break;
    const mx = (best % cw) * C + C / 2 + (R() - 0.5) * C, my = Math.floor(best / cw) * C + C / 2 + (R() - 0.5) * C;
    const f = clamp(my / S.hemY);                                                  // 0 = 맨 위(기본 화면과 맞닿음) … 1 = 아랫단 끝
    let a;
    if (R() < sstep(0.08, 0.7, f) * 0.85) a = Math.atan2(my - oy, mx - S.cx) + (R() - 0.5) * 0.9;   // 바깥으로 (아랫단 쪽)
    else a = (R() < 0.5 ? -1 : 1) * (0.12 + 0.5 * R()) + (R() < 0.5 ? 0 : Math.PI);            // 기본 화면 FILL과 같은 비스듬한 가지
    const L = (80 + 70 * R()) * (1 - 0.22 * f), bend = (R() - 0.5) * 24, dx = Math.cos(a), dy = Math.sin(a), pts = [];
    for (let k = 0; k < 4; k++) { const g = k / 3 - 0.5, b = bend * (1 - 4 * g * g); pts.push([mx + dx * L * g - dy * b, my + dy * L * g + dx * b]); }
    let front = R() < frontAt(mx, my);
    {                                                                               // 솔잎 끝(줄기 끝 + 끝 다발 reach)이 선을 넘지 않게
      const lo = pts.reduce((a, p) => (p[1] > a[1] ? p : a)), tip = lo[1] + FILLP.reach * K;
      const ob = tip - capAt(FILLP.bright, lo[0]);                                  // 밝은 선을 조금(40K 안) 넘는 앞 가지는 모양 그대로 위로, 많이 넘으면 뒤 가지로
      if (front && ob > 0) { if (ob < 40 * K) for (const p of pts) p[1] -= ob; else front = false; }
      const over = (front ? tip - Math.max(0, ob) : tip) - capAt(FILLP.dark, lo[0]);
      if (over > 0) for (const p of pts) p[1] -= over;
    }
    if (front) own.before(play, pts);
    paintBranchesBelow(front ? play : mid, [{ pts, seed: 5000 + added, len: (0.8 + 0.35 * R()) * (1 - 0.15 * f), layer: front ? 'play' : 'mid' }]);
    if (front) own.after(play, added);
    added++;
    // 이 가지가 닿은 칸만 다시 셈
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), pad = 45;
    const cx0 = clamp(Math.floor((Math.min(...xs) - pad) / C), 0, cw - 1), cx1 = clamp(Math.floor((Math.max(...xs) + pad) / C), 0, cw - 1);
    const cy0 = clamp(Math.floor((Math.min(...ys) - pad) / C), 0, ch - 1), cy1 = clamp(Math.floor((Math.max(...ys) + pad) / C), 0, ch - 1);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const c = cy * cw + cx; emp -= empty[c]; recount(c); emp += empty[c]; }
  }
  return { cover: 1 - emp / tot, added };
}
/** 앞 가지 그늘: 빛 쪽(왼쪽 위)으로 앞 가지(play)가 있으면 뒤 가지(mid)·바탕(back)에 ao. 기본 화면에선 엔진 해 그림자가 하는 일
 * @param {PixelBuf} play @param {PixelBuf[]} under */
function castShade(play, under) {
  const SH = [[-1, -2, 40], [-2, -4, 34], [-3, -6, 28], [-4, -9, 20], [-5, -12, 12]];
  for (const pb of under) {
    const m = pb.needMat();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!pb.aux[i * 4] || play.aux[i * 4]) continue;
      let v = 0;
      for (const [ox, oy, w] of SH) { const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && play.aux[(yy * W + xx) * 4]) v += w; }
      if (v && v > m[i * 2 + 1]) m[i * 2 + 1] = Math.min(220, m[i * 2 + 1] + v);
    }
  }
}
/** 트리 속 바닥 (bmid 맨 뒤): 가지 사이 틈. 위쪽은 기본 화면처럼 뒤 바탕(back)이 보이게 비우고, 아래로 갈수록 짙은 솔잎 그늘로 채움(바둑 섞기)
 * 가지를 다 놓은 뒤에 그림(깊이가 가장 뒤라 빈 곳에만 들어감) @param {PixelBuf} mid */
function paintCarpet(mid) {
  const S = SPOT;
  mid.brush({ z: ZB.mid + 0.008, occ: 0, emis: 0, mat: null, ao: 70 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inDome(x, y)) continue;
    if (sstep(0.25, 0.6, y / S.hemY) <= BAYER[(y & 3) * 4 + (x & 3)]) continue;
    const h = hash(x >> 1, y >> 1), g = hash(x, y);
    mid.brush({ nx: (g - 0.5) * 0.5, ny: (h - 0.5) * 0.5 });
    mid.put(x, y, MIDN[h > 0.75 ? 2 : g > 0.5 ? 1 : 0]);
  }
  mid.brush({ ao: 0 });
}
/** 4×4 바이어 문턱 (0 … 1): 색·밝기 단계를 도트마다 섞어 부드럽게 (32비트 시절 도트의 디더) */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** 색 단계 ramp에서 L(0 … 1) 자리 색, 단계 사이는 바이어로 섞음 @param {number[]} ramp @param {number} L @param {number} x @param {number} y */
const tone = (ramp, L, x, y) => {
  const f = clamp(L) * (ramp.length - 1), i = Math.floor(f);
  return ramp[Math.min(ramp.length - 1, i + (f - i > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0))];
};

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

// ---- 선물 상자 (v-1.18, 사용자 "선물상자는 좀 더 사실적으로 표현했으면 좋겠어 32bit로 좀더 디테일하게") ----
// 색 단계를 늘리고(포장지 9 · 금박 6 · 새틴 11단) 단계 사이는 바이어로 섞어(32비트 시절 도트의 디더) 면 안 밝기가 부드럽게 바뀜.
// 포장지: 면마다 빛(왼쪽 위) 쪽이 밝고 바닥 쪽이 어둑, 종이 결(낮은 물결 + 잔 얼룩, 면 방향도 살짝 흔듦). 모서리는 종이가 꺾이며 빛을 받는 밝은 테,
//   앞 세로 모서리는 왼쪽 면 밝은 테 · 오른쪽 면 어두운 선, 오른쪽 면엔 포장지 겹친 이음(밝은 끝 + 그 옆 그늘), 바닥에 닿는 줄은 어둡게.
// 금박 눈송이: 6갈래 + 곁가지(송이마다 조금씩 돌림), 위쪽 팔·가운데가 밝음, 광택 재질. 사이사이 작은 금 점.
// 새틴 리본: 띠 너비 방향으로 둥글게 말린 명암 + 빛 쪽 광택 띠 + 가장자리 접힘과 그 안쪽 가는 밝은 줄, 띠 따라 잔주름,
//   모서리를 넘어 꺾이는 곳은 밝은 줄, 띠 옆 종이에 두께 그늘. 나비매듭은 고리를 둥근 관처럼 칠함(빛 쪽 밝게, 광택 줄, 구멍 속 어둠, 매듭 주름)
const PAPER_R = [0x8a7048, 0xa0865c, 0xb49a6e, 0xc4aa7e, 0xd0b78c, 0xdcc49a, 0xe6d0a8, 0xeedab6, 0xf7e5c1];
const GOLD_R = [0x7e5a21, 0x9f7530, 0xc69039, 0xddaf38, 0xfccd41, 0xfff6b4];
const SATIN_R = [0x420606, 0x630c0b, 0x841411, 0xa31b18, 0xb21e1a, 0xc3221e, 0xd12921, 0xe22922, 0xed4e2e, 0xf26f5c, 0xfc8b65];
// 새틴 광택은 낮게(광택이 크면 둥근 고리 면에 회색 반사가 번짐, v-1.15에서 확인), 고리 구멍 속은 광택 없음
const MAT_PAPER = { receive: 1, gloss: 0.06 }, MAT_GOLD = { receive: 1, gloss: 0.5 }, MAT_SATIN = { receive: 1, gloss: 0.1 }, MAT_HOLE = { receive: 1, gloss: 0 };
/** 새틴 띠 너비 방향 밝기 (q −1 … 1, q 음수 쪽이 빛 쪽) @param {number} q */
const satinQ = (q) => {
  const aq = Math.abs(q);
  let L = 0.5 - 0.12 * q + 0.1 * (1 - q * q) + 0.28 * Math.exp(-(((q + 0.38) / 0.17) ** 2));   // 둥글게 말림 + 광택 띠
  if (aq > 0.86) L -= 0.3;                                                                          // 가장자리 접힘
  else if (aq > 0.72 && aq < 0.82) L += 0.08;                                                       // 테 안쪽 가는 밝은 줄
  return L;
};

/**
 * 새틴 나비 리본: 꼬리 둘(상자 윗면에 눕고 중간에 한 번 꼬여 뒷면이 보임, 끝은 V로 잘림) → 고리 둘(매듭 쪽은 오므라들고 바깥은 부풂) → 둥근 네모 매듭.
 * v-1.18: 색은 면 방향으로 셈한 밝기를 새틴 11단에 바이어로 섞어 칠함. 그린 도트의 오른쪽 아래(빛 반대쪽) 포장지에 리본 그늘(ao)
 * @param {PixelBuf} pb @param {number} cx @param {number} cy @param {number} s 고리 한쪽 너비(도트) @param {number} z
 */
function paintBow(pb, cx, cy, s, z) {
  const lh = s * 0.5, tail = s * 1.3, tw = Math.max(2, s * 0.2), drawn = new Set(), m = pb.needMat();
  /** @param {number} x @param {number} y @param {number} L 밝기 @param {number} nx @param {number} ny @param {number} zz */
  const put = (x, y, L, nx, ny, zz) => { x = Math.round(x); y = Math.round(y); px(pb, x, y, tone(SATIN_R, L, x, y), nx, ny, zz); drawn.add(y * W + x); };
  pb.brush({ occ: 0, mat: MAT_SATIN, emis: 0, ao: 0 });
  // 꼬리 (먼저: 고리·매듭이 덮음). 매듭 아래에서 앞(화면 아래)으로 벌어지며 눕고, 0.42 … 0.56 사이에서 꼬여 뒷면(어두움)이 좁게 보임
  for (const sd of [-1, 1]) {
    const ang = Math.PI / 2 + sd * 0.5, ex = Math.cos(ang), ey = Math.sin(ang);
    for (let k = 0; k <= tail; k += 0.5) {
      const g = k / tail, twist = clamp(1 - Math.abs(g - 0.49) / 0.09), back = g > 0.49 && g < 0.56;
      const w = tw * (1 - 0.12 * g) * (1 - 0.65 * twist), bend = Math.sin(g * Math.PI) * sd * s * 0.08;
      const qx = cx + ex * k + sd * 1.5 + bend * -ey, qy = cy + 2 + ey * k + bend * ex;
      for (let a = -w; a <= w; a += 0.5) {
        if (g > 1 - (tw * 1.1) / tail && Math.abs(a) < (k - (tail - tw * 1.1)) * 0.95) continue;   // 끝 V자
        const q = a / Math.max(0.5, w);
        const L = back ? 0.16 + 0.12 * (1 - q * q) : satinQ(q * sd) - 0.05 - 0.08 * g - 0.18 * twist;
        put(qx - ey * a, qy + ex * a, L, sd * 0.3 + q * 0.3, back ? 0.5 : 0.15, z + 0.003);
      }
    }
  }
  // 고리 둘: 매듭에서 옆 위로 기운 고리. 매듭 쪽(uu → 0)은 높이가 오므라들고 바깥 끝은 둥글게 부풂. 둥근 관처럼: 면 방향(u, v)으로 밝기
  for (const sd of [-1, 1]) {
    const ox = cx + sd * s * 0.58, oy = cy - lh * 0.32, rot = sd * -0.24, ca = Math.cos(rot), sa = Math.sin(rot);
    for (let y = Math.floor(oy - lh - 3); y <= oy + lh + 3; y++) for (let x = Math.floor(ox - s - 3); x <= ox + s + 3; x++) {
      if (sd < 0 ? x > cx : x < cx) continue;
      const qx = x + 0.5 - ox, qy = y + 0.5 - oy, u = (qx * ca + qy * sa) / s, uu = (u * sd + 1) / 2;   // uu 0 = 매듭 쪽, 1 = 바깥 끝
      const pinch = 0.42 + 0.58 * Math.sin(Math.PI / 2 * clamp(uu / 0.55)), v = (-qx * sa + qy * ca) / (lh * pinch), d = u * u + v * v;
      if (d > 1) continue;
      const hu = (uu - 0.64) / 0.2, hv = (v - 0.08) / 0.24, hole = hu * hu + hv * hv < 1;   // 구멍 (고리 안쪽 면)
      const nx = u * 0.6, ny = v * 0.7 - 0.25;
      if (hole) { pb.brush({ mat: MAT_HOLE }); put(x, y, 0.04 + 0.16 * clamp(-hv), -nx * 0.8, -0.4, z); pb.brush({ mat: MAT_SATIN }); continue; }
      let L = 0.5 + 0.32 * (-0.55 * nx - 0.8 * ny);
      L += 0.3 * Math.exp(-(((v + 0.52) / 0.1) ** 2)) * sstep(0.12, 0.3, uu) * (1 - sstep(0.8, 0.95, uu));   // 광택 줄 (겉면 위쪽, 고리 따라)
      if (d > 0.84) L -= 0.16 * (d - 0.84) / 0.16;                                                          // 가장자리 말림
      if (uu < 0.38) L -= (0.2 * Math.exp(-(((v - 0.34) / 0.07) ** 2)) + 0.16 * Math.exp(-(((v + 0.1) / 0.06) ** 2))) * (1 - uu / 0.38);   // 매듭에서 퍼지는 주름
      if (hu * hu + hv * hv < 1.7 && hv > 0.5) L -= 0.22;                                                    // 구멍 아래 테 (안으로 말려 드는 그늘)
      put(x, y, L, nx, ny, z - 0.002);
    }
  }
  // 매듭: 고리 둘을 감아 묶은 짧은 띠 (둥근 모서리 네모). 왼쪽 위 밝고 오른쪽 아래 어둡게, 위·아래 끝은 주름, 가운데 세로로 살짝 패임
  const kw = Math.max(3, Math.round(s * 0.24)), kh = Math.max(3, Math.round(lh * 0.62));
  for (let y = cy - kh; y <= cy + kh; y++) for (let x = cx - kw; x <= cx + kw; x++) {
    const u = (x - cx) / (kw + 0.5), v = (y - cy) / (kh + 0.5);
    if (u * u * u * u + v * v * v * v > 1) continue;
    let L = 0.55 - 0.25 * u - 0.15 * v;
    if (Math.abs(v) < 0.6) L += 0.25 * Math.exp(-(((u + 0.45) / 0.15) ** 2)) - 0.15 * Math.exp(-(((u - 0.08) / 0.1) ** 2));
    if (Math.abs(v) > 0.74) L -= 0.25;
    put(x, y, L, u * 0.55, v * 0.45 - 0.2, z - 0.005);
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

/** 선물 상자: 위에서 비스듬히 본 마름모 윗면 + 왼·오른 옆면. 크림색 포장지에 금박 눈송이, 빨간 새틴 리본 십자(옆면으로 이어 내려감), 큰 나비 매듭
 * @param {PixelBuf} pb */
function paintGift(pb) {
  const S = SPOT, { B, L, R, F, side } = S.box;
  const ux = R[0] - B[0], uy = R[1] - B[1], vx = L[0] - B[0], vy = L[1] - B[1], det = ux * vy - uy * vx;
  const lenU = Math.hypot(ux, uy), lenV = Math.hypot(vx, vy), lenLF = Math.hypot(F[0] - L[0], F[1] - L[1]), lenFR = Math.hypot(R[0] - F[0], R[1] - F[1]);
  const RW = 0.085, z = ZB.flake, SEAMR = 0.64, FS = 15;                            // 리본 반너비 (면 비율) · 오른쪽 면 포장지 이음 · 눈송이 칸
  /** 금박 눈송이 (면 위 도트 좌표 X·Y, FS칸마다 하나, 줄마다 반 칸 엇갈림): 없으면 −1, 있으면 밝기 0 … 1 @param {number} X @param {number} Y */
  const flake = (X, Y) => {
    const cy = Math.floor(Y / FS), off = cy % 2 ? FS / 2 : 0, cxn = Math.floor((X + off) / FS);
    const fx = cxn * FS - off + FS / 2 + (hash(cxn, cy) - 0.5) * 3, fy = cy * FS + FS / 2 + (hash(cy, cxn + 9) - 0.5) * 3;
    const dx = X - fx, dy = Y - fy, r = Math.hypot(dx, dy), rot = hash(cxn + 3, cy + 7);
    if (r > 4.4) return hash(Math.floor(X * 1.3), Math.floor(Y * 1.3)) > 0.988 ? 0.55 : -1;      // 작은 금 점
    if (r < 1.2) return 1;
    const ang = Math.atan2(dy, dx) - rot, da = ang - Math.round(ang / (Math.PI / 3)) * (Math.PI / 3);
    const perp = Math.abs(Math.sin(da)) * r, para = Math.cos(da) * r;
    if (perp < 0.55) return 0.72 - 0.22 * (r / 4.4) + (dy < 0 ? 0.14 : -0.1);
    if (r > 2 && r < 3.7 && Math.abs(perp - (para - 2.2) * 0.9) < 0.5 && para > 2) return 0.5;     // 곁가지
    return -1;
  };
  pb.brush({ occ: 0, mat: MAT_PAPER, emis: 0, ao: 0 });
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
    const lenA = face === 'top' ? lenU : face === 'left' ? lenLF : lenFR, lenB = face === 'top' ? lenV : side, X = a * lenA, Y = b * lenB;
    // 종이 결: 낮은 물결 + 잔 얼룩 (밝기와 면 방향을 함께 흔듦)
    const grain = 0.025 * Math.sin(X * 0.43 + 1.7 * Math.sin(Y * 0.31)) + 0.02 * Math.sin(Y * 0.57 - X * 0.21) + 0.02 * (hash(x, y) - 0.5);
    let nx = (face === 'left' ? -0.45 : face === 'right' ? 0.45 : 0) + grain * 1.5, ny = (face === 'top' ? -0.35 : 0.35) + grain;
    // 리본: 윗면 두 띠(a·b 가운데) → 왼 옆면은 a 띠가, 오른 옆면은 b 띠가 이어 내려감. q = 띠 너비 방향 (−1 … 1, 음수 = 빛 쪽)
    const bandA = face !== 'top' || Math.abs(a - 0.5) < Math.abs(b - 0.5);
    const ra = face === 'top' ? Math.min(Math.abs(a - 0.5), Math.abs(b - 0.5)) : Math.abs(a - 0.5);
    const q = (bandA ? a - 0.5 : 0.5 - b) / RW, lenQ = face === 'top' ? (bandA ? lenU : lenV) : lenA;
    if (ra < RW) {
      const along = face === 'top' ? (bandA ? Y : X) : Y;                                       // 띠 따라 가는 자리 (잔주름)
      let Lr = satinQ(q) + 0.04 * Math.sin(along * 0.7 + q * 2) + (face === 'top' ? 0.08 : face === 'left' ? -0.06 : -0.2);
      if (face !== 'top') Lr -= 0.18 * clamp((b - 0.7) / 0.3);                                  // 바닥 쪽 어둑
      const rim = face === 'top' ? Math.max(a, b) > 1 - 1.6 / Math.min(lenU, lenV) : b < 1.6 / side;   // 모서리를 넘어 꺾이는 곳
      if (rim && Math.abs(q) < 0.86) Lr += 0.22;
      if (face !== 'top' && b > 1 - 1.2 / side) Lr -= 0.25;
      pb.brush({ mat: MAT_SATIN });
      px(pb, x, y, tone(SATIN_R, Lr, x, y), nx + q * 0.3, ny + (rim ? -0.3 : 0), z - 0.001);
      continue;
    }
    // 포장지 밝기: 면마다 빛 쪽이 밝고, 옆면은 바닥 쪽이 어둑
    let Lp = face === 'top' ? 0.8 + 0.07 * (b - a) : face === 'left' ? 0.6 + 0.05 * (1 - a) : 0.4 + 0.05 * a;
    Lp += grain * 1.2;
    if (face !== 'top') Lp -= 0.16 * clamp((b - 0.6) / 0.4) ** 1.5;
    if (face === 'top') {
      if (a > 1 - 1.6 / lenU || b > 1 - 1.6 / lenV) { Lp += 0.12; ny -= 0.25; nx += a > b ? 0.3 : -0.3; }   // 앞 모서리: 종이가 꺾이는 밝은 테
      else if (a < 1 / lenU || b < 1 / lenV) Lp -= 0.18;                                                // 뒤 모서리 선
    } else {
      if (b < 1.6 / side) { Lp += 0.1; ny -= 0.3; }                                                     // 위 모서리 꺾임
      if (b > 1 - 1.2 / side) Lp -= 0.3;                                                                // 바닥 닿는 줄
      if (face === 'left' && a > 1 - 1.5 / lenLF) Lp += 0.1;                                            // 앞 세로 모서리: 왼쪽 면은 밝은 테
      if (face === 'right' && a < 1 / lenFR) Lp -= 0.2;                                                 //                 오른쪽 면은 어두운 선
      if ((face === 'left' && a < 1 / lenLF) || (face === 'right' && a > 1 - 1 / lenFR)) Lp -= 0.22;   // 바깥 윤곽
      if (face === 'right' && Math.abs(a - SEAMR) < 0.7 / lenFR) Lp += 0.12;                           // 포장지 겹친 끝
      else if (face === 'right' && a > SEAMR && a - SEAMR < 2.2 / lenFR) Lp -= 0.08;                   // 그 옆 그늘
    }
    if (q > 0 && (ra - RW) * lenQ < 1.6) Lp -= 0.14;                                                    // 띠 두께 그늘 (빛 반대쪽 옆)
    const g = flake(X + (face === 'right' ? 5 : 0), Y);
    if (g >= 0) {
      const Lg = g * 0.62 + (face === 'top' ? 0.32 : face === 'left' ? 0.16 : 0) + grain + (Lp - (face === 'top' ? 0.8 : face === 'left' ? 0.6 : 0.4)) * 0.6;
      pb.brush({ mat: MAT_GOLD });
      px(pb, x, y, tone(GOLD_R, Lg, x, y), nx, ny, z);
      continue;
    }
    pb.brush({ mat: MAT_PAPER });
    px(pb, x, y, tone(PAPER_R, Lp, x, y), nx, ny, z);
  }
  // 큰 나비 매듭 (윗면 가운데)
  const kx = Math.round(B[0] + 0.5 * ux + 0.5 * vx), ky = Math.round(B[1] + 0.5 * uy + 0.5 * vy);
  paintBow(pb, kx, ky - 1, Math.round(S.bw * 0.21), ZB.flake - 0.012);
  pb.brush({ mat: null });
}

/**
 * 아래 장면을 굽는다 (기본 화면 굽기와 별개, 카드판에서 한 번)
 * @returns {{ layers: any[], bulbs: {x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[], lights: {x:number,y:number,tier:number,i?:number,r?:number}[], spot: typeof SPOT, dots: number, cover: number, accent: ReturnType<typeof paintAccents>, left: ReturnType<typeof thinLeft>, ms: number }}
 */
export function bakeBelow() {
  const t0 = performance.now();
  const back = new PixelBuf(W, H), mid = new PixelBuf(W, H), play = new PixelBuf(W, H);
  // 맨 위 = 기본 화면 아래 끝에서 잘려 있던 가지·볼을 같은 씨앗으로 끝까지 이어 그림(v-1.18: 자르지 않음 — 기본 화면 솔잎이 그대로 내려옴,
  // 경계에 걸친 가로 화면 주황 볼도 숨기지 않고 그대로 이어서 내려가는 동안 볼이 잘려 보이지 않음. 아래 장면에 따로 놓는 장식은 없음)
  OWN = new Int32Array(W * H).fill(-1);                    // v-1.21: play 도트의 주인 가지 (왼쪽 위 줄이기)
  paintTreeBelow(back, mid, play);
  const fill = paintNeedles(mid, play);                     // 그 아래 = 기본 화면 FILL과 같은 셈으로 불규칙하게
  paintCorners(play);                                       // v-1.20: 양끝 위에 밝은 솔잎(앞 가지)을 더
  let baseL = 0;                                            // v-1.21: 왼쪽 위 밝은 솔잎 도트 수 (v-1.20 그대로일 때)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inLeft(x, y) && play.aux[(y * W + x) * 4]) baseL++;
  const accent = paintAccents(play);                        // v-1.21: 사용자가 그린 빨간 삼각형 +70 %·파란 삼각형 +40 % 밝은 솔잎
  const left = thinLeft(mid, play, baseL);                  //         왼쪽 위 밝은 솔잎 −30 % (어두운 솔잎으로)
  paintCarpet(mid);
  paintFloor(back);
  castShade(play, [mid, back]);
  paintGift(play);
  // 점 조명 (v-1.17: 장식·전구 줄을 다 뺐으니 깜빡이는 전구 빛도 없음): 트리 속 전구 빛이 아랫단 밑으로 새어 마루에 번진 것만 (늘 켜짐, 부드럽게)
  /** @type {{x:number,y:number,tier:number,i?:number,r?:number}[]} */ const lights = [];
  for (const f of PORT ? [0.22, 0.78] : [0.2, 0.8]) lights.push({ x: Math.round(W * f), y: SPOT.hemY - Math.round(6 * K) + H, tier: -1, i: 0.3, r: 90 });
  // 산타가 내려설 곳·상자 둘레에 퍼진 따뜻한 빛 (전구 빛이 마루에 고인 것, 심 없는 부드러운 빛)
  lights.push({ x: SPOT.landX + 40, y: SPOT.landY - 30 + H, tier: -1 });
  const layers = [back.toLayer('bback', ZB.back, [1, 1], 0, H), mid.toLayer('bmid', ZB.mid, [1, 1], 0, H), play.toLayer('bplay', 0.45, [1, 1], 0, H)];
  return { layers, bulbs: /** @type {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} */ ([]), lights, spot: SPOT, dots: fill.added, cover: fill.cover, accent, left, ms: performance.now() - t0 };
}
