#!/usr/bin/env node
// Build the three Collection Nodes into build/<node> from src/data/out (dev-data's output).
// A node whose data is not there yet is built from the kit's 5-record sample (aic) or skipped.
//   node src/kit/build_all.mjs [aic cma met]
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeNode } from "./make_node.mjs";

const KIT = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(KIT, "../..");
const DATA = path.join(ROOT, "src/data/out");
const nodes = process.argv.slice(2).length ? process.argv.slice(2) : ["aic", "cma", "met"];

let failed = false;
for (const node of nodes) {
  let data = path.join(DATA, `${node}.json`);
  let img = path.join(DATA, "img");
  if (!existsSync(data)) {
    if (node !== "aic") {
      console.warn(`${node}: ${path.relative(ROOT, data)} not found yet, skipped.`);
      continue;
    }
    console.warn(`${node}: real data not found, building from the kit's sample.`);
    data = path.join(KIT, "sample/records.json");
    img = path.join(KIT, "sample/img");
  }
  try {
    makeNode({ config: path.join(ROOT, `src/nodes/${node}/config.json`), data, img, out: path.join(ROOT, "build", node) });
  } catch (error) {
    console.error(`${node}: ${error.message}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
