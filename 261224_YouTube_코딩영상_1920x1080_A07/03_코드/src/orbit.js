// @ts-check
// 터치·드래그로 시점 돌리기 (마우스·손가락 모두 pointer 이벤트). 가로로 끌면 원반 축 둘레로, 세로로 끌면 원반 위·아래로 돈다.
// 손을 떼면 남은 속도로 조금 더 돌다가 멈춘다(관성). 두 번 누르면(더블탭) 기본 시점으로 0.6초 동안 돌아간다.
// 끄는 방향 = 3D 프로그램의 궤도 카메라처럼 블랙홀을 잡고 돌리는 방향: 오른쪽으로 끌면 원반 앞쪽이 오른쪽으로 돌고
// (그래서 먼 은하수는 반대쪽인 왼쪽으로 흐른다), 아래로 끌면 원반 윗면이 보인다.
import { VIEW0 } from './view.js';

const LIM = Math.PI / 2;                       // 고도: 원반 바로 위(90°)부터 바로 아래(−90°)까지

/**
 * @param {HTMLElement} el 끄는 곳(그림 캔버스)
 * @param {{ az: number, el: number, roll: number }} view 바꿀 시점 (그 자리에서 고침)
 * @param {() => void} changed 시점이 바뀌면 부름
 */
export function createOrbit(el, view, changed) {
  /** @type {{ id: number, x: number, y: number, x0: number, y0: number, t: number } | null} */ let drag = null;
  let vAz = 0, vEl = 0, lastTap = 0;
  /** @type {{ t0: number, from: { az: number, el: number } } | null} */ let back = null;
  const perPx = () => Math.PI / Math.max(320, el.clientWidth);      // 화면 너비만큼 끌면 180°
  const clampEl = (/** @type {number} */ e) => (e > LIM ? LIM : e < -LIM ? -LIM : e);
  el.addEventListener('pointerdown', (e) => {
    if (drag) return;                                               // 두 번째 손가락은 무시
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() };
    vAz = vEl = 0; back = null;
    try { el.setPointerCapture(e.pointerId); } catch { /* 이미 놓침 */ }
    const now = performance.now();
    if (now - lastTap < 320) reset();
    lastTap = now;
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = perPx(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
    if (dx === 0 && dy === 0) return;
    // 두 번 누르기로 되돌아가는 중엔 손가락이 조금 흔들린 것(8px 안)은 무시하고, 더 끌면 되돌아가기를 멈추고 끈다
    if (back) { if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 8) return; back = null; }
    view.az -= dx * k;
    view.el = clampEl(view.el + dy * k);
    vAz = (-dx * k) / dt; vEl = (dy * k) / dt;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    changed();
  });
  const up = (/** @type {PointerEvent} */ e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (performance.now() - drag.t > 80) { vAz = 0; vEl = 0; }      // 멈췄다 뗀 것이면 관성 없음
    drag = null;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  function reset() { back = { t0: performance.now(), from: { az: view.az, el: view.el } }; vAz = vEl = 0; }

  /** 매 화면마다 (관성·되돌아가기) @param {number} now ms */
  function tick(now) {
    if (back) {
      const k = Math.min(1, (now - back.t0) / 600), s = k * k * (3 - 2 * k);
      // 방위각은 가까운 쪽으로 돌아간다
      let da = (VIEW0.az - back.from.az) % (2 * Math.PI); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      view.az = back.from.az + da * s; view.el = back.from.el + (VIEW0.el - back.from.el) * s;
      if (k >= 1) back = null;
      changed();
      return;
    }
    if (drag || (Math.abs(vAz) < 1e-3 && Math.abs(vEl) < 1e-3)) return;
    const dt = 1 / 60;
    view.az += vAz * dt; view.el = clampEl(view.el + vEl * dt);
    vAz *= 0.9; vEl *= 0.9;
    changed();
  }
  const moved = () => Math.abs(view.az - VIEW0.az) > 1e-6 || Math.abs(view.el - VIEW0.el) > 1e-6;
  return { tick, reset, moved, dragging: () => !!drag };
}
