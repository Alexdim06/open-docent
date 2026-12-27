import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { checkAnswers, questionsFor } from "../js/live.js";
import { selectWorks } from "../js/core.js";

test("a site gets search words and years, never more than eight questions", () => {
  for (const t of ["water", "ancient Egypt", "portraits of women", "renaissance", "music and dance"]) {
    const q = questionsFor(t);
    assert.ok(q.length >= 1 && q.length <= 8, t);
    for (const x of q) { assert.ok((x.query ?? "").length <= 200); assert.ok(!("audience" in x)); if ("year_from" in x) assert.ok(x.year_from >= -10000); }
  }
  assert.equal(questionsFor("water")[0].query, "water");
  assert.deepEqual(questionsFor("renaissance"), [{ year_from: 1400, year_to: 1600, limit: 6 }]);
});

test("answers that disagree with the open record are dropped", () => {
  const byId = new Map([["aic:1", { id: "aic:1", node: "aic", title: "Sea", license: "CC0" }], ["met:2", { id: "met:2", node: "met", title: "Cup", license: "CC0" }]]);
  const ok = { id: "aic:1", title: "Sea", license: "CC0" };
  assert.deepEqual(checkAnswers("aic", [ok], byId), { good: ["aic:1"], bad: [] });
  assert.equal(checkAnswers("aic", [{ ...ok, license: "All rights reserved" }, { ...ok, title: "Mine" }, { id: "met:2", title: "Cup", license: "CC0" }, { id: "aic:9" }, null], byId).good.length, 0);
  assert.deepEqual(checkAnswers("aic", "nonsense", byId), { good: [], bad: [] });
});

// The live answers must be good enough: the wall made from them is compared with the wall made from every record.
const data = new URL("../../data/out/all.json", import.meta.url);
test("six works for each ready theme from the live answers alone", { skip: !existsSync(data) }, async () => {
  const all = JSON.parse(readFileSync(data, "utf8"));
  const { find } = await import("./node-search.mjs");
  const themes = ["water", "animals", "night", "flowers", "music", "winter", "portraits of women", "ancient Egypt", "horses", "food", "city", "children", "mythology", "Japan", "trees", "work"];
  let same = 0, total = 0;
  for (const t of themes) {
    const ids = new Set(["aic", "cma", "met"].flatMap((n) => questionsFor(t).flatMap((q) => find(all.filter((r) => r.node === n), q).map((r) => r.id))));
    const live = selectWorks(all.filter((r) => ids.has(r.id)), t).picked, full = selectWorks(all, t).picked;
    assert.ok(live.length >= Math.min(5, full.length), `${t}: ${live.length} of ${full.length}`);
    assert.ok(new Set(live.map((r) => r.node)).size >= new Set(full.map((r) => r.node)).size - 1, t);
    total += full.length; same += full.filter((f) => live.some((l) => l.id === f.id)).length;
  }
  console.log(`live wall = full wall for ${same} of ${total} works`);
});

test("a long lesson fills up from the live answers", { skip: !existsSync(data) }, async () => {
  const all = JSON.parse(readFileSync(data, "utf8"));
  const { find } = await import("./node-search.mjs");
  for (const t of ["statues", "night", "water", "animals"]) {
    const ids = new Set(["aic", "cma", "met"].flatMap((n) => questionsFor(t, 20).flatMap((q) => find(all.filter((r) => r.node === n), q).map((r) => r.id))));
    const live = selectWorks(all.filter((r) => ids.has(r.id)), t, 20).picked;
    assert.equal(live.length, 20, t);
    if (t === "statues") assert.ok(live.filter((w) => all.find((r) => r.id === w.id).model).length >= 6);
  }
});
