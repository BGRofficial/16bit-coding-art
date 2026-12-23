// @ts-check
// 조작 막대와 콘솔 (v1.2). 직접 짠 판(A01–A04)과 같은 모양: 그림이 바뀔 때마다 그 프레임을 만든 함수와 값을 보여 준다.
// 그림 쪽(엔진·장면)은 이 파일을 몰라도 돈다. ?ui=0 이면 막대와 콘솔이 숨고 그림만 남는다 (녹화·캡처는 원래부터 그림만 찍는다).
// v1.5 배경음: <audio id="bgm" loop>(곡 + 장면 소리, tools/bgm/scenes/riding.py). 열면 바로 재생을 시도하고,
//   브라우저가 막으면 ♪대기로 바뀌어 첫 입력(누르기·키)에 시작한다. ♪ 버튼·M 키로 켜고 끔, ?bgm=0 이면 끈 채로 시작,
//   그림을 멈추면 소리도 멈춘다. 1배속 재생 중에는 그림 시계(tick)가 소리 시각을 따라가 '덜컹'이 바퀴와 맞는다.
//   (배경음 블록은 A05 크리스마스 트리 ui.js와 같은 꼴을 이 장면의 정수 tick 시계에 맞춰 옮긴 것)
import { T, TICKS, TAU, PTOT, BGM_SAMPLES, BGM_LOOPS, fract } from './period.js';
import { REV, POSES } from './bike.js';
import { SEAMS, windAt, layerOffsets, SWATCH } from './world.js';
import { ENV } from './light.js';

