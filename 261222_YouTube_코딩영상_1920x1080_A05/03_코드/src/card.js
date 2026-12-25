// @ts-check
// A05 크리스마스 카드판 (card.html) — v1.5 트리에서 갈라진 한정판. 버전은 이 카드 화면(card.html·card.js·card_intro.js, 카드에서 보이는 그림)을 고칠 때만 올린다(v-1.5 → v-1.6 …).
// v-1.7: 휴대폰 세로(그림 칸이 세로)면 기본 화면은 세로로 다시 짠 트리 그림(period.js PORT, tree.js *_PORT). 열어 둔 채 돌려 방향이 바뀌면 다시 연다(아래)
// v-1.8: 인트로 바탕이 종이 → 눈 내리는 밤하늘, 글씨가 금박 손글씨, 트리 아이콘이 더 작게(48줄). 순서·때는 그대로
// v-1.9: 순서가 글씨 → 트리. 트리를 누르면 트리 안으로 들어간 뒤(확대) 솔잎 사이가 벌어지며 기본 화면. 인트로 캔버스는 그 동안 칸마다 투명해짐(알파)
// v-1.10: 트리 아이콘 초록을 기본 화면 솔잎 색으로(card_intro.js GREEN). 흐름은 그대로
// v-1.11: 엔진이 열 때 그려 둔 기본 화면 한 장을 읽어(grabBase) 인트로에 줌 → 트리 아이콘 솔잎 칸 = 기본 화면의 같은 자리 솔잎 색, 들어갈 때 그 칸이 커지며 잘게 갈라져 기본 화면이 됨
// v-1.12: 기본 화면이 되면 작은 도트 산타가 오른쪽 아래에서 걸어 나와 말풍선 "볼 오너먼트를 튕겨보세요"를 2초 띄우고 다시 걸어 들어감(card_santa.js).
//         볼을 끌었다 놓아 튕기면 그 볼 뒤에서 장식들의 작은 판(볼·눈송이·솔방울·캔디케인)과 금빛 불꽃이 폭죽처럼 사방으로 흩어짐(card_burst.js). 둘 다 카드판에만
// v-1.13: 인트로에서도 트리가 다 나온 뒤 같은 산타가 쌓인 눈 위로 걸어 나와 "트리를 눌러 들어가세요."를 2초 띄우고 다시 걸어 들어감.
//         인트로 동안 엔진은 멈춰 있어서, 기본 화면 그림 칸과 같은 자리·크기의 캔버스(#guide, 도트 = 기본 화면 도트)에 직접 그림. 트리를 누르면 0.3초에 사라짐
//         말풍선이 뜰 때 산타와 말풍선이 1초 동안 두 번 뛰어오른 뒤 2초 동안 말풍선 (인트로·기본 화면 둘 다, card_santa.js)
// 순서(v-1.11): main.js가 트리를 굽는 동안 검은 화면 → 인트로(card_intro.js가 그림): 눈 내리는 밤하늘이 서서히 밝아지고 금박 손글씨 Merry Christmas가
// 0.5초 페이드 인, 잠시 머물다 0.5초 페이드 아웃 → 트리 아이콘이 0.5초 페이드 인, 장식 점이 조명처럼 번갈아 깜빡 → 트리를 누르면(Enter·Space도)
// 장식 점이 다 켜지고 트리 몸통으로 1.3초 들어감(솔잎 칸이 커지며 잘게 갈라져 끝엔 화면 = 기본 화면) → 0.5초에 걸쳐 인트로가 투명해지며 기본 화면(v1.5 트리, 볼 오너먼트)이 돈다.
// 배경음은 트리를 누르는 순간 시작한다(누름 = 브라우저가 소리를 허락하는 입력이라 막히지 않음). 기본 화면엔 콘솔·조작 막대 없이 왼쪽 아래에
// 화살표(인트로로 돌아가기, Esc)와 음표(배경음)만. 돌아가면 그림·배경음이 멈추고, 밤하늘이 덮인 뒤 글씨부터 다시(트리를 누르면 이어서 재생).
// ?intro=0 인트로 없이 바로 기본 화면 · ?introt=<초> 인트로를 그 시각에 멈춰 보여 줌(캡처용, &enter=<초>는 누른 뒤 그 시각)
// (인트로 산타는 ?introt=<초>로: 트리가 다 나온 뒤 TL.guide = 5.7초에 걸어 나오기 시작, 말풍선 약 7.8~10.8초 = 점프 1초 + 2초)
// ?santat=<초> 산타를 나온 뒤 그 시각에 멈춤 · ?burstt=<초>&ball=<0~3> 그 볼을 터뜨리고 터진 뒤 그 시각에 멈춤 (캡처용, intro=0과 같이)
// v-1.14: 가운데 볼(샴페인)을 튕기면 그 볼 왼쪽 아래 솔잎 사이에서 산타가 올라와 "hi" → 가운데 아래로 뛰어내리고 화면이 따라 내려가 '아래 장면'
//         (위에서 내려다본 트리 아랫단·스커트·마루·선물 상자 하나, card_hi.js·card_below.js). 아래 장면을 누르면(↑·Enter) 다시 트리로 올라감.
//         ?hit=<초> 가운데 볼을 튕긴 뒤 그 시각에 멈춤 (캡처용, intro=0과 같이: 0.8 올라옴 · 2.3 "hi" · 5.1 뛰어내리는 중 · 8 아래 장면)
// v-1.15: 산타가 가운데 볼 바로 위(볼 걸이가 달린 가지 솔잎)에서 나옴, 볼이 출렁이면 같이 출렁임(createHi swing). 아래 장면은 사용자가 준 사진 구도로
//         (빨강·금·은 볼·솔방울·리본·금 구슬 줄로 꾸민 트리 아랫단, 헤링본 마루, 크림색 금 눈송이 상자 + 빨간 새틴 리본)
// v-1.16: 아래 장면 솔잎을 위에서 본 깃털 가지 4층으로 겹쳐 입체로, 장식은 기본 화면에 있는 것만(금·구리·샴페인·주황 볼, 솔방울, 캔디케인,
//         눈송이, 전구 줄). 엔진 그림자 지도가 아래 장면에서 위 화면 맨 아래 줄을 늘여 읽던 것(세로 줄무늬)을 고침(engine/gfx/passes/sun.js belowMap)
// v-1.17: 아래 장면 맨 위 옆으로 누운 솔잎을 걷어 내고 솔잎 층 5개를 위부터 90°(곧장 드리움)·70°·40°·20°·0°(옆으로 펼침)로 쌓음, 층마다 명도 번갈아.
//         장식·전구 줄·트리 받침 천은 모두 뺌(솔잎·마루·선물 상자만), 상자 리본(띠 광택·네모 매듭·꼬인 꼬리·리본 그늘)을 다듬음
// v-1.18: 층 5개를 걷어 냄. 맨 위 = 기본 화면 솔잎(가지·주황 볼)을 자르지 않고 그대로 이어 그림(내려가는 동안 경계 안 보임),
//         그 아래 = 기본 화면처럼 가장 빈 곳에 가지를 하나씩 불규칙하게(아래로 갈수록 바깥으로 펼침). 선물 상자를 32비트풍으로 세밀하게(card_below.js)
// v-1.19: 아래 장면에서 밝은 솔잎 끝은 화면 높이 30 %, 어두운 솔잎 끝은 40 %까지만(휴대폰 세로·데스크톱 가로 모두, 가지 모양 그대로, 아랫단·상자도 그만큼 올라감)
// v-1.20: 아래 장면에서 밝은 솔잎이 양끝 위로 갈수록 많아지게(card_below.js FRONT·CORNER)
// v-1.21: 아래 장면 밝은 솔잎을 사용자가 휴대폰 화면에 그린 칸대로: 오른쪽 위 삼각형 +70 %·가운데 위 삼각형 +40 % 더, 왼쪽 위 −30 %(card_below.js ACCENT)
// v-1.22: 가운데 위(파란) 삼각형 밝은 솔잎을 그 칸의 50 %까지(ACCENT.blue.min)
// v-1.23: 산타가 가운데 볼이 달린 가지 뒤에서 위로 솟아오름(card_hi.js hostRim), 아래 장면에 내려서면 두 번 점프 + 말풍선 "상자를 눌러줘" 2초.
//         상자는 리본 대신 홀리, 누르면 위가 터지며 장식·포장지·불꽃과 종이 카드가 나오고 카드가 앞에 10초 떠서 검은 펜글씨 응원 메시지(200개 중 무작위)
//         (card_gift.js · card_pen.js · card_msgs.js). ?box=<초>&msg=<번호> 상자를 연 뒤 그 시각에 멈춤 (캡처용, intro=0과 같이: 0.3 터짐 · 0.6 카드 솟음 · 5 카드)
import { createPainter, TL, FADE, CARD_VERSION } from './card_intro.js';
import { PORT, wantPort, W, H } from './period.js';
import { createSanta, SAY_TREE } from './card_santa.js';
import { createBurst, BURST } from './card_burst.js';
import { createHi, HI_T } from './card_hi.js';
import { createGift } from './card_gift.js';
import './main.js';

