// @ts-check
// 조작 막대·콘솔 (A04 라이딩·A05 크리스마스 트리 ui.js와 같은 모양). 그림이 바뀔 때마다 그 프레임을 만든 식과 값을 보여 준다.
// 그림 쪽(엔진·장면)은 이 파일을 몰라도 돈다. ?ui=0 이면 막대와 콘솔이 숨고 그림만 남는다 (녹화·캡처는 원래부터 그림만 찍는다).
// 배경음은 아직 없다(사용자가 곡을 보내면 A05처럼 붙인다).
import { T, FRAMES, BANDS, SIGNAL, W, H, PORT, mod } from './period.js';
import { SKY, CLOUD, LOW, AMBER } from './palette.js';
import { SUN } from './clouds.js';

const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
const mmss = (/** @type {number} */ s) => pad2(Math.floor(s / 60)) + ':' + pad2(Math.floor(s) % 60);
const f3 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(3);
const hex = (/** @type {number} */ c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
const bar = (/** @type {number} */ k) => '■'.repeat(Math.round(k * 6)).padEnd(6, '·');
const esc = (/** @type {any} */ x) => String(x).replace(/[&<>"']/g, (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/**
 * @param {{ app: any, ctl: { sec: number, speed: number, hold: boolean }, clouds: any[], shiftNow: () => { far: number, mid: number, near: number },
 *           level: () => number, colors: number, bakeMs: number, stat: { skyUploads: number, lastRows: number } }} o
 */
export function createUI({ app, ctl, clouds, shiftNow, level, colors, bakeMs, stat }) {
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const playBtn = $('play'), clock = $('clock'), scrub = /** @type {HTMLInputElement} */ ($('scrub')), con = $('con');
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
    else if (ev.key === 'f' || ev.key === 'F') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    }
  });

  // 구름 하나의 지금 왼쪽 끝 (화면 도트, 띠 좌표를 화면 쪽으로)
  const cloudX = (/** @type {string} */ name) => {
    const c = clouds.find((k) => k.sprite.name === name); if (!c) return 0;
    const wrap = BANDS[/** @type {'far'|'mid'|'near'} */ (c.band)].wrap, x = mod(c.x0 + shiftNow()[/** @type {'far'|'mid'|'near'} */ (c.band)], wrap);
    return x + c.sprite.w > wrap && x > W ? x - wrap : x;
  };
  const where = (/** @type {number} */ x, /** @type {number} */ w) => (x + w <= 0 || x >= W ? '화면 밖' : x >= 0 && x + w <= W ? '화면 안' : '걸침');

  // ---- 콘솔: [이름, 식, 값 계산, 주석]. 값은 그림을 그린 코드와 같은 함수로 계산한다 ----
  /** @typedef {{ tau: number, sec: number, tick: number }} S */
  const tower = clouds.find((k) => k.sprite.name === 'tower'), puff = clouds.find((k) => k.sprite.name === 'puff'), mound = clouds.find((k) => k.sprite.name === 'mound');
  /** @type {[string, string, (s: S) => string, string][]} */
  const ROWS = [
    ['τ',      `sec / ${T}`,                              (s) => f3(s.tau),                                                     '루프 위상 (0 → 1, 이음매 없음)'],
    ['far',    `⌊tick / ${BANDS.far.hold}⌋ mod ${BANDS.far.wrap}`,   () => String(shiftNow().far % BANDS.far.wrap).padStart(4, ' '),   `높은 새털구름 띠: ${(60 / BANDS.far.hold).toFixed(0)}도트/초, 띠 너비 ${BANDS.far.wrap}도트`],
    ['mid',    `⌊tick / ${BANDS.mid.hold}⌋ mod ${BANDS.mid.wrap}`,   () => String(shiftNow().mid % BANDS.mid.wrap).padStart(4, ' '),   `뭉게구름 띠: ${(60 / BANDS.mid.hold).toFixed(0)}도트/초, 띠 너비 ${BANDS.mid.wrap}도트`],
    ['near',   `⌊tick / ${BANDS.near.hold}⌋ mod ${BANDS.near.wrap}`, () => String(shiftNow().near % BANDS.near.wrap).padStart(4, ' '), `낮은 조각구름 띠: ${(60 / BANDS.near.hold).toFixed(0)}도트/초, 띠 너비 ${BANDS.near.wrap}도트`],
    ['tower',  'x0 + mid',                                () => { const x = cloudX('tower'); return `${String(x).padStart(4, ' ')} ${where(x, tower.sprite.w)}`; }, `큰 뭉게구름 (공 ${tower.sprite.stats.balls}개, ${tower.sprite.w}×${tower.sprite.h}도트)`],
    ['puff',   'x0 + mid',                                () => { const x = cloudX('puff'); return `${String(x).padStart(4, ' ')} ${where(x, puff.sprite.w)}`; }, `작은 송이구름 (공 ${puff.sprite.stats.balls}개), 셋이 300도트 간격`],
    ['mound',  'x0 + mid',                                () => { const x = cloudX('mound'); return `${String(x).padStart(4, ' ')} ${where(x, mound.sprite.w)}`; }, `낮고 넓은 뭉게구름 (공 ${mound.sprite.stats.balls}개)`],
    ['sun',    'N·L (L = 해 방향)',                       () => `${SUN.map((v) => v.toFixed(2)).join(' ')}`,                     '해는 지평선 아래, 보는 사람 뒤 왼쪽: 구름 왼쪽 위 가운데가 살구빛, 아래·오른쪽은 장밋빛'],
    ['signal', `${SIGNAL.on}s 켬 / ${SIGNAL.period}s`,     () => { const k = level(); return `${k.toFixed(2)} ${bar(k)} ${k > 0.5 ? '●' : '○'}`; }, `노란 신호등 점멸 (한 바퀴 ${Math.round(T / SIGNAL.period)}번), 빛이 상자·팔·기둥에 (엔진이 계산)`],
    ['sky',    'updateLayerRect',                         () => `${String(stat.skyUploads).padStart(5, ' ')}번 · ${String(stat.lastRows).padStart(3, ' ')}줄`, '구름이 한 도트 옮길 때만 그 띠가 걸친 줄을 다시 칠해 올림'],
    ['peach',  'CLOUD[14]',                               () => 'SW' + hex(CLOUD[14]),                                          '구름 속 가장 밝은 살구빛'],
    ['coral',  'CLOUD[9]',                                () => 'SW' + hex(CLOUD[9]),                                           '구름 몸통 연어·산호빛'],
    ['rose',   'CLOUD[5]',                                () => 'SW' + hex(CLOUD[5]),                                           '구름 가장자리·아래 장밋빛'],
    ['sky',    'SKY[0] → SKY[8]',                         () => 'SW' + hex(SKY[0]),                                             `해 진 하늘 위 (가운데 아래 옅은 분홍 띠 ${hex(SKY[8])})`],
    ['low',    'LOW[2]',                                  () => 'SW' + hex(LOW[2]),                                             '지구 그림자 속 낮은 조각구름'],
    ['amber',  'AMBER.body',                              () => 'SW' + hex(AMBER.body),                                         `켜진 노란 신호등 (속 ${hex(AMBER.core)})`],
  ];
  const NO_FLASH = new Set(['τ', 'far', 'mid', 'near', 'signal', 'sky']);
  con.innerHTML =
    `<span class="c">// dohwaun.render() — 이미지 변경 #<span id="cnt">000000</span> · <span id="ctime">00:00</span> / ${TOTAL} · 층 2 (하늘과 구름 · 앞 실루엣) · 구름 ${clouds.length} · 굽기 ${bakeMs}ms · <span id="cfps">0</span>fps</span>\n` +
    '<div class="grid">' +
    ROWS.map((r, i) => `<span class="k">${esc(r[0])}</span><span>= ${esc(r[1])}</span><span>→</span><span class="v" id="v${i}"></span><span class="c rc">// ${esc(r[3])}</span>`).join('') +
    `</div><span class="c">// 출력: ${W}×${H} 도트 ×4 → ${W * 4}×${H * 4}${PORT ? ' (휴대폰 세로 그림)' : ''} · ${colors}색 팔레트 (하늘·구름은 구울 때 계산한 빛, 앞 실루엣은 pixelcore가 도트마다 빛을 계산한 뒤 가장 가까운 색으로)</span>`;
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
