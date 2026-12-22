// @ts-check
// A05 크리스마스 카드판 (card.html) — v1.5 트리에서 갈라진 한정판. 버전은 이 카드 화면(card.html·card.js·card_intro.js)을 고칠 때만 올린다(v-1.5 → v-1.6 …).
// 순서: main.js가 트리를 굽는 동안 검은 화면 → 인트로(card_intro.js가 그림): 종이 질감이 서서히 드러나고 황금색 MERRY CHRISTMAS,
// 글자 → 트리 아이콘 순서로 0.5초씩 페이드 인, 장식 점이 조명처럼 번갈아 깜빡 → 트리를 누르면(Enter·Space도) 장식 점이 다 켜지고
// 글자 → 아이콘 순서로 0.5초씩 페이드 아웃, 이어서 종이가 0.5초에 걸쳐 사라지며 기본 화면(v1.5 트리)이 돈다.
// 배경음은 트리를 누르는 순간 시작한다(누름 = 브라우저가 소리를 허락하는 입력이라 막히지 않음). 기본 화면엔 콘솔·조작 막대 없이 왼쪽 아래 음표 아이콘만.
// ?intro=0 인트로 없이 바로 기본 화면 · ?introt=<초> 인트로를 그 시각에 멈춰 보여 줌(캡처용, &enter=<초>는 누른 뒤 그 시각)
import { createPainter, TL, FADE, CARD_VERSION } from './card_intro.js';
import './main.js';

const q = new URLSearchParams(location.search);
const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('intro'));
const view = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const ctx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
const X = /** @type {any} */ (globalThis).__xmas;
X.card = { version: CARD_VERSION };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 도트 1개 = 기기 픽셀 k개(정수). 가로 화면은 높이 216도트 안팎, 세로 화면은 너비 131도트 안팎이 되게 → 글자·트리가 어느 화면에서도 같은 몫
/** @type {ReturnType<typeof createPainter> | null} */ let P = null;
/** @type {ImageData | null} */ let img = null;
let k = 1, dpr = 1;
function layout() {
  dpr = window.devicePixelRatio || 1;
  const Wd = Math.max(1, Math.round(stage.clientWidth * dpr)), Hd = Math.max(1, Math.round(stage.clientHeight * dpr));
  k = Math.max(1, Math.round(Math.min(Hd / 216, Wd / 131)));
  const lw = Math.ceil(Wd / k), lh = Math.ceil(Hd / k);
  if (!P || P.lw !== lw || P.lh !== lh) { P = createPainter(lw, lh); img = new ImageData(lw, lh); cv.width = lw; cv.height = lh; }
  // 캔버스는 stage보다 아주 조금(도트 1개 미만) 클 수 있다 → 기기 픽셀 단위로 가운데
  cv.style.width = (lw * k / dpr) + 'px'; cv.style.height = (lh * k / dpr) + 'px';
  cv.style.left = (Math.floor((Wd - lw * k) / 2) / dpr) + 'px'; cv.style.top = (Math.floor((Hd - lh * k) / 2) / dpr) + 'px';
}

// ---- 시간: t = 인트로 시작 뒤 초, enter = 누른 뒤 초(−1 = 아직) ----
const fixT = q.has('introt') ? Number(q.get('introt')) || 0 : null;
const fixEnter = q.has('enter') ? Number(q.get('enter')) || 0 : -1;
let t = reduce ? TL.ready : 0, enter = fixT !== null ? fixEnter : -1, ff = false, last = -1, drawnAt = -1, raf = 0, done = false;
const ease = (/** @type {number} */ x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

function paint() {
  if (!P || !img) return;
  const buf = new Uint32Array(img.data.buffer);
  P.draw(buf, t, { enter });
  ctx.putImageData(img, 0, 0);
  // 누른 뒤 글자·아이콘이 다 사라지면(2×FADE초) 종이도 FADE초에 걸쳐 투명해져 아래 기본 화면이 드러남
  const o = enter > 2 * FADE ? 1 - ease((enter - 2 * FADE) / (TL.enter - 2 * FADE)) : 1;
  cv.style.opacity = o < 1 ? o.toFixed(3) : '';
}

function frame(/** @type {number} */ now) {
  raf = 0;
  if (done) return;
  const dt = last < 0 ? 0 : Math.min(0.1, (now - last) / 1000); last = now;
  if (fixT === null) {
    t += dt * (ff && t < TL.ready ? 5 : 1);           // 다 드러나기 전에 누르면 5배로 빨리 감기
    if (enter >= 0) enter += dt;
  }
  if (enter >= TL.enter) { finish(); return; }
  if (now - drawnAt >= 1000 / 30 - 2 || enter >= 0) { drawnAt = now; paint(); }   // 인트로는 초당 30장이면 충분 (누른 뒤엔 매 프레임)
  if (fixT === null) raf = requestAnimationFrame(frame);
}

/** 트리를 눌렀을 때: 배경음과 기본 화면을 같이 시작하고, 인트로는 글자 → 아이콘 → 종이 순서로 사라진다 */
function open() {
  if (enter >= 0 || done) return;
  if (t < TL.ready) { ff = true; return; }               // 아직 드러나는 중: 끝까지 빨리 감기만
  enter = 0;
  document.body.classList.remove('intro');              // 아래 기본 화면을 보이게 (인트로가 위를 덮고 있음)
  X.ui.setPlaying(true);                                 // 배경음 재생(누른 입력 안에서 불러야 막히지 않음) + 그림 시계 풀기
  X.app.start();
  cv.style.cursor = '';
}
function finish() {
  done = true;
  if (raf) cancelAnimationFrame(raf);
  cv.remove();
  removeEventListener('keydown', onKey, true);
  document.body.classList.remove('intro');
  document.body.classList.add('opened');
  view.focus({ preventScroll: true });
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
/** Enter·Space = 트리 누르기 (인트로 동안은 기본 화면의 Space 정지·화살표 이동을 막음, M·F는 그대로) @param {KeyboardEvent} ev */
function onKey(ev) {
  if (done || enter >= 0) return;
  if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'NumpadEnter') { ev.preventDefault(); ev.stopImmediatePropagation(); if (t < TL.ready) ff = true; else open(); }
  else if (ev.code.startsWith('Arrow')) ev.stopImmediatePropagation();
}
addEventListener('keydown', onKey, true);
new ResizeObserver(() => { if (done) return; layout(); paint(); }).observe(stage);

if (q.get('intro') === '0') { t = TL.ready; open(); enter = TL.enter; finish(); }
else {
  if (fixT !== null) t = fixT;
  layout(); paint();                                     // 첫 장을 바로 그려 기본 화면이 비치는 틈이 없게
  if (fixT === null) raf = requestAnimationFrame(frame);
  cv.focus({ preventScroll: true });
}
X.card.state = () => ({ t, enter, ff, done, k, lw: P ? P.lw : 0, lh: P ? P.lh : 0, tree: P ? P.treeBox : null });   // 시험용
