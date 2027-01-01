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
    { duration_min: 45, count: null, audience: "12-year-olds", theme: "water", level: "secondary" });
  for (const [t, count, theme, min] of [
    ["water, 3 works, 15 minutes", 3, "water", 15], ["Show me three paintings about the sea in 20 min", 3, "the sea", 20], ["15 minutes on animals with 5 works of art", 5, "animals", 15],
    ["3 water paintings for age 9", 3, "water", null], ["portraits", null, "portraits", null], ["40 works about love", 40, "love", null], ["Plan 2 pieces on winter for adults", 2, "winter", null],
  ]) { const p = parseRequest(t); assert.deepEqual([p.count, p.theme, p.duration_min], [count, theme, min], t); }
  assert.equal(parseRequest("animals for 8-year-olds").level, "primary");
});

test("the no-key questions fit the kind of work and never repeat on neighbours", () => {
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url)));
  for (const level of ["primary", "secondary", "adult"]) for (const r of all) {
    const qs = [0, 1].flatMap((i) => defaultQuestions(r, level, i));
    assert.equal(new Set(qs).size, 4, r.id);
    assert.ok(qs.every((q) => q && !/[{}]|undefined|null/.test(q) && q.length < 260), `${r.id}: ${qs}`);
  }
  // One sheet of six works, any mix of kinds: twelve different questions.
  for (const level of ["primary", "secondary", "adult"]) for (let n = 0; n + 6 <= all.length; n += 6) {
    const used = new Set(), qs = all.slice(n, n + 6).flatMap((r, i) => defaultQuestions(r, level, i, used));
    assert.equal(used.size, 12, `${level} ${n}: ${qs}`);
  }
  const jug = { classification: "ceramic", medium: "", date: "" };
  for (const i of [0, 1, 2, 3]) assert.ok(defaultQuestions(jug, "primary", i).every((q) => !/step inside|minute later/.test(q)));
  assert.ok(!defaultQuestions(jug, "secondary", 0).join().includes("label"));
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
  assert.equal(planExhibition(ex, records, { theme: "art", duration_min: 42, count: 2 }).wall.length, 2);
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

test("semantic selection: water gives depictions, not water jars, from several museums and artists", async () => {
  const { selectWorks, expandTheme, wallRows, defaultIntro, backoffMs } = await import("../js/core.js");
  assert.ok(expandTheme("water").extra.includes("harbor"));
  const mk = (id, node, title, classification, artist, description = "") => ({ id, node, title, classification, artist, description, tags: [], date: "1900", license: "CC0" });
  const recs = [
    mk("aic:1", "aic", "Hydria (Water Jar)", "ceramic", "Unknown"), mk("aic:2", "aic", "Brig on the Water", "photograph", "A"),
    mk("cma:1", "cma", "Water Dropper", "ceramic", "Unknown"), mk("cma:2", "cma", "Harbor at Sunset", "painting", "B"),
    mk("met:1", "met", "Water Pitcher", "ceramic", "Unknown"), mk("met:2", "met", "The Great Wave", "print", "C"), mk("met:3", "met", "Boats on a River", "print", "C"),
  ];
  const { picked } = selectWorks(recs, "water", 4);
  assert.ok(["aic:2", "cma:2"].every((id) => picked.some((x) => x.id === id)) && picked.some((x) => x.id.startsWith("met:") && /Wave|Boats/.test(x.title)));
  assert.ok(!picked.slice(0, 3).some((x) => /jar|dropper|pitcher/i.test(x.title)));
  assert.equal(new Set(picked.map((x) => x.node)).size, 3);
  // real collection, when built: water's top six are not utensils and span all museums
  try {
    const j = JSON.parse(readFileSync(new URL("../../../build/docent/data/collection.json", import.meta.url)));
    const all = Array.isArray(j) ? j : j.records;
    const top = selectWorks(all, "water", 6).picked;
    assert.ok(top.every((x) => !/\b(jar|dropper|pitcher|pot|ewer|container|filter|cooler)\b/i.test(x.title)), top.map((x) => x.title).join("; "));
    assert.ok(new Set(top.map((x) => x.node)).size === 3 && new Set(top.map((x) => x.artist)).size >= 4);
  } catch (e) { if (e.code !== "ENOENT") throw e; }
  const ex = new Exhibition(records); ex.add(a.id);
  assert.deepEqual(Object.keys(wallRows(ex)[0]), ["id", "title", "artist", "date", "museum"]);
  assert.match(defaultIntro({ audience: "12-year-olds", theme: "water" }, "secondary", 6), /12-year-olds.*water/);
  assert.ok(backoffMs(0, "2", () => 0) === 2000 && backoffMs(2, null, () => 0) === 4000);
});

