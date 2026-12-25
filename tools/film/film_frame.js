// 필름 틀 (공용 블록 v2, 원본 tools/film/film_frame.js) — 2026-12-25
// 그림을 얇은 필름 띠로 감싼다. 두 가지 배치(script 태그 data-cut):
// - 기본(v1): 세로 화면(휴대폰) = 3:4 컷이 위아래로 이어진 세로 띠, 가로 화면 = 4:3 컷이 옆으로 이어진 가로 띠.
//   띠 두께를 조금 조절해 컷이 딱 n장 들어가면 그렇게, 안 되면 가운데 한 장을 온전히 두고 앞뒤 컷은 화면 끝에서 잘린 채 이어진다.
//   그림(#stage)은 띠 안쪽 전체에 한 장으로 그려지고 컷 사이 틈·모서리만 필름이 가린다.
// - data-cut="one"(v2, 사용자 "프레임 하나당 작품 한 개, 가로 1920x1080 · 세로 1080x1920 비율"): 가운데 컷 하나에 작품 한 장.
//   세로 화면 = 9:16 컷, 가로 화면 = 16:9 컷. 그림(#stage)은 그 컷 자리에만 그려지고, 앞뒤로 보이는 컷은 빈 필름.
//   화면이 컷보다 뭉툭하면(아이패드·노트북) 길이에 맞추고 띠를 넓히며, 너무 넓어지면 띠는 그대로 두고 필름이 검은 바탕 위에 뜬다.
// 조작 막대·콘솔·저작권 띠는 숨기고, 재생·시각·배경음·배속·8/16비트는 숨은 원래 버튼을 대신 눌러 준다(작품 코드는 그대로).
// ?ui=0(그림만)·?ui=console(예전 화면)이면 아무것도 하지 않는다.
// 넣기: add_film.py (script 태그의 data-no·data-title·data-stage·data-hint·data-fit으로 작품 번호·제목·그림 자리·힌트·배치를 받음).
(() => {
  const ui = new URLSearchParams(location.search).get('ui');
  if (ui === '0' || ui === 'console') return;
  const me = document.currentScript, ds = (me && me.dataset) || {};
  const root = document.documentElement;
  root.classList.add('film');
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const one = ds.cut === 'one';                          // 컷 하나 = 작품 한 장 (v2)
  const RATIO = one ? 16 / 9 : 4 / 3;                    // 컷의 긴 변 ÷ 짧은 변 (v1 세로 3:4·가로 4:3, v2 세로 9:16·가로 16:9)
  const SPEEDS = [0.25, 0.5, 1, 2, 4, 8, 16];
  const lab = v => (v === 0.25 ? '¼' : v === 0.5 ? '½' : String(v));
  const no = ds.no || '', title = ds.title || document.title;
  const workN = parseInt(no.replace(/\D/g, ''), 10) || 1;  // v2: 가운데 컷 번호 = 작품 번호 (A05 → 5), 앞뒤 빈 컷은 4·6
  const centerOnly = ds.fit === 'center';                // 주인공이 화면 한가운데인 작품: 컷 사이 틈이 가운데를 가르지 않게 늘 가운데 한 장
  const [hintM, hintT] = (ds.hint || '').split('|');

  const stage = $(ds.stage || '#stage');
  if (stage && stage.id !== 'stage') {                   // #stage가 아닌 작품은 같은 자리를 글자로 지정
    Object.assign(stage.style, { position: 'fixed', left: 'var(--film-l)', right: 'var(--film-r)', top: 'var(--film-t)', bottom: 'var(--film-b)' });
  }
  $('#credit')?.remove();                                // 저작권은 필름 가장자리 글자로 옮김 (띠 그리기도 멈춤)

  // ---------- 숨은 원래 조작 ----------
  const H = { play: $('#play'), snd: $('#snd'), bit: $('#bit'), rst: $('#reset'), clock: $('#clock') };
  const sBtns = [...document.querySelectorAll('[data-s]')];

  // ---------- 필름 그리기 ----------
  const film = document.createElement('div');
  film.id = 'film';
  film.innerHTML =
    '<svg class="base" aria-hidden="true"><defs><pattern id="filmGrain" patternUnits="userSpaceOnUse" width="160" height="160">' +
      '<image width="160" height="160"></image></pattern></defs>' +
      '<path class="bk" fill-rule="evenodd"></path><path class="fb" fill-rule="evenodd"></path><path class="fe"></path>' +
      '<path class="fg" fill-rule="evenodd" fill="url(#filmGrain)"></path></svg>' +
    '<div class="edge ea" role="toolbar" aria-label="조작">' +
      `<span class="ttl"><b>${esc(no)}</b><i>${esc(title)}</i></span>` +
      '<button class="b play" aria-label="재생·정지 (Space)"><span class="pl">▶ PLAY</span><span class="clk"></span></button>' +
      (hintM ? `<span class="hint"><span class="m">${esc(hintM)}</span><span class="t">${esc(hintT || hintM)}</span></span>` : '') +
      '<span class="sp"></span>' +
      '<button class="b snd" aria-label="배경음 켜기·끄기 (M)">♪ ON</button>' +
      '<span class="spd"><button class="b sx" aria-label="재생 속도 고르기" aria-expanded="false">×1</button><span class="opts">' +
        SPEEDS.map(v => `<button class="b" data-v="${v}" aria-label="${lab(v)}배">${lab(v)}</button>`).join('') +
      '</span></span>' +
      '<button class="b bit" aria-label="색 단계 바꾸기 (8비트·16비트)">16BIT</button>' +
      '<button class="b rst" aria-label="처음 시점으로">↺ VIEW</button>' +
    '</div>' +
    '<div class="edge eb" aria-hidden="true"></div>';
  document.body.appendChild(film);
  const svg = film.querySelector('svg'), eb = film.querySelector('.eb');
  const P = { bk: film.querySelector('.bk'), fb: film.querySelector('.fb'), fe: film.querySelector('.fe'), fg: film.querySelector('.fg') };
  {                                                      // 필름 바탕의 입자: 160px 잡음 한 장을 만들어 무늬로 깔아 둠(한 번만)
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d'), im = x.createImageData(160, 160), px = im.data;
    for (let i = 0; i < px.length; i += 4) {
      const n = Math.random(), dust = Math.random() < 0.0015;   // 고운 입자 + 드문 먼지 점
      px[i] = 255; px[i + 1] = 214; px[i + 2] = 178;
      px[i + 3] = dust ? 70 : Math.round(n * n * 26);
    }
    x.putImageData(im, 0, 0);
    const img = film.querySelector('image'), url = c.toDataURL('image/png');
    img.setAttribute('href', url);
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
  }
  const E = {
    play: film.querySelector('.play'), pl: film.querySelector('.pl'), clk: film.querySelector('.clk'),
    snd: film.querySelector('.snd'), spd: film.querySelector('.spd'), sx: film.querySelector('.sx'),
    bit: film.querySelector('.bit'), rst: film.querySelector('.rst'),
  };
  E.play.hidden = !H.play;
  E.snd.hidden = !H.snd;
  E.spd.hidden = !sBtns.length;
  E.bit.hidden = !H.bit;
  E.rst.hidden = !H.rst;
  E.clk.hidden = !H.clock;

  let lastKey = '';
  function layout() {
    const vw = root.clientWidth, vh = root.clientHeight;
    const port = vh >= vw;
    const L = port ? vh : vw, X = port ? vw : vh;        // L 띠 방향 길이, X 가로지르는 폭
    const key = vw + 'x' + vh;
    if (key === lastKey) return;
    lastKey = key;
    const g = Math.round(Math.min(port ? 24 : 26, Math.max(12, X * (port ? 0.042 : 0.028)))); // 컷 사이 틈 (실제 필름처럼 넉넉히)
    const b0 = Math.round(Math.min(44, Math.max(26, X * (port ? 0.085 : 0.05)))); // 띠 기본 두께
    const bMax = Math.max(b0, X * (port ? 0.125 : 0.075));
    let b = b0, len, cross, off = 0, center = -1;        // off: 필름이 바탕 위에 뜰 때 화면 끝에서 띠까지 (v2)
    const starts = [];
    if (one) {
      cross = X - 2 * b0;
      len = Math.round(cross * RATIO);
      if (len + 2 * g > L) {                             // 화면이 컷보다 뭉툭함 → 컷 길이를 화면에 맞추고 띠를 넓힘
        len = L - 2 * g;
        cross = Math.round(len / RATIO);
        if ((X - cross) % 2) cross -= 1;                 // 그림 자리를 정수 픽셀로
        b = (X - cross) / 2;
        if (b > b0 * 1.5) { off = b - b0; b = b0; }      // 띠가 너무 넓어지면 띠는 그대로, 필름이 바탕 위에 뜸
      } else {
        const bb = (X - (L - 2 * g) / RATIO) / 2;        // 컷 한 장이 딱 맞는 두께가 있으면 그렇게
        if (bb >= 22 && bb <= bMax) {
          len = L - 2 * g;
          cross = Math.round(len / RATIO);
          if ((X - cross) % 2) cross -= 1;
          b = (X - cross) / 2;
        }
      }
      const s0 = Math.round((L - len) / 2), p = len + g;
      let s = s0;
      while (s > 0) s -= p;
      for (; s < L; s += p) if (s + len > 0) { if (s === s0) center = starts.length; starts.push(s); }
    } else {
      let fit = null;
      for (let n = 1; n <= (centerOnly ? 0 : 6); n++) {  // 컷 n장이 틈까지 딱 맞는 두께를 찾는다
        const ln = (L - (n + 1) * g) / n, bb = (X - ln / RATIO) / 2;
        if (bb >= 22 && bb <= bMax && (!fit || Math.abs(bb - b0) < Math.abs(fit.b - b0))) fit = { n, b: bb, len: ln };
      }
      if (fit) {
        b = fit.b; len = fit.len;
        for (let i = 0; i < fit.n; i++) starts.push(g + i * (len + g));
      } else {                                           // 못 맞추면 가운데 한 장 + 앞뒤로 잘린 컷
        len = (X - 2 * b) * RATIO;
        const p = len + g;
        let s = (L - len) / 2;
        while (s > 0) s -= p;
        for (; s < L; s += p) if (s + len > 0) starts.push(s);
      }
      cross = X - 2 * b;
    }
    const e0 = off + b;                                  // 화면 끝에서 컷 구멍까지 (가로지르는 방향)
    const r = Math.min(12, Math.max(4, cross * 0.022));  // 컷 모서리 둥글기
    const fs = Math.round(Math.min(17, Math.max(11, b * 0.4)));

    film.classList.toggle('port', port);
    film.classList.toggle('land', !port);
    film.style.setProperty('--bw', b + 'px');
    film.style.setProperty('--off', off + 'px');
    film.style.setProperty('--fs', fs + 'px');
    film.style.setProperty('--pad', Math.round(Math.max(g, starts[0] > 0 ? starts[0] : g) + r + 6) + 'px');
    if (one) {                                           // 그림 = 가운데 컷 자리만
      const s0 = starts[center], a = e0 + 'px', z = (X - e0 - cross) + 'px', u = s0 + 'px', w = (L - s0 - len) + 'px';
      root.style.setProperty('--film-l', port ? a : u);
      root.style.setProperty('--film-r', port ? z : w);
      root.style.setProperty('--film-t', port ? u : a);
      root.style.setProperty('--film-b', port ? w : z);
    } else {
      root.style.setProperty('--film-l', port ? b + 'px' : '0px');
      root.style.setProperty('--film-r', port ? b + 'px' : '0px');
      root.style.setProperty('--film-t', port ? '0px' : b + 'px');
      root.style.setProperty('--film-b', port ? '0px' : b + 'px');
    }

    // 필름 바탕 = 필름 띠 − 둥근 컷 구멍들 (evenodd). v2는 가운데 컷만 구멍, 앞뒤 컷은 그 위에 빈 필름으로 칠함
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const rr = (x, y, w, h) =>
      `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
      `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    const f = v => Math.round(v * 100) / 100;
    const cut = s => port ? rr(f(e0), f(s), f(cross), f(len)) : rr(f(s), f(e0), f(len), f(cross));
    const full = `M0 0H${vw}V${vh}H0Z`;
    const strip = port ? `M${f(off)} 0H${f(vw - off)}V${vh}H${f(off)}Z` : `M0 ${f(off)}H${vw}V${f(vh - off)}H0Z`;
    let d = off ? strip : full;
    let blank = '';
    starts.forEach((s, i) => { if (one && i !== center) blank += cut(s); else d += cut(s); });
    P.bk.setAttribute('d', off ? full + strip : '');      // 필름이 뜰 때 바깥 바탕 (evenodd로 띠 자리는 비움)
    P.fb.setAttribute('d', d);
    P.fe.setAttribute('d', blank);
    P.fg.setAttribute('d', d);

    // 컷마다 번호 · © server_7095 16BIT · 번호A
    let html = '';
    starts.forEach((s, i) => {
      const k = one ? Math.max(0, workN + i - center) : i + 1, at = (v, cls, body, shift) =>
        `<span class="${cls}" style="${port ? 'top' : 'left'}:${f(v)}px;transform:translate${port ? 'Y' : 'X'}(${shift}%)">${body}</span>`;
      html += at(s + r + 6, 'n', k, 0) +
              at(s + len / 2, 'mk', '© server_7095<em>16BIT</em>', -50) +
              at(s + len - r - 6, 'a', k + 'A', -100);
    });
    eb.innerHTML = html;
  }

  // ---------- 상태 읽어 글자로 ----------
  function render() {
    if (H.play) {
      const on = /❚|⏸/.test(H.play.textContent);
      E.pl.textContent = on ? '▶ PLAY' : '❚❚ PAUSE';
      E.play.classList.toggle('dim', !on);
      E.play.setAttribute('aria-pressed', String(on));
    }
    if (H.clock) E.clk.textContent = H.clock.textContent.trim();
    if (H.snd) {
      const miss = H.snd.disabled, wait = H.snd.classList.contains('wait');
      const on = H.snd.getAttribute('aria-pressed') !== 'false' && !/끔|off/i.test(H.snd.textContent);
      E.snd.textContent = miss ? '♪ —' : !on ? '♪ OFF' : wait ? '♪ TAP' : '♪ ON';
      E.snd.classList.toggle('wait', !miss && on && wait);
      E.snd.classList.toggle('dim', miss || !on);
      E.snd.setAttribute('aria-pressed', String(on));
    }
    if (sBtns.length) {
      const cur = sBtns.find(x => x.classList.contains('on'));
      const v = cur ? parseFloat(cur.dataset.s) : 1;
      E.sx.textContent = '×' + lab(v);
      film.querySelectorAll('.opts .b').forEach(x => x.classList.toggle('on', parseFloat(x.dataset.v) === v));
    }
    if (H.bit) E.bit.textContent = (H.bit.textContent.match(/\d+/) || ['16'])[0] + 'BIT';
  }

  // ---------- 누르면 숨은 원래 버튼을 대신 누름 ----------
  const press = el => { if (el && !el.disabled) el.click(); render(); setTimeout(render, 250); };
  E.play.onclick = () => press(H.play);
  E.bit.onclick = () => press(H.bit);
  E.rst.onclick = () => press(H.rst);
  // ♪: 작품 코드는 '아무 곳이나 처음 누르면 막힌 소리 시작'을 듣는데(♪ 원래 버튼만 뺌), 이 버튼도 빼야
  // 누르는 순간 켜졌다가 click에서 다시 꺼지지 않는다.
  for (const t of ['pointerdown', 'touchend', 'mousedown']) E.snd.addEventListener(t, ev => ev.stopPropagation());
  E.snd.onclick = () => press(H.snd);
  let shut = 0;
  const openSpd = v => {
    E.spd.classList.toggle('open', v);
    E.sx.setAttribute('aria-expanded', String(v));
    clearTimeout(shut);
    if (v) shut = setTimeout(() => openSpd(false), 6000);
  };
  E.sx.onclick = () => openSpd(!E.spd.classList.contains('open'));
  film.querySelectorAll('.opts .b').forEach(x => x.onclick = () => {
    press(sBtns.find(s => parseFloat(s.dataset.s) === parseFloat(x.dataset.v)));
    openSpd(false);
  });

  addEventListener('resize', layout);
  new ResizeObserver(layout).observe(root);
  layout();
  render();
  setInterval(render, 250);
  window.__film = { layout: () => { lastKey = ''; layout(); }, render };   // 시험용 훅
})();
