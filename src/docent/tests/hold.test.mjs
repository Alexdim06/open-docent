import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { CLOSEST, square, zoomAt } from "../js/hold.js";
import { bend } from "../js/people.js";

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test("coming closer keeps the point under the finger, and going back centres the work", () => {
  const half = [0.8, 0.6], s = zoomAt({ zoom: 1, x: 0, y: 0 }, 2.5, 0.3, -0.2, half);
  near((0.3 - s.x) / s.zoom, 0.3); near((-0.2 - s.y) / s.zoom, -0.2);
  assert.deepEqual({ ...zoomAt(s, 0.2, 0.3, 0.3, half), x: 0, y: 0 }, { zoom: 1, x: 0, y: 0 });
  near(zoomAt(s, 0.2, 0.3, 0.3, half).x, 0);
  assert.equal(zoomAt(s, 99, 0, 0, half).zoom, CLOSEST);
});

test("a held work cannot be pushed out of the hands", () => {
  const s = zoomAt({ zoom: 2, x: 50, y: -50 }, 2, 0, 0, [0.8, 0.6]);
  near(s.x, 0.8); near(s.y, -0.6);
});

test("square finds the front or the back", () => {
  near(square(3), Math.PI); near(square(3, false), 0); near(square(6), Math.PI * 2);
});

test("an arm or a leg keeps its length and never comes apart", () => {
  for (const to of [[0, 0.1, 0.2], [0.3, -0.3, 0.1], [0, -5, 0]]) {
    const a = new Vector3(0, 0, 0), b = new Vector3(...to), e = bend(a, b, [0.25, 0.24], new Vector3(0, 0, -1));
    near(a.distanceTo(e), 0.25, 1e-3); near(e.distanceTo(b), 0.24, 1e-3);
  }
});
