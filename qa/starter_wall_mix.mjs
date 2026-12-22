// QA: which museums the no-key starter wall mixes for each contract theme.
// Replicates DocentPage.quickPlan (src/docent/js/docent.js) step for step, using the same
// core.js functions (search, parseRequest, Exhibition.add). docent.js cannot be imported in
// Node (it fetches the collection and touches the DOM at load), so its method body is copied here.
import { readFileSync } from "node:fs";
import { selectWorks, parseRequest, Exhibition } from "../src/docent/js/core.js";
import { prompts } from "./themes.mjs";

const recs = JSON.parse(readFileSync(new URL("../build/docent/data/collection.json", import.meta.url)));
const records = Array.isArray(recs) ? recs : recs.records;

const REQUIRED = 16;
let ok = 0;
for (const text of prompts) {
  // quickPlan, verbatim logic:
  const p = parseRequest(text);
  const theme = p.theme || "art";
  const ex = new Exhibition(records, null);
  const want = Math.max(3, Math.min(8, Math.round((p.duration_min || 42) / 7)));
  for (const x of selectWorks(records, theme, want).picked) ex.add(x.id);
  const wall = ex.state.works.map((w) => ex.byId.get(w.id).node);
  const museums = new Set(wall);
  const pass = museums.size === 3;
  if (pass) ok++;
  console.log(`${pass ? "OK  " : "MISS"} ${theme.padEnd(16)} ${wall.join(",")}`);
}
console.log(`${ok}/${prompts.length} starter walls use all 3 museums (required ${REQUIRED}/${REQUIRED})`);
process.exitCode = ok === REQUIRED && prompts.length === REQUIRED ? 0 : 1;
