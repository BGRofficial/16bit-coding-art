// @ts-check
// 끌어서 튕기는 볼 (v1.4, 사용자 "볼 오너먼트를 터치한 채 아래로 끌었다 놓으면 볼과 그걸 건 나무줄기가 탄성으로 간단하게 튀어 오르게").
// 볼을 누른 채(손가락·마우스) 아래로 끌면 볼과 걸린 가지가 따라 내려가고, 놓으면 용수철처럼 위로 튀었다가 몇 번 출렁이며 제자리로 온다.
// 볼마다 용수철 하나: D″ = −ω²·D − 2ζω·D′ (D = 볼이 내려간 도트, ω = 2π·1.8 Hz, ζ = 0.16 → 첫 반동 56 %, 2.5초쯤에 1도트 아래).
// 장면 시계와 따로 실제 시간으로 움직인다(배속·일시정지·시간 막대와 상관없음, 루프 그림은 그대로).
// 그림은 도트 단위: 볼·가지 자리가 바뀐 프레임에만 orn 층의 바뀐 사각형을 지우고 다시 찍어 올린다(tree.js stampOrn),
// 볼 그늘이 지나간 mid·play 사각형의 ao도 다시 쓴다(applyShade). 볼에 비친 전구(반사 점)는 그 줄 세기를 따라 같이 찍는다.
import { W, H } from './period.js';
import { BALLS, TIERS, stampOrn, applyShade, shadeRect, elemRect } from './tree.js';

/** hz·zeta: 용수철 · down: 아래로 끄는 한계(도트, 부드럽게 막힘) · up: 위로 미는 한계 · slack: 볼 둘레 잡히는 여유(도트) · vmax: 놓을 때 속도 한계(도트/초) */
export const SPRING = { hz: 1.8, zeta: 0.16, down: 34, up: 8, slack: 7, vmax: 900 };
const OMEGA = 2 * Math.PI * SPRING.hz;
// 손이 움직인 만큼(raw) → 볼이 내려간 만큼(D): 처음엔 1:1, 길게 끌수록 가지가 버텨 한계에 다가감 (tanh)
const soft = (/** @type {number} */ raw) => (raw >= 0 ? SPRING.down * Math.tanh(raw / SPRING.down) : -SPRING.up * Math.tanh(-raw / SPRING.up));
const unsoft = (/** @type {number} */ d) => (d >= 0 ? SPRING.down * Math.atanh(Math.min(d / SPRING.down, 0.999)) : -SPRING.up * Math.atanh(Math.min(-d / SPRING.up, 0.999)));

/**
 * @param {{ app: any, baked: any, view: HTMLCanvasElement, layer: string }} o
 * @returns {{ tick: (now: number) => void, levels: (lv: ArrayLike<number>) => void, lit: (x: number, y: number) => number, state: () => { D: number[], held: number, moving: number }, onFlick: (cb: (f: { i: number, D: number, V: number }) => void) => void }}
 */
