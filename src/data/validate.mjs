#!/usr/bin/env node
// Hand-written check of src/contracts/artwork.schema.json plus snapshot rules.
// Usage: node src/data/validate.mjs   (checks out/aic.json, cma.json, met.json, all.json; exits 1 on any problem)
import { readFile, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REQ = ['id', 'node', 'title', 'artist', 'date', 'image', 'license', 'source_url'];
const STR = ['id', 'title', 'artist', 'date', 'image', 'source_url'];
const NSTR = ['culture', 'medium', 'classification', 'classification_raw', 'dimensions', 'description', 'image_full', 'credit'];
const MODEL = (r) => `models/${r.node}-${String(r.id).split(':')[1]}.glb`;
const ALLOWED = new Set([...REQ, ...NSTR, 'year_start', 'year_end', 'tags', 'model']);

export function validateRecord(r) {
  const e = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['not an object'];
  for (const k of REQ) if (!(k in r)) e.push(`missing ${k}`);
  for (const k of Object.keys(r)) if (!ALLOWED.has(k)) e.push(`extra field ${k}`);
  for (const k of STR) if (k in r && typeof r[k] !== 'string') e.push(`${k} not string`);
  for (const k of NSTR) if (k in r && r[k] !== null && typeof r[k] !== 'string') e.push(`${k} not string|null`);
  for (const k of ['year_start', 'year_end']) if (k in r && r[k] !== null && !Number.isInteger(r[k])) e.push(`${k} not integer|null`);
  if (!['aic', 'cma', 'met'].includes(r.node)) e.push('bad node');
  if (!['CC0', 'Public Domain'].includes(r.license)) e.push('bad license');
  if ('tags' in r && !(Array.isArray(r.tags) && r.tags.every((t) => typeof t === 'string' && t === t.toLowerCase()))) e.push('tags not lowercase string[]');
  // snapshot rules beyond the schema
  if (typeof r.id === 'string' && !r.id.startsWith(`${r.node}:`)) e.push('id not <node>:<id>');
  if (r.image !== `img/${r.node}-${String(r.id).split(':')[1]}.jpg`) e.push('image path mismatch');
  if ('model' in r && r.model !== MODEL(r)) e.push('model path mismatch');
  if (typeof r.description === 'string' && (r.description.length > 600 || /<[a-z/][^>]*>/i.test(r.description))) e.push('description too long or has HTML');
  if (typeof r.source_url === 'string' && !/^https:\/\//.test(r.source_url)) e.push('source_url not https');
  return e;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
  const errors = [];
  for (const f of ['aic.json', 'cma.json', 'met.json', 'all.json']) {
    let recs;
    try { recs = JSON.parse(await readFile(join(OUT, f), 'utf8')); } catch (err) { errors.push(`${f}: ${err.message}`); continue; }
    if (!Array.isArray(recs)) { errors.push(`${f}: not an array`); continue; }
    if (f !== 'all.json' && (recs.length < 250 || recs.length > 400)) errors.push(`${f}: ${recs.length} records, want 250-400`);
    const seen = new Set();
    for (const r of recs) {
      for (const msg of validateRecord(r)) errors.push(`${f} ${r?.id}: ${msg}`);
      if (seen.has(r.id)) errors.push(`${f} ${r.id}: duplicate`);
      seen.add(r.id);
      const s = await stat(join(OUT, r.image)).catch(() => null);
      if (!s) errors.push(`${f} ${r.id}: missing ${r.image}`);
      if (r.model && !(await stat(join(OUT, r.model)).catch(() => null))) errors.push(`${f} ${r.id}: missing ${r.model}`);
    }
    console.log(`${f}: ${recs.length} records checked`);
  }
  if (errors.length) { console.error(errors.slice(0, 50).join('\n') + `\n${errors.length} problem(s)`); process.exit(1); }
  console.log('OK');
}
