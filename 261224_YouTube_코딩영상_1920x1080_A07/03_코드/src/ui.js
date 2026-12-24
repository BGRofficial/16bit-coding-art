// @ts-check
// 조작 막대·콘솔 (A04–A06 ui.js와 같은 모양). 그림이 바뀔 때마다 그 프레임을 만든 식과 값을 보여 준다.
// 그림 쪽(엔진·장면)은 이 파일을 몰라도 돈다. ?ui=0 이면 막대와 콘솔이 숨고 그림만 남는다 (녹화·캡처는 원래부터 그림만 찍는다).
// 배경음은 아직 없다(사용자가 곡을 보내면 A05처럼 붙인다).
import { T, FRAMES, W, H, PATH, SPIN, bhAt } from './period.js';
import { D, BC, R_IN, R_OUT, F, SHADOW_PX } from './lens.js';
import { DISK, ACCENT } from './palette.js';
import { DOPPLER } from './disk.js';
import { VIEW0, DEG } from './view.js';

const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
const mmss = (/** @type {number} */ s) => pad2(Math.floor(s / 60)) + ':' + pad2(Math.floor(s) % 60);
const f3 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(3);
const hex = (/** @type {number} */ c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
const deg = (/** @type {number} */ r) => { let d = r / DEG; d = ((d + 180) % 360 + 360) % 360 - 180; return (d < 0 ? '' : '+') + d.toFixed(0) + '°'; };
const esc = (/** @type {any} */ x) => String(x).replace(/[&<>"']/g, (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/**
 * @param {{ app: any, ctl: { sec: number, speed: number, hold: boolean }, view: { az: number, el: number, roll: number }, orbit: any,
 *           R: any, lens: any, sky: any, colors: number, bakeMs: number, stat: any, resetView: () => void }} o
 */
export function createUI({ app, ctl, view, orbit, R, lens, sky, colors, bakeMs, stat, resetView }) {
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const playBtn = $('play'), clock = $('clock'), scrub = /** @type {HTMLInputElement} */ ($('scrub')), con = $('con'), resetBtn = $('reset');
  const TOTAL = mmss(T);

  // ---- 조작 막대 ----
  const paused = () => !!app.loop.paused;
  /** @param {boolean} play */
  function setPlaying(play) {
    if (play && paused()) { app.releaseTime(); app.loop.pause(false); }   // ?t= 로 멈춰 있었어도 그 자리에서 이어서
    else if (!play && !paused()) app.loop.pause(true);
    playBtn.textContent = play ? '❚❚' : '▶';
  }
  const seekSec = (/** @type {number} */ s) => { ctl.sec = ((s % T) + T) % T; app.loop.step(0); };
  playBtn.onclick = () => setPlaying(paused());
  if (resetBtn) resetBtn.onclick = () => resetView();
  document.querySelectorAll('[data-s]').forEach((b) => {
    /** @type {HTMLElement} */ (b).onclick = () => {
      ctl.speed = parseFloat(/** @type {HTMLElement} */ (b).dataset.s || '1');
      document.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
    };
  });
  scrub.addEventListener('input', () => { ctl.hold = true; ctl.sec = Number(scrub.value) / 1000 * T; app.loop.step(0); });
  scrub.addEventListener('change', () => { ctl.hold = false; });
  addEventListener('keydown', (ev) => {
    if (ev.target === scrub && ev.code.startsWith('Arrow')) return;
    if (ev.code === 'Space') { ev.preventDefault(); setPlaying(paused()); }
    else if (ev.code === 'ArrowRight') seekSec(ctl.sec + 1);
    else if (ev.code === 'ArrowLeft') seekSec(ctl.sec - 1);
    else if (ev.key === 'r' || ev.key === 'R') resetView();
    else if (ev.key === 'f' || ev.key === 'F') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    }
  });

  const where = (/** @type {number} */ x, /** @type {number} */ y) => (x < -60 || x > W + 60 || y < -60 || y > H + 60 ? '화면 밖' : x >= 0 && x < W && y >= 0 && y < H ? '화면 안' : '걸침');
  const thetaEpx = lens.thetaE * F;

  // ---- 콘솔: [이름, 식, 값 계산, 주석]. 값은 그림을 그린 코드와 같은 함수·같은 기록에서 읽는다 ----
  /** @typedef {{ tau: number, sec: number, tick: number }} S */
  /** @type {[string, string, (s: S) => string, string][]} */
  const ROWS = [
    ['τ',       `sec / ${T}`,                         (s) => f3(s.tau),                                                       '루프 위상 (0 → 1, 이음매 없음)'],
    ['bh',      `x0 + ⌊tick / ${PATH.hold}⌋`,          (s) => { const b = bhAt(s.tick); return `${String(b.x).padStart(4, ' ')},${String(b.y).padStart(4, ' ')} ${where(b.x, b.y)}`; }, `블랙홀 중심 (도트). 한 바퀴에 ${FRAMES / PATH.hold}도트, ${(60 / PATH.hold).toFixed(1)}도트/초로 왼쪽 밖 → 오른쪽 밖`],
    ['shadow',  `3√3 M = ${BC.toFixed(3)} M`,          () => `${SHADOW_PX}도트`,                                                  '그림자 반지름: 이보다 가까이 지나는 빛은 사건의 지평선으로 빨려 듦'],
    ['θE',      'β(θE) = 0',                           () => `${thetaEpx.toFixed(1)}도트`,                                         `아인슈타인 고리 반지름 (바로 뒤 별이 고리로 보이는 자리, 관측자 거리 ${D}M)`],
    ['lensed',  'cos θ > cos θcut',                    () => `${String(R.stats.lensed).padStart(6, ' ')}도트`,                     `빛 휘어짐을 계산한 도트 (θE의 ${lens.cut1 / lens.thetaE > 0 ? (lens.cut1 / lens.thetaE).toFixed(1) : '–'}배 밖은 휘어짐 0)`],
    ['view',    'az, el (드래그)',                     () => `${deg(view.az - VIEW0.az)} ${deg(view.el)}${orbit.dragging() ? ' ✋' : ''}`, '시점: 가로 = 원반 축 둘레, 세로 = 원반 위(+)·아래(−). 두 번 누르기·R = 처음 시점'],
    ['incl',    'acos |n·N|',                          () => `${R.stats.incl.toFixed(1).padStart(5, ' ')}°`,                         '시선과 원반 축 사이 각 (90° 옆모습 ↔ 0° 위에서 본 고리)'],
    ['disk',    'φ₀ + kπ',                             () => `${String(R.stats.disk).padStart(5, ' ')}도트 · ${String(R.stats.hits).padStart(5, ' ')}번`, `원반을 만난 도트 · 만난 횟수 (k 0 앞면·뒷면 아치, 1 아래 상, 2+ 광자 고리), 원반 ${R_IN}–${R_OUT}M`],
    ['g',       '√(1−3M/r) / (1 − Ω·Lz)',              () => R.stats.disk ? `${R.stats.gMin.toFixed(2)} – ${R.stats.gMax.toFixed(2)}` : '   –',   `관측/방출 진동수: 1보다 크면 다가오는 쪽(밝고 흰색), 작으면 멀어지는 쪽. 밝기 ∝ g^${DOPPLER}`],
    ['spin',    `${SPIN.turnsInner}·(${R_IN}/r)^1.5`,  () => `${(T / SPIN.turnsInner).toFixed(1)}초/바퀴`,                         '가장 안쪽 고리 한 바퀴 시간 (케플러 회전, 바깥일수록 느림)'],
    ['frame',   'full · disk',                         () => `${String(stat.full).padStart(5, ' ')} · ${String(stat.diskOnly).padStart(5, ' ')} · ${stat.lastMs.toFixed(0).padStart(3, ' ')}ms`, '전체 다시 계산 수 · 원반만 다시 칠한 수 · 마지막 계산 시간'],
    ['hot',     'DISK[14]',                            () => 'SW' + hex(DISK[14]),                                                  '원반 가장 뜨겁고 밝은 곳 (안쪽·다가오는 쪽)'],
    ['amber',   'DISK[10]',                            () => 'SW' + hex(DISK[10]),                                                  '원반 몸통'],
    ['ember',   'DISK[5]',                             () => 'SW' + hex(DISK[5]),                                                   '원반 바깥·멀어지는 쪽'],
    ['core',    'ACCENT[1]',                           () => 'SW' + hex(ACCENT[1]),                                                 '은하 중심 쪽 띠'],
    ['nebula',  'ACCENT[8]',                           () => 'SW' + hex(ACCENT[8]),                                                 '분홍 성운 (수소)'],
  ];
  const NO_FLASH = new Set(['τ', 'bh', 'lensed', 'frame', 'view', 'incl', 'disk', 'g']);
  con.innerHTML =
    `<span class="c">// blackhole.render() — 이미지 변경 #<span id="cnt">000000</span> · <span id="ctime">00:00</span> / ${TOTAL} · 층 1 (빛 길 계산 결과) · 별 ${sky.stars} · 굽기 ${bakeMs}ms · <span id="cfps">0</span>fps</span>\n` +
    '<div class="grid">' +
    ROWS.map((r, i) => `<span class="k">${esc(r[0])}</span><span>= ${esc(r[1])}</span><span>→</span><span class="v" id="v${i}"></span><span class="c rc">// ${esc(r[3])}</span>`).join('') +
    `</div><span class="c">// 출력: ${W}×${H} 도트 ×4 → 1920×1080 · ${colors}색 팔레트 (RGB555) · 빛 길 표 ${lens.NB}줄 (일반상대론 궤도식 d²u/dφ² + u = 3Mu², ${lens.ms}ms) · 그림을 끌면 시점이 돎</span>`;
  const valEls = ROWS.map((_, i) => $('v' + i));
  const cntEl = $('cnt'), ctimeEl = $('ctime'), fpsEl = $('cfps');
  /** @type {string[]} */ const prev = [];
  let imgCount = 1, lastConsole = -1e9, dirty = true, lastSec = -1;
  const flash = (/** @type {HTMLElement} */ el) => { el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); };

  /** 장면이 새 그림을 그릴 때마다 */
  function painted() { imgCount++; dirty = true; }

  function frame(/** @type {number} */ now) {
    const sec = ctl.sec, tau = sec / T;
    if (sec !== lastSec) {
      lastSec = sec;
      if (!ctl.hold) scrub.value = String(Math.round(tau * 1000));
      clock.textContent = mmss(sec);
    }
    playBtn.textContent = paused() ? '▶' : '❚❚';
    if (resetBtn) resetBtn.classList.toggle('on', orbit.moved());
    if (!dirty || now - lastConsole < 80) return;   // 바뀐 게 없거나 너무 잦으면 건너뜀 (초당 12번 정도)
    dirty = false; lastConsole = now;
    cntEl.textContent = String(imgCount).padStart(6, '0');
    ctimeEl.textContent = mmss(sec);
    const fps = Math.round(app.fps || 0); fpsEl.textContent = paused() || fps < 1 ? '–' : String(fps);
    /** @type {S} */ const s = { tau, sec, tick: Math.round(sec * 60) % FRAMES };
    ROWS.forEach((r, i) => {
      const v = r[2](s);
      if (v === prev[i]) return;
      prev[i] = v;
      const el = valEls[i];
      if (v.startsWith('SW')) {
        const h = v.slice(2);
        el.innerHTML = `<span class="sw" style="background:${h}"></span> ${h}`;
      } else el.textContent = v;
      if (!NO_FLASH.has(r[0])) flash(el);
    });
  }
  const loop = (/** @type {number} */ now) => { frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return { painted, setPlaying };
}
export { H };