const q = new URLSearchParams(location.search);
const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('intro'));
const view = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const ctx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
const X = /** @type {any} */ (globalThis).__xmas;
X.card = { version: CARD_VERSION };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 기본 화면에 카드판만 더 그리는 것 (v-1.12): 산타 안내 · 볼 튕기면 장식 폭죽
const santa = createSanta({ app: X.app, view, reduce });
const burst = createBurst({ swing: X.swing, reduce });
X.swing.onFlick(burst.onFlick);
// v-1.14: 가운데 볼을 (폭죽이 터질 만큼) 튕기면 산타 "hi" → 아래 장면으로. 기본 화면 안내 산타가 걷고 있으면 들여보냄
const hi = createHi({ app: X.app, view, reduce, ctl: X.ctl, addLayers: X.addLayers, swing: X.swing, baked: X.baked });
X.swing.onFlick((/** @type {{ i: number, D: number }} */ f) => { if (done && f.i === 2 && f.D >= BURST.pull && hi.trigger(performance.now())) santa.stop(); });
// v-1.23: 아래 장면 선물 상자를 누르면 위가 터지며 장식·종이 카드(무작위 응원 메시지)가 나옴. 카드가 앞에 떠 있는 10초 동안 누름·키는 막음
// v-1.24: 응원 카드 위아래 여백을 늘리고 응원글 아래에 서명 "From. 벌그래한 산타로부터"(card_gift.js CARD_PAD, card_msgs.js SIGN)
// v-1.25(최종안): 기본 화면이 열리고 1분 뒤 사용자가 준 사진이 1초 나온 뒤 인트로(첫 화면)로 돌아감(아래 "마지막 사진"). 제목 "크리스마스 카드"
// v-1.26: 아래 장면 헤링본 마루 널을 크게(card_below.js HB, 사용자 "헤링본 바닥이 너무 촘촘한거 같아. 좀 크게 해서 비율 조정해줘.")
const gift = createGift({ app: X.app, view, reduce, hi });
hi.setGift(gift);
X.extras.push(santa, burst, hi, gift);
X.card.santa = santa; X.card.burst = burst; X.card.hi = hi; X.card.gift = gift;
// 아래 장면에 있는 동안: 상자를 누르면 열고, 다른 곳을 누르면 위로 (볼 끌기는 막음, 아래 왼쪽 아이콘은 그대로)
for (const type of ['pointerdown', 'pointermove']) stage.addEventListener(type, (ev) => {
  if (!hi.down() || /** @type {HTMLElement} */ (ev.target).closest?.('#dock')) return;
  ev.stopPropagation();
  const now = performance.now();
  if (type === 'pointerdown') {
    ev.preventDefault();
    view.style.cursor = '';                                // 다음 움직임부터는 orn.js가 볼 위 손 모양을 다시 정함
    if (gift.busy(now)) return;                            // 상자가 열려 있는 동안(카드 10초 포함)은 막음
    if (hi.landed() && gift.hit(/** @type {PointerEvent} */ (ev))) gift.open(now);
    else hi.up(now);
  } else view.style.cursor = !gift.busy(now) && hi.landed() ? 'pointer' : '';   // 누를 수 있는 때만 손 모양 (상자 = 열기, 다른 곳 = 위로)
}, true);

