// Hanging-card physics v2 (DESIGN.md §6.2): calm sway + a damped spring.
//   angle = idle(t) + spring
//   idle(t) = A·sin(2πt/T + φ)          closed form, so it can never build up energy
//   spring: v += (−k·spring − c·v)·dt   only moves when pushed; damping ratio ≈ 0.3
//   shown = 8·tanh(angle/8)             soft limit: approaches ±8°, never slams
// Degrees everywhere. One rAF loop for all cards; transforms written through refs.

export type Sway = { el: HTMLElement; A: number; T: number; phi: number; spring: number; v: number; lastPush: number; held: boolean };

const K = 30, C = 3.3, LIMIT = 8;
const r = (a: number, b: number) => a + Math.random() * (b - a);

export function makeSway(el: HTMLElement): Sway {
  return { el, A: r(1.2, 2.2), T: r(5, 8), phi: r(0, Math.PI * 2), spring: 0, v: 0, lastPush: 0, held: false };
}

export const shownAngle = (angle: number) => LIMIT * Math.tanh(angle / LIMIT);

export function startSway(items: Sway[], reduced: boolean) {
  if (reduced) return { stop() {}, pause() {}, resume() {} };
  let last = 0, t = 0, raf = 0, running = false;
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30); // real frame time, clamped: no jump after a tab switch
    last = now; t += dt;
    for (const s of items) {
      s.v += (-K * s.spring - C * s.v) * dt;
      s.spring += s.v * dt;
      // a focused card holds still so it can be read
      const angle = s.held ? 0 : s.A * Math.sin((2 * Math.PI * t) / s.T + s.phi) + s.spring;
      s.el.style.transform = `rotate(${shownAngle(angle)}deg)`;
    }
    raf = requestAnimationFrame(frame);
  };
  const resume = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  resume();
  return { stop: pause, pause, resume };
}

/** Call once on pointerenter with the pointer's horizontal speed (px/s). Ignores repeats for 400ms. */
export function push(s: Sway, pointerVx: number, now = performance.now()) {
  if (now - s.lastPush < 400) return;
  s.lastPush = now;
  s.v += Math.max(-30, Math.min(30, pointerVx * 0.03));
}