test("a handout request with works on the wall does not re-plan (brief kept)", async () => {
  const { shouldReplan } = await import("../js/core.js");
  assert.equal(shouldReplan("Write the class handout for the works on the wall", true), false);
  assert.equal(shouldReplan("Write the class handout", false), true);
  assert.equal(shouldReplan("Plan an exhibition on water", true), true);
});

test("hardenFetch: retry, backoff, Retry-After, try cap, cache, streams", async () => {
  const { hardenFetch } = await import("../js/core.js");
  const U = "https://x.test/v1/chat/completions";
  const post = (b, h) => ({ method: "POST", body: JSON.stringify(b), headers: h });
  const mkStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
  const run = (statuses, { storage = mkStore(), headers = {} } = {}) => {
    const calls = [], sleeps = [];
    const real = async () => { calls.push(1); const st = statuses[Math.min(calls.length - 1, statuses.length - 1)]; return new Response(st === 200 ? '{"ok":1}' : "err", { status: st, headers }); };
    return { calls, sleeps, storage, f: hardenFetch(real, { storage, sleep: async (ms) => { sleeps.push(ms); }, rnd: () => 0 }) };
  };
  // 429 retried with exponential backoff, then success is cached
  let t = run([429, 429, 200]);
  assert.equal((await t.f(U, post({ m: 1 }))).status, 200);
  assert.deepEqual([t.calls.length, t.sleeps], [3, [1000, 2000]]);
  assert.equal((await t.f(U, post({ m: 1 }))).status, 200);
  assert.equal(t.calls.length, 3, "second identical call came from the cache");
  // Retry-After 2 -> 2000 ms
  t = run([429, 200], { headers: { "Retry-After": "2" } });
  await t.f(U, post({ m: 2 })); assert.deepEqual(t.sleeps, [2000]);
  // cap of 3 tries; the failing reply is returned and never cached
  t = run([503]);
  assert.equal((await t.f(U, post({ m: 3 }))).status, 503);
  assert.equal(t.calls.length, 3); assert.equal(t.storage.m.size, 0);
  // 400 not retried, not cached
  t = run([400]);
  assert.equal((await t.f(U, post({ m: 4 }))).status, 400);
  assert.deepEqual([t.calls.length, t.storage.m.size], [1, 0]);
  // key ignores headers (no Authorization in it)
  t = run([200]);
  await t.f(U, post({ m: 5 }, { Authorization: "Bearer secret" }));
  assert.ok([...t.storage.m.keys()].every((k) => !/secret|Bearer/.test(k + t.storage.m.get(k))));
  // streamed request: not cached, body untouched (still unread), retried only on 429 before the first byte
  const enc = new TextEncoder(); let pulled = 0;
  const stream = () => new Response(new ReadableStream({ pull(c) { pulled++; c.enqueue(enc.encode("data: x\n\n")); if (pulled > 1) c.close(); } }), { status: 200 });
  const seq = [new Response("", { status: 429 }), stream()]; const sleeps = [], storage = mkStore();
  const f = hardenFetch(async () => seq.shift(), { storage, sleep: async (ms) => sleeps.push(ms), rnd: () => 0 });
  const r = await f(U, post({ stream: true }));
  assert.equal(r.status, 200); assert.equal(sleeps.length, 1); assert.equal(storage.m.size, 0);
  assert.ok(pulled <= 1, "stream was not buffered");
  assert.match(await r.text(), /data: x/);
  // other URLs pass straight through
  let n = 0; await hardenFetch(async () => { n++; return new Response("{}", { status: 429 }); }, { sleep: async () => {} })("https://x.test/other", post({}));
  assert.equal(n, 1);
});

