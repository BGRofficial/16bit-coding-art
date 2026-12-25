// @ts-check
// 색: 하늘·구름은 이 램프의 색만 쓴다(구울 때 바이어 점무늬로 두 단계 사이를 섞음). 앞의 전봇대·나무·신호등은 엔진이 빛을 계산한 뒤
// 팔레트(COLORS = 아래 램프 전부 + 앞 실루엣이 빛을 받아 생기는 색)에서 가장 가까운 색으로 맞춘다.
// 사진(해 진 직후, 빛을 받은 큰 뭉게구름)에서 잰 색을 기준으로 16비트(RGB555, 채널마다 8 단위)에 맞췄다.
const r5 = (/** @type {number} */ c) => {
  const f = (/** @type {number} */ s) => Math.min(248, Math.round(((c >> s) & 255) / 8) * 8);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
const R = (/** @type {number[]} */ a) => a.map(r5);

// 하늘: 위 → 아래(지평선). 위는 푸른 회청색, 가운데 아래쪽에 아주 옅은 분홍 띠(해 반대편 하늘의 '비너스 띠'),
// 그 아래는 지구 그림자라 다시 어두운 청회색. (사진: 위 #4a5973, 가운데 #57596c, 아래 #4c4954)
export const SKY = R([0x465670, 0x4a5770, 0x4e586f, 0x52586f, 0x56596f, 0x5a596e, 0x5e5a6e, 0x625a6d, 0x665a6c,
  0x625868, 0x5a5264, 0x524c5e, 0x4a4758, 0x424052]);

// 빛을 받은 뭉게구름: 어두움 → 밝음. 그늘은 하늘빛이 섞인 보랏빛 분홍, 빛을 받을수록 장미 → 산호 → 연어 → 살구 → 금빛 살구.
// (사진: 그늘 #ae6666, 가장자리 #d78278, 몸통 #f09989, 가장 밝은 곳 #feb98f)
export const CLOUD = R([0x5e5468, 0x6c566a, 0x7c5a6c, 0x8c5e6c, 0x9e626c, 0xb0686e, 0xc27072, 0xd27a76, 0xde847a,
  0xe88e80, 0xf09886, 0xf6a28a, 0xfaac8e, 0xfcb690, 0xfec094, 0xffcc9c, 0xffd8a8]);

// 낮은 조각구름: 지구 그림자 안이라 어두운 라벤더 회색, 윗면만 분홍빛이 살짝 (어두움 → 밝음)
export const LOW = R([0x3c3a4e, 0x433f56, 0x4a455e, 0x524b64, 0x5a5168, 0x66566c, 0x7a5c6e, 0x906270]);

// 높은 새털구름: 하늘보다 한두 단계 밝고 분홍빛 (어두움 → 밝음)
export const WISP = R([0x5a5a72, 0x625b74, 0x6a5d74, 0x766174, 0x846574]);

// 앞 실루엣(전봇대·신호등 가로대·전선·나무) 바탕색. 엔진이 빛을 계산하면 이보다 더 어두운 색이 된다
export const FORE = R([0x08070b, 0x0c0a10, 0x100e14, 0x141218, 0x18151d, 0x1c1922, 0x211d27, 0x27222e, 0x2e2835, 0x36303e]);
export const TREE = R([0x0e0a0c, 0x140e10, 0x1a1214, 0x201618, 0x281b1d]);

// 노란 신호등: 켜진 렌즈(빛 내는 몸) · 꺼진 렌즈 · 렌즈 빛이 신호등 상자와 기둥에 비친 색
export const AMBER = { core: r5(0xfff0b0), body: r5(0xffb848), rim: r5(0xe08a28), off: r5(0x3a2a18) };
export const SPILL = R([0x2a2018, 0x3a2a1c, 0x4e3418, 0x6a4418, 0x8a5a1e, 0xb0762a, 0xd89438, 0xf0b048]);

// 빨간 신호(꺼짐)·초록 신호(꺼짐) 렌즈 바탕
export const LENS_OFF = R([0x2a1416, 0x14221c]);

/** 팔레트: 위 램프의 색 전부 (중복 없이, 최대 256) */
export const COLORS = [...new Set([...SKY, ...CLOUD, ...LOW, ...WISP, ...FORE, ...TREE, AMBER.core, AMBER.body, AMBER.rim, AMBER.off, ...SPILL, ...LENS_OFF])];
