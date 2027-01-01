// "Find the detail": the piece must be worth looking for, and the game must count honestly.
import test from "node:test";
import assert from "node:assert/strict";
import { pickDetail } from "../js/hunt.js";

/** A grey picture with one busy square in it. */
function picture(W, H, busy) {
  const px = new Uint8ClampedArray(W * H * 4).fill(128);
  if (busy) for (let y = busy.y; y < busy.y + busy.s; y++) for (let x = busy.x; x < busy.x + busy.s; x++) px.fill((x >> 2) + (y >> 2) & 1 ? 250 : 5, (y * W + x) * 4, (y * W + x) * 4 + 3);
  return px;
}

test("the busy part of the picture is the detail, and it lies inside the picture", () => {
  const d = pickDetail(picture(160, 200, { x: 90, y: 110, s: 46 }), 160, 200);
  assert.ok(Math.abs(d.x * 160 - 90) <= 8 && Math.abs(d.y * 200 - 110) <= 8, JSON.stringify(d));
  assert.ok(d.x + d.w <= 1 && d.y + d.h <= 1);
});

test("an empty picture and a long scroll have no detail to look for", () => {
  assert.equal(pickDetail(picture(160, 160), 160, 160), null);
  assert.equal(pickDetail(picture(160, 20, { x: 40, y: 0, s: 20 }), 160, 20), null);
});
