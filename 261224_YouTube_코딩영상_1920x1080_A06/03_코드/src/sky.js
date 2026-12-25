// @ts-check
// 하늘 층: 위 → 아래로 바뀌는 해 진 뒤의 하늘(띠 경계는 물결치고 이음매만 점무늬) 위에 구름 그림을 정수 도트 자리에 얹는다.
// 구름은 띠(far·mid·near)마다 정해진 박자로 한 도트씩 오른쪽으로 가고, 띠 너비(WRAP)를 넘으면 왼쪽에서 다시 들어온다.
// 하늘 층은 빛 계산이 없는 층(z 1)이라 여기서 칠한 색이 그대로 화면에 나온다. 한 박자마다 바뀐 줄만 다시 칠해 엔진에 올린다.
import { W, H, DY, PORT, FRAMES, BANDS, mod, clamp, sstep, fbm, rampPick, lerp } from './period.js';
import { SKY } from './palette.js';
import { cumulus, scrap, wisp } from './clouds.js';

/**
 * 세로 그림(v1.3)의 y → 가로 그림에서 같은 하늘 색이 나오는 y. 지평선 쪽 아래 162줄(가로 y 108–270)은 가로와 같은 간격으로
 * 두고(지평선 노을·비너스 띠가 나무 띠에서 같은 거리), 위로 늘어난 하늘은 가로의 위 108줄(짙은 청회색 → 청보라)을 늘여 칠한다
 * @param {number} y
 */
const landY = (y) => (y >= H - 162 ? y - DY : (108 * y) / (H - 162));
/** 하늘 색 자리 (SKY 램프 위치, y에 따라). 위 0 → 비너스 띠(0.56 H) 8 → 지평선 13 @param {number} y */
function skyQ(y) {
  if (DY) { y = landY(y); return skyQ0(y); }
  return skyQ0(y);
}
/** @param {number} y 가로 그림의 y */
function skyQ0(y) {
  const v = Math.max(0, y / 270);              // 물결(warp) 때문에 y가 음수가 될 수 있다 → 음수의 거듭제곱(NaN)을 막는다
  if (v < 0.56) return 8 * Math.pow(v / 0.56, 1.15);
  return 8 + 5 * sstep(0.56, 1.02, v);
}

/** 해 진 뒤의 하늘 바탕 (W×H, 0xRRGGBB): 띠 경계가 넓게 물결친다(구름이 지나가도 하늘은 그대로) */
export function bakeSky() {
  const out = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const warp = (fbm(x * 0.012, y * 0.05, 5, 3) - 0.5) * 9;
    out[y * W + x] = rampPick(SKY, skyQ(y + warp), x, y);
  }
  return out;
}

/**
 * 구름 목록. band: 띠 · x0: 0초의 왼쪽 끝(띠 좌표) · y: 위 끝 · sprite: 그림.
 * 뭉게구름 3개(큰 탑·작은 송이·낮고 넓은 것)는 mid 띠(900)에 300 간격 → 화면(480)에 늘 하나나 둘이 보이고,
 * 큰 왼쪽 나무 뒤로 하나가 숨어 있을 때도 가운데 하늘이 비지 않는다.
 */
