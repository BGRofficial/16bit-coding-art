// @ts-check
// 카드판 v-1.12: 기본 화면이 되면 작은 도트 산타가 보이는 화면의 오른쪽 아래 끝에서 걸어 나와 멈추고, 앞으로 돌아 손을 흔들며
// 말풍선 "볼 오너먼트를 튕겨보세요"를 2초 동안 띄운 뒤 오른쪽으로 돌아 다시 걸어 들어간다(사용자 요청, v-1.13부터 그 앞에 점프 1초).
// 산타 = 키 27도트 도트 그림(빨간 고깔모자·흰 방울, 흰 수염, 빨간 옷·흰 털 단, 검은 허리띠·금 버클, 검은 장갑·장화).
// 옆모습(왼쪽을 봄, 오른쪽은 거울) 걷기 4장 + 앞모습 1장 + 손 흔들기 2장을 몸·다리·팔 조각으로 맞춘다(아래 BODY·LEGS·ARM·FRONT).
// 앞에서 오는 방 불빛 쪽(왼쪽 위)이 밝고 반대가 어두운 칸을 그려 두고, 빛은 엔진이 계산한다(방 불빛 + 가까운 전구, 깊이는 볼보다 앞).
// (엔진 인물 도구 createBiped로 키 28도트를 먼저 만들어 봤으나 수염·모자가 뭉개져 산타로 읽히지 않아 직접 그린 도트로 바꿈)
// 말풍선은 화면 맨 위 UI 층(빛·팔레트 없이 정확한 색): 글씨는 도트 글꼴 Galmuri11(이민서, SIL OFL 1.1)의 글자 11개를
// 그대로 옮긴 비트맵(글꼴 파일은 넣지 않음, galmuri 2.40.3의 Galmuri11.bdf에서 뽑음, https://github.com/quiple/galmuri).
// 자리는 그림 전체가 아니라 '지금 보이는 곳' 기준(휴대폰 가로처럼 그림 위아래가 잘리는 화면에서도 보이게).
// v-1.13: 인트로에서도 같은 산타가 트리가 나온 뒤 걸어 나와 "트리를 눌러 들어가세요."라고 말함. 인트로는 엔진이 멈춰 있어
// card.js가 기본 화면과 같은 자리·크기의 2D 캔버스에 paintAt()으로 그림(빛 계산 없이 칸 색 그대로), 발은 인트로의 쌓인 눈 위(ground)
// v-1.13(사용자 "말풍선이 띄워질때 눈에 띄게 산타랑 말풍선이 2번 점프하는 모션을 1초 먼저, 그다음 2초간 말풍선"): 앞으로 돌면 말풍선이 뜨고
// 1초 동안 산타와 말풍선이 같이 두 번 뛰어오른 뒤(한 번 0.5초, 8도트, 공중에선 한 손을 번쩍) 2초 동안 손을 흔들며 말풍선. 인트로·기본 화면 둘 다
import { makeStyle, Z } from './engine/pixelcore.js';
import { W, H } from './period.js';

/** 걸음 빠르기(도트/초) · 보이는 화면 오른쪽 끝에서 멈추는 자리까지(도트) · 말풍선 시간(초) · 도는 데 한 칸(초) · 손 흔들기 한 번(초) · 걸음 한 장(도트)
 * · 말풍선 앞 점프: 시간(초) · 횟수 · 높이(도트) (v-1.13) */
export const SANTA = { H: 27, speed: 30, stop: 44, say: 2, turn: 0.12, wave: 0.22, step: 5, hop: 1, hops: 2, hopH: 8 };

