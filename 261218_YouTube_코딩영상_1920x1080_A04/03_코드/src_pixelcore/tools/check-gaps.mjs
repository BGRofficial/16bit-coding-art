// (팔·몸통·허벅지 사이의 큰 빈 공간은 원래 뚫린 곳이라 빼고, 12도트 이하의 작은 구멍만 틈으로 센다)
// 틈 점검: 루프에서 고르게 뽑은 장면마다 오토바이·라이더 실루엣 안쪽(판초 자락 둘레 상자)에 뒤 풍경이 비치는 도트가 있는지 센다.
import { createBike } from '../bike.js';
import { W, H, TICKS } from '../period.js';
const where = new Map(), b = createBike(), N = +(process.argv[2] || 1200), X0 = 142, X1 = 208, Y0 = 84, Y1 = 146; let bad = 0, px = 0, worst = 0, at = 0;
for (let k = 0; k < N; k++) {
  const tick = Math.round(k * TICKS / N) + (k % 4); b.draw((tick % TICKS) / TICKS);
  const u = b.play.aux, out = new Uint8Array(W * H), st = [0]; out[0] = 1;
  while (st.length) { const p = st.pop(), x = p % W; for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < W * H && !out[q] && !u[q * 4]) { out[q] = 1; st.push(q); } }
  let c = 0; for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
    const s = y * W + x; if (u[s * 4] || out[s]) continue;
    let n = 0; const q = [s]; out[s] = 1; while (q.length) { const p = q.pop(); n++; for (const r of [p - 1, p + 1, p - W, p + W]) if (!u[r * 4] && !out[r]) { out[r] = 1; q.push(r); } }
    if (n <= 12) { c += n; where.set(x + ',' + y, (where.get(x + ',' + y) ?? 0) + 1); }
  }
  if (c) { bad++; px += c; if (c > worst) { worst = c; at = tick; } }
}
console.log(`frames ${N}, frames with a gap ${bad}, gap px in all ${px}, worst ${worst} at tick ${at} (t=${(at / 60).toFixed(2)})`);
console.log([...where].sort((a, c) => c[1] - a[1]).slice(0, 8).map(([k, n]) => k + ' x' + n).join('  '));
