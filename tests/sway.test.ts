// DESIGN.md §16: cards never pass 8°, even with a fast pointer sweeping back and forth for 10 s.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSway, push, shownAngle } from "../components/hanging-hero/useSway";

test("sway: 10 s of hard pushes stays under 8° and settles after", () => {
  const s = makeSway({ style: {} } as HTMLElement);
  const dt = 1 / 60;
  let t = 0, max = 0;
  const K = 30, C = 3.3;
  const step = () => {
    s.v += (-K * s.spring - C * s.v) * dt; s.spring += s.v * dt; t += dt;
    const shown = shownAngle(s.A * Math.sin((2 * Math.PI * t) / s.T + s.phi) + s.spring);
    max = Math.max(max, Math.abs(shown));
  };
  for (let i = 0; i < 600; i++) { // 10 s at 60fps, a 5000 px/s sweep entering every frame, alternating
    push(s, i % 2 ? 5000 : -5000, i * dt * 1000);
    step();
  }
  assert.ok(max < 8, `max ${max.toFixed(2)}°`);
  for (let i = 0; i < 180; i++) step(); // 3 s with no pushes
  assert.ok(Math.abs(s.spring) < 0.5, `spring ${s.spring.toFixed(2)}° after 3 s`);
});