const COL = /** @type {Record<string, number>} */ ({
  K: 0x1b0a03, R: 0xc3221e, r: 0x8a1612, L: 0xe8473a, W: 0xf7efe0, w: 0xc9bba4,
  S: 0xf4b48e, s: 0xd08462, P: 0xe2705d, E: 0x1b0a03, G: 0xeab43c, B: 0x2a1c16, b: 0x55463c, M: 0x3a2a22,
});
// 옆모습 몸 (위 22줄, 왼쪽을 봄)
const BODY = [
  '.........KKKKK........', '.......KKLRRRRK.......', '......KLRRRRRRRK......', '.....KLRRRRRRRRRK.....',
  '.....KRRRRRRRRRRRKKK..', '....KWWWWWWWWWWKRRKWK.', '....KWWWWWWWWWWWKKWWWK', '...KSSSSSSSSWWWK..KWK.',
  '...KSESSSSSSSWWK...K..', '..KPPSSSSSSssWwK......', '..KWWPSSWWSssWWK......', '.KWWWWWWWWWWWWWK......',
  '.KWWWWWWWWWWWWwK......', '..KWWWWWWWWWWwRRK.....', '..KRWWWWWWWWwRRRRK....', '.KLRRWWWWWWwRRRRRrK...',
  '.KLRRRRWWwwRRRRRRrK...', '.KLRRRRRRRRRRRRRRrK...', '.KLRRRRRRRRRRRRRRrK...', '.KKKKKKKKGGKKKKKKKK...',
  '...KLRRRRRRRRRRRrK....', '...KWWWWWWWWWWWWwK....',
];
// 옆모습 다리 (아래 5줄): 서기 · 벌림(걸음 1·3장) · 모음(걸음 2·4장, 몸 1도트 위)
const LEGS = {
  stand: ['....KRRRrK.KRRRrK.....', '....KRRRrK.KRRRrK.....', '...KBBBBBK.KBBBBK.....', '..KBbBBBBK.KBbBBBK....', '..KKKKKKK..KKKKKKK....'],
  apart: ['...KRRRrK...KRRRrK....', '..KRRRrK.....KRRRrK...', '.KBBBBBK.....KBBBBK...', 'KBbBBBBK.....KBbBBBK..', 'KKKKKKK......KKKKKKK..'],
  pass: ['......KRRRrK..........', '......KRRRrK..........', '.....KBBBBBK..........', '....KBbBBBBK..........', '....KKKKKKKK..........'],
};
// 앞쪽 팔 (몸 위에 겹침): [줄들, 왼쪽 칸, 위 줄]
const ARM = {
  mid: [['KRRK', 'KRRK', 'KRrK', 'KWWK', 'KMMK', '.KK.'], 9, 14],
  fwd: [['..KRRK', '.KRRK.', 'KRrK..', 'KWWK..', 'KMMK..', '.KK...'], 6, 14],
  back: [['KRRK..', '.KRRK.', '..KRrK', '..KWWK', '..KMMK', '...KK.'], 10, 14],
};
// 앞모습 (27줄 × 26칸, 그릴 때 왼쪽에 2칸 여유)
const FRONT = [
  '...........KKKK...........', '.........KKLRRRKK.........', '........KLRRRRRRRK........', '.......KLRRRRRRRRRKKK.....',
  '......KLRRRRRRRRRRRRRKK...', '.....KWWWWWWWWWWWWWWKRRK..', '.....KWWWWWWWWWWWWWWK.KWWK', '......KSSSSSSSSSSSSK..KWWK',
  '......KSSESSSSSSESSK...KK.', '.....KPPSSSSPPSSSSPPK.....', '.....KWWWWWWSSWWWWWWK.....', '....KWWWWWWWWWWWWWWWWK....',
  '....KWWWWWWWWWWWWWWWWK....', '...KRKWWWWWWWWWWWWWWKRK...', '..KLRRKWWWWWWWWWWWWKRRrK..', '.KLRRRRKWWWWWWWWWWKRRRRrK.',
  '.KLRRRRRKWWWWWWWWKRRRRRrK.', '.KLRKRRRRKWWWWWWKRRRRKRrK.', '.KLRKRRRRRKWWWWKRRRRRKRrK.', '.KMMKKKKKKKGGGGKKKKKKKMMK.',
  '..KKLRRRRRRRRRRRRRRRRrKK..', '....KWWWWWWWWWWWWWWWWK....', '......KRRRrK..KRRRrK......', '......KRRRrK..KRRRrK......',
  '.....KBBBBBK..KBBBBBK.....', '....KBbBBBBK..KBbBBBBK....', '....KKKKKKKK..KKKKKKKK....',
];
// 손 흔들기: 앞모습에서 보는 사람 쪽 왼팔을 들어 올림 (줄 → [칸, 글자], '_' = 지움, '.' = 그대로)
/** @type {Record<number, [number, string]>} */
const WAVE0 = { 6: [2, '_KK'], 7: [2, 'KMMK'], 8: [2, 'KWWK'], 9: [2, 'KRRK'], 10: [2, 'KRRK'], 11: [2, 'KRRK'], 12: [2, 'KRRRK'], 13: [2, '_KRRRK'],
  15: [2, '__KLRRR'], 16: [2, '__KLRRRR'], 17: [2, '__KLRRRRR'], 18: [2, '__KLRRRRRR'], 19: [2, '__KKK'], 20: [2, '___KL'] };