// ---- 인트로 산타 (v-1.13): 기본 화면 그림 칸과 같은 자리·크기의 2D 캔버스. 몸은 칸 색 그대로(빛 계산 없음), 발밑에 옅은 그림자 ----
const gcv = /** @type {HTMLCanvasElement} */ (document.getElementById('guide'));
const gctx = /** @type {CanvasRenderingContext2D} */ (gcv.getContext('2d'));
gcv.width = W; gcv.height = H;
const hex = (/** @type {number} */ c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
/** 엔진의 r.batch·ui 대신 쓰는 2D 붓 (같은 부름꼴: rect(x, y, w, h, 색, 알파) · bitmap(비트, w, h, x, y, 색)) */
const G2 = {
  style() { /* 엔진 재질 없음 */ },
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} c @param {number} [a] */
  rect(x, y, w, h, c, a = 1) { gctx.globalAlpha = a; gctx.fillStyle = hex(c); gctx.fillRect(x, y, w, h); gctx.globalAlpha = 1; },
  /** @param {Uint8Array} bits @param {number} w @param {number} h @param {number} x @param {number} y @param {number} c */
  bitmap(bits, w, h, x, y, c) {
    gctx.fillStyle = hex(c);
    for (let j = 0; j < h; j++) for (let i = 0; i < w;) {
      if (!bits[j * w + i]) { i++; continue; }
      let n = 1; while (i + n < w && bits[j * w + i + n]) n++;
      gctx.fillRect(x + i, y + j, n, 1); i += n;
    }
  },
};
/** 기본 화면 그림 칸의 자리 (기기 픽셀, stage 왼쪽 위 기준): 엔진이 돌 때 덮는 자리와 같은 셈 — view 캔버스 크기로 main.js fitCover(정수 배 맞춤)
 * + present.js 가운데 놓기를 한 뒤 기기 픽셀로 바꿈. 인트로 동안은 엔진이 멈춰 renderer.layout이 실제 자리와 다를 수 있어 직접 셈 */
