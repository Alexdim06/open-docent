// What other agent sites get from Open Docent. Run after `npm run build`.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lessonReads } from "../js/lesson.js";
import { decodeShare, teacherOnly } from "../js/core.js";

const records = JSON.parse(readFileSync(new URL("../../../build/docent/data/collection.json", import.meta.url)));
const byId = new Map(records.map((r) => [r.id, r]));
const [suggest, check] = lessonReads(records, "https://docent.example/");

test("another site gets a whole lesson, and its link opens the same wall", () => {
  const r = suggest.execute({ theme: "water", audience: "12-year-olds", count: 6 });
  assert.equal(r.ok, true);
  assert.equal(r.level, "secondary");
  assert.equal(r.works.length, 6);
  assert.ok(new Set(r.works.map((w) => w.museum)).size === 3);
  for (const w of r.works) assert.ok(w.license && w.source_url && w.image_url.startsWith("https://docent.example/") && w.questions.length === 2);
  assert.equal(new Set(r.works.flatMap((w) => w.questions)).size, 12, "no question twice");
  const shared = decodeShare(new URL(r.link).hash, byId);
  assert.deepEqual(shared.works.map((w) => w.id), r.works.map((w) => w.id));
  assert.equal(shared.brief.audience, "12-year-olds");
});

test("it says so when it cannot help, keeps nothing between calls and hangs no nude", () => {
  assert.equal(suggest.execute({ theme: "вода" }).ok, false);
  assert.equal(suggest.execute({ theme: "dinosaurs" }).ok, false);
  assert.deepEqual(suggest.execute({ theme: "night" }), suggest.execute({ theme: "night" }));
  for (const theme of ["portraits", "women", "mythology"]) for (const w of suggest.execute({ theme, count: 8 }).works) assert.ok(!teacherOnly(byId.get(w.id)), w.title);
});

test("a false claim about a work is named", () => {
  const r = records.find((x) => x.node === "cma");
  assert.equal(check.execute({ id: r.id, museum: "Cleveland", license: r.license }).ok, true);
  assert.match(check.execute({ id: r.id, museum: "The Met" }).reason, /open record says/);
  assert.match(check.execute({ id: r.id, license: "CC BY" }).reason, /licence/);
  assert.equal(check.execute({ id: "cma:nope" }).ok, false);
});
