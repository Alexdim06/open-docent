// Prints the size (characters) of every agent's instructions and every tool's description + schema.
//   node src/docent/measure_prompt.mjs   (after build_all.mjs and docent/build.mjs)
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const len = (x) => (typeof x === "string" ? x : JSON.stringify(x ?? "")).length;
const rows = [];
const add = (kind, name, ...parts) => rows.push([kind, name, ...parts]);

for (const [dir, file] of [["docent", "open_docent"], ["aic", "aic_collection"]]) {
  const net = JSON.parse(readFileSync(`${ROOT}/build/${dir}/${file}.network.json`, "utf8"));
  const rs = net.commondefs?.replacement_strings || {};
  for (const t of net.tools) {
    if (!t.instructions) continue;
    const full = t.instructions.replace(/\{(\w+)\}/g, (m, k) => rs[k] ?? m); // as the runtime expands it
    add(`agent ${dir}`, t.name, len(full), len(t.function), len(t.function?.description));
  }
}

// Tool definitions: stub the browser storage so the page modules load under Node.
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(readFileSync(`${ROOT}/src/docent/sample/sample.json`, "utf8")) });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const defs = [];
const docent = await import(pathToFileURL(`${ROOT}/src/docent/site-actions.js`).href);
docent.registerActions({ register: (a) => defs.push(["docent", a]) });
const kit = await import(pathToFileURL(`${ROOT}/build/aic/js/action-defs.js`).href);
for (const a of kit.readActions()) defs.push(["node", a]);
const save = readFileSync(`${ROOT}/src/kit/site/site-actions.js`, "utf8");
add("tool node", "save_favorite", len(save.match(/description: "([^"]*)"/)[1]), 120, 0);
for (const [src, a] of defs) add(`tool ${src}`, a.name, len(a.description), len(a.inputSchema), 0);

console.log("kind".padEnd(14), "name".padEnd(24), "chars  [function|desc]");
for (const r of rows) console.log(r[0].padEnd(14), r[1].padEnd(24), r.slice(2).join("  "));
const sum = (k) => rows.filter((r) => r[0].startsWith(k)).reduce((s, r) => s + r[2] + (r[0].startsWith("tool") ? r[3] : 0), 0);
console.log(`\ntotal docent agents instr: ${sum("agent docent")}, docent tools: ${sum("tool docent")}, node agents instr: ${sum("agent aic")}, node tools: ${sum("tool node")}`);