function frameRect() {
  const vw = view.width || Wd, vh = view.height || Hd, fx = Wd / vw, fy = Hd / vh;
  const s = Math.max(vw / W, vh / H), r = Math.ceil(s), sc = (r - s) / r <= 0.1 ? r : s;
  return { x: Math.floor((vw - Math.round(W * sc)) / 2) * fx, y: Math.floor((vh - Math.round(H * sc)) / 2) * fy, scale: sc * fx, cw: Wd, ch: Hd };
}
const guide = createSanta({
  app: X.app, view, reduce, say: SAY_TREE, frame: frameRect,
  // 발 = 그 x(기본 화면 도트)에서 인트로 쌓인 눈 윗면 줄의 아래 끝 (윗면 흰 줄에 발바닥이 살짝 묻힘)
  ground: (x) => {
    if (!P) return null;
    const L = frameRect(), ix = (L.x + (x + 0.5) * L.scale - cvx) / k;
    return Math.floor((cvy + (P.ground(ix) + 1) * k - L.y) / L.scale) - 1;
  },
  shadow: { c: 0x1a2340, a: 0.3 },
});
X.card.guide = guide;
let guideOn = false;
/** 인트로 산타를 지금 t로 그림 (누른 뒤 0.3초에 걸쳐 사라짐) */
function paintGuide() {
  const fadeA = enter >= 0 ? 1 - ease(enter / 0.3) : 1;
  const s = t - TL.guide;
  if (!guideOn && (s < 0 || fadeA <= 0)) return;            // 아직 안 나옴: 지울 것도 없음
  gctx.clearRect(0, 0, W, H);
  const on = !done && fadeA > 0 && guide.paintAt(s, G2, G2);
  if (on) {                                               // 캔버스를 기본 화면 그림 칸에 겹침 (stage 밖은 잘림)
    const L = frameRect();
    gcv.style.left = (L.x / dpr) + 'px'; gcv.style.top = (L.y / dpr) + 'px';
    gcv.style.width = (W * L.scale / dpr) + 'px'; gcv.style.height = (H * L.scale / dpr) + 'px';
  }
  gcv.style.display = on ? 'block' : 'none';               // (CSS 기본이 none)
  gcv.style.opacity = on && fadeA < 1 ? fadeA.toFixed(3) : '';
  guideOn = on;
}

