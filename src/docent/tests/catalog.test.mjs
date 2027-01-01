// The built AI Catalog lists the four agent sites. Run after `npm run build`.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../../../build/docent/${p}`, import.meta.url)));

test("the catalog lists our four sites; the only other partner the manifest allows is Lingo Bridge", () => {
  const { specVersion, entries } = read(".well-known/ai-catalog.json");
  const { allowed_peers } = read("agent-manifest.json");
  assert.equal(specVersion, "0.9");
  assert.equal(new Set(entries.map((e) => e.identifier)).size, 4);
  for (const e of entries) assert.ok(e.type && e.displayName && e.description && e.url.endsWith("/agent-manifest.json"));
  assert.deepEqual([...entries.slice(1).map((e) => new URL(e.url).origin), "https://lingo-bridge-271272218381.us-central1.run.app"], allowed_peers.map((u) => new URL(u).origin));
});
