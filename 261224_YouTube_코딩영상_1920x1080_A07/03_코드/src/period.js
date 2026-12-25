// @ts-check
// 공통: 그림 크기, 루프 길이, 블랙홀 자리와 하늘이 흐르는 빠르기, 항상 같은 값이 나오는 난수.
// 모든 움직임은 장면 시계(초)의 함수이고, 한 바퀴(T초)에 정수 번 돈다 → 0초와 T초가 같은 그림(이음매 없음).
// 그림 크기(도트). 가로 640×360 ×3 = 1920×1080 (도트 1개 = 3픽셀). v1.2: 32비트 게임기 시절 밀도(v1.1까지 480×270 ×4)
// v1.7(사용자 "가로 프레임은 좋고 세로 프레임은 너무 과하게 확대되어 있어. 핸드폰으로 봐도 불편하지 않게 줄여줘"):
// 그림 칸이 세로면(필름 틀의 휴대폰 세로 화면 = 9:16 컷) 폭 360에 높이는 칸 비율대로(480~800, 9:16이면 640 = ×3 1080×1920) 그린다.
// 도트 크기(F, 도트/라디안)는 가로와 같아서 블랙홀·원반이 가로 그림과 같은 크기로 보이고, 가로로 좁아진 만큼 위아래 하늘이 더 보인다
// (예전엔 가로 그림을 세로 칸에 덮어 키워서 가운데 1/3쯤만 보였음). 도트 수 360×640 = 640×360이라 계산량도 같다.
// 정하는 것은 열 때 한 번, 화면을 돌려 방향이 바뀌면 main.js가 다시 연다. ?layout=port|land 로 고정, ?h=<높이>(세로일 때). 노드(시험)에서는 가로
const PAGE = typeof document !== 'undefined' && typeof location !== 'undefined';
const QS = PAGE ? new URLSearchParams(location.search) : null;
function pickLayout() {
  if (!PAGE || !QS) return { port: false, h: 360 };
  const st = document.getElementById('stage'), w = st?.clientWidth || innerWidth, h = st?.clientHeight || innerHeight;
  const lay = QS.get('layout');
  const port = lay ? lay === 'port' : h > w * 1.05;
  const want = Number(QS.get('h')) || Math.round((360 * h) / Math.max(1, w));
  return { port, h: port ? Math.min(800, Math.max(480, want)) : 360 };
}
const LAYOUT = pickLayout();
/** 세로 그림인가 (v1.7) */
export const PORT = LAYOUT.port;
/** 지금 그림 칸으로 다시 정하면 세로인가 (열어 둔 채 화면을 돌렸는지 볼 때, main.js). ?layout 으로 고정했으면 늘 지금 것 */
export const wantPort = () => (PAGE && QS && !QS.get('layout') ? pickLayout().port : PORT);
export const W = PORT ? 360 : 640, H = LAYOUT.h;
export const FPS = 60;                         // 엔진 틱 (1/60초)
export const T = 240;                          // 그림 한 바퀴 240초 = 하늘이 블랙홀 둘레를 한 바퀴(360°) 돈다
export const FRAMES = T * FPS;                 // 14400틱

// v1.1(사용자 "블랙홀은 가운데 가만히 있고 배경이 움직이는 형태로"): 블랙홀은 화면 한가운데에 고정(네 도트 사이 = 좌우·위아래 대칭),
// 대신 하늘(은하수)이 블랙홀 둘레를 돈다 — 블랙홀을 따라가는 카메라로 보면 은하가 오른쪽 → 왼쪽으로 흘러간다(블랙홀이 은하를 가로지름).
// 원반 축 둘레로 HOLD틱마다 한 걸음(화면 가운데에서 약 1도트, 60·30fps 모두 정수 프레임), 한 바퀴에 STEPS걸음 = 360°.
// 은하수 띠는 큰 원이라 한 바퀴에 두 번 블랙홀 뒤를 지난다(0초: 밝은 은하 중심 쪽, 약 120초: 반대쪽의 가는 띠).
export const BH = { x: W / 2 - 0.5, y: H / 2 - 0.5 };
export const SKY = { hold: 6 };                // v1.2: 8 → 6틱 (도트가 1⅓배 작아져 한 걸음이 여전히 약 1도트가 되게, 빠르기 1.5°/초는 같음)
export const STEPS = FRAMES / SKY.hold;        // 2400걸음 → 걸음마다 0.15°, 화면 가운데에서 0.98도트
if (!Number.isInteger(STEPS)) throw new Error('하늘 회전: 한 바퀴 걸음 수가 정수가 아님');

/** 틱 → 하늘 회전 걸음과 각(라디안). 0틱과 FRAMES틱은 같은 자리 @param {number} tick */
export function skyAt(tick) {
  const k = Math.floor((((tick % FRAMES) + FRAMES) % FRAMES) / SKY.hold);
  return { step: k, psi: (2 * Math.PI * k) / STEPS };
}

// 강착원반 회전: 안쪽일수록 빠르다(케플러 회전, 각속도 ∝ r^−1.5). 원반을 고리 여러 줄로 나눠 고리마다 한 바퀴(T초)에
// 정수 번 돌게 한다 → 0초와 T초에 원반 무늬가 같은 자리. 고리 사이 경계는 원반 결(동심 줄무늬) 사이에 숨는다.
export const SPIN = { turnsInner: 48 };        // 가장 안쪽 고리(ISCO, r = 6M)가 한 바퀴(240초)에 48바퀴 = 5초에 한 바퀴 (v1.0과 같은 빠르기)

export const TAU = Math.PI * 2;
export const fract = (/** @type {number} */ x) => x - Math.floor(x);
export const clamp = (/** @type {number} */ x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
export const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + (b - a) * k;
export const sstep = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 정수 → 0~1 @param {number} i @param {number} seed */
export function hash(i, seed) {
  let h = Math.imul((i | 0) ^ Math.imul(seed | 0, 0x9E3779B1), 0x85EBCA6B);
  h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** 씨앗 난수 @param {number} seed */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 3차원 값 잡음 (0~1, 정수 격자 사이를 부드럽게) — 하늘 구 위에서 이음매 없는 무늬용 @param {number} x @param {number} y @param {number} z @param {number} seed */
export function noise3(x, y, z, seed) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => hash(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791), seed);
  const x00 = lerp(h(i, j, k), h(i + 1, j, k), u), x10 = lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u);
  const x01 = lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), x11 = lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}
/** 여러 겹 3차원 잡음 (0~1) @param {number} x @param {number} y @param {number} z @param {number} seed @param {number} oct */
export function fbm3(x, y, z, seed, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise3(x, y, z, seed + o * 101); n += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return s / n;
}

// 4×4 바이어 행렬: 두 색 사이를 점무늬로 섞을 때 쓰는 문턱(0~1). 16비트 게임기 시절의 디더링
export const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** @param {number} x @param {number} y */
export const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