// 도트 1개 = 기기 픽셀 k개(정수). 가로 화면은 높이 216도트 안팎, 세로 화면은 너비 131도트 안팎이 되게 → 글자·트리가 어느 화면에서도 같은 몫
/** @type {ReturnType<typeof createPainter> | null} */ let P = null;
/** @type {ImageData | null} */ let img = null;
let k = 1, dpr = 1, Wd = 1, Hd = 1, cvx = 0, cvy = 0;
function layout() {
  dpr = window.devicePixelRatio || 1;
  Wd = Math.max(1, Math.round(stage.clientWidth * dpr)); Hd = Math.max(1, Math.round(stage.clientHeight * dpr));
  k = Math.max(1, Math.round(Math.min(Hd / 216, Wd / 131)));
  const lw = Math.ceil(Wd / k), lh = Math.ceil(Hd / k);
  const fresh = !P || P.lw !== lw || P.lh !== lh;
  if (fresh) { P = createPainter(lw, lh); img = new ImageData(lw, lh); cv.width = lw; cv.height = lh; }
  // 캔버스는 stage보다 아주 조금(도트 1개 미만) 클 수 있다 → 기기 픽셀 단위로 가운데
  cvx = Math.floor((Wd - lw * k) / 2); cvy = Math.floor((Hd - lh * k) / 2);
  cv.style.width = (lw * k / dpr) + 'px'; cv.style.height = (lh * k / dpr) + 'px';
  cv.style.left = (cvx / dpr) + 'px'; cv.style.top = (cvy / dpr) + 'px';
  if (fresh) giveBase();
}

// ---- 기본 화면 한 장 (v-1.11): 인트로 동안 엔진은 멈춰 있지만 열 때 한 장을 그려 둔다(main.js) → 그 장을 읽어 인트로에 줌 ----
/** @type {{ width: number, height: number, data: Uint8Array } | null} */ let snap = null;
/** 엔진이 그린 첫 장을 읽음 (아직 안 그렸으면 다 검정 → 다음에 다시) */
function grabBase() {
  if (snap) return true;
  const c = X.app.renderer.capture();
  let lit = 0;
  for (let i = 0; i < c.data.length; i += 4 * 61) lit |= c.data[i] | c.data[i + 1] | c.data[i + 2];
  if (!lit) return false;
  snap = c; giveBase();
  setTimeout(() => hi.prepare(), 80);                    // 아래 장면(v-1.14)은 첫 장을 읽은 뒤 굽고 붙임 (약 0.3초, 인트로 밤하늘이 밝아지는 동안)
  return true;
}
/** 인트로 그림에 기본 화면과 그 자리를 줌: 기본 화면은 엔진이 캔버스(= stage)를 덮게 sb배(main.js fitCover와 같은 셈)로 키워 가운데에 놓음(engine present.js) */
function giveBase() {
  if (!P || !snap) return;
  const vw = view.width || Wd, vh = view.height || Hd;
  const s = Math.max(vw / snap.width, vh / snap.height), r = Math.ceil(s), sb = (r - s) / r <= 0.1 ? r : s;
  const bx = Math.floor((vw - Math.round(snap.width * sb)) / 2), by = Math.floor((vh - Math.round(snap.height * sb)) / 2);
  P.setBase(snap, { k, sb, ox: cvx * (vw / Wd) - bx, oy: cvy * (vh / Hd) - by });
  drawnAt = -1;                                           // 다음 장에 바로 새 색으로
}

