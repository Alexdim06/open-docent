// One-off patch of out/*.json to the normalized classification + "Undated" (fetch.mjs does the same on re-run).
import fs from 'node:fs';
import { normClass } from './norm.mjs';
const all = [];
for (const n of ['aic', 'cma', 'met']) {
  const f = new URL(`./out/${n}.json`, import.meta.url);
  const recs = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of recs) {
    if (!('classification_raw' in r)) r.classification_raw = r.classification ?? null;
    r.classification = normClass(r.classification_raw);
    if (!r.date) r.date = 'Undated';
  }
  fs.writeFileSync(f, JSON.stringify(recs, null, 1));
  all.push(...recs);
}
fs.writeFileSync(new URL('./out/all.json', import.meta.url), JSON.stringify(all, null, 1));
console.log('patched', all.length);
