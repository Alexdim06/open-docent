#!/usr/bin/env node
// The same works in larger photographs, for the moment a visitor comes close in the 3D gallery.
// They come from each record's own museum, are shrunk to 1800 px and stay out of git (about 300 MB).
// Without them the site works with its 600 px pictures. Usage: node src/data/fetch_large.mjs [aic|cma|met]
import { access, mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile), OUT = join(dirname(fileURLToPath(import.meta.url)), "out"), DIR = join(OUT, "large");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv[2];
const records = JSON.parse(await readFile(join(OUT, "all.json"), "utf8")).filter((r) => r.image_full && (!only || r.node === only));
await mkdir(DIR, { recursive: true });

async function photo(r) {
  const url = r.node === "aic" ? r.image_full.replace("/full/843,/", "/full/1686,/") : r.image_full;
  const headers = { "User-Agent": "open-docent-hackathon (static snapshot)", ...(r.node === "aic" && { "AIC-User-Agent": "open-docent-hackathon" }) };
  for (let i = 0; ; i++) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(90000) }).catch((e) => ({ ok: false, status: e.name }));
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (i >= 3 || res.status === 404) throw new Error(`${res.status} ${url}`);
    await sleep(4000 * 2 ** i);
  }
}
async function one(r) {
  const file = join(DIR, `${r.id.replace(":", "-")}.jpg`), tmp = `${file}.tmp`;
  if (await access(file).then(() => true, () => false)) return "kept";
  await writeFile(tmp, await photo(r));
  await run("sips", ["-Z", "1800", "-s", "format", "jpeg", "-s", "formatOptions", "72", tmp, "--out", `${tmp}.jpg`]);
  await rename(`${tmp}.jpg`, file); await unlink(tmp);
  return "new";
}
const count = {}, failed = [];
await Promise.all(["aic", "cma", "met"].flatMap((node) => {
  const queue = records.filter((r) => r.node === node);
  return Array.from({ length: 4 }, async () => { for (let r; (r = queue.shift());) { try { const k = await one(r); count[k] = (count[k] || 0) + 1; } catch (e) { failed.push(`${r.id} ${e.message}`); } } });
}));
let bytes = 0;
for (const r of records) bytes += await stat(join(DIR, `${r.id.replace(":", "-")}.jpg`)).then((s) => s.size, () => 0);
console.log(count, "failed", failed.length, failed.slice(0, 8), Math.round(bytes / 1e6), "MB");
