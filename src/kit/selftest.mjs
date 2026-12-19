#!/usr/bin/env node
// Self-check of the kit's input parsing and a built node's actions. Run after a build:
//   node src/kit/selftest.mjs [build/<node>]
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cleanRecord, csvToRecords, parseCsv } from "./make_node.mjs";

// CSV with quotes, an escaped quote and a newline inside a field.
const rows = parseCsv('Object ID,Title,Maker,Year,Img,Link,Subjects\n12,"Boats, at ""dawn""",Ann,1890,img/x-12.jpg,https://m.example/12,"sea; Boats"\n13,"Two\nlines",,1700,img/x-13.jpg,https://m.example/13,\n');
assert.equal(rows.length, 2);
assert.equal(rows[0].Title, 'Boats, at "dawn"');
const config = { node: "aic", csv: { columns: { id: "Object ID", title: "Title", artist: "Maker", date: "Year", year_start: "Year", image: "Img", source_url: "Link", tags: "Subjects" } } };
const [a, b] = csvToRecords(rows, config);
assert.deepEqual([a.id, a.year_start, a.tags, a.license], ["aic:12", 1890, ["sea", "boats"], "CC0"]);
assert.equal(b.artist, "Unknown");
assert.ok(cleanRecord(a, "aic").record);
assert.match(cleanRecord({ ...a, license: "CC BY" }, "aic").error, /license/);
assert.match(cleanRecord({ ...a, node: "met" }, "aic").error, /node/);
assert.match(cleanRecord({ ...a, image: "https://x/y.jpg" }, "aic").error, /site-relative/);

// A built node's shared reads.
const out = path.resolve(process.argv[2] || "build/cma");
const lib = await import(pathToFileURL(path.join(out, "js/collection.js")).href);
const facts = lib.collectionFacts();
assert.equal(facts.record_count, lib.RECORDS.length);
assert.equal(facts.official, false);
const all = lib.searchCollection({ limit: 50 });
assert.equal(all.results.length, 6, "search caps at 6");
assert.equal(all.total, lib.RECORDS.length);
const first = lib.RECORDS[0];
const hit = lib.searchCollection({ query: first.title.split(" ").slice(0, 3).join(" ") });
assert.ok(hit.results.some((r) => r.id === first.id), "title search finds the record");
assert.match(hit.results[0].image_url, /^file:|^https?:/, "image_url is absolute");
assert.equal(lib.getArtwork(first.id).id, first.id);
assert.equal(lib.getArtwork("nope:1").ok, false);
const y = lib.searchCollection({ year_from: 1800, year_to: 1899, limit: 6 });
for (const r of y.results) {
  const rec = lib.getArtwork(r.id);
  assert.ok((rec.year_end ?? rec.year_start) >= 1800 && (rec.year_start ?? rec.year_end) <= 1899);
}
console.log(`selftest OK (${path.basename(out)}: ${facts.record_count} records)`);
