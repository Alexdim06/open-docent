import test from "node:test";
import assert from "node:assert/strict";
import { realSize } from "../js/size.js";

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
