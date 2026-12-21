# QA report, round 12

Date: 2026-12-21 · QA (independent; did not write the code). Scope: the working tree at HEAD `808b256` (clean). Checks: `npm test`, `qa/starter_wall_mix.mjs`, `npm run data` (validate), `build_network.mjs --check` on the four networks, the four local servers (started and stopped by QA), `check_site.mjs --local-site --scripted-only` on all four, `qa/local/walk.mjs`, a dry run of `scripts/deploy.sh` with a temp `prod.json` (no `--go`), a truth audit of README.md, submission/*.md, docs/DEPLOY.md against code, tests and reports, gitleaks (git history and directory), a `.env` value scan of tracked files, and the vendor-name scan. No model calls, no push, no deploy, no wrangler deploy, no accounts. `.env` was not printed. One GET-only read of the live Docent JS was made. Round 11 report: `qa/QA-REPORT-round11.md`.

## Verdict
**Zero new SERIOUS defects.** Every automated check passes. Two MINOR items need action before the form is pasted (the DEVPOST word count, and the live-deploy gap, which needs manager approval to fix). One MINOR item is a carried-over decision.

## Results

| Check | Result |
|---|---|
| `npm test` (selftest aic / cma / met, Docent `node --test`) | PASS: 340 / 324 / 340 records; 10/10 tests |
| `qa/starter_wall_mix.mjs` | 16/16 walls use all 3 museums |
| `npm run data` (validate) | OK: aic 340, cma 324, met 340, all 1004 |
| `build_network.mjs --check` (aic_collection, cma_collection, met_collection, open_docent) | 4/4 exit 0 (warnings only, no errors) |
| Local servers (8090, 8091, 8092, 8093) | All 200; stopped afterwards |
| `check_site.mjs --local-site --scripted-only` | 4/4 PASS. Docent 26 PASS / 1 WARN; each node 25 PASS / 1 WARN (WARN = S2 HTTPS on localhost). No real model request |
| `qa/local/walk.mjs` | 14/14 PASS, 0 console errors, ALL PASS |
| `scripts/deploy.sh` dry run (temp prod.json) | Tests pass; 4 `wrangler deploy --assets` commands printed; nothing deployed |
| gitleaks, git history | 0 findings |
| gitleaks, directory | 5 findings, all untracked: 3 in `.env` (gitignored), 2 in `vendor/` test fixtures (gitignored upstream). `build/`, `qa/local/` and tracked files: 0 |
| `.env` values vs tracked files (1175 files) | 0 hits |
| Vendor names in our tracked files (outside `third_party/`) | 0 hits, except artist names ("Claude Monet", "Claude Lorrain") in data and sample JSON, and QA reports that discuss the scan. Allowed |

## Truth audit

Verified as true:
- Counts: 1004 works (340 + 324 + 340) in README, DEVPOST, CATALOG-ROW and data. Test counts (10/10, 3/3, 16/16, 14/14, 4/4 build checks, Stage 1 26/25 PASS) match the runs.
- Hosting wording: Cloudflare Workers static assets at `*.workers.dev`, deployed with `wrangler deploy --assets`, consistent across README, DEPLOY.md, DEVPOST and `deploy.sh`. No hard-coded commit counts anywhere; the only commit reference is `cc59b17` as "last deployed" in DEPLOY.md.
- Live-check wording: `qa/live-check.txt` (2026-12-21 10:46Z) shows PASS on all four workers.dev URLs. README, DEVPOST, CHECKLIST and CATALOG-ROW all say that run was on an older deploy and must be re-run. Consistent.
- Real-model descriptions: README, DEVPOST and VIDEO-SCRIPT match `qa/REAL-MODEL-TEST.md` (Run 1: 429/503 throttling; Run 2: 38 calls, 21 x 429, local fallback; Run 3: 10-call cap, local fallback, brief title kept). No run is described as a complete model-written handout.
- Per-museum licenses: AIC = Public Domain with AIC descriptions under CC BY 4.0 (in every AIC `credit`); CMA = CC0; Met = CC0. Matches the data and the README table.
- Bridge claim: each node shares exactly `search_collection`, `get_artwork`, `collection_facts` (read); `save_favorite` (write) is not shared.
- Default model `alibaba/qwen3.8-flash` on Otari (network and README agree).
- VIDEO-SCRIPT UI steps all exist in the source or runtime: "Plan it", the starter chip "Water in art · age 12", "Allow" (runtime consent card), "Make handout", the level select, "Print or save as PDF", "Publish link…", "Publish the link" confirm, Escape closes it, Undo. The clip `docs/video-clips/no-key-flow.webm` exists.
- README links and media (screenshots 01–06, `demo.gif`, `qa/local/real.mjs`, `fallback-dead.mjs`, `src/kit/make_node.mjs`, contracts, data README) exist. Only `qa/QA-REPORT.md` was missing before this round; it is now written.
- Git: the repo is new (first commit 2026-12-19, after the period start).

## Findings

**SERIOUS: none new.**

**MINOR (fix before pasting the form)**
- M1. `submission/DEVPOST.md` "Description (English, 432 words)": the body is **467 words**, not 432. CHECKLIST requires 380–440. Fix the text (remove about 30 words) and the header count, then recount.

**MINOR (action needed, needs manager approval, carried over)**
- M2. The live Docent is older than the repo. GET-only read: the live `js/docent.js` and `site.js` contain no `selectWorks`, `shouldReplan` or `hardenFetch`. Repo commits `91c1502` and `77e2379` (and later) are not live. This is disclosed in README, DEVPOST, DEPLOY and CHECKLIST, and the judge-facing text describes repo behaviour. Before submitting, redeploy Docent (after approval), then re-run `scripts/postdeploy.sh`. The disclosure is accurate, so this is not new.
- M3. Five tracked files under `third_party/agentify-website/runtime/` and `references/` name Anthropic, Claude, vendor name or vendor name. They are unmodified upstream Apache-2.0 code, not our own files, so the rule is not clearly broken. The decision left open in round 9 (D9) is still open. Decide and document it.

**Notes (no action)**
- The local conformance runs read the check's key file but used `--scripted-only`; the model requests were intercepted by the check's own script. No real model call was made.
- `build_network --check` writes discovery and bridge files into `build/` (gitignored). `build/` is regenerated by `npm run build`.
- DEVPOST still holds TODOs (repo URL, video, Otari account, judge placeholders). These are expected pre-submit items.
