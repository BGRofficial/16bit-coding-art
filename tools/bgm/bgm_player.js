  // ---------- 배경음 (06_사운드: 곡 + 이 장면 소리를 미리 섞은 반복 파일) — 공통 블록 v2, 원본 tools/bgm/bgm_player.js ----------
  // 운해(v1)와 같은 점: 기본 켬. 열리자마자 재생을 시도하고, 브라우저가 막으면 '♪대기'를 깜빡이며 첫 터치·클릭·키 입력에서 시작한다.
  //   ♪ 버튼·M 키로 켜고 끔, ?bgm=0 이면 끈 채로 시작, 그림을 멈추면 소리도 멈춤.
  // v2에서 더한 점: 소리 속 사건(불똥 '탁', 이음매 '덜컹', 지나가는 차, 돌풍)이 그림과 맞도록
  //   1배속으로 재생하는 동안에는 그림 시계가 소리 시각을 따라간다(크게 어긋나면 바로, 조금이면 0.25초쯤에 걸쳐 맞춤).
  //   사람이 그림을 옮기면(스크러버를 놓을 때·화살표·속도를 1배로 되돌릴 때·__hook.set) 소리를 그 자리로 옮긴다.
  //   ¼~16배에서는 소리는 1배로 그냥 흐르고 그림만 빨라진다.
  // 이 블록 앞에 tau·playing·speed·qs·fract·LOOP_SECONDS·BGM_SECONDS 가, 뒤에 scrubbing 이 있어야 한다.
  const bgm = document.getElementById('bgm');
  const sndBtn = document.getElementById('snd');
  let bgmOn = qs.get('bgm') !== '0';       // ?bgm=0 이면 끈 채로 시작
  let bgmBlocked = false;                   // 자동재생이 막혀 첫 입력을 기다리는 중
  let bgmMissing = false;                   // 소리 파일을 못 찾음
  const wrapHalf = x => x - Math.round(x);  // -0.5 ~ 0.5
  function showBgm() {
    sndBtn.textContent = bgmMissing ? '♪없음' : !bgmOn ? '♪끔' : bgmBlocked ? '♪대기' : '♪켬';
    sndBtn.classList.toggle('on', bgmOn && !bgm.paused);
    sndBtn.classList.toggle('wait', bgmOn && bgmBlocked && !bgmMissing);
    sndBtn.setAttribute('aria-pressed', String(bgmOn));
    sndBtn.title = bgmBlocked ? '화면을 한 번 누르거나 아무 키나 누르면 소리가 시작됩니다' : '배경음 켜기/끄기 (M)';
  }
  function bgmSeek() {                      // 소리를 그림 위치 tau 로 (소리 한 바퀴 안에서 지금 자리와 가장 가까운 같은 위상)
    if (bgmMissing) return;
    const cur = bgm.currentTime || 0;
    const now = cur / LOOP_SECONDS;
    const want = (now + wrapHalf(tau - now)) * LOOP_SECONDS;
    const p = ((want % BGM_SECONDS) + BGM_SECONDS) % BGM_SECONDS;
    if (Math.abs(p - cur) > 0.05) { try { bgm.currentTime = p; } catch (e) { /* 정보를 아직 못 읽음: 재생 시작 때 다시 맞춤 */ } }
  }
  function syncBgm() {
    if (bgmMissing) return;
    if (bgmOn && playing) {
      if (bgm.paused) {
        bgmSeek();
        bgm.play().then(() => { bgmBlocked = false; showBgm(); }, err => {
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
  // 그림 시계 한 걸음: 1배속으로 소리가 흐르는 중이면 소리 시각을 따라가고, 아니면 스스로 간다
  function advance(dt) {
    const free = fract(tau + dt * speed / LOOP_SECONDS);
    if (!(bgmOn && playing && speed === 1 && !scrubbing && !bgm.paused && !bgm.seeking && bgm.readyState >= 3)) return free;
    const target = fract(bgm.currentTime / LOOP_SECONDS);
    const d = wrapHalf(target - free) * LOOP_SECONDS;                 // 어긋남(초)
    if (Math.abs(d) > 0.25) return target;                             // 시작·탭 전환·버벅임: 바로 맞춤
    return fract(free + d * Math.min(1, dt * 4) / LOOP_SECONDS);      // 조금씩 따라감
  }
