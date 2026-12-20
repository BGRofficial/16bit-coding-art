// 판초 점검: 자세 2,700개를 모두 그려 (1) 떨어진 도트 (2) 안쪽 구멍 (3) 한 바퀴 내내 멈춰 있는 테두리 (4) 자세 사이 바뀌는 도트 수를 센다.
import { createBike, POSES } from '../bike.js';
const b = createBike(), [w, h] = b.ponchoSize, n = w * h;
let loose = 0, parts = 0, holes = 0, lone = 0, prev = null, first = null; const diff = [], on = new Uint32Array(n);
for (let p = 0; p <= POSES; p++) {
  b.poncho(p % POSES); const m = b.mask;
  if (p < POSES) {
    loose += b.stat.loose;
    const seen = new Uint8Array(n); let comp = 0;
    for (let s = 0; s < n; s++) if (m[s] && !seen[s]) { comp++; const st = [s]; seen[s] = 1; while (st.length) { const q = st.pop(); for (const r of [q - 1, q + 1, q - w, q + w]) if (m[r] && !seen[r]) { seen[r] = 1; st.push(r); } } }
    if (comp > 1) parts++;
    const out = new Uint8Array(n), st = [0]; out[0] = 1; while (st.length) { const q = st.pop(); for (const r of [q % w ? q - 1 : -1, (q + 1) % w ? q + 1 : -1, q - w, q + w]) if (r >= 0 && r < n && !m[r] && !out[r]) { out[r] = 1; st.push(r); } }
    for (let i = 0; i < n; i++) { if (!m[i] && !out[i]) holes++; if (m[i]) { on[i]++; if (m[i - 1] + m[i + 1] + m[i - w] + m[i + w] <= 1) lone++; } }
  }
  if (prev) { let d = 0; for (let i = 0; i < n; i++) d += m[i] !== prev[i]; diff.push(d); } else first = m.slice();
  prev = m.slice();
}
// 테두리 줄마다: 한 바퀴 동안 켜졌다 꺼졌다 한 도트(움직인 테두리)의 폭
const moved = []; for (let y = 0; y < h; y++) { let c = 0; for (let x = 0; x < w; x++) { const k = on[y * w + x]; if (k > 0 && k < POSES) c++; } moved.push(c); }
const seam = diff[diff.length - 1], s = diff.slice().sort((a, c) => a - c);
console.log(JSON.stringify({ poses: POSES, looseBeforeCleanup: loose, posesWithMoreThanOnePiece: parts, holes, lonelyPx: lone, changedPerPose: { median: s[s.length >> 1], max: s[s.length - 1], seam }, rowsMoving: moved.map((c, y) => y + 66 + ':' + c).filter((t) => !t.endsWith(':0')).join(' ') }, null, 1));
