// @ts-check
// 조작 막대·콘솔·배경음 (A04 라이딩 pixelcore판 ui.js와 같은 모양). 그림이 바뀔 때마다 그 프레임을 만든 함수와 값을 보여 준다.
// 그림 쪽(엔진·장면)은 이 파일을 몰라도 돈다. ?ui=0 이면 막대와 콘솔이 숨고 그림만 남는다 (녹화·캡처는 원래부터 그림만 찍는다).
// 배경음: 기본 켬. 열리자마자 재생을 시도하고, 브라우저가 막으면 '♪대기'를 깜빡이며 첫 터치·클릭·키 입력에서 시작한다.
//   ♪ 버튼·M 키로 켜고 끔, ?bgm=0 이면 끈 채로 시작, 그림을 멈추면 소리도 멈춘다.
//   1배속으로 재생하는 동안에는 그림 시계가 소리 시각을 따라간다(소리 한 바퀴 = 그림 3바퀴, 크게 어긋나면 바로, 조금이면 0.25초쯤에 걸쳐).
//   사람이 그림을 옮기면(스크러버를 놓을 때·화살표·속도를 1배로 되돌릴 때) 소리를 그 자리로 옮긴다. ¼~16배에서는 소리는 1배로 그냥 흐른다.
// (배경음 블록은 tools/bgm/bgm_player.js 공통 블록 v2를 이 장면 시계(ctl.sec)에 맞춰 옮긴 것)
// mode 'card'(카드판 card.html): 막대·콘솔 없이 배경음만. ♪ 버튼은 왼쪽 아래 음표 아이콘이라 글자 대신 class(on·off·wait·missing)로 상태를 보인다.
import { T, BGM_SAMPLES, BGM_LOOPS, BLINKS, FADE, fract, chanA, tierLevel } from './period.js';
import { TIERS, BALLS, BULB, GLINT, SWATCH, DECO, CANE_C } from './tree.js';
import { SPRING } from './orn.js';
import { BURST } from './card_burst.js';
import { LAMP_COLOR } from './light.js';

