// @ts-check
// 조작 막대·콘솔 (A04–A06 ui.js와 같은 모양). 그림이 바뀔 때마다 그 프레임을 만든 식과 값을 보여 준다.
// 그림 쪽(엔진·장면)은 이 파일을 몰라도 돈다. ?ui=0 이면 막대와 콘솔이 숨고 그림만 남는다 (녹화·캡처는 원래부터 그림만 찍는다).
// 배경음은 아직 없다(사용자가 곡을 보내면 A05처럼 붙인다).
import { T, FRAMES, W, H, SKY, STEPS, SPIN, skyAt } from './period.js';
import { D, BC, R_IN, R_OUT, F, SHADOW_PX } from './lens.js';
import { DISK, ACCENT } from './palette.js';
import { DOPPLER, NT, DUST } from './disk.js';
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

  const thetaEpx = lens.thetaE * F;

  // ---- 콘솔: [이름, 식, 값 계산, 주석]. 값은 그림을 그린 코드와 같은 함수·같은 기록에서 읽는다 ----
  /** @typedef {{ tau: number, sec: number, tick: number }} S */
  /** @type {[string, string, (s: S) => string, string][]} */
  const ROWS = [
    ['τ',       `sec / ${T}`,                         (s) => f3(s.tau),                                                       '루프 위상 (0 → 1, 이음매 없음)'],
    ['sky',     `360°·⌊tick / ${SKY.hold}⌋ / ${STEPS}`, (s) => `${(skyAt(s.tick).psi * 180 / Math.PI).toFixed(1).padStart(5, ' ')}°`, `하늘 회전각: 블랙홀은 가운데 고정, 은하수가 원반 축 둘레로 ${(360 / T).toFixed(1)}°/초 돌며 오른쪽 → 왼쪽으로 흐름`],
    ['shadow',  `3√3 M = ${BC.toFixed(3)} M`,          () => `${SHADOW_PX}도트`,                                                  '그림자 반지름: 이보다 가까이 지나는 빛은 사건의 지평선으로 빨려 듦'],
    ['θE',      'β(θE) = 0',                           () => `${thetaEpx.toFixed(1)}도트`,                                         `아인슈타인 고리 반지름 (바로 뒤 별이 고리로 보이는 자리, 관측자 거리 ${D}M)`],
    ['lensed',  'cos θ > cos θcut',                    () => `${String(R.stats.lensed).padStart(6, ' ')}도트`,                     '빛 휘어짐을 계산한 도트 (화면 전체: 모서리에서도 약 18도트 휨)'],
    ['stars',   'β(θ) = ±γ',                           () => `${String(R.stats.stars).padStart(4, ' ')} · 큰 별 ${String(R.stats.bigStars).padStart(2, ' ')} · 둘째 상 ${String(R.stats.secondStars).padStart(3, ' ')}`, '별 도트: 블랙홀 방향에서 γ 떨어진 별의 첫째 상(별 쪽)·둘째 상(반대쪽, 블랙홀 뒤를 지날 때). 밝기 × 렌즈 배율 μ로 점·십자·큰 별'],
    ['view',    'az, el (드래그)',                     () => `${deg(view.az - VIEW0.az)} ${deg(view.el)}${orbit.dragging() ? ' ✋' : ''}`, '시점: 가로 = 원반 축 둘레, 세로 = 원반 위(+)·아래(−). 두 번 누르기·R = 처음 시점'],
    ['incl',    'acos |n·N|',                          () => `${R.stats.incl.toFixed(1).padStart(5, ' ')}°`,                         '시선과 원반 축 사이 각 (90° 옆모습 ↔ 0° 위에서 본 고리)'],
    ['disk',    'φ₀ + kπ',                             () => `${String(R.stats.disk).padStart(5, ' ')}도트 · 고리 ${String(R.stats.ring).padStart(3, ' ')} · 가림 선 ${String(R.stats.edges).padStart(3, ' ')}`, `원반·광자 고리 도트 · 1도트 광자 고리 · 가까운 면이 뒤를 가리는 선, 꽉 찬 원반 ${R_IN}–${DUST.r0}M`],
    ['dust',    `P(r) · 덩어리 (${DUST.r0}–${R_OUT}M)`,  () => `${String(R.stats.dust).padStart(5, ' ')}도트`,                       `흩어진 도트: 원반 바깥 칸마다 있을 확률이 밖으로 갈수록 줄어듦(덩어리째 들쭉날쭉, ${DUST.gamma}제곱 · 최대 ${Math.round(DUST.pmax * 100)} %), 칸은 고리와 함께 돎`],
    ['rocks',   'r(u) · 1/거리',                         () => `${R.stats.rocks}개 날아옴(화면 안 ${R.stats.rocksOn}) · ${R.stats.breaking}개 부서지는 중 · ${String(R.stats.rockDots).padStart(4, ' ')}도트`, '소행성: 카메라 옆·뒤(화면 밖)에서 출발해 원반과 같은 방향으로 공전하며 떨어짐 → 카메라 곁을 지나 화면 가장자리로 크게 들어오고, 멀어지며 작아지다 원반 바깥에 닿으면 부서져 조석 꼬리가 됨. 크기는 카메라와의 거리에 반비례, 블랙홀 뒤면 그림자·원반에 가려짐'],
    ['tidal',   'Ω(re + q·wh)·∫f^−1.5',                  () => `충돌 ${R.stats.impacts} · 꼬리 ${R.stats.tails}개 · ${String(R.stats.tailDots).padStart(4, ' ')}도트`, '부딪침: 주기마다 55 % 확률로 작은 돌이 날아와 부딪쳐 2–4조각으로 갈라짐(언제·어디서·어느 쪽인지는 씨앗 난수). 조석 꼬리: 원반 바깥에서 부서진 돌이 가는 실이 되어, 실 위 자리마다 공전 빠르기가 달라(케플러) 25초 남짓에 한 바퀴를 넘고 나선으로 빨려 들다 원반에 묻힘. 원반과 같은 빛 경로로 그려 블랙홀 뒤에선 휘어 보임'],
    ['g',       '√(1−3M/r) / (1 − Ω·Lz)',              () => R.stats.disk ? `${R.stats.gMin.toFixed(2)} – ${R.stats.gMax.toFixed(2)}` : '   –',   `관측/방출 진동수: 1보다 크면 다가오는 쪽(밝음), 작으면 멀어지는 쪽. 밝기 ∝ g^${DOPPLER} → 주황 ${NT}단계`],
    ['spin',    `${SPIN.turnsInner}·(${R_IN}/r)^1.5`,  () => `${(T / SPIN.turnsInner).toFixed(1)}초/바퀴`,                         '가장 안쪽 고리 한 바퀴 시간 (케플러 회전, 바깥일수록 느림)'],
    ['frame',   'full · sky · disk',                   () => `${String(stat.full).padStart(4, ' ')} · ${String(stat.sky).padStart(5, ' ')} · ${String(stat.diskOnly).padStart(5, ' ')} · ${stat.lastMs.toFixed(0).padStart(3, ' ')}ms`, '빛 경로부터 다시(시점 바뀜) · 하늘만 다시(한 걸음) · 원반만 다시 · 마지막 계산 시간'],
    ['hot',     'DISK[4]',                             () => 'SW' + hex(DISK[4]),                                                   '원반 가장 밝은 단계 (안쪽·다가오는 쪽 몇 도트만)'],
    ['amber',   'DISK[2]',                             () => 'SW' + hex(DISK[2]),                                                   '원반 몸통'],
    ['ember',   'DISK[0]',                             () => 'SW' + hex(DISK[0]),                                                   '원반 바깥 끝·가림 선'],
    ['core',    'ACCENT[1]',                           () => 'SW' + hex(ACCENT[1]),                                                 '은하 중심 쪽 띠'],
    ['nebula',  'ACCENT[8]',                           () => 'SW' + hex(ACCENT[8]),                                                 '분홍 성운 (수소)'],
  ];
  const NO_FLASH = new Set(['τ', 'sky', 'lensed', 'stars', 'frame', 'view', 'incl', 'disk', 'dust', 'rocks', 'tidal', 'g']);
  con.innerHTML =
    `<span class="c">// blackhole.render() — 이미지 변경 #<span id="cnt">000000</span> · <span id="ctime">00:00</span> / ${TOTAL} · 층 1 (빛 길 계산 결과) · 별 ${sky.stars} · 굽기 ${bakeMs}ms · <span id="cfps">0</span>fps</span>\n` +
    '<div class="grid">' +
    ROWS.map((r, i) => `<span class="k">${esc(r[0])}</span><span>= ${esc(r[1])}</span><span>→</span><span class="v" id="v${i}"></span><span class="c rc">// ${esc(r[3])}</span>`).join('') +
    `</div><span class="c">// 출력: ${W}×${H} 도트 ×3 → ${W * 3}×${H * 3} · ${colors}색 팔레트 (RGB555, 원반 ${NT}색) · 빛 길 표 ${lens.NB}줄 (일반상대론 궤도식 d²u/dφ² + u = 3Mu², ${lens.ms}ms) · 그림을 끌면 시점이 돎</span>`;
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