// ---- 시간: t = 인트로 시작 뒤 초, enter = 누른 뒤 초(−1 = 아직) ----
const fixT = q.has('introt') ? Number(q.get('introt')) || 0 : null;
const fixEnter = q.has('enter') ? Number(q.get('enter')) || 0 : -1;
// 움직임 줄이기(reduce): 밤하늘이 다 밝고 글씨가 다 보인 데서 시작, 누르면 확대 없이 점점이 사라짐
const T0 = reduce ? TL.text + FADE : 0;
let t = T0, enter = fixT !== null ? fixEnter : -1, ff = false, last = -1, drawnAt = -1, raf = 0, done = false;
// 기본 화면에서 돌아왔을 때: full = 밤하늘은 처음부터 다 밝음, backT0 = 돌아온 시각(t, 그때부터 FADE초 동안 인트로가 기본 화면을 덮음), covered = 다 덮어 그림을 멈췄는지
let full = false, backT0 = -1, covered = true;
const ease = (/** @type {number} */ x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

function paint() {
  if (!P || !img) return;
  const buf = new Uint32Array(img.data.buffer);
  P.draw(buf, t, { enter, full, reduce });               // 누른 뒤 솔잎 사이가 벌어지는 곳은 투명 → 아래 기본 화면이 보임
  ctx.putImageData(img, 0, 0);
  paintGuide();
  // 돌아올 때는 인트로가 FADE초에 걸쳐 기본 화면을 덮음
  const o = backT0 >= 0 ? ease((t - backT0) / FADE) : 1;
  cv.style.opacity = o < 1 ? o.toFixed(3) : '';
}

function frame(/** @type {number} */ now) {
  raf = 0;
  if (done) return;
  if (!snap) grabBase();
  const dt = last < 0 ? 0 : Math.min(0.1, (now - last) / 1000); last = now;
  if (fixT === null) {
    t += dt * (ff && t < TL.ready ? 5 : 1);           // 다 드러나기 전에 누르면 5배로 빨리 감기
    if (enter >= 0) enter += dt;
  }
  if (enter >= TL.enter) { finish(); return; }
  if (enter < 0 && !covered && backT0 >= 0 && t >= backT0 + FADE) {   // 돌아와서 인트로가 다 덮음: 아래 그림을 숨기고 엔진을 멈춤(휴대폰 부담)
    covered = true; document.body.classList.add('intro'); X.app.stop();
  }
  const fading = enter >= 0 || (backT0 >= 0 && t < backT0 + FADE);
  if (now - drawnAt >= 1000 / 30 - 2 || fading) { drawnAt = now; paint(); }   // 인트로는 초당 30장이면 충분 (사라지고 덮는 동안엔 매 프레임)
  if (fixT === null) raf = requestAnimationFrame(frame);
}

/** 트리를 눌렀을 때: 배경음과 기본 화면을 같이 시작하고(인트로 아래에서 돌기 시작), 인트로는 트리 안으로 들어간 뒤 솔잎 사이로 열린다 */
function open() {
  if (enter >= 0 || done) return;
  if (t < TL.ready) { ff = true; return; }               // 아직 드러나는 중: 끝까지 빨리 감기만
  enter = 0; backT0 = -1; covered = false;
  document.body.classList.remove('intro');              // 아래 기본 화면을 보이게 (인트로가 위를 덮고 있음)
  X.ui.setPlaying(true);                                 // 배경음 재생(누른 입력 안에서 불러야 막히지 않음) + 그림 시계 풀기
  X.app.start();
  cv.style.cursor = '';
}
function finish() {
  done = true;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  cv.style.display = 'none';                             // 지우지 않고 숨김 (화살표로 돌아올 때 다시 씀)
  gcv.style.display = 'none'; guideOn = false;
  document.body.classList.remove('intro');
  document.body.classList.add('opened');
  view.focus({ preventScroll: true });
  santa.start(performance.now() + 300);                  // 기본 화면이 되고 0.3초 뒤 산타가 걸어 나옴
  armEnd();                                              // v-1.25: 1분 뒤 마지막 사진 → 인트로
}
/** 화살표(또는 Esc): 인트로로 돌아가기. 그림·배경음을 멈추고, 다 밝은 밤하늘이 FADE초에 걸쳐 덮은 뒤 글씨부터 다시
 * @param {boolean} [instant] true = 덮는 페이드 없이 바로 덮음 (마지막 사진 뒤에서 돌아갈 때, v-1.25) */
function back(instant = false) {
  if (!done) return;
  clearTimeout(endTimer); endTimer = 0;
  done = false; enter = -1; ff = false; full = true; covered = false; last = -1;
  t = reduce ? T0 : TL.text - FADE;
  backT0 = instant ? t - FADE : t;
  document.body.classList.remove('opened');               // 화살표·음표 숨김
  santa.stop(); burst.clear(); gift.reset(); hi.reset(); view.style.cursor = '';
  X.ui.setPlaying(false);                                 // 그림 시계·배경음 멈춤 (트리를 다시 누르면 그 자리에서 이어서)
  cv.style.display = ''; cv.style.cursor = '';
  layout(); paint();
  cv.focus({ preventScroll: true });
  if (!raf) raf = requestAnimationFrame(frame);
}

// ---- 마지막 사진 (v-1.25, 사용자: "카드로 1분이 지나면 첨부된 사진이 1초 나오고 첫화면으로 전환 시켜줘") ----
// 기본 화면이 열린 뒤(finish) END.after초가 지나면 사진이 END.fadeIn초에 걸쳐 그림 칸을 덮고 END.hold초 보인 뒤, 그 뒤에서 인트로가
// 글씨부터 다시 시작되고(덮는 페이드 없이) 사진이 END.fadeOut초에 걸쳐 걷힘. 그때 상자 카드가 떠 있으면(강제 10초) 그게 끝난 뒤.
// 사진 파일을 못 읽으면 사진 없이 바로 인트로로. 화살표·Esc로 먼저 돌아가면 취소, 다시 열면 처음부터 1분.
// ?endt=<초> = 기다리는 시간 바꾸기(시험·캡처). 움직임 줄이기면 페이드 없이
const END = { after: 60, fadeIn: 0.25, hold: 1, fadeOut: 0.45 };
const endEl = /** @type {HTMLElement} */ (document.getElementById('endPhoto'));
const endImg = /** @type {HTMLImageElement} */ (document.getElementById('endImg'));
const endAfter = q.has('endt') ? Math.max(0.5, Number(q.get('endt')) || END.after) : END.after;
let endTimer = 0, endDue = 0, ending = false;
function armEnd() { clearTimeout(endTimer); endDue = performance.now() + endAfter * 1000; endTimer = setTimeout(tryEnd, endAfter * 1000); }
function tryEnd() {
  endTimer = 0;
  if (!done || ending) return;
  if (gift.busy(performance.now())) { endTimer = setTimeout(tryEnd, 250); return; }   // 응원 카드 10초는 끝까지
  if (!(endImg.complete && endImg.naturalWidth > 0)) { back(true); return; }        // 사진을 못 읽음: 바로 인트로
  ending = true;
  endEl.classList.remove('out'); endEl.style.display = 'block';
  void endEl.offsetWidth;                                // 다음 줄의 투명도 바뀜이 페이드로 보이게
  endEl.classList.add('on');
  setTimeout(() => {
    back(true);                                          // 사진 뒤에서 인트로가 다 덮은 채로 다시 시작
    endEl.classList.remove('on'); endEl.classList.add('out');
    setTimeout(() => { endEl.style.display = 'none'; endEl.classList.remove('out'); ending = false; }, reduce ? 0 : END.fadeOut * 1000 + 60);
  }, ((reduce ? 0 : END.fadeIn) + END.hold) * 1000);
}

// ---- 입력: 트리 위를 누르면 열림 (다 드러나기 전엔 어디를 눌러도 빨리 감기) ----
/** @param {MouseEvent} ev */
const onTree = (ev) => {
  if (!P) return false;
  const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * P.lw, y = (ev.clientY - r.top) / r.height * P.lh, b = P.treeBox;
  return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
};
cv.addEventListener('click', (ev) => { if (t < TL.ready || onTree(ev)) open(); });
cv.addEventListener('pointermove', (ev) => { if (enter < 0) cv.style.cursor = t >= TL.ready && onTree(ev) ? 'pointer' : ''; });
/** Enter·Space = 트리 누르기 (인트로 동안은 기본 화면의 Space 정지·화살표 이동을 막음, M·F는 그대로). 기본 화면에선 Esc = 인트로로 @param {KeyboardEvent} ev */
function onKey(ev) {
  if (ending) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }   // v-1.25: 마지막 사진 동안은 키를 막음
  if (done) {
    if (ev.code === 'Escape') back();
    else if (hi.down() && (ev.code === 'ArrowUp' || ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'NumpadEnter')) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const now = performance.now();
      if (gift.busy(now)) return;                                                    // v-1.23: 상자가 열려 있는 동안은 막음
      if (ev.code !== 'ArrowUp' && hi.landed()) gift.open(now);                      //         Enter·Space = 상자 열기, ↑ = 위로
      else hi.up(now);
    }
    return;
  }
  if (enter >= 0) return;
  if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'NumpadEnter') { ev.preventDefault(); ev.stopImmediatePropagation(); if (t < TL.ready) ff = true; else open(); }
  else if (ev.code.startsWith('Arrow')) ev.stopImmediatePropagation();
}
addEventListener('keydown', onKey, true);
/** @type {HTMLElement} */ (document.getElementById('back')).addEventListener('click', () => back());
// 화면을 돌려 그림 칸 방향(가로·세로)이 바뀌면 그 방향 그림으로 다시 연다(그림은 열 때 한 번 굽기 때문). 기본 화면이었으면 인트로 없이 바로
// (배경음은 한 번 눌러야 다시 나옴), 인트로 중이었으면 인트로부터. 사파리 주소창처럼 조금 바뀌는 것은 방향이 그대로라 다시 열지 않음
const SKIP = 'xmas-card-skip-intro';
let turnTimer = 0;
new ResizeObserver(() => {
  if (!done) { layout(); paint(); }
  clearTimeout(turnTimer);
  turnTimer = setTimeout(() => {
    if (fixT !== null || wantPort() === PORT) return;
    try { if (done) sessionStorage.setItem(SKIP, '1'); } catch { /* 저장소를 못 쓰는 곳이면 인트로부터 */ }
    location.reload();
  }, 500);
}).observe(stage);
let skip = q.get('intro') === '0';
try { if (sessionStorage.getItem(SKIP)) { skip = true; sessionStorage.removeItem(SKIP); } } catch { /* 위와 같음 */ }

