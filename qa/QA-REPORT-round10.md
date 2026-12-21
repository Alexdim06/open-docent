# QA report, round 10

Date: 2026-12-21 · QA (independent; did not write the code). Scope: the repo at HEAD `da07c2f`, the scripted and build checks, the four local servers, the browser walk-through (no model), a truth audit of README.md, submission/DEVPOST.md, submission/VIDEO-SCRIPT.md and submission/CHECKLIST.md against code, tests, QA reports and git history, a live GET-only check of the four public URLs, links and images, the DEVPOST word count, and the secret and vendor-name scans. No model calls, no push, no deploy, no wrangler, no accounts. `.env` was not printed; only key names and value counts were checked. `qa/QA-REPORT-round9.md` is the renamed round 9 report (`qa/QA-REPORT.md` was the round 9 file).

## Readiness: 57%

Average of three parts, each 0 to 1 (scripted 100%, docs 30%, real-model partial 40%):

- Scripted and build checks: 100%. Every command in the list passes (details below).
- Docs and claims: 30%. Numbers in the README and DEVPOST are wrong in four places, one of them a word count outside the submission limit (see defects S1 to S5).
- Real-model flow: 40%, partial. No new real call was made this round. Three runs are documented in `qa/REAL-MODEL-TEST.md`; none shows a model-written plan plus a model-written handout.

(1.0 + 0.3 + 0.4) / 3 = 56.7%, shown as 57%.

## Scripted and build checks

| Command | Result |
|---|---|
| `npm test` (selftest aic, cma, met; `node --test src/docent/tests/*.test.mjs`) | selftest OK: aic 340, cma 324, met 340. Docent unit tests: 10 pass, 0 fail |
| `node qa/starter_wall_mix.mjs` | 16/16 starter walls use all 3 museums |
| `npm run data` (`src/data/validate.mjs`) | OK: aic 340, cma 324, met 340, all 1004 |
| `build_network.mjs <hocon> --manifest <manifest> --check` (docent, aic, cma, met) | 4/4 exit 0. Output in `qa/conformance-out/build_network-r10-{docent,aic,cma,met}.txt`. As before, the script writes bridge files into `build/` |
| Local servers (started for this round, stopped after) | 4/4 HTTP 200: localhost:8090 (docent), localhost:8091 (aic), 127.0.0.1:8092 (cma), [::1]:8093 (met) |
| `vendor/agentic-web/conformance/check_site.mjs <url> --local-site --scripted-only` | 4/4 exit 0. Docent 26 PASS, 1 WARN; aic, cma, met 25 PASS, 1 WARN each. The WARN is `S2 site.https` (HTTP on localhost) |
| `node qa/local/walk.mjs` (default `shots` mode, no model) | ALL PASS, 14 checks, 0 failures, 0 console errors |
| Servers stopped | 8090 to 8093 no longer answer; no `serve_*` process left |

Walk-through screenshot and video files: `qa/local/walk.mjs` writes to `docs/screenshots` and `qa/local/out`. `git status` showed no change under `docs/` after the run.

## Secret and public-file scan

- `gitleaks git` (full history, `--no-banner`): 0 findings.
- `gitleaks dir` (working tree): 5 findings, all in ignored paths: 3 in `.env` (git-ignored, never tracked), 2 in `vendor/agentic-web/tests/...` (`vendor/` is git-ignored). None in `build/`.
- `.env` values: 3 keys (`GROQ_API_KEY`, `CONFORMANCE_GROQ_API_KEY`, `GEMINI_API_KEY`), values of length 8 or more checked against the 1173 tracked files: 0 occurrences. `.env` is not in `git ls-files`.
- Vendor and brand names in tracked files outside `third_party/` and `vendor/`: the only hits for Claude, a provider, vendor name or vendor name are artist names ("Claude Monet", "Claude Lorrain") in `src/data/out/*.json`, `src/docent/sample/sample.json`, `src/kit/sample/records.json` and in `qa/QA-REPORT-round4/5/7.md`. Allowed. The "a provider" provider link seen on the page comes from the vendored runtime under `third_party/`, which is excepted.
- `third_party/agentify-website`: the runtime files match the vendored upstream copy. Only `LICENSE` and `UPSTREAM.txt` differ, and those are our own additions.

## Live URLs (GET only, no model call)

- `open-docent.open-docent.workers.dev`, and the three node origins from `prod.json`, return HTTP 200. `agent-manifest.json` (docent) and `aic_collection.network.json` (aic) and `links.json` (cma) return `application/json` and `access-control-allow-origin: *`.
- Live Docent code matches commit `cc59b17` exactly: `js/core.js`, `js/docent.js` and `site.js` have the same hashes as that commit. `HEAD` has two later code commits for Docent, `91c1502` (handout fallback, semantic selection) and `77e2379` (streaming-safe retry and cache). Neither is live. The live site has no `shouldReplan`, `selectWorks` or `hardenFetch`.
- The three nodes have no source change since `cc59b17` (no change under `src/kit` or `src/nodes`), so they match what is in the repo.

## Links, images, sizes