test("the automatic choice never puts a work marked as a nude on a class wall, unless the teacher asks", async () => {
  const { selectWorks, teacherOnly } = await import("../js/core.js");
  const w = (id, title, tags) => ({ id, node: id.split(":")[0], title, tags, artist: id, image: "x", classification: "Print" });
  const recs = [w("met:1", "Salt Water", ["water", "female nudes"]), w("aic:1", "Water Lily Pond", ["water"]), w("cma:1", "Water Village", ["water"])];
  const all = ({ picked, more }) => [...picked, ...more].map((r) => r.id);
  assert.deepEqual(all(selectWorks(recs, "water", 3)).sort(), ["aic:1", "cma:1"]);
  assert.ok(all(selectWorks(recs, "nudes", 3)).includes("met:1"));
  assert.ok(search(recs, { query: "salt water" }).results.some((r) => r.id === "met:1"), "the teacher can still find it");
  assert.equal(teacherOnly({ title: "Denuded Hills" }), false);
  // An agent asked for it (a real model did, for 12-year-olds): refused with a reason, and another open work takes the place.
  const ex = new Exhibition(recs), plan = (theme) => planExhibition(ex, recs, { theme, picks: [{ id: "aic:1" }, { id: "met:1" }] });
  const r = plan("water");
  assert.deepEqual(r.wall.map((x) => x.id), ["aic:1", "cma:1"]); assert.equal(r.refused[0].what, "nude");
  assert.deepEqual(plan("female nudes in water").wall.map((x) => x.id), ["aic:1", "met:1"]);
  // The same museum gives the other work when it has one, so no museum drops out because the agent chose badly.
  const more = [...recs, w("met:2", "Water at Night", ["water"])], ex2 = new Exhibition(more);
  assert.deepEqual(planExhibition(ex2, more, { theme: "water", picks: [{ id: "aic:1" }, { id: "met:1" }] }).wall.map((x) => x.id), ["aic:1", "met:2"]);
});

test("selectWorks on real data: obviously wrong titles stay out", async () => {
  const { selectWorks } = await import("../js/core.js");
  let all; try { const j = JSON.parse(readFileSync(new URL("../../../build/docent/data/collection.json", import.meta.url))); all = Array.isArray(j) ? j : j.records; } catch (e) { if (e.code === "ENOENT") return; throw e; }
  const top = (t) => selectWorks(all, t, 6).picked.map((x) => x.title);
  const bad = { water: /jar|dropper|pitcher|ewer|filter|cooler/i, animals: /\b(jar|vase|bowl)\b/i, war: /Venus|Cupid|Springtime/i, love: /Jupiter Rebuked|Game of Mythology|Battle/i };
  for (const t of ["water", "animals", "war", "love"]) {
    const titles = top(t); console.log(t + ": " + titles.join(" | "));
    assert.equal(titles.length, 6); assert.ok(titles.every((x) => !bad[t].test(x)), t + ": " + titles.join("; "));
  }
  // No literal-only hits: compound object names (water jar, animal pendant, night lamp) and title-only "love".
  const lit = { water: /jar|dropper|pitcher|ewer|filter|cooler|vessel/i, animals: /pendant|\b(jar|vase|bowl)\b/i, night: /Japan lamp for ceiling|Sleepless/i, flowers: /\b(jar|bowl|pendant)\b/i, love: /Springtime and Love/i, war: /Venus|Cupid|Springtime/i };
  for (const [t, re] of Object.entries(lit)) for (const x of selectWorks(all, t, 6).picked.map((y) => y.title)) assert.ok(!re.test(x), t + ": literal-only hit " + x);
  // Every top-6 work for "love" needs a real signal in its title or tags (Bacchus Consoling Ariadne carries the curated tag "love").
  const sig = /love|lover|couple|kiss|marriage|wedding|embrace|bride|romance|heart|cupid/i;
  for (const x of selectWorks(all, "love", 6).picked) { const r = all.find((a) => a.id === x.id); assert.ok(sig.test(r.title + " " + (r.tags || []).join(" ") + " " + (r.description || "")), "love: weak " + r.title); }
});