/** @type {Record<number, [number, string]>} */
const WAVE1 = { ...WAVE0, 5: [0, '_KK'], 6: [0, 'KMMK_'], 7: [0, 'KWWK__'], 8: [0, '_KRRK_'], 9: [0, '__KRRK'], 10: [0, '__KRRK'] };

/** 글자 줄들 → 가로 연속 칸 목록 [x, y, 길이, 색] (거울이면 좌우 뒤집음) @param {string[]} rows @param {boolean} mirror */
function runs(rows, mirror) {
  const w = Math.max(...rows.map((r) => r.length)), out = [];
  for (let y = 0; y < rows.length; y++) {
    const row = mirror ? rows[y].padEnd(w, '.').split('').reverse().join('') : rows[y];
    for (let x = 0; x < row.length;) {
      const c = row[x];
      if (!(c in COL)) { x++; continue; }
      let n = 1; while (row[x + n] === c) n++;
      out.push([x, y, n, COL[c]]); x += n;
    }
  }
  return { w, h: rows.length, runs: out };
}
/** @param {string} legs @param {string} arm @param {boolean} up 몸 1도트 위 */
function side(legs, arm, up) {
  const g = [...BODY, .../** @type {Record<string, string[]>} */ (LEGS)[legs]].map((r) => r.split(''));
  const [a, cx, cy] = /** @type {[string[], number, number]} */ (/** @type {any} */ (ARM)[arm]);
  a.forEach((row, dy) => row.split('').forEach((c, dx) => { if (c !== '.') g[cy + dy][cx + dx] = c; }));
  const rows = g.map((r) => r.join(''));
  return up ? [...rows.slice(1, 22), rows[22], ...rows.slice(22)] : rows;   // 몸이 1도트 오르고 다리가 한 줄 길어짐
}
/** @param {Record<number, [number, string]> | null} patch */
function front(patch) {
  const g = FRONT.map((r) => ('..' + r).split(''));
  if (patch) for (const [y, [x0, s]] of Object.entries(patch)) s.split('').forEach((c, i) => { if (c !== '.') g[+y][x0 + i] = c === '_' ? '.' : c; });
  return g.map((r) => r.join(''));
}
// 장면별 그림 (왼쪽을 보는 것 + 거울). 기준 칸 ax = 발 사이 가운데
const SIDE = [side('apart', 'fwd', false), side('pass', 'mid', true), side('apart', 'back', false), side('pass', 'mid', true)];
export const SPR = {
  walkL: SIDE.map((r) => ({ ...runs(r, false), ax: 10 })), walkR: SIDE.map((r) => ({ ...runs(r, true), ax: 11 })),
  standL: { ...runs(side('stand', 'mid', false), false), ax: 10 }, standR: { ...runs(side('stand', 'mid', false), true), ax: 11 },
  front: { ...runs(front(null), false), ax: 14 }, wave: [front(WAVE0), front(WAVE1)].map((r) => ({ ...runs(r, false), ax: 14 })),
};
const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 36, emisGI: null, outline: null, shade: 'flat' });   // emis 36: 아래쪽 어두운 솔잎 앞에서도 흰 털이 회색으로 죽지 않게 조금만 스스로 밝음