- README relative links: all exist (`docs/ARCHITECTURE.md`, `docs/demo.gif`, six `docs/screenshots/*.png`, `LICENSE`, `NOTICE`, `src/contracts/*`, `src/data/README.md`, `src/kit/README.md`, `qa/REAL-MODEL-TEST.md`). `qa/QA-REPORT.md` was missing during this run because of the rename; it exists again with this report.
- `docs/video-clips/no-key-flow.webm`: 26.72 s, matching VIDEO-SCRIPT.
- DEVPOST description body (the text under "## Description" up to "## Built with", `wc -w`): **575 words**. The heading says 429. The checklist range is 300 to 450 and the target in this QA brief is 380 to 440. The "## Notes" section is 440 words, which may be the number that was meant.
- VIDEO-SCRIPT spoken column: about 245 words, in line with the stated 240 target.

## Defects

### SERIOUS (new this round)

- **S1. DEVPOST description word count is false and out of range.** `submission/DEVPOST.md` heading says "Description (English, 429 words)"; the body is 575 words. Round 9 recorded 429, so this changed after that check. Fix: cut about 135 words to reach 380 to 440, and correct the heading.
- **S2. README readiness number is false.** README "Tests and QA" says "Independent QA round 9 ... Readiness: 70%". `qa/QA-REPORT-round9.md` says 63%. Fix: use the number from this report (57%) or the round 9 number, and name the round.
- **S3. VIDEO-SCRIPT tells the recorder to click a control that does not exist.** Row 0:25-0:45 says "Click 'Show details' on one". The consent card has only Allow, Always allow and Decline (`third_party/agentify-website/runtime/ui.js` lines 978 to 981). Fix the script.
- **S4. DEVPOST "Built with" names the wrong host.** It says "Cloudflare Pages (static hosting) (live ...)". The live sites are Workers (`*.workers.dev`, `wrangler.jsonc` with `assets`). `docs/DEPLOY.md` also describes Pages (`*.pages.dev`), so the deploy guide and the live state disagree. Fix the text, or the guide, before submitting.

### SERIOUS (carried from round 9, still open)

- **S5. README walk-through count is false.** README "Tests and QA" says "Browser walk-through (no model) 26/26 pass". `qa/local/walk.mjs` checks 14 items, all pass. Fix to "14/14".

### MINOR

- **M1. "One deploy behind" is vague.** The live Docent is commit `cc59b17`; the repo has two later code commits (`91c1502`, `77e2379`). The nodes are not behind. Name the commit in README and DEVPOST, and say "the Docent site" rather than "the four sites".
- **M2. README QA section is stale.** It still says round 9 and the 70% number (S2). After this report, the link `qa/QA-REPORT.md` points to round 10, so the text and the link disagree until it is updated.
- **M3. DEVPOST cites a file that is not public.** "Notes" cites `qa/local/a11y-byok.mjs`. `qa/local/` is git-ignored, so judges cannot open it.
- **M4. Per-museum image licenses are not in the data.** README says images are "CC0 only" (Cleveland) and "Public domain only" (AIC, Met). The snapshot has one `license` field per record and no image license. Record it as unverified, or add the field.
- **M5. Open placeholders in submission files (known, pre-submit).** DEVPOST: code URL, Kit docs URL, video URL, Otari account email and feedback. VIDEO-SCRIPT: repo URL. CATALOG-ROW: placeholders. Expected, but they block submission.
- **M6. Round 9 D7 is still open (not re-checked).** `qa/REAL-MODEL-TEST.md` Run 2 says "Depictions of water, no water jars". Round 9 found two water picks are not clearly depictions. Soften the sentence or check the images.
- **M7. Live Stage 1 conformance not run.** `check_site.mjs` was run on local servers only, as the brief asks. Live results are still open (CHECKLIST section 2).

### Resolved since round 9

- D1 (AIC license text): README now says "Public Domain, except descriptions: CC BY 4.0", which matches the data.
- D4 (streamed replies buffered): fixed. The cache is skipped for streamed requests (`src/docent/js/core.js` around line 437).
- D5 (no retry or cache tests): a `hardenFetch` test now covers retry, backoff, Retry-After, try cap, cache and streams (`src/docent/tests/core.test.mjs`).
- D10 (README "only one real-model run"): fixed; README now says three runs, and DEVPOST includes Run 2.
- Round 9 D2 link: fixed; `qa/QA-REPORT.md` now exists again.

## Real-model result

No new call this round. `qa/REAL-MODEL-TEST.md` describes three runs on the Gemini free tier, and README and DEVPOST describe them the same way (checked): Run 1 plan 33 s, 6-work wall, handout throttled; Run 2 38 calls, 21 x 429, plan fell back to local results; Run 3 10-call cap, local fallback, no model handout. The claim "no run shows a full model-written plan plus handout" is true and is stated in README. The live site is one code step behind the repo (M1), so the live flow is not the flow tested in Run 2.

## Round verdict

- Scripted and build checks: pass. No failing test, no broken Stage 1 local item.
- New SERIOUS defects this round: **4 (S1 to S4)**, plus S5 carried from round 9. So this round did **not** have zero new SERIOUS defects.
- Stage 1 status: local conformance passes on all four sites. Live conformance is not run.

## Not checked this round

- Images inside the screenshots and the GIF (only existence and the walk result).
- The per-node "Show details" equivalents and any other UI text in VIDEO-SCRIPT beyond S3.
- Water and love wall relevance (round 9 D7, D8), and code review beyond D4 and D5.
- `submission/SCREENSHOTS.md` and `submission/CATALOG-ROW.md` (round 9 D12).
- The `README` claim that AIC credit is shown wherever an AIC description appears (the node detail view shows the credit field; the docent wall and handout were not checked).