export function createSwing({ app, baked, view, layer }) {
  const n = BALLS.length, D = new Float64Array(n), V = new Float64Array(n), Ds = new Float64Array(n);   // Ds: 지금 찍혀 있는 자리
  const st = new Uint8Array(TIERS).fill(6);
  /** @type {Map<number, { i: number, fy0: number, raw0: number, hist: number[][] }>} */ const grab = new Map();
  /** @type {{x0:number,y0:number,x1:number,y1:number}|null} */ let dirtyOrn = null;
  /** @type {{x0:number,y0:number,x1:number,y1:number}|null} */ let dirtyShade = null;
  const join = (/** @type {any} */ a, /** @type {{x0:number,y0:number,x1:number,y1:number}} */ b) => (a ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : { ...b });
  let last = -1;
  /** 볼을 놓은 순간 알림 받을 곳 (장식 폭죽 card_burst.js: 카드판 v-1.12, 기본 판 v1.6) @type {((f: { i: number, D: number, V: number }) => void)[]} */ const flicks = [];

  // ---- 손 → 그림 도트 ----
  const toFrame = (/** @type {PointerEvent} */ e) => {
    const r = view.getBoundingClientRect(), L = app.renderer.layout;
    const cx = (e.clientX - r.left) * (view.width / r.width), cy = (e.clientY - r.top) * (view.height / r.height);
    return [(cx - L.x) / L.scale, (cy - L.y) / L.scale];
  };
  /** 손 밑의 볼 (뚜껑·걸이 고리 포함, 여유 slack 도트). 없으면 -1 @param {number} fx @param {number} fy */
  const hit = (fx, fy) => {
    let best = -1, bd = SPRING.slack;
    for (let i = 0; i < n; i++) {
      const b = BALLS[i], d = Math.hypot(fx - b.x, fy - (b.y + D[i])) - b.r;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  view.addEventListener('pointerdown', (e) => {
    const [fx, fy] = toFrame(e), i = hit(fx, fy);
    if (i < 0) return;
    for (const g of grab.values()) if (g.i === i) return;   // 다른 손가락이 이미 잡은 볼
    e.preventDefault();
    try { view.setPointerCapture(e.pointerId); } catch { /* 이미 놓은 포인터 */ }
    grab.set(e.pointerId, { i, fy0: fy, raw0: unsoft(D[i]), hist: [[e.timeStamp, D[i]]] });
    V[i] = 0;
    view.style.cursor = 'grabbing';
  });
  view.addEventListener('pointermove', (e) => {
    const g = grab.get(e.pointerId), [fx, fy] = toFrame(e);
    if (!g) { if (e.pointerType === 'mouse' && !grab.size) view.style.cursor = hit(fx, fy) >= 0 ? 'grab' : ''; return; }
    D[g.i] = soft(g.raw0 + (fy - g.fy0));
    g.hist.push([e.timeStamp, D[g.i]]);
    while (g.hist.length > 2 && e.timeStamp - g.hist[0][0] > 100) g.hist.shift();
  });
  const release = (/** @type {PointerEvent} */ e) => {
    const g = grab.get(e.pointerId);
    if (!g) return;
    grab.delete(e.pointerId);
    // 놓는 순간의 속도: 최근 0.1초 동안 움직인 만큼 (손을 멈추고 놓으면 0)
    const h0 = g.hist[0], h1 = g.hist[g.hist.length - 1], dt = (h1[0] - h0[0]) / 1000;
    const still = e.timeStamp - h1[0] > 60;
    V[g.i] = dt > 0.008 && !still ? Math.max(-SPRING.vmax, Math.min(SPRING.vmax, (h1[1] - h0[1]) / dt)) : 0;
    view.style.cursor = grab.size ? 'grabbing' : '';
    for (const cb of flicks) cb({ i: g.i, D: D[g.i], V: V[g.i] });
  };
  view.addEventListener('pointerup', release);
  view.addEventListener('pointercancel', release);
  view.addEventListener('lostpointercapture', release);

  /** 볼 i가 Ds[i] → d로 옮겨질 때 다시 찍을 곳 @param {number} i @param {number} d */
  const mark = (i, d) => {
    for (const e of baked.elems) if (e.sw === i) { dirtyOrn = join(dirtyOrn, elemRect(e, Ds[i])); dirtyOrn = join(dirtyOrn, elemRect(e, d)); }
    const s = shadeRect(i, Math.round(Ds[i]), Math.round(d));
    dirtyOrn = join(dirtyOrn, s); dirtyShade = join(dirtyShade, s);
  };
  const clip = (/** @type {{x0:number,y0:number,x1:number,y1:number}} */ r) => ({ x0: Math.max(0, Math.floor(r.x0)), y0: Math.max(0, Math.floor(r.y0)), x1: Math.min(W, Math.ceil(r.x1)), y1: Math.min(H, Math.ceil(r.y1)) });

  return {
    /** 매 화면 (장면 render에서): 용수철을 실제 시간만큼 움직이고, 바뀐 곳만 다시 찍는다 */
    tick(now) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;   // 탭 전환 뒤 등 긴 틈은 0.1초로 (10fps 아래에선 느려짐)
      const held = new Set(Array.from(grab.values(), (g) => g.i));
      for (let i = 0; i < n; i++) {
        if (held.has(i)) continue;
        if (D[i] === 0 && V[i] === 0) continue;
        // 반쯤 암시적 오일러, 4 ms 조각 (ω·h = 0.045: 안정)
        for (let t = 0; t < dt - 1e-9; t += 0.004) {
          const h = Math.min(0.004, dt - t);
          V[i] += (-OMEGA * OMEGA * D[i] - 2 * SPRING.zeta * OMEGA * V[i]) * h;
          D[i] += V[i] * h;
        }
        if (Math.abs(D[i]) < 0.25 && Math.abs(V[i]) < 3) { D[i] = 0; V[i] = 0; }
      }
      for (let i = 0; i < n; i++) if (Math.abs(D[i] - Ds[i]) > 1e-3) { mark(i, D[i]); Ds[i] = D[i]; }
      if (dirtyOrn) {
        const r = clip(dirtyOrn); dirtyOrn = null;
        stampOrn(baked.orn, baked.elems, Ds, st, r);
        app.renderer.updateLayerRect(layer, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
      }
      if (dirtyShade) {
        const r = clip(dirtyShade), Dr = Array.from(Ds, (d) => Math.round(d)); dirtyShade = null;
        applyShade(baked.mid, baked.aoBase.mid, r, Dr); applyShade(baked.play, baked.aoBase.play, r, Dr);
        app.renderer.updateLayerRect('mid', r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
        app.renderer.updateLayerRect('play', r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
      }
    },
    /** 줄마다 볼 반사 세기 (0~1, 6단): 단계가 바뀐 줄의 반사 점이 있는 볼만 다시 찍는다 @param {ArrayLike<number>} lv */
    levels(lv) {
      for (let t = 0; t < TIERS; t++) {
        const s = Math.max(0, Math.min(6, Math.round(lv[t] * 6)));
        if (s === st[t]) continue;
        st[t] = s;
        for (const e of baked.elems) if (e.tiers.includes(t)) dirtyOrn = join(dirtyOrn, elemRect(e, Ds[e.sw]));
      }
    },
    /** 점 조명 자리(x, y) 둘레 7×7도트에 지금 찍힌 볼·뚜껑·눈송이(빛을 막는 도트)가 얼마나 가까운가 → 빛 세기 배수.
     *  둘레에 없으면 1, 3도트 → ⅔, 2도트 → ⅓, 1도트 안 → 0. 볼 안에 갇힌 조명은 엔진이 별 모양 얼룩으로 그리기 때문(엔진 경고).
     *  조명은 처음부터 이 둘레에 볼이 없게 놓였으므로(main.js LIGHTS) 볼이 제자리면 늘 1 @param {number} x @param {number} y */
    lit(x, y) {
      const cx = Math.floor(x), cy = Math.floor(y), A = baked.orn.albedo;
      let dmin = 4;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const px = cx + dx, py = cy + dy;
        if (px < 0 || py < 0 || px >= W || py >= H || A[(py * W + px) * 4 + 3] < 128) continue;
        dmin = Math.min(dmin, Math.max(Math.abs(dx), Math.abs(dy)));
      }
      return Math.max(0, (dmin - 1) / 3);
    },
    state: () => ({ D: Array.from(D), held: grab.size, moving: Array.from(D).filter((d, i) => d !== 0 || V[i] !== 0).length }),
    /** 볼을 놓을 때마다 cb({ i: 볼 번호, D: 그때 내려간 도트, V: 놓는 속도 }) @param {(f: { i: number, D: number, V: number }) => void} cb */
    onFlick(cb) { flicks.push(cb); },
  };
}
