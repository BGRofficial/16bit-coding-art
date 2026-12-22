// 팔레트 만들기: 색 단계 없이(nosnap) 찍은 화면 여러 장에서 실제로 나온 색을 모아 N색으로 줄인다.
// 빛이 만든 색(노을에 밝아진 초록, 그늘진 은색 …)이 빠지지 않게 하려는 것. 쓰기: node tools/make-palette.mjs <N> <png…> > palette.js
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [n, ...files] = process.argv.slice(2), N = +n;
const { decodePNG } = await import(pathToFileURL(process.env.S + '/scripts/lib/png.mjs').href);
const { hexToOklab, oklabToHex } = await import('../engine/gfx/palette.js');
const H = new Map();
for (const f of files) { const im = decodePNG(readFileSync(f)), d = im.data; const st = d.length / (im.width * im.height); for (let i = 0; i < d.length; i += st) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; H.set(c, (H.get(c) ?? 0) + 1); } }
const P = [...H].map(([c, k]) => ({ c, w: Math.sqrt(k), o: hexToOklab(c) })).sort((a, b) => b.w - a.w || a.c - b.c);
const D = (a, b) => (a[0] - b[0]) ** 2 + 2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
// 가장 먼 색부터 고르고 (무게를 곱해서) k-평균으로 다듬는다
const C = [P[0].o.slice()], near = P.map((p) => D(p.o, C[0]));
while (C.length < N) { let bi = 0, bv = -1; for (let i = 0; i < P.length; i++) { const v = near[i] * Math.pow(P[i].w, 0.9); if (v > bv) { bv = v; bi = i; } } C.push(P[bi].o.slice()); for (let i = 0; i < P.length; i++) near[i] = Math.min(near[i], D(P[i].o, C[C.length - 1])); }
let err = 0;
for (let it = 0; it < 24; it++) {
  const S = C.map(() => [0, 0, 0, 0]); err = 0; let tw = 0;
  for (const p of P) { let b = 0, bd = 9; for (let k = 0; k < C.length; k++) { const d = D(p.o, C[k]); if (d < bd) { bd = d; b = k; } } const s = S[b]; s[0] += p.o[0] * p.w; s[1] += p.o[1] * p.w; s[2] += p.o[2] * p.w; s[3] += p.w; err += Math.sqrt(bd) * p.w; tw += p.w; }
  err /= tw; S.forEach((s, k) => { if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
}
const out = [...new Set(C.map((o) => oklabToHex(o[0], o[1], o[2])))].sort((a, b) => hexToOklab(a)[0] - hexToOklab(b)[0]);
console.error(`colours seen ${H.size}, palette ${out.length}, mean error ${(err * 100).toFixed(2)} (Oklab x100)`);
console.log('// @ts-check\n// 자동으로 만든 파일: tools/make-palette.mjs 가 색 단계 없는 화면들에서 뽑은 ' + out.length + '색 (어두움 → 밝음)\nexport const COLORS = [');
for (let i = 0; i < out.length; i += 12) console.log('  ' + out.slice(i, i + 12).map((c) => '0x' + c.toString(16).padStart(6, '0')).join(', ') + ',');
console.log('];');