test("90 s timeout or any error with an empty wall runs the local plan", async () => {
  const { withLocalFallback, TIMEOUT_NOTE } = await import("../js/core.js");
  let now = 0; // injected clock: the stream runs past the 90 s deadline, then aborts
  async function* slow() { now += 90_001; throw new DOMException("out of time", "TimeoutError"); }
  let ran = 0, wall = 0;
  await assert.rejects(async () => { for await (const _ of withLocalFallback(slow(), () => ran++, () => wall === 0)); }, { message: TIMEOUT_NOTE });
  assert.ok(now > 90_000); assert.equal(ran, 1);
  wall = 3; // wall filled, brief unchanged: the timeout is rethrown, no re-plan
  await assert.rejects(async () => { for await (const _ of withLocalFallback(slow(), () => ran++, () => wall === 0)); }, { name: "TimeoutError" });
  assert.equal(ran, 1);
  async function* boom() { throw new Error("boom"); }
  await assert.rejects(async () => { for await (const _ of withLocalFallback(boom(), () => ran++, () => true)); }, { message: "AI unavailable, showing local results" });
  assert.equal(ran, 2);
});

test("ensureHandout builds the handout after any reply when the wall has works", async () => {
  // docent.js fetches data at import, so load the method from source.
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../js/docent.js", import.meta.url), "utf8");
  const body = /ensureHandout\(text\) (\{[\s\S]*?\n  \})/.exec(src)[1];
  const parseRequest = () => ({ level: "adult" });
  const ensure = new Function("parseRequest", `return function ensureHandout(text) ${body}`)(parseRequest);
  const fake = { ex: { state: { handout: null, works: [{ id: "a" }], brief: { audience: "adults" } } }, made: 0, makeHandout() { this.made++; return { ok: true }; } };
  ensure.call(fake, "What is this painting?");
  assert.equal(fake.made, 1);
  fake.ex.state.handout = {}; ensure.call(fake, "x"); assert.equal(fake.made, 1);
});

test("leaving out a museum repairs the wall from the other two, in one undoable step", () => {
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url)));
  for (const node of ["aic", "cma", "met"]) {
    const ex = new Exhibition(all);
    planExhibition(ex, all, { theme: "water", count: 6 });
    const before = ex.state.works.map((w) => w.id), other = (id) => !id.startsWith(node);
    assert.ok(before.some((id) => !other(id)));
    assert.ok(ex.leaveOut(all, node).ok);
    const after = ex.state.works.map((w) => w.id);
    assert.equal(after.length, 6);
    assert.ok(after.every(other) && new Set(after).size === 6);
    before.forEach((id, i) => { if (other(id)) assert.equal(after[i], id); });
    const gone = all.find((r) => r.node === node);
    assert.equal(ex.add(gone.id).ok, false);
    assert.equal(planExhibition(ex, all, { theme: "water", picks: [{ id: gone.id }] }).ok, false);
    assert.ok(planExhibition(ex, all, { theme: "night", count: 6 }).wall.every((w) => other(w.id)));
    ex.undo(); ex.undo();
    assert.deepEqual(ex.state.works.map((w) => w.id), before);
    assert.deepEqual(ex.state.left_out, []);
  }
  const ex = new Exhibition(all);
  assert.ok(ex.leaveOut(all, "aic").ok && ex.leaveOut(all, "cma").ok);
  assert.equal(ex.leaveOut(all, "met").ok, false);
  assert.equal(ex.leaveOut(all, "louvre").ok, false);
});