const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
const mmss = (/** @type {number} */ tick) => { const s = Math.floor(tick / 60); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); };
const f2 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(2);
const f3 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(3);
const sg = (/** @type {number} */ x) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x);
const hex = (/** @type {number} */ c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
/** 빛 색(선형)을 화면 색(sRGB)으로 @param {number[]} lin */
const linHex = (lin) => '#' + lin.map((v) => { const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0'); }).join('').toUpperCase();
/** v1.3 프레임: "393×221 ×3 (+9·+5)" @param {any} f */
const frameText = (f) => !f ? '–' : `${f.w}×${f.h} ×${Number.isInteger(f.s) ? f.s : f.s.toFixed(2)} (${sg(f.w - 384)}·${sg(f.h - 216)})`;
const mmssS = (/** @type {number} */ s) => pad2(Math.floor(s / 60)) + ':' + pad2(Math.floor(s) % 60) + '.' + Math.floor((s * 10) % 10);
const wrapHalf = (/** @type {number} */ x) => x - Math.round(x);   // -0.5 ~ 0.5
const BGM_SECONDS = BGM_SAMPLES / 44100;
const esc = (/** @type {any} */ x) => String(x).replace(/[&<>"']/g, (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/**
 * @param {{ app: any, ctl: { tick: number, speed: number, hold: boolean }, bike: any, colors: number, fit?: () => any }} o
 *   ctl: 장면의 시계 (tick 0 … 10799, 초당 60) · speed 배속 · hold 막대를 끄는 동안 멈춤 · fit: 지금 프레임 (v1.3, period.js fitFrame)
 */
export function createUI({ app, ctl, bike, colors, fit = () => null }) {
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const playBtn = $('play'), clock = $('clock'), scrub = /** @type {HTMLInputElement} */ ($('scrub')), con = $('con');
  const bgm = /** @type {HTMLAudioElement} */ ($('bgm')), sndBtn = /** @type {HTMLButtonElement} */ ($('snd'));
  const qs = new URLSearchParams(location.search);
  const TOTAL = mmss(TICKS);
  const SUN = linHex(ENV.sun.color);                                     // 해 빛의 색 (세기 1일 때)

  // ---- 조작 막대 ----
  const paused = () => !!app.loop.paused;
  /** @param {boolean} play */
  function setPlaying(play) {
    if (play && paused()) { app.releaseTime(); app.loop.pause(false); }   // ?t= 로 멈춰 있었어도 그 자리에서 이어서
    else if (!play && !paused()) app.loop.pause(true);
    playBtn.textContent = play ? '❚❚' : '▶';
    syncBgm();
  }
  playBtn.onclick = () => setPlaying(paused());
  document.querySelectorAll('[data-s]').forEach((b) => {
    /** @type {HTMLElement} */ (b).onclick = () => {
      const was = ctl.speed;
      ctl.speed = parseFloat(/** @type {HTMLElement} */ (b).dataset.s || '1');
      document.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
      if (ctl.speed === 1 && was !== 1) bgmSeek();   // 1배로 돌아오면 소리를 지금 그림 자리로
    };
  });
  const seekTick = (/** @type {number} */ t) => { ctl.tick = ((Math.round(t) % TICKS) + TICKS) % TICKS; app.loop.step(0); bgmSeek(); };
  scrub.addEventListener('input', () => { ctl.hold = true; seekTick(Number(scrub.value) / 1000 * TICKS); });
  scrub.addEventListener('change', () => { ctl.hold = false; bgmSeek(); });
  addEventListener('keydown', (ev) => {
    if (ev.target === scrub && ev.code.startsWith('Arrow')) return;
    if (ev.code === 'Space') { ev.preventDefault(); setPlaying(paused()); }
    else if (ev.code === 'ArrowRight') seekTick(ctl.tick + 60);
    else if (ev.code === 'ArrowLeft') seekTick(ctl.tick - 60);
    else if (ev.code === 'KeyM') toggleBgm();                 // 한글 입력 상태에서도 동작하도록 key 대신 code
    else if (ev.key === 'f' || ev.key === 'F') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    }
  });

  // ---- 배경음 ----
  let bgmOn = qs.get('bgm') !== '0';       // ?bgm=0 이면 끈 채로 시작
  let bgmBlocked = false;                   // 자동재생이 막혀 첫 입력을 기다리는 중
  let bgmMissing = false;                   // 소리 파일을 못 찾음
  function showBgm() {
    sndBtn.textContent = bgmMissing ? '♪없음' : !bgmOn ? '♪끔' : bgmBlocked ? '♪대기' : '♪켬';
    sndBtn.classList.toggle('on', bgmOn && !bgm.paused);
    sndBtn.classList.toggle('wait', bgmOn && bgmBlocked && !bgmMissing);
    sndBtn.setAttribute('aria-pressed', String(bgmOn));
    sndBtn.title = bgmBlocked ? '화면을 한 번 누르거나 아무 키나 누르면 소리가 시작됩니다' : '배경음 켜기/끄기 (M)';
  }
  function bgmSeek() {                      // 소리를 그림 위치로 (소리 한 바퀴 안에서 지금 자리와 가장 가까운 같은 위상)
    if (bgmMissing) return;
    const cur = bgm.currentTime || 0, now = cur / T;
    const want = (now + wrapHalf(ctl.tick / TICKS - now)) * T;
    const p = ((want % BGM_SECONDS) + BGM_SECONDS) % BGM_SECONDS;
    if (Math.abs(p - cur) > 0.05) { try { bgm.currentTime = p; } catch (e) { /* 정보를 아직 못 읽음: 재생 시작 때 다시 맞춤 */ } }
  }
  function syncBgm() {
    if (bgmMissing) return;
    if (bgmOn && !paused()) {
      if (bgm.paused) {
        bgmSeek();
        bgm.play().then(() => { bgmBlocked = false; showBgm(); }, (err) => {
          if (err && err.name === 'NotAllowedError') { bgmBlocked = true; showBgm(); }
        });
      }
    } else if (!bgm.paused) bgm.pause();
    showBgm();
  }
  function toggleBgm() {
    if (bgmOn && bgmBlocked) bgmBlocked = false;   // '대기' 상태에서 누르면 끄지 않고 바로 시작
    else bgmOn = !bgmOn;
    syncBgm();
  }
  bgm.addEventListener('play', showBgm);
  bgm.addEventListener('pause', showBgm);
  const bgmFail = () => { bgmMissing = true; sndBtn.disabled = true; showBgm(); };
  bgm.addEventListener('error', bgmFail);
  if (bgm.error) bgmFail();                // 스크립트가 돌기 전에 이미 실패한 경우
  sndBtn.onclick = toggleBgm;
  const unlockBgm = (/** @type {Event} */ ev) => { if (bgmBlocked && !sndBtn.contains(/** @type {Node} */ (ev.target))) syncBgm(); };
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(type, unlockBgm);
  /** 그림 시계가 소리를 따라간다 (1배속으로 소리가 흐르는 중일 때만). tick은 정수라 한 화면에 1 tick씩만 당기거나 늦춘다 */
  function follow() {
    if (!(bgmOn && !paused() && ctl.speed === 1 && !ctl.hold && !bgm.paused && !bgm.seeking && bgm.readyState >= 3)) return;
    const target = Math.round(fract(bgm.currentTime / T) * TICKS) % TICKS;
    const d = Math.round(wrapHalf((target - ctl.tick) / TICKS) * TICKS);   // 어긋남(tick, 1 tick = 1/60초)
    if (Math.abs(d) > 15) ctl.tick = target;                              // 0.25초 넘게: 시작·탭 전환·버벅임 → 바로 맞춤
    else if (Math.abs(d) >= 2) ctl.tick = (ctl.tick + Math.sign(d) + TICKS) % TICKS;   // 조금씩 따라감
  }

  // ---- 콘솔: [이름, 식, 값 계산, 주석]. 값은 그림을 그린 코드와 같은 함수로 계산한다 ----
  /** @typedef {{ tau: number, tick: number, st: any, w: ReturnType<typeof windAt>, off: ReturnType<typeof layerOffsets> }} S */
  /** @type {[string, string, (s: S) => string, string][]} */
  const ROWS = [
    ['τ',      'tick / 10800',                               (s) => f3(s.tau),                                                   '루프 위상 (0 → 1, 이음매 없음)'],
    ['tick',   'round(t·60) mod 10800',                      (s) => String(s.tick).padStart(5, ' '),                             '모든 움직임은 tick 하나의 함수'],
    ['road',   `D = round(τ·${PTOT})`,                       (s) => `${String(s.off.road).padStart(5, ' ')}dot · ${PTOT / T}dot/s`, '도로 흐름 (바퀴 닿는 줄, 원근으로 줄마다 다름)'],
    ['wheel',  `θ = 2π·fract(${REV}τ)`,                      (s) => `${String(Math.round(fract(REV * s.tau) * 360) % 360).padStart(3, ' ')}° · ${(REV / T).toFixed(2)}rps`, '바퀴 회전 (미끄럼 없음, 바퀴살 10개)'],
    ['body',   'round(.55 sin 2π·288τ·n + .8·kick)',         (s) => `${sg(s.st.body)}dot`,                                       '차체 출렁임 (엔진 떨림 + 이음매)'],
    ['rider',  'body(t − 0.09s)',                            (s) => `${sg(s.st.rider)}dot`,                                      '라이더는 한 박자 늦게'],
    ['pack',   'torso + .6·(torso(t − .40s) − torso)',       (s) => `${sg(s.st.pack[0])}, ${sg(s.st.pack[1])}dot`,              '배낭은 몸통보다 반 박자 늦게 (가로, 세로: 몸통 기준)'],
    ['bump',   'e^(−7Δ)·sin 2π(3.2Δ)',                       (s) => `앞 ${s.st.bump.f[0].toFixed(1)}s · 뒤 ${s.st.bump.r[0].toFixed(1)}s`, '이음매 넘은 뒤 지난 시간'],
    ['flap',   `pose = ⌊τ·${POSES}⌋`,                        (s) => `#${String(s.st.pose).padStart(4, '0')}/${POSES}`,           '판초 자세 (초당 15장, 떨어진 도트 0)'],
    ['gust',   '.70 + .65·n(τ·15)',                          (s) => f2(s.w.g),                                                   '돌풍 (판초·억새가 같이 받는다)'],
    ['sway',   'sin 2π(fract(63τ))',                         (s) => f2(Math.sin(TAU * s.w.wave)),                                '억새 물결'],
    ['layer',  '구름 .015 · 먼산 .025 · 산 .045 · 둑 .09',    (s) => `${s.off.cloud}·${s.off.far}·${s.off.mid}·${s.off.bank}`,    '층마다 지나간 도트 (정수, 반올림)'],
    ['near',   '억새 .66 · 도로 1 · 앞억새 1.5',              (s) => `${s.off.reed}·${s.off.road}·${s.off.fore}`,                 '가까운 층 (도트)'],
    ['frame',  's = round(칸 높이 / 216)',                    () => frameText(fit()),                                            '그림 칸을 정수 배 도트로 꽉 채움 (원래 384×216 밖은 풍경을 더 그림)'],
    ['sun',    `key (${ENV.sun.dir.join(', ')})·${ENV.sun.intensity}`, () => 'SW' + SUN,                                      '노을 해 하나 + 하늘 채움빛 (그늘은 엔진이 계산)'],
    ['green',  'body.albedo (가장 많은 초록)',                () => 'SW' + hex(bike.swatch.green),                                '초록 커브형 차체 (픽셀 아트, 빛 받기 전)'],
    ['poncho', 'cloth.albedo',                               () => 'SW' + hex(bike.swatch.cloth),                                '검은 판초우의 (빛 받기 전)'],
    ['sky',    'SKY[7] (지평선 위)',                          () => 'SW' + hex(SWATCH.sky),                                       '노을'],
    ['sound',  `t mod ${BGM_SECONDS.toFixed(2)}`,               () => (bgmMissing ? '없음' : `${mmssS(bgm.currentTime || 0)} / ${mmss(TICKS)}`), `곡 한 바퀴 = 그림 ${BGM_LOOPS}바퀴 (1배속에서 그림이 소리를 따라감)`],
  ];
  const NO_FLASH = new Set(['τ', 'tick', 'road', 'wheel', 'body', 'rider', 'pack', 'bump', 'flap', 'gust', 'sway', 'layer', 'near', 'sound']);
  con.innerHTML =
    `<span class="c">// riding.render() — 이미지 변경 #<span id="cnt">000000</span> · <span id="ctime">00:00</span> / ${TOTAL} · 층 3 (뒤 풍경·오토바이·앞 억새) · 바퀴 ${REV}바퀴/루프 · 이음매 ${SEAMS.length} · <span id="cfps">0</span>fps</span>\n` +
    '<div class="grid">' +
    ROWS.map((r, i) => `<span class="k">${esc(r[0])}</span><span>= ${esc(r[1])}</span><span>→</span><span class="v" id="v${i}"></span><span class="c rc">// ${esc(r[3])}</span>`).join('') +
    `</div><span class="c">// 출력: 1920×1080 화면 = 384×216 도트 ×5 (다른 화면은 칸에 맞춘 프레임, 위 frame 줄) · ${colors}색 팔레트 (pixelcore가 도트마다 빛을 계산한 뒤 가장 가까운 색으로)</span>\n<span class="c">// 길 기록</span>\n<span id="log"></span>`;
  const valEls = ROWS.map((_, i) => $('v' + i));
  const cntEl = $('cnt'), ctimeEl = $('ctime'), fpsEl = $('cfps'), logEl = $('log');
  /** @type {string[]} */ const prev = [], logLines = [];
  // 첫 그림은 이 파일이 붙기 전에 이미 그려졌다 → 1부터
  let imgCount = 1, lastConsole = -1e9, dirty = true, lastTick = -1, lastF = -1, lastR = -1, lastGust = 0;
  const flash = (/** @type {HTMLElement} */ el) => { el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); };

  /** 장면이 새 그림을 그릴 때마다 */
  function painted() { imgCount++; dirty = true; }

  function frame(/** @type {number} */ now) {
    follow();
    const tick = ctl.tick, tau = tick / TICKS, st = bike.stat;
    if (tick !== lastTick) {
      lastTick = tick;
      if (!ctl.hold) scrub.value = String(Math.round(tau * 1000));
      clock.textContent = mmss(tick);
      // 길 기록: 바퀴가 이음매를 넘을 때, 센 돌풍이 올 때 (재생 중에만)
      const w = windAt(tau), ev = [];
      if (st.bump.f[1] !== lastF && st.bump.f[0] < 0.2) { if (lastF >= 0) ev.push(`덜컹 — 앞바퀴 · 이음매 #${st.bump.f[1] + 1}`); lastF = st.bump.f[1]; }
      if (st.bump.r[1] !== lastR && st.bump.r[0] < 0.2) { if (lastR >= 0) ev.push('덜컹 — 뒷바퀴'); lastR = st.bump.r[1]; }
      if (w.g > 1.15 && lastGust <= 1.15) ev.push('휘잉 — 돌풍, 판초와 억새가 크게 눕는다');
      lastGust = w.g;
      if (ev.length && !paused() && !ctl.hold) {
        ev.forEach((e) => logLines.push(`[${mmss(tick)}] ${e}`));
        while (logLines.length > 4) logLines.shift();
        logEl.textContent = logLines.join('\n');
        flash(logEl);
      }
    }
    playBtn.textContent = paused() ? '▶' : '❚❚';
    if (!dirty || now - lastConsole < 80) return;   // 바뀐 게 없거나 너무 잦으면 건너뜀 (초당 12번 정도)
    dirty = false; lastConsole = now;
    cntEl.textContent = String(imgCount).padStart(6, '0');
    ctimeEl.textContent = mmss(tick);
    const fps = Math.round(app.fps || 0); fpsEl.textContent = paused() || fps < 1 ? '–' : String(fps);   // 멈춰 있으면 잴 것이 없다
    /** @type {S} */ const s = { tau, tick, st, w: windAt(tau), off: layerOffsets(tau) };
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
  syncBgm();
  return { painted, setPlaying };
}
