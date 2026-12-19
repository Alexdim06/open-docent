#!/usr/bin/env node
// Serve every built node on its local origin from src/nodes/<node>/config.json, with the
// skill's serve_site.mjs (CORS on the agent files, CSP on the sandbox worker). Ctrl+C stops all.
//   node src/kit/serve_all.mjs [aic cma met]
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SERVE = path.join(ROOT, "third_party/agentify-website/scripts/serve_site.mjs");
const nodes = process.argv.slice(2).length ? process.argv.slice(2) : ["aic", "cma", "met"];
const children = [];

for (const node of nodes) {
  const dir = path.join(ROOT, "build", node);
  if (!existsSync(path.join(dir, "agent-manifest.json"))) {
    console.warn(`${node}: not built, skipped (run node src/kit/build_all.mjs).`);
    continue;
  }
  const origin = new URL(JSON.parse(readFileSync(path.join(ROOT, `src/nodes/${node}/config.json`), "utf8")).origin);
  const host = origin.hostname.replace(/^\[|\]$/g, "");
  // "localhost" listens on 127.0.0.1 but prints localhost, a separate origin for the browser.
  const args = [SERVE, dir, "--host", host === "localhost" ? "127.0.0.1" : host, "--port", origin.port];
  if (host === "localhost") args.push("--open-as", "localhost");
  children.push(spawn(process.execPath, args, { stdio: "inherit" }));
}
const stop = () => { for (const child of children) child.kill(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
