// The second language comes from another team's agent, so the page checks it before it is printed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Exhibition, LANGUAGES, handoutLines, planExhibition } from "../js/core.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../../../build/docent/${p}`, import.meta.url)));
const records = read("data/collection.json");
const wall = () => {
  const ex = new Exhibition(records);
  planExhibition(ex, records, { theme: "water", audience: "12-year-olds", count: 4 });
  ex.setHandout({ level: "secondary", intro: "Look slowly.", questions: { [ex.state.works[0].id]: ["Where is the light?"] } });
  return ex;
};
const spanish = (ex) => handoutLines(ex).map((l, i) => `${i + 1}. ES ${l.text}`);

test("a whole translation is printed line for line, and Undo takes it away", () => {
  const ex = wall(), lines = spanish(ex);
  assert.equal(lines.length, 1 + 1 + 3 * 2);
  assert.equal(ex.translateHandout({ language: "es", lines }).ok, true);
  assert.equal(ex.state.handout.translation.lines[0], "ES Look slowly.");
  assert.equal(ex.state.handout.translation.lines[1], "ES Where is the light?");
  ex.undo();
  assert.equal(ex.state.handout.translation, undefined);
});

test("a missing line, a web address, English text or an unknown language changes nothing", () => {
  const ex = wall(), lines = spanish(ex);
  const refused = (args, why) => { const r = ex.translateHandout(args); assert.equal(r.ok, false); assert.match(r.reason, why); assert.equal(ex.state.handout.translation, undefined); };
  refused({ language: "es", lines: lines.slice(1) }, /8 lines, the translation has 7/);
  refused({ language: "es", lines: lines.with(2, "Visite https://example.com") }, /web address/);
  refused({ language: "es", lines: handoutLines(ex).map((l) => l.text) }, /in English/);
  refused({ language: "es", lines: lines.with(3, " ") }, /Every line/);
  refused({ language: "bg", lines }, /language must be/);
  assert.match(new Exhibition(records).translateHandout({ language: "es", lines }).reason, /no handout/);
});

test("a new wall never keeps the old translation", () => {
  const ex = wall();
  ex.translateHandout({ language: "fr", lines: spanish(ex) });
  ex.remove(ex.state.works[0].id);
  assert.equal(ex.state.handout?.translation, undefined);
});

test("only the translator may call Lingo Bridge, and no private field goes with it", () => {
  const { tools } = read("open_docent.network.json");
  const callers = tools.filter((t) => t.tools?.some((x) => String(x).includes("lingo-bridge")));
  assert.deepEqual(callers.map((t) => t.name), ["handout_translator"]);
  assert.deepEqual(callers[0].allow.to_downstream.sly_data, []);
  assert.ok(Object.keys(LANGUAGES).every((c) => callers[0].instructions.includes(c)));
});