const BGM_SECONDS = BGM_SAMPLES / 44100;
const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
const mmss = (/** @type {number} */ s) => pad2(Math.floor(s / 60)) + ':' + pad2(Math.floor(s) % 60);
const mmss1 = (/** @type {number} */ s) => mmss(s) + '.' + Math.floor((s * 10) % 10);
const f2 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(2);
const f3 = (/** @type {number} */ x) => (x < 0 ? '' : ' ') + x.toFixed(3);
const hex = (/** @type {number} */ c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
const bar = (/** @type {number} */ k) => '■'.repeat(Math.round(k * 6)).padEnd(6, '·');
const esc = (/** @type {any} */ x) => String(x).replace(/[&<>"']/g, (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const wrapHalf = (/** @type {number} */ x) => x - Math.round(x);   // -0.5 ~ 0.5

/**
 * @param {{ app: any, ctl: { sec: number, speed: number, hold: boolean }, baked: any, lights: number, colors: number, swing: any, burst?: any, mode?: 'full' | 'card' }} o
 *   ctl: 장면의 시계 (sec 0 … T초) · speed 배속 · hold 막대를 끄는 동안 멈춤 · swing: 끌어서 튕기는 볼 (orn.js) · burst: 볼을 튕기면 장식 폭죽 (v1.6, card_burst.js, 기본 판만)
 *   mode: 'full' 막대·콘솔·배경음 (index.html) · 'card' 배경음 음표 아이콘만 (card.html)
 */
export function createUI({ app, ctl, baked, lights, colors, swing, burst = null, mode = 'full' }) {
  const card = mode === 'card';
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const playBtn = $('play'), clock = $('clock'), scrub = /** @type {HTMLInputElement} */ ($('scrub')), con = $('con');
  const bgm = /** @type {HTMLAudioElement} */ ($('bgm')), sndBtn = /** @type {HTMLButtonElement} */ ($('snd'));
  const qs = new URLSearchParams(location.search);
  const TOTAL = mmss(T);
  const nTier = new Array(TIERS).fill(0);
  for (const b of baked.bulbs) nTier[b.tier]++;
  const nA = nTier.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0), nB = baked.bulbs.length - nA;

  // ---- 조작 막대 ----
  const paused = () => !!app.loop.paused;
  /** @param {boolean} play */
  function setPlaying(play) {
    if (play && paused()) { app.releaseTime(); app.loop.pause(false); }   // ?t= 로 멈춰 있었어도 그 자리에서 이어서
    else if (!play && !paused()) app.loop.pause(true);
    if (!card) playBtn.textContent = play ? '❚❚' : '▶';
    syncBgm();
  }
  const seekSec = (/** @type {number} */ s) => { ctl.sec = ((s % T) + T) % T; app.loop.step(0); bgmSeek(); };
  if (!card) {
    playBtn.onclick = () => setPlaying(paused());
    document.querySelectorAll('[data-s]').forEach((b) => {
      /** @type {HTMLElement} */ (b).onclick = () => {
        const was = ctl.speed;
        ctl.speed = parseFloat(/** @type {HTMLElement} */ (b).dataset.s || '1');
        document.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
        if (ctl.speed === 1 && was !== 1) bgmSeek();   // 1배로 돌아오면 소리를 지금 그림 자리로
      };
    });
    scrub.addEventListener('input', () => { ctl.hold = true; ctl.sec = Number(scrub.value) / 1000 * T; app.loop.step(0); });
    scrub.addEventListener('change', () => { ctl.hold = false; bgmSeek(); });
  }
  addEventListener('keydown', (ev) => {
    if (ev.target === scrub && ev.code.startsWith('Arrow')) return;
    if (ev.code === 'Space') { ev.preventDefault(); setPlaying(paused()); }
    else if (ev.code === 'ArrowRight') seekSec(ctl.sec + 1);
    else if (ev.code === 'ArrowLeft') seekSec(ctl.sec - 1);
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
    if (card) {                             // 음표 아이콘: 켬(on, 소리 나는 중) · 끔(off, 사선) · 대기(wait, 깜빡) · 없음(missing)
      sndBtn.classList.toggle('on', bgmOn && !bgm.paused);
      sndBtn.classList.toggle('off', !bgmOn || bgmMissing);
      sndBtn.classList.toggle('wait', bgmOn && bgmBlocked && !bgmMissing);
      sndBtn.classList.toggle('missing', bgmMissing);
      sndBtn.setAttribute('aria-pressed', String(bgmOn));
      sndBtn.setAttribute('aria-label', bgmMissing ? '배경음 파일 없음' : bgmBlocked ? '배경음 대기 중: 화면을 한 번 누르면 시작 (M)' : bgmOn ? '배경음 끄기 (M)' : '배경음 켜기 (M)');
      sndBtn.title = /** @type {string} */ (sndBtn.getAttribute('aria-label'));
      return;
    }
    sndBtn.textContent = bgmMissing ? '♪없음' : !bgmOn ? '♪끔' : bgmBlocked ? '♪대기' : '♪켬';
    sndBtn.classList.toggle('on', bgmOn && !bgm.paused);
    sndBtn.classList.toggle('wait', bgmOn && bgmBlocked && !bgmMissing);
    sndBtn.setAttribute('aria-pressed', String(bgmOn));
    sndBtn.title = bgmBlocked ? '화면을 한 번 누르거나 아무 키나 누르면 소리가 시작됩니다' : '배경음 켜기/끄기 (M)';
  }
  function bgmSeek() {                      // 소리를 그림 위치로 (소리 한 바퀴 안에서 지금 자리와 가장 가까운 같은 위상)
    if (bgmMissing) return;
    const cur = bgm.currentTime || 0, now = cur / T;
    const want = (now + wrapHalf(ctl.sec / T - now)) * T;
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
  /** 그림 시계가 소리를 따라간다 (1배속으로 소리가 흐르는 중일 때만) @param {number} dt */
  function follow(dt) {
    if (!(bgmOn && !paused() && ctl.speed === 1 && !ctl.hold && !bgm.paused && !bgm.seeking && bgm.readyState >= 3)) return;
    const target = fract(bgm.currentTime / T) * T;
    const d = wrapHalf((target - ctl.sec) / T) * T;                  // 어긋남(초)
    if (Math.abs(d) > 0.25) ctl.sec = target;                         // 시작·탭 전환·버벅임: 바로 맞춤
    else ctl.sec = ((ctl.sec + d * Math.min(1, dt * 4)) % T + T) % T; // 조금씩 따라감
  }

  // ---- 콘솔: [이름, 식, 값 계산, 주석]. 값은 그림을 그린 코드와 같은 함수로 계산한다 ----
  /** @typedef {{ tau: number, sec: number, a: number }} S */
  /** @type {[string, string, (s: S) => string, string][]} */
  const ROWS = [
    ['τ',      `sec / ${T.toFixed(3)}`,                 (s) => f3(s.tau),                                                       '루프 위상 (0 → 1, 이음매 없음)'],
    ['blink',  `fract(${BLINKS}τ)`,                     (s) => f3(fract(BLINKS * s.tau)),                                       `깜빡임 한 번 ${(T / BLINKS).toFixed(2)}초 (한 바퀴에 ${BLINKS}번, 정수라 이음매에서 끊기지 않음)`],
    ['A',      `blink < ½ ? 1 : 0 (${(FADE * T / BLINKS).toFixed(2)}s 페이드)`, (s) => `${f2(s.a)} ${bar(s.a)}`, `1·3·5번째 줄 전구 ${nA}개`],
    ['B',      '1 − A',                                 (s) => `${f2(1 - s.a)} ${bar(1 - s.a)}`,                                `2·4번째 줄 전구 ${nB}개 (A와 번갈아)`],
    ['tiers',  'tierLevel(i, τ), i = 1…5',              (s) => Array.from({ length: TIERS }, (_, i) => (tierLevel(i, s.tau) > 0.5 ? '●' : '○')).join(''), '층마다 켜짐(●)·꺼짐(○), 위 → 아래'],
    ['bulbs',  'Σ 켜진 전구',                            (s) => `${String(baked.bulbs.filter((/** @type {any} */ b) => tierLevel(b.tier, s.tau) > 0.5).length).padStart(3, ' ')}/${baked.bulbs.length}`, '전구 알 = 도트 타원, 빛 세기(emissive)만 6단으로 바꿈'],
    ['glint',  `볼 반사 ${baked.glints.length - baked.glints.filter((/** @type {any} */ g) => g.kind === 'flake').length} + 눈송이 ${baked.glints.filter((/** @type {any} */ g) => g.kind === 'flake').length}점`, (s) => `${baked.glints.filter((/** @type {any} */ g) => tierLevel(g.tier, s.tau) > 0.5).length}/${baked.glints.length}`, '유광 볼에 비친 전구와 눈송이 팔 끝 반짝임, 가까운 줄과 같이 (볼이 움직이면 같이 따라감)'],
    ['lamps',  `${lights}점 × 0.55·k`,                  (s) => `A ${(0.55 * s.a).toFixed(2)} · B ${(0.55 * (1 - s.a)).toFixed(2)}`, '줄마다 점 조명 3개: 볼·솔잎에 노란 빛 (엔진이 계산)'],
    ['swing',  `D″ = −ω²D − 2ζωD′`,                     () => swing.state().D.map((/** @type {number} */ d) => String(Math.round(d) || 0).padStart(3, ' ')).join(''), `볼 4개가 내려간 도트 (금·구리·샴페인·주황). 끌었다 놓으면 ${SPRING.hz}Hz·ζ ${SPRING.zeta}로 튕김, 걸린 가지도 같이 휨`],
    ['burst',  `놓을 때 D ≥ ${BURST.pull}`, () => { const b = burst ? burst.state() : null; return b && b.bursts ? `${b.bursts}번 · ${String(b.pieces).padStart(3, ' ')}조각` : '–'; }, `볼을 ${BURST.pull}도트 넘게 끌었다 놓으면 그 볼 뒤에서 장식 작은 판 ${BURST.pieces} + 금빛 불꽃 ${BURST.sparks}이 사방으로 (공기 저항 k ${BURST.k}·중력 ${BURST.g}의 닫힌 식, ${BURST.life[0]}~${BURST.life[1]}초 뒤 반짝이며 사라짐)`],
    ['deco',   `rng(${DECO.seed}) → 앞 가지 위 한 점`,  () => `솔방울 ${baked.deco.filter((/** @type {any} */ d) => d.kind === 'cone').length} · 캔디케인 ${baked.deco.filter((/** @type {any} */ d) => d.kind === 'cane').length}`, `줄기에 무작위로 걸기 (씨앗 고정이라 매번 같은 자리, 볼이 걸린 가지의 ${baked.deco.filter((/** @type {any} */ d) => d.swing).length}개는 볼을 끌면 같이 움직임)`],
    ['sound',  `t mod ${BGM_SECONDS.toFixed(2)}`,       () => (bgmMissing ? '없음' : `${mmss1(bgm.currentTime || 0)} / ${mmss(BGM_SECONDS)}`), `곡 한 바퀴 = 그림 ${BGM_LOOPS}바퀴 (1배속에서 그림이 소리를 따라감)`],
    ['bulb',   'BULB.body',                             () => 'SW' + hex(BULB.body),                                            `노란 전구 (속 ${hex(BULB.core)}, 빛 ${BULB.emisBody}–${BULB.emisCore}/255)`],
    ['lamp',   'LAMP_COLOR',                            () => 'SW' + hex(LAMP_COLOR),                                           `전구가 주변에 내리는 빛 (반사점 ${GLINT.emisFar}–${GLINT.emisNear})`],
    ['gold',   'BALLS[0].base',                         () => 'SW' + hex(BALLS[0].base),                                        '금 볼 (빛 받기 전)'],
    ['cane',   'CANE_C.red',                            () => 'SW' + hex(CANE_C.red),                                           `캔디케인 빨강 (흰 줄 ${hex(CANE_C.white)}, 7도트마다 빨강 3·흰 4)`],
    ['needle', 'NEEDLE[4]',                             () => 'SW' + hex(SWATCH.needle),                                        '솔잎 (병솔 모양 가지, 빛 받기 전)'],
  ];
  const NO_FLASH = new Set(['τ', 'blink', 'A', 'B', 'lamps', 'sound', 'swing']);
  if (!card) con.innerHTML =
    `<span class="c">// xmas.render() — 이미지 변경 #<span id="cnt">000000</span> · <span id="ctime">00:00</span> / ${TOTAL} · 층 4 (뒤 어둠·뒤 가지·앞 가지·볼과 걸린 가지) · 전선 ${TIERS}줄 · 전구 ${baked.bulbs.length} · <span id="cfps">0</span>fps</span>\n` +
    '<div class="grid">' +
    ROWS.map((r, i) => `<span class="k">${esc(r[0])}</span><span>= ${esc(r[1])}</span><span>→</span><span class="v" id="v${i}"></span><span class="c rc">// ${esc(r[3])}</span>`).join('') +
    `</div><span class="c">// 출력: 640×360 도트 ×3 → 1920×1080 · ${colors}색 팔레트 (pixelcore가 도트마다 빛을 계산한 뒤 가장 가까운 색으로)</span>`;
  const valEls = card ? [] : ROWS.map((_, i) => $('v' + i));
  const cntEl = $('cnt'), ctimeEl = $('ctime'), fpsEl = $('cfps');
  /** @type {string[]} */ const prev = [];
  // 첫 그림은 이 파일이 붙기 전에 이미 그려졌다 → 1부터
  let imgCount = 1, lastConsole = -1e9, dirty = true, lastSec = -1, lastNow = 0, swingWas = 0;
  const flash = (/** @type {HTMLElement} */ el) => { el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); };

  /** 장면이 새 그림을 그릴 때마다 */
  function painted() { imgCount++; dirty = true; }

  function frame(/** @type {number} */ now) {
    const dt = Math.min(0.1, Math.max(0, (now - (lastNow || now)) / 1000)); lastNow = now;
    follow(dt);
    if (card) return;                       // 카드판: 막대·콘솔 없음
    const sec = ctl.sec, tau = sec / T;
    if (sec !== lastSec) {
      lastSec = sec;
      if (!ctl.hold) scrub.value = String(Math.round(tau * 1000));
      clock.textContent = mmss(sec);
    }
    playBtn.textContent = paused() ? '▶' : '❚❚';
    const ss = swing.state(), sw = ss.moving + ss.held;
    if (sw || swingWas) dirty = true;
    swingWas = sw;
    if (!dirty || now - lastConsole < 80) return;   // 바뀐 게 없거나 너무 잦으면 건너뜀 (초당 12번 정도)
    dirty = false; lastConsole = now;
    cntEl.textContent = String(imgCount).padStart(6, '0');
    ctimeEl.textContent = mmss(sec);
    const fps = Math.round(app.fps || 0); fpsEl.textContent = paused() || fps < 1 ? '–' : String(fps);   // 멈춰 있으면 잴 것이 없다
    /** @type {S} */ const s = { tau, sec, a: chanA(tau) };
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