export function bakeClouds() {
  /** @type {{ band: 'far'|'mid'|'near', x0: number, y: number, sprite: import('./clouds.js').Sprite }[]} */
  const list = [];
  // v1.3 세로 그림: 같은 구름(같은 그림·같은 x0)을 늘어난 하늘에 위아래로 펼친다. 새털구름은 위 1/3, 뭉게구름 셋은 높이를 달리해
  // 가운데, 조각구름은 나무 띠와 같은 거리(DY만큼 아래). 가로에서는 아래 값이 모두 가로 그대로
  // (9:16 = DY 210일 때 새털구름 높이 ×2.2, 뭉게구름 위 끝 172 · 112 · 250. 다른 칸 비율은 DY에 비례)
  const wy = (/** @type {number} */ y) => (PORT ? Math.round(12 + ((y - 12) * (175 + DY)) / 175) : y);
  const CY = PORT ? { tower: 44 + Math.round((DY * 128) / 210), puff: 58 + Math.round((DY * 54) / 210), mound: 88 + Math.round((DY * 162) / 210) }
    : { tower: 44, puff: 58, mound: 88 };
  // 높은 새털구름 (far, 띠 너비 600: 화면 480 + 비는 하늘 조금)
  const wisps = [
    { x0: 20, y: 18, w: 150, rows: 3, seed: 11 }, { x0: 215, y: 34, w: 110, rows: 2, seed: 12 },
    { x0: 330, y: 12, w: 170, rows: 3, seed: 13 }, { x0: 120, y: 58, w: 90, rows: 2, seed: 14 },
    { x0: 400, y: 70, w: 120, rows: 2, seed: 15 }, { x0: 520, y: 28, w: 76, rows: 2, seed: 16 },
  ];
  for (const s of wisps) list.push({ band: 'far', x0: s.x0, y: wy(s.y), sprite: wisp({ name: `wisp${s.seed}`, w: s.w, h: 9, seed: s.seed, rows: s.rows }) });
  // 세로에만: 늘어난 하늘 가운데에 낮게 걸린 새털구름 둘 (y는 세로 그림 좌표)
  if (PORT) for (const s of [{ x0: 300, y: 176, w: 96, rows: 2, seed: 17 }, { x0: 60, y: 196, w: 70, rows: 2, seed: 18 }])
    list.push({ band: 'far', x0: s.x0, y: Math.round((s.y * DY) / 210), sprite: wisp({ name: `wisp${s.seed}`, w: s.w, h: 9, seed: s.seed, rows: s.rows }) });
  // 큰 뭉게구름 2개 (mid): 주인공 탑 + 낮고 넓은 둘째
  list.push({ band: 'mid', x0: 150, y: CY.tower, sprite: cumulus({ name: 'tower', w: 184, h: 172, seed: 7, base: 0.78, skirt: 0.15, glowX: 0.36, glowY: 0.34,
    env: [[0.48, 0.52, 0.33, 0.32], [0.44, 0.25, 0.24, 0.16], [0.29, 0.31, 0.13, 0.12], [0.75, 0.43, 0.16, 0.13], [0.65, 0.27, 0.15, 0.12],
      [0.48, 0.69, 0.40, 0.12], [0.73, 0.67, 0.18, 0.09]] }) });
  list.push({ band: 'mid', x0: 450, y: CY.puff, sprite: cumulus({ name: 'puff', w: 138, h: 104, seed: 13, base: 0.8, skirt: 0.17, glowX: 0.34, glowY: 0.38, sun: 0.82,
    env: [[0.5, 0.58, 0.36, 0.24], [0.42, 0.34, 0.2, 0.2], [0.62, 0.38, 0.17, 0.16], [0.24, 0.55, 0.15, 0.14], [0.78, 0.56, 0.14, 0.13]] }) });
  list.push({ band: 'mid', x0: 750, y: CY.mound, sprite: cumulus({ name: 'mound', w: 176, h: 116, seed: 21, base: 0.8, skirt: 0.16, glowX: 0.4, glowY: 0.4, sun: 0.8,
    env: [[0.5, 0.6, 0.42, 0.25], [0.37, 0.39, 0.2, 0.18], [0.6, 0.35, 0.18, 0.16], [0.79, 0.52, 0.14, 0.13], [0.19, 0.56, 0.14, 0.14]] }) });
  // 낮은 조각구름 (near): 지평선 가까이, 나무 뒤로 반쯤
  const scraps = [{ x0: 40, y: 166, w: 150, h: 32, n: 6, seed: 31 }, { x0: 400, y: 184, w: 104, h: 26, n: 4, seed: 32 },
    { x0: 780, y: 158, w: 180, h: 36, n: 7, seed: 33 }, { x0: 1130, y: 176, w: 120, h: 28, n: 5, seed: 34 }];
  for (const s of scraps) list.push({ band: 'near', x0: s.x0, y: s.y + DY, sprite: scrap({ name: `scrap${s.seed}`, w: s.w, h: s.h, seed: s.seed, n: s.n }) });
  return list;
}

/** 띠마다 지금 옮겨 간 도트 수 (틱 → 정수) @param {number} tick 0 … FRAMES */
export function bandShift(tick) {
  const f = mod(Math.floor(tick), FRAMES);
  return { far: Math.floor(f / BANDS.far.hold), mid: Math.floor(f / BANDS.mid.hold), near: Math.floor(f / BANDS.near.hold) };
}

/**
 * 하늘 층에 지금 자리의 구름을 칠한다 (rows: 다시 칠할 줄 범위 [y0, y1)).
 * @param {Uint8Array} albedo 하늘 층 albedo (r, g, b, occ) @param {Uint32Array} sky @param {ReturnType<typeof bakeClouds>} clouds
 * @param {{ far: number, mid: number, near: number }} sh @param {number} y0 @param {number} y1
 */
export function paintSky(albedo, sky, clouds, sh, y0 = 0, y1 = H) {
  const put = (/** @type {number} */ i, /** @type {number} */ c) => { const k = i * 4; albedo[k] = c >> 16; albedo[k + 1] = (c >> 8) & 255; albedo[k + 2] = c & 255; };
  for (let i = y0 * W; i < y1 * W; i++) put(i, sky[i]);
  for (const band of /** @type {const} */ (['far', 'mid', 'near'])) {
    const wrap = BANDS[band].wrap;
    for (const c of clouds) {
      if (c.band !== band) continue;
      const s = c.sprite, cy0 = Math.max(y0, c.y), cy1 = Math.min(y1, c.y + s.h);
      if (cy0 >= cy1) continue;
      const xl = mod(c.x0 + sh[band], wrap);
      // 띠 너비를 넘어가는 경우: 같은 그림을 wrap 왼쪽에도 (화면에 걸치는 쪽만)
      for (const ox of [xl, xl - wrap]) {
        if (ox >= W || ox + s.w <= 0) continue;
        const sx0 = Math.max(0, -ox), sx1 = Math.min(s.w, W - ox);
        for (let y = cy0; y < cy1; y++) {
          const sr = (y - c.y) * s.w, dr = y * W + ox;
          for (let sx = sx0; sx < sx1; sx++) if (s.m[sr + sx]) put(dr + sx, s.col[sr + sx]);
        }
      }
    }
  }
}

/** 구름 띠마다 칠하는 줄 범위 (바뀐 띠만 다시 칠할 때) @param {ReturnType<typeof bakeClouds>} clouds */
export function bandRows(clouds) {
  /** @type {Record<string, [number, number]>} */ const r = { far: [H, 0], mid: [H, 0], near: [H, 0] };
  for (const c of clouds) { const b = r[c.band]; b[0] = Math.min(b[0], c.y); b[1] = Math.max(b[1], c.y + c.sprite.h); }
  for (const k in r) { r[k][0] = clamp(r[k][0], 0, H); r[k][1] = clamp(r[k][1], 0, H); }
  return r;
}
export { lerp };