if (skip) {
  t = TL.ready; open(); enter = TL.enter; finish();
  if (q.has('santat')) santa.fix(Number(q.get('santat')) || 0);
  if (q.has('burstt')) { burst.pop(Math.max(0, Math.min(3, Number(q.get('ball')) || 0))); burst.fix(Number(q.get('burstt')) || 0); }
  if (!q.has('hit')) setTimeout(() => hi.prepare(), 600);   // 인트로 없이 열었을 때 아래 장면은 산타가 걸어 나오는 동안 굽기
  if (q.has('hit') && !q.has('box')) { const s = Number(q.get('hit')) || 0; santa.stop(); hi.fix(s); if (s < 3) { burst.pop(2); burst.fix(s); } }
  if (q.has('box')) { santa.stop(); hi.fix(q.has('hit') ? Number(q.get('hit')) || 0 : HI_T.idle + 5); gift.fix(Number(q.get('box')) || 0, q.has('msg') ? Number(q.get('msg')) : undefined); }   // v-1.23 캡처용
}
else {
  if (fixT !== null) t = fixT;
  layout(); paint();                                     // 첫 장을 바로 그려 기본 화면이 비치는 틈이 없게
  if (fixT === null) raf = requestAnimationFrame(frame);
  else { const wait = () => { if (grabBase()) paint(); else requestAnimationFrame(wait); }; requestAnimationFrame(wait); }   // 멈춘 장면(?introt)도 기본 화면을 읽으면 다시 그림
  cv.focus({ preventScroll: true });
}
X.card.state = () => ({ t, enter, ff, done, full, covered, k, lw: P ? P.lw : 0, lh: P ? P.lh : 0, tree: P ? P.treeBox : null, base: !!snap, zEnd: P ? P.zEnd : 0, santa: santa.state(), burst: burst.state(), guide: guide.state(), hi: hi.state(), end: { after: endAfter, armed: !!endTimer, left: endTimer ? +((endDue - performance.now()) / 1000).toFixed(2) : -1, ending, photo: endImg.naturalWidth > 0 } });   // 시험용
