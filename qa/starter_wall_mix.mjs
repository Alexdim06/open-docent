// QA: which museums the no-key starter wall mixes for each contract theme.
// Replicates DocentPage.quickPlan (src/docent/js/docent.js) step for step, using the same
// core.js functions (search, parseRequest, Exhibition.add). docent.js cannot be imported in
// Node (it fetches the collection and touches the DOM at load), so its method body is copied here.
import { readFileSync } from "node:fs";
import { search, parseRequest, Exhibition, NODES } from "../src/docent/js/core.js";

const recs = JSON.parse(readFileSync(new URL("../build/docent/data/collection.json", import.meta.url)));
const records = Array.isArray(recs) ? recs : recs.records;

const prompts = [
  "Plan a 45-minute lesson on water in art for 12-year-olds",
  "Plan a 30-minute lesson on animals in art for 8-year-olds",
  "Plan a 60-minute visit about portraits for adults",
  "Plan a 40-minute lesson on music in art for 15-year-olds",
  ...["light", "city", "war", "mythology", "everyday life", "landscape", "the sea", "women artists", "japan", "ancient egypt", "renaissance", "impressionism"]
    .map((t) => `Plan a 45-minute lesson on ${t} for 10-year-olds`),
];

const REQUIRED = 16;
let ok = 0;
for (const text of prompts) {
  // quickPlan, verbatim logic:
  const p = parseRequest(text);
  const theme = p.theme || "art";
  const ex = new Exhibition(records, null);
  const per = Object.keys(NODES).map((n) => search(records, { query: theme, node: n, limit: 8 }).results);
  const want = Math.max(3, Math.min(8, Math.round((p.duration_min || 42) / 7)));
  let added = 0;
  const queues = per.map((q) => [...q]);
  for (let i = 0; added < want && queues.some((q) => q.length); i++) {
    const next = queues[i % queues.length].shift();
    if (next && ex.add(next.id).ok) added++;
  }
  const wall = ex.state.works.map((w) => ex.byId.get(w.id).node);
  const museums = new Set(wall);
  const pass = museums.size === 3;
  if (pass) ok++;
  console.log(`${pass ? "OK  " : "MISS"} ${theme.padEnd(16)} ${wall.join(",")}`);
}
console.log(`${ok}/${prompts.length} starter walls use all 3 museums (required ${REQUIRED}/${REQUIRED})`);
process.exitCode = ok === REQUIRED && prompts.length === REQUIRED ? 0 : 1;
