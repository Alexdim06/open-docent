#!/usr/bin/env node
// Replaces the https://TODO-<aic|cma|met|docent>.pages.dev placeholders in README.md and submission/*.md.
//   node scripts/fill_urls.mjs [prod.json] [--root dir]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const a = process.argv.slice(2);
const ri = a.indexOf("--root");
const root = ri >= 0 ? resolve(a.splice(ri, 2)[1]) : resolve(dirname(fileURLToPath(import.meta.url)), "..");
const prod = JSON.parse(readFileSync(resolve(a[0] || join(root, "prod.json")), "utf8"));
const files = ["README.md", ...readdirSync(join(root, "submission")).filter((f) => f.endsWith(".md")).map((f) => `submission/${f}`)];
let n = 0;
for (const f of files) {
  const p = join(root, f);
  const s = readFileSync(p, "utf8");
  const t = s.replace(/https:\/\/TODO-(aic|cma|met|docent)\.pages\.dev/g, (_, k) => { n++; return new URL(prod[k]).origin; });
  if (t !== s) writeFileSync(p, t);
}
console.log(`fill_urls: ${n} placeholder(s) replaced.`);
