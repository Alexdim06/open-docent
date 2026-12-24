import test from "node:test";
import assert from "node:assert/strict";
import { along, plan } from "../js/walk.js";

const L = { x: -1, y: 1.6, z: -3.5, h: -Math.PI / 2, v: -0.07 }, R = { x: 1, y: 1.9, z: -6.8, h: Math.PI / 2, v: -0.07 };
const frames = (a, b) => { const leg = plan(a, b); return Array.from({ length: 201 }, (_, i) => along(leg, i / 200)); };

test("walking between two works never looks at the floor, jumps or spins", () => {
  for (const [a, b] of [[L, R], [R, L], [L, { ...L, z: -10.1 }]]) {
    const f = frames(a, b);
    for (const [i, p] of f.entries()) {
      assert.ok(p.v >= -0.071 && p.v <= 0.001, `tilt ${p.v}`);
      if (!i) continue;
      const q = f[i - 1], turn = Math.abs(Math.atan2(Math.sin(p.h - q.h), Math.cos(p.h - q.h)));
      assert.ok(turn < 0.06, `turn ${turn} at ${i}`);
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.15, `jump at ${i}`);
    }
    assert.deepEqual({ ...f.at(-1), h: 0 }, { ...b, h: 0 });
    assert.ok(Math.abs(Math.sin(f.at(-1).h - b.h)) < 1e-9 && Math.cos(f.at(-1).h - b.h) > 0);
  }
});

test("on the way the visitor looks where they are going", () => {
  assert.ok(Math.cos(along(plan(L, R), 0.5).h) > 0.8, "forwards: down the hall");
  assert.ok(Math.cos(along(plan(R, L), 0.5).h) < -0.8, "back: towards the entrance");
});

test("less motion: the walk is over at once", () => assert.ok(plan(L, R, true).time < 0.001));