// ---- 말풍선 글씨: Galmuri11 글자 비트맵 (12칸 × 11줄, 한 줄 = 16진 세 자리, 왼쪽 칸이 높은 비트) ----
const GLYPH = {
  볼: '4047fc4047fc040ffe7fc0047fc4007fc', 오: '1f02084044044042081f0040040ffe000', 너: '80480480480487c804804804804fe4004',
  먼: 'fc484484485c844fc40044044004007fc', 트: '7fc4004007fc4004007fc000000ffe000', 를: '7fc0047fc400ffe0007fc0047fc4007fc',
  튕: '7e44047e44047e4004ff40803f84043f8', 겨: 'fc404404405c04408409c104204c04004', 보: '4044047fc4044044047fc040040ffe000',
  세: '114114114114174294294454454834014', 요: '1f02084044044042081f0110110ffe000',
  // v-1.13 인트로 말풍선 "트리를 눌러 들어가세요."
  리: 'fc4044044044fc4804804804804fe4004', 눌: '4004007fc000ffe0407fc0047fc4007fc', 러: 'fc4044044044fdc804804804804fe4004',
  들: '7fc4007fc000ffe0007fc0047fc4007fc', 어: '38444482482483c824824824444384004', 가: 'fc4044044044044086084104204c04004',
  '.': '000000000000000000000000000000400',
  // v-1.14 가운데 볼 산타 "hi"
  h: '800800800b80c40840840840840840840', i: '000400000400400400400400400400400',
  // v-1.23 아래 장면 산타 "상자를 눌러줘"
  상: '1041041062844448240003f84044043f8', 자: 'fe4104104104284286284444444824004', 줘: 'fe4104104284c64004ff410413c104104',
};
const GH = 11, ADV = 12, SPACE = 5;
/** 글자 너비가 12가 아닌 것 (Galmuri11 DWIDTH) */
const ADVS = /** @type {Record<string, number>} */ ({ '.': 4, h: 7, i: 4 });
const adv = (/** @type {string} */ c) => (c === ' ' ? SPACE : ADVS[c] || ADV);
/** 한 줄 글씨 → 0/1 비트맵 @param {string} s */
export function textBits(s) {
  let w = 0;
  for (const c of s) w += adv(c);
  w -= 1;                                                  // 마지막 글자 뒤 빈칸 1줄은 뺌
  const bits = new Uint8Array(w * GH);
  let x = 0;
  for (const c of s) {
    if (c === ' ') { x += SPACE; continue; }
    const g = /** @type {Record<string, string>} */ (GLYPH)[c];
    for (let y = 0; y < GH; y++) {
      const row = parseInt(g.slice(y * 3, y * 3 + 3), 16);
      for (let i = 0; i < ADV; i++) if (row & (1 << (11 - i)) && x + i < w) bits[y * w + x + i] = 1;
    }
    x += adv(c);
  }
  return { bits, w };
}
/** 기본 화면 말풍선: 넓은 화면 한 줄 · 좁은 화면 두 줄 */
export const SAY_BALL = { one: '볼 오너먼트를 튕겨보세요', two: ['볼 오너먼트를', '튕겨보세요'] };
/** 인트로 말풍선 (v-1.13) */
export const SAY_TREE = { one: '트리를 눌러 들어가세요.', two: ['트리를 눌러', '들어가세요.'] };
/** 아래 장면 말풍선 (v-1.23, 내려선 산타) */
export const SAY_BOX = '상자를 눌러줘';
const BUB = { padX: 5, padY: 4, gap: 3, fill: 0xf7efdc, ink: 0x2a1607, edge: 0x1b0a03, shade: 0xc9b896, tail: 4 };

/**
 * 말풍선 하나 (UI 층: ui.rect · ui.bitmap, 정확한 색). 오른쪽 끝을 산타 머리 오른쪽에 맞추고 머리 위로, 보이는 곳(v) 안으로 당김. 꼬리는 산타 머리 쪽
 * @param {any} ui @param {{ bits: Uint8Array, w: number }[]} lines 줄마다 textBits @param {number} ax 산타 x(발 사이 가운데) @param {number} headTop 머리 위 끝 − 1
 * @param {{ x0: number, y0: number, x1: number, y1: number }} v 보이는 곳 @param {number} pop 처음 톡 튀어나올 때 아래로 내림(도트)
 */