test("a false claim loses only its own place on the wall and is reported with both versions", async () => {
  const { teacherOnly } = await import("../js/core.js");
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url)));
  const ex = new Exhibition(all), of = (n) => search(all.filter((r) => !teacherOnly(r)), { query: "water", node: n, limit: 2 }).results;
  const [a, a2] = of("aic"), [c] = of("cma"), [m] = of("met");
  const r = planExhibition(ex, all, { theme: "water", picks: [{ id: a.id, museum: "aic", license: "Public Domain" }, { id: a2.id, license: "CC0" }, { id: c.id, museum: "Louvre" }, { id: "met:0" }, { id: m.id, museum: "The Metropolitan Museum of Art", license: "CC0 ([image](x))" }] });
  assert.ok(r.ok);
  assert.deepEqual(r.refused.map((x) => [x.id, x.what, x.record]), [[a2.id, "licence", "Public Domain"], [c.id, "museum", "Cleveland Museum of Art"], ["met:0", "id", "no such work"]]);
  assert.deepEqual(r.checks.map((x) => x.ok), r.checks.map((x) => !r.refused.some((y) => y.id === x.said.id)), "the page can show every claim next to its record"); assert.equal(r.checks.find((x) => x.said.id === "met:0").record, null);
  const ids = ex.state.works.map((w) => w.id);
  assert.equal(ids[0], a.id); assert.equal(ids[4], m.id); assert.equal(new Set(ids).size, 5);
  assert.ok(![a2.id, c.id, "met:0"].some((id) => ids.includes(id)));
});

test("a theme with two ideas prefers works that show both", async () => {
  const { selectWorks } = await import("../js/core.js");
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url)));
  const { picked } = selectWorks(all, "portraits of women", 6);
  assert.equal(picked.length, 6);
  assert.ok(!picked.some((x) => /^Portrait of a Man/i.test(x.title)), picked.map((x) => x.title).join("; "));
});

test("the recorded run is the raw recording, and its picks still pass the page's check", async () => {
  const { default: run } = await import("../js/recorded.js");
  const raw = JSON.parse(readFileSync(new URL("../../../qa/recorded-run.json", import.meta.url), "utf8"));
  assert.equal(run.requests, raw.ev.filter((e) => e.kind === "model").length);
  assert.ok(raw.ev.every((e) => e.kind !== "model" || e.status === 200));
  const records = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url), "utf8"));
  const ex = new Exhibition(records), r = planExhibition(ex, records, run.plan);
  assert.deepEqual(r.refused ?? [], []);
  assert.deepEqual(ex.state.works.map((w) => w.id), raw.final.wall.works.map((w) => w.id));
  assert.deepEqual(run.handout.works.map((w) => w.id), ex.state.works.map((w) => w.id));
});

test("no-key topics a teacher types: the right works, no repeats, and an honest answer when there are few", async () => {
  const { selectWorks, notEnglish } = await import("../js/core.js");
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url)));
  const pick = (text) => selectWorks(all, parseRequest(text).theme, 6);
  const egypt = pick("Ancient Egypt for 11-year-olds").picked;
  assert.equal(egypt.length, 6);
  assert.ok(egypt.every((w) => all.find((r) => r.id === w.id).year_start < 500 && !/flight into egypt/i.test(w.title)), egypt.map((w) => w.title).join("; "));
  for (const t of ["family", "war and peace", "ancient greece", "japan"]) {
    const titles = pick(t).picked.map((w) => w.title.toLowerCase());
    assert.equal(new Set(titles).size, titles.length, `${t}: ${titles}`);
  }
  assert.equal(parseRequest("The French Revolution for high school").theme, "french revolution");
  assert.equal(parseRequest("harvest for primary school").level, "primary");
  assert.equal(parseRequest("War and Peace for grade 10").theme, "war and peace");
  assert.equal(pick("space").picked.length, 0);
  assert.equal(pick("war and peace").weak, true);
  assert.equal(pick("water").weak, false);
  assert.ok(notEnglish("Урок за водата за 12 годишни") && !notEnglish("water, вода") && !notEnglish("leçon") && !notEnglish("12"));
  assert.equal(parseRequest("Урок за водата за 12 годишни").theme, "");
});

test("statues: only sculptures, the ones with a 3D scan first, as many as the teacher wants", async () => {
  const { selectWorks } = await import("../js/core.js");
  const all = JSON.parse(readFileSync(new URL("../../data/out/all.json", import.meta.url))), by = new Map(all.map((r) => [r.id, r]));
  const works = selectWorks(all, "statues", 20).picked.map((w) => by.get(w.id));
  assert.equal(works.length, 20);
  assert.ok(works.every((r) => r.model || r.classification === "sculpture"));
  assert.ok(works.filter((r) => r.model).length >= 10);
  assert.ok(selectWorks(all, "statues of animals", 6).picked.every((w) => by.get(w.id).model || by.get(w.id).classification === "sculpture"));
});
