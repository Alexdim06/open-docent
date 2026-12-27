#!/usr/bin/env node
// Sculptures as real 3D: the Cleveland Museum of Art publishes its own scans (CC0) in its open API. This adds them to
// the snapshot at real size. Needs Blender (model.py makes them light). Run it after fetch.mjs: node src/data/fetch_models.mjs
import { access, copyFile, mkdir, mkdtemp, readFile, rename, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { adapters, combine } from "./fetch.mjs";
import { normClass } from "./norm.mjs";
import { validateRecord } from "./validate.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, "out"), run = promisify(execFile);
// Chosen by hand for lessons: whole, clear from a distance, fit for a class. The words are the topics a class would use.
const SCANS = {
  143775: "music", 147519: "", 128067: "", 147588: "", 155060: "", 126730: "", 144280: "animals", 130133: "portrait",
  111811: "mythology dance", 117940: "animals", 119143: "", 125103: "animals", 145407: "mythology animals", 162973: "portrait", 157016: "", 147928: "animals",
  149924: "animals", 138765: "", 109043: "portrait", 142294: "", 146868: "portrait", 122979: "mythology", 137057: "", 135538: "", 131814: "music",
  144285: "animals", 111518: "portrait", 152836: "animals", 147060: "animals", 147056: "animals", 147059: "animals",
};
const get = async (url) => { const r = await fetch(url, { headers: { "User-Agent": "open-docent-hackathon (static snapshot)" } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r; };
/** The largest side in metres, from the museum's own words. */
const largest = (text) => Math.max(...(/([\d.]+)(?:\s*x\s*([\d.]+))?(?:\s*x\s*([\d.]+))?\s*cm/.exec(text) || [0, 0]).slice(1).map((x) => Number(x) || 0)) / 100;

const file = join(OUT, "cma.json"), records = JSON.parse(await readFile(file, "utf8")), known = new Map(records.map((r) => [r.id, r]));
const tmp = await mkdtemp(join(tmpdir(), "scans-")), todo = [];
await mkdir(join(OUT, "models"), { recursive: true });
for (const [id, topics] of Object.entries(SCANS)) {
  const { data } = await (await get(`https://openaccess-api.clevelandart.org/api/artworks/${id}`)).json(), scan = data.models?.mobile?.url;
  if (data.share_license_status !== "CC0" || !scan) throw new Error(`${id}: no open scan`);
  let r = known.get(`cma:${id}`);
  if (!r) {
    const m = adapters.cma.map(data).record;
    r = { ...m, tags: [...new Set([...topics.split(" ").filter(Boolean), ...m.tags])], classification_raw: m.classification, classification: normClass(m.classification) };
    records.push(r);
  }
  r.model = `models/cma-${id}.glb`;
  const bad = validateRecord(r); if (bad.length) throw new Error(`${r.id}: ${bad.join(", ")}`);
  if (await access(join(OUT, r.model)).then(() => false, () => true)) { await writeFile(join(tmp, `${id}.glb`), Buffer.from(await (await get(scan)).arrayBuffer())); todo.push([id, r, known.has(r.id)]); }
}
if (todo.length) {
  await mkdir(join(tmp, "out"));
  await run("blender", ["-b", "-P", join(HERE, "model.py"), "--", tmp, join(tmp, "out"), ...todo.map(([id, r]) => `${id}:${largest(r.dimensions)}`)], { maxBuffer: 1e8 });
  for (const [id, r, had] of todo) {
    await copyFile(join(tmp, "out", `${id}.glb`), join(OUT, r.model));
    if (!had) await copyFile(join(tmp, "out", `${id}.jpg`), join(OUT, r.image)); // its small picture is made from the scan
  }
}
await writeFile(`${file}.tmp`, JSON.stringify(records, null, 1)); await rename(`${file}.tmp`, file);
await combine();
console.log(`${Object.keys(SCANS).length} sculptures in 3D, ${todo.length} new; Cleveland now has ${records.length} records`);
