// Turns the raw recording of one real run (qa/recorded-run.json) into the steps the page replays (src/docent/js/recorded.js).
// Every text and time comes from the raw file. Usage: node qa/make_recording.mjs
import { readFileSync, writeFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(new URL("./recorded-run.json", import.meta.url), "utf8"));
const NODE = { Chicago: "aic", Cleveland: "cma", Met: "met" }, NAME = { aic: "Chicago", cma: "Cleveland", met: "The Met" };
const steps = [], out = { plan: null, handout: null };
const add = (t, who, text, extra = {}) => steps.push({ t, who, text, ...extra });
const matches = {}; // node -> total of its latest search
let requests = 0;
for (const e of raw.ev) {
  if (e.kind === "user") add(e.t, "You", e.text);
  if (e.kind === "consent") { const n = NODE[/Contact (?:The )?(\w+)/.exec(e.text)[1]]; add(e.t, NAME[n], `Asks for approval before it is contacted: ${/“.*”/.exec(e.text)?.[0] ?? ""}`, { node: n, state: "asking" }); }
  if (e.kind === "approved") { const n = steps.at(-1).node; add(e.t, "You", `Allowed ${NAME[n]}.`, { node: n, state: "searching" }); }
  if (e.kind !== "model") continue;
  requests++;
  const who = /curator of the (\w+)/.exec(e.sys)?.[1], n = NODE[who];
  if (n && e.last.role === "tool") matches[n] = /"total":(\d+)/.exec(e.last.content)?.[1];
  for (const c of e.calls) {
    const a = JSON.parse(c.args);
    if (c.name === "exhibition_planner") add(e.t, "Docent", `Hands the job to the planner: “${a.request}”`);
    if (c.name === "website_search_collection") add(e.t, NAME[n], `${matches[n] ? `Got ${matches[n]} match${matches[n] === "1" ? "" : "es"}. ` : ""}Searches its own collection for “${a.query}”${a.classification ? ` (${a.classification}s only)` : ""}.`, { node: n });
    if (c.name === "website_plan_exhibition") { out.plan = a; add(e.t, "Planner", `Sends ${a.picks.length} picks, each with an id, a museum and a licence. The page checks every claim against the museum's record.`, { act: "plan" }); }
    if (c.name === "handout_writer") add(e.t, "Docent", `Asks the writer for the handout: “${a.request}”`);
    if (c.name === "website_get_wall_rows") add(e.t, "Writer", "Reads the finished wall.");
    if (c.name === "website_make_handout") { out.handout = a; add(e.t, "Writer", `Sends ${a.works.reduce((s, w) => s + w.questions.length, 0)} questions for ${a.works.length} works.`, { act: "handout" }); }
  }
  if (e.text && n) add(e.t, NAME[n], `Replies: “${e.text.split("\n")[0].replace(/:$/, "")}”`, { node: n, state: "replied" });
  else if (e.text && /^You are the docent/.test(e.sys)) add(e.t, "Docent", e.text.replace(/\*\*/g, "").split("\n")[0]);
}
const data = { date: raw.at.slice(0, 10), model: raw.model, requests, seconds: Math.round(steps.at(-1).t), steps, ...out };
writeFileSync(new URL("../src/docent/js/recorded.js", import.meta.url), `// Made by qa/make_recording.mjs from qa/recorded-run.json (one real run). Do not edit by hand.\nexport default ${JSON.stringify(data, null, 1)};\n`);
console.log(`${steps.length} steps, ${requests} model requests, ${data.seconds} s`);