export function drawBubble(ui, lines, ax, headTop, v, pop) {
  let tw = 0; for (const l of lines) tw = Math.max(tw, l.w);
  const bw = tw + BUB.padX * 2, bh = lines.length * GH + (lines.length - 1) * BUB.gap + BUB.padY * 2;
  const x = Math.max(v.x0 + 3, Math.min(v.x1 - 3 - bw, Math.round(ax) + 12 - bw));
  const y = Math.max(v.y0 + 3, headTop - BUB.tail - bh) + pop;
  const E = BUB.edge, F = BUB.fill;
  // 테두리(모서리 1도트 깎음) → 바탕 → 아래 그늘 1줄
  ui.rect(x + 1, y, bw - 2, 1, E); ui.rect(x + 1, y + bh - 1, bw - 2, 1, E); ui.rect(x, y + 1, 1, bh - 2, E); ui.rect(x + bw - 1, y + 1, 1, bh - 2, E);
  ui.rect(x + 1, y + 1, bw - 2, bh - 2, F);
  ui.rect(x + 2, y + bh - 2, bw - 4, 1, BUB.shade);
  // 꼬리: 산타 머리 쪽으로 (아래로 4줄, 오른쪽으로 기울어짐)
  const tx = Math.max(x + 4, Math.min(x + bw - 8, Math.round(ax) - 2));
  for (let i = 0; i < BUB.tail; i++) {
    const w = BUB.tail - i, ty = y + bh - 1 + i;
    ui.rect(tx + i, ty, w + 1, 1, E);
    if (w > 1) ui.rect(tx + i + 1, ty, w - 1, 1, i === 0 ? BUB.shade : F);
  }
  let ly = y + BUB.padY;
  for (const l of lines) { ui.bitmap(l.bits, l.w, GH, x + Math.round((bw - l.w) / 2), ly, BUB.ink); ly += GH + BUB.gap; }
}

/**
 * @param {{ app: any, view: HTMLCanvasElement, reduce: boolean, say?: { one: string, two: string[] }, ground?: (x: number) => number | null,
 *   shadow?: { c: number, a: number }, frame?: () => { x: number, y: number, scale: number, cw: number, ch: number } }} o
 *   say = 말풍선 글 (기본 SAY_BALL) · ground = 그 x(도트)에서 발이 닿는 줄(도트), 없으면 보이는 화면 아래 끝에서 2도트 위
 *   · shadow = 발밑 그림자 색·알파 (엔진 밖에서 그릴 때만, 엔진은 그림자를 스스로 셈)
 *   · frame = 그림 칸 자리(x·y·scale, 캔버스 너비·높이 cw·ch, 같은 단위). 없으면 엔진의 renderer.layout과 view 크기 (인트로 동안은 엔진이 멈춰 이 값이 맞지 않음)
 */
