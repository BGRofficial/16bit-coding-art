// 저작권 띠: 그림과 조작 막대 사이의 검은 띠. 도트 글자 "© server_7095"가 줄지어 있고,
// 2초마다 한 칸씩 왼쪽으로 밀려 새 글자가 오른쪽에서 들어온다. 글자는 직접 그린 5×7 도트 글꼴(외부 글꼴 없음).
// ?ui=0(그림만)에서는 숨긴다. 움직임 줄이기 설정이면 멈춘 채로 둔다.
(() => {
  const cv = document.getElementById('credit');
  if (!cv) return;
  const root = document.documentElement;
  if (new URLSearchParams(location.search).get('ui') === '0') {
    cv.style.display = 'none'; root.style.setProperty('--crh', '0px'); return;
  }
  const GLYPH = {             // 8줄: 0–6 글자, 7 밑줄 자리
    s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.', '.....'],
    e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.', '.....'],
    r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....', '.....'],
    v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..', '.....'],
    _: ['.....', '.....', '.....', '.....', '.....', '.....', '.....', '#####'],
    7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...', '.....'],
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.', '.....'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..', '.....'],
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.', '.....'],
  };
  const COPY = ['..###..', '.#...#.', '#.###.#', '#.#...#', '#.###.#', '.#...#.', '..###..'];
  const TEXT = 'server_7095';
  const H = 13, TOP = 2, GAP = 20;                       // 띠 높이(도트), 글자 위 여백, 한 덩어리 뒤 빈칸
  const STEP = 1280;                                     // 반응형: 띠 너비 1280px마다 글씨 1배씩 (반올림, 최소 1배)
                                                         // → 1920px 미만 1배(도트 1개 = 1px, 띠 13px), 1920–3199px 2배, 3200px 이상 3배
  const C_TEXT = '#e9e4da', C_COPY = '#8a909a', C_SHADOW = '#262a31';
  const textW = TEXT.length * 6 - 1, copyW = COPY[0].length;
  const ITEM = copyW + 5 + textW + GAP;                  // 한 칸 = © + 사이 + 글자 + 빈칸 (도트)

  // 한 칸을 작은 캔버스에 도트로 한 번만 그려 둔다 (그림자 1도트 → 글자)
  const item = document.createElement('canvas');
  item.width = ITEM; item.height = H;
  const ic = item.getContext('2d');
  const plot = (rows, x0, y0, color) => {
    ic.fillStyle = color;
    rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') ic.fillRect(x0 + x, y0 + y, 1, 1); });
  };
  const paint = (dx, dy, cText, cCopy) => {
    plot(COPY, dx, TOP + dy, cCopy);
    for (let i = 0; i < TEXT.length; i++) plot(GLYPH[TEXT[i]], dx + copyW + 5 + i * 6, TOP + dy, cText);
  };
  paint(1, 1, C_SHADOW, C_SHADOW);
  paint(0, 0, C_TEXT, C_COPY);

  const HOLD = 1.5, PUSH = 0.5, BEAT = HOLD + PUSH;     // 1.5초 멈춤 + 0.5초 밀기 = 2초마다 한 칸
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = cv.getContext('2d');
  let k = 1, last = -1;

  function size() {                                       // 도트 1개 = 기기 픽셀 k개 (정수) → 어느 화면에서도 또렷
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.max(1, Math.round(cv.clientWidth / STEP));   // 글씨는 가장 작게, 아주 넓은 화면에서만 키움
    k = Math.max(1, Math.round(scale * dpr));
    const cssH = (H * k / dpr) + 'px';
    if (cv.style.height !== cssH) { cv.style.height = cssH; root.style.setProperty('--crh', cssH); }
    const w = Math.max(1, Math.round(cv.clientWidth * dpr));
    if (cv.width !== w || cv.height !== H * k) { cv.width = w; cv.height = H * k; }
    last = -1;
  }
  function draw(off) {                                    // off: 밀린 양(도트, 0..ITEM-1)
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    const step = ITEM * k;
    for (let x = -off * k; x < cv.width; x += step) ctx.drawImage(item, 0, 0, ITEM, H, x, 0, step, H * k);
  }
  function offsetAt(sec) {
    const f = sec % BEAT;
    return f < HOLD ? 0 : Math.round(ease((f - HOLD) / PUSH) * ITEM) % ITEM;
  }
  let raf = 0;
  function frame(now) {
    const off = reduce.matches ? 0 : offsetAt(now / 1000);
    if (off !== last) { draw(off); last = off; }
    raf = reduce.matches ? 0 : requestAnimationFrame(frame);
  }
  function restart() { size(); if (!raf) raf = requestAnimationFrame(frame); }
  new ResizeObserver(restart).observe(cv);
  addEventListener('resize', restart);
  reduce.addEventListener?.('change', restart);
  restart();
  window.__credit = { ITEM, H, BEAT, offsetAt, scale: () => k / (window.devicePixelRatio || 1), draw: (o) => { draw(o); last = o; } };   // 시험용 훅
})();
