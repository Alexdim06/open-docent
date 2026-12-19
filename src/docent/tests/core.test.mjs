// node --test "src/docent/tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Exhibition, search, encodeShare, decodeShare, parseRequest, defaultQuestions, planExhibition } from "../js/core.js";

const records = JSON.parse(readFileSync(new URL("../sample/sample.json", import.meta.url)));
const [a, b, c] = records;

test("search finds by title words and filters by museum", () => {
  const r = search(records, { query: "water", limit: 3 });
  assert.ok(r.total >= 1 && r.results.length <= 3);
  assert.ok(r.results.every((x) => /water/i.test(x.title + records.find((y) => y.id === x.id).tags)));
  assert.ok(search(records, { node: "cma" }).results.every((x) => x.node === "cma"));
});

test("exhibition refuses bad input without changing, and undo works", () => {
  const ex = new Exhibition(records);
  assert.equal(ex.add("cma:nope").ok, false);
  assert.ok(ex.add(a.id, "first").ok && ex.add(b.id).ok && ex.add(c.id).ok);
  assert.equal(ex.add(a.id).ok, false);
  assert.equal(ex.reorder([a.id, b.id]).ok, false);
  assert.ok(ex.reorder([c.id, a.id, b.id]).ok);
  assert.deepEqual(ex.state.works.map((w) => w.id), [c.id, a.id, b.id]);
  assert.ok(ex.undo().ok);
  assert.deepEqual(ex.state.works.map((w) => w.id), [a.id, b.id, c.id]);
  assert.equal(ex.setBrief({ title: "T", duration_min: 2 }).ok, false);
});

test("share link round-trips and drops unknown ids", () => {
  const ex = new Exhibition(records);
  ex.setBrief({ title: "Water", audience: "12-year-olds", duration_min: 45, theme: "water" });
  ex.add(a.id, "look at the light");
  ex.add(b.id);
  const hash = encodeShare(ex.state);
  const back = decodeShare(hash, ex.byId);
  assert.equal(back.brief.title, "Water");
  assert.deepEqual(back.works, [{ id: a.id, note: "look at the light" }, { id: b.id, note: "" }]);
  assert.equal(decodeShare("#exhibit=%7Bbad", ex.byId), null);
  const forged = decodeShare("#exhibit=" + encodeURIComponent(JSON.stringify({ v: 1, b: {}, w: [["x:1"], [a.id]] })), ex.byId);
  assert.deepEqual(forged.works.map((w) => w.id), [a.id]);
});

test("request parsing and prompts", () => {
  assert.deepEqual(parseRequest("Plan a 45-minute lesson on water in art for 12-year-olds"),
    { duration_min: 45, audience: "12-year-olds", theme: "water", level: "secondary" });
  assert.equal(parseRequest("animals for 8-year-olds").level, "primary");
  assert.equal(defaultQuestions(a, "primary").length, 2);
});

test("provider failure falls back to local search with a short note", async () => {
  const { isProviderFailure, withLocalFallback, AI_DOWN_NOTE } = await import("../js/core.js");
  for (const m of ["Failed to fetch", "HTTP 429 Too Many Requests", "503 Service Unavailable", "401 unauthorized"]) assert.ok(isProviderFailure(new Error(m)), m);
  assert.equal(isProviderFailure(new Error("bad tool call")), false);
  let ran = 0;
  async function* bad() { yield { type: "x" }; throw new Error("429 rate limit"); }
  await assert.rejects(async () => { for await (const _ of withLocalFallback(bad(), () => ran++)); }, { message: AI_DOWN_NOTE });
  assert.equal(ran, 1);
  async function* other() { throw new Error("boom"); }
  await assert.rejects(async () => { for await (const _ of withLocalFallback(other(), () => ran++)); }, { message: "boom" });
  assert.equal(ran, 1);
});

test("plan_exhibition fills the wall from all museums in one step, or exactly the picks", () => {
  const ex = new Exhibition(records);
  const bad = planExhibition(ex, records, { theme: "water", picks: [{ id: "cma:nope" }] });
  assert.equal(bad.ok, false);
  assert.equal(ex.state.works.length, 0);
  const r = planExhibition(ex, records, { theme: "art", audience: "12-year-olds", duration_min: 42 });
  assert.ok(r.ok && r.wall.length >= 3 && r.wall.length + r.more.length <= 12);
  assert.ok(new Set(r.wall.map((w) => w.museum)).size >= 2);
  assert.deepEqual(Object.keys(r.wall[0]).sort(), ["artist", "date", "id", "license", "museum", "title"]);
  assert.equal(ex.state.brief.audience, "12-year-olds");
  const ids = r.wall.map((w) => w.id).reverse();
  const p = planExhibition(ex, records, { theme: "art", picks: ids.map((id) => ({ id, note: "n" })) });
  assert.deepEqual(p.wall.map((w) => w.id), ids);
  assert.ok(ex.undo().ok);
  assert.deepEqual(ex.state.works.map((w) => w.id), ids.slice().reverse());
  // picks from a node carry museum + license; a mismatch is refused, a match is kept on the wall
  const n = records[0], ok = planExhibition(ex, records, { theme: "art", picks: [{ id: n.id, museum: n.node === "met" ? "The Met" : n.node === "cma" ? "Cleveland" : "Chicago", license: n.license }] });
  assert.ok(ok.ok && ok.wall[0].license === n.license);
  assert.equal(planExhibition(ex, records, { theme: "art", picks: [{ id: n.id, license: "CC-BY-NC" }] }).ok, false);
});
