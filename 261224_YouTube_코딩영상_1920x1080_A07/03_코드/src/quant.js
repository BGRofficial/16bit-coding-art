// @ts-check
// 마지막 색 맞춤: 계산한 sRGB(0–1) → 바둑판 점무늬로 아주 조금 흔들기 → RGB555 칸 → 미리 만든 표(32×32×32)에서 가장 가까운 팔레트 색.
// 가장 가까운 색은 Oklab 거리로 고른다(엔진 팔레트 맞춤과 같은 색 공간). 점무늬는 화면에 붙어 있어 하늘이 돌아도 무늬가 떨리지 않는다.
// v1.2(더 32비트 도트 그림답게): v1.1의 4×4 바이어(±0.028)는 하늘 전체를 자글자글한 점무늬로 덮어 '디더 걸린 사진'처럼 보였다 →
//   두 색 경계 바로 둘레만 바둑판이 생기도록 흔들기를 ±SPREAD/2(약 ±2/255)로 줄이고, 넓은 곳은 한 색 덩어리로 둔다(도트 그림의 색 띠).
//   원반·별 도트(flat = 1)는 팔레트 색 그대로라 흔들지 않는다.
// 표의 칸은 팔레트와 같은 8 단위(0, 8, … 248): 팔레트 색은 자기 칸 한가운데라 늘 자기 자신으로 맞춰진다.

export const SPREAD = 0.016;                         // 바둑판 흔들기 폭 (sRGB 0–1, 약 4/255)

const lin = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** @param {number} r @param {number} g @param {number} b (sRGB 0–1) */
function oklab(r, g, b) {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** 팔레트로 색 맞춤 함수를 만든다 @param {number[]} colors 0xRRGGBB */
export function createQuant(colors) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const P = colors.map((c) => oklab(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255));
  const lut = new Uint32Array(32768);
  for (let i = 0; i < 32768; i++) {
    const r = ((i >> 10) & 31) * 8 / 255, g = ((i >> 5) & 31) * 8 / 255, b = (i & 31) * 8 / 255;
    const [L, A, B] = oklab(r, g, b);
    let best = 0, bd = 1e9;
    for (let k = 0; k < P.length; k++) { const p = P[k], d = (L - p[0]) ** 2 + (A - p[1]) ** 2 + (B - p[2]) ** 2; if (d < bd) { bd = d; best = k; } }
    lut[i] = colors[best];
  }
  const ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  const K = 255 / 8;
  /**
   * src(sRGB 0–1, 3채널) → dst(RGBA 바이트, 엔진 albedo: r, g, b, occluder) 의 [y0, y1) 줄
   * @param {Float32Array} src @param {Uint8Array} dst @param {number} w @param {number} y0 @param {number} y1 @param {Uint8Array} [flat] 1 = 흔들지 않음
   */
  function apply(src, dst, w, y0, y1, flat) {
    const h = SPREAD / 2;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x, d = flat && flat[p] ? 0 : ((x + y) & 1 ? h : -h);
        let r = src[p * 3] + d, g = src[p * 3 + 1] + d, b = src[p * 3 + 2] + d;
        r = r <= 0 ? 0 : (r = (r * K + 0.5) | 0) > 31 ? 31 : r;
        g = g <= 0 ? 0 : (g = (g * K + 0.5) | 0) > 31 ? 31 : g;
        b = b <= 0 ? 0 : (b = (b * K + 0.5) | 0) > 31 ? 31 : b;
        const c = lut[(r << 10) | (g << 5) | b];
        const o = p * 4;
        dst[o] = c >> 16; dst[o + 1] = (c >> 8) & 255; dst[o + 2] = c & 255;
      }
    }
  }
  return { apply, lut, ms };
}
