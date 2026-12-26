import test from "node:test";
import assert from "node:assert/strict";
import { realSize, sizePair } from "../js/size.js";

const rec = (dimensions, classification = "painting") => ({ dimensions, classification });

test("real size comes from the pair that matches the photo", () => {
  assert.equal(realSize(rec("126.5 × 97 cm (49 3/4 × 38 1/4 in.); Framed: 150.2 × 121.3 × 7 cm"), 97 / 126.5).h, 1.265);
  assert.equal(realSize(rec("27 5/8 x 54 1/2 in. (70.2 x 138.4 cm)"), 138.4 / 70.2).text, "70.2 × 138.4 cm");
  assert.equal(realSize(rec("Framed: 67 x 78 x 7.5 cm; Unframed: 43.4 x 53.5 cm"), 53.5 / 43.4).h, 0.434);
});

test("no scale claim without matching dimensions", () => {
  assert.equal(realSize(rec("Dimensions unavailable"), 1), null);
  assert.equal(realSize(rec("Album, closed: 28.3 x 33 cm", "print"), 0.7), null);
  assert.equal(realSize(rec("53 × 41.2 × 34.2 cm", "ceramic"), 41.2 / 53), null);
});

test("the size of the frame is never given as the size of the work", () => {
  const r = { classification: "painting", dimensions: "89.9 × 94.1 cm (35 3/8 × 37 1/16 in.); Framed: 103.2 × 107 × 5.8 cm (40 5/8 × 42 1/8 in.)" };
  assert.equal(realSize(r, 107 / 103.2).text, "89.9 × 94.1 cm");
  assert.equal(realSize({ ...r, dimensions: "Framed: 204.9 x 430.3 x 6 cm (80 11/16 in.); Unframed: 201.3 x 425.6 cm (79 1/4 in.)" }, 430.3 / 204.9).text, "201.3 × 425.6 cm");
  assert.equal(realSize({ ...r, dimensions: "Framed: 103.2 × 107 cm" }, 107 / 103.2), null);
});

test("the size question takes the biggest and the smallest work, and asks nothing when they are close", () => {
  const w = (id, h, w) => ({ id, h, w }), wall = [w("a", 20, 30), null, w("b", 201, 426), w("c", 60, 60)];
  assert.deepEqual(sizePair(wall).map((x) => x.id).sort(), ["a", "b"]);
  assert.equal(sizePair([w("a", 50, 50), w("b", 60, 60)]), null);
  assert.equal(sizePair([w("a", 50, 50), null]), null);
});