export function createSanta({ app, view, reduce, say = SAY_BALL, ground, shadow, frame }) {
  const LINE1 = [textBits(say.one)], LINE2 = say.two.map(textBits);
  let t0 = -1, fixed = -1;
  /** @type {{ w: number, h: number, runs: number[][], ax: number } | null} */ let spr = null;
  const st = { on: false, x: 0, y: 0, lift: 0, phase: '', say: false, sayT: 0, vis: { x0: 0, y0: 0, x1: W, y1: H } };

  /** 지금 화면에 보이는 그림 범위(도트): 엔진이 그림을 캔버스를 덮게 키워 가운데에 둔 자리(renderer.layout)로 셈 */
  function visible() {
    const L = frame ? frame() : app.renderer.layout, v = st.vis;
    if (!L || !L.scale) return v;
    const cw = frame ? L.cw : view.width, ch = frame ? L.ch : view.height;
    v.x0 = Math.max(0, Math.ceil(-L.x / L.scale)); v.y0 = Math.max(0, Math.ceil(-L.y / L.scale));
    v.x1 = Math.min(W, Math.floor((cw - L.x) / L.scale)); v.y1 = Math.min(H, Math.floor((ch - L.y) / L.scale));
    return v;
  }
  /** s초 때의 자리·그림 (순수 함수: 같은 s면 같은 그림) @param {number} s */
  function place(s) {
    const v = visible();
    const xOff = v.x1 + 14, xStop = v.x1 - SANTA.stop, dist = xOff - xStop;
    const tin = reduce ? 0 : dist / SANTA.speed, tt = reduce ? 0 : SANTA.turn;
    const s1 = tin + tt, sh = s1 + SANTA.hop, s2 = sh + SANTA.say, s3 = s2 + tt, s4 = s3 + tin;
    st.say = false; st.lift = 0;
    const walk = (/** @type {number} */ d, /** @type {any[]} */ set) => set[Math.floor(d / SANTA.step) % 4];   // 5도트마다 다음 장 (걸음이 미끄러지지 않게)
    if (s < tin) { st.phase = 'in'; const d = SANTA.speed * s; st.x = xOff - d; spr = walk(d, SPR.walkL); }          // 걸어 나옴 (왼쪽을 봄)
    else if (s < s1) { st.phase = 'turn'; st.x = xStop; spr = SPR.standL; }                                           // 멈춤
    else if (s < sh) {                                                                                                // 앞으로 돌면 말풍선 + 같이 두 번 점프
      st.phase = 'hop'; st.x = xStop; st.say = true; st.sayT = s - s1;
      const u = ((s - s1) * SANTA.hops / SANTA.hop) % 1;                                                              // 한 번 뛰는 동안 0 → 1
      st.lift = reduce ? 0 : Math.round(SANTA.hopH * 4 * u * (1 - u));
      spr = st.lift >= 2 ? SPR.wave[0] : SPR.front;                                                                   // 공중에선 한 손을 번쩍
    } else if (s < s2) {                                                                                              // 손 흔들기 + 말풍선 2초
      st.phase = 'say'; st.x = xStop; st.say = true; st.sayT = s - s1;
      spr = reduce ? SPR.front : SPR.wave[Math.floor((s - sh) / SANTA.wave) % 2];
    } else if (s < s3) { st.phase = 'turn'; st.x = xStop; spr = SPR.standR; }                                         // 오른쪽으로 돎
    else if (s < s4) { st.phase = 'out'; const d = SANTA.speed * (s - s3); st.x = xStop + d; spr = walk(d, SPR.walkR); }   // 걸어 들어감
    else { st.phase = 'gone'; return false; }
    const g = ground ? ground(Math.round(st.x)) : null;
    st.y = g === null || g === undefined ? v.y1 - 2 : g;
    if (reduce && !st.say) return false;                       // 움직임 줄이기: 걷지도 뛰지도 않고 말풍선 동안만 서 있음
    return true;
  }
  /** 산타 몸 (B.rect(x, y, w, h, 색)) @param {any} B */
  function figure(B) {
    if (!spr) return;
    const x0 = Math.round(st.x) - spr.ax, y0 = st.y - st.lift - spr.h + 1;   // 뛰면 몸만 오르고 그림자는 바닥에
    if (shadow) { const cx = Math.round(st.x); B.rect(cx - 12, st.y, 24, 1, shadow.c, shadow.a); B.rect(cx - 9, st.y + 1, 18, 1, shadow.c, shadow.a * 0.7); }   // 눈 위 그림자
    for (const [x, y, n, c] of spr.runs) B.rect(x0 + x, y0 + y, n, 1, c);
  }
  /** 말풍선 (ui.rect · ui.bitmap, 정확한 색) @param {any} ui */
  function bubble(ui) {
    const v = st.vis;
    drawBubble(ui, v.x1 - v.x0 >= 400 ? LINE1 : LINE2, st.x, st.y - st.lift - SANTA.H - 1, v, st.sayT < 0.06 ? 2 : 0);   // 말풍선도 산타와 같이 뜀
  }

  return {
    /** 시작 (기본 화면이 된 때, card.js) @param {number} now */
    start(now) { t0 = now; st.on = true; },
    /** 멈춤·숨김 (인트로로 돌아갈 때) */
    stop() { t0 = -1; st.on = false; st.phase = ''; },
    /** 캡처용: s초 장면에 고정 (−1 = 풀기) @param {number} s */
    fix(s) { fixed = s; st.on = s >= 0 || t0 >= 0; },
    /** @param {any} r @param {number} now */
    render(r, now) {
      if (!st.on) return;
      const s = fixed >= 0 ? fixed : (now - t0) / 1000;
      if (!place(s) || !spr) { if (st.phase === 'gone' && fixed < 0) st.on = false; st.say = false; return; }
      r.batch.style(S_FIG);
      figure(r.batch);
    },
    /** 말풍선 (UI 층, 정확한 색) @param {any} ui */
    drawUi(ui) { if (st.on && st.say) bubble(ui); },
    /** 엔진 밖(인트로 2D 캔버스)에서 s초 장면을 그림 (v-1.13). 그린 것이 있으면 true @param {number} s @param {any} B @param {any} ui */
    paintAt(s, B, ui) {
      if (s < 0) { st.phase = 'wait'; st.say = false; return false; }
      if (!place(s) || !spr) { st.say = false; return false; }
      figure(B);
      if (st.say) bubble(ui);
      return true;
    },
    state: () => ({ on: st.on, phase: st.phase, x: Math.round(st.x), y: st.y, lift: st.lift, say: st.say, vis: { ...st.vis } }),
  };
}
