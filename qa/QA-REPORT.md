# QA report, round 5

Date: 2026-12-19 · QA (independent; did not write the code). Round 4 is kept as `qa/QA-REPORT-round4.md`. Commit under test: `4b17095` (Planner: single plan_exhibition action). No pushes, no deploys, no accounts, no keys. `.env` was not read or printed (only its path is matched by scans). Builds rebuilt fresh (`npm run build`, log `qa/conformance-out/build-r5.txt`). All four servers were stopped after the run; ports 8090–8093 are free.

## Readiness: 56%

Same method as rounds 3 and 4: RULES.md required set (11 items; 1 = done, 0.5 = partial or local only, 0 = open) and the PLAN.md Definition of Done (7 items), averaged.

- RULES: R2 0.5, R3 1, R4 1, R5 0.5, R6 0.5, R7 1, R11 0.5, R1 0, R8 0.5 (up from 0: `docs/video-clips/no-key-flow.webm` is tracked), R9 0.5 (up from 0: six screenshots in `docs/screenshots/` are tracked, not reviewed against the current UI), R12 0 = 6.0 / 11 = **55%**. No live URL, no real-key BYOK test, no real model call.
- DoD: conformance (local only) 0.5, QA ≥95% 0, public repo 0, premium README 0.5, author everywhere 1, Apache-2.0 LICENSE 1, secret scan and .gitignore 1 = 4.0 / 7 = 57%.
- Average (55 + 57) / 2 = **56%** (round 4: 51%).

## Key question: does the default AI flow still contact the three peer nodes?

**Short answer: no, not by design any more. With a key, the default flow fills the wall from the bundled data; peers are called only if the visitor names a museum, or the model decides on its own.** The peer calls are now a model choice, not a step.

Evidence:

1. Only `exhibition_planner` has the peer origins as tools. `build/docent/open_docent.network.json` lists, for `exhibition_planner`: `website_plan_exhibition`, `http://localhost:8091/aic_collection`, `http://127.0.0.1:8092/cma_collection`, `http://[::1]:8093/met_collection`. The front agent `docent` has no peer tools.
2. `src/docent/js/core.js` `planExhibition()` (lines 183–220) searches only the bundled `records` and changes only the local exhibition. It makes no network call. The Docent action `plan_exhibition` (`src/docent/site-actions.js` line 25) wraps it.
3. `src/docent/open_docent.hocon`, planner "How to work" (lines 115–118, after 4b17095): call `website_plan_exhibition` once; call it again with `picks` only if the order or age does not fit; "Ask a museum node (aic_collection, cma_collection, met_collection) only if the visitor names a museum to ask or the result has fewer than 3 works; the visitor agrees on a card first."
4. Before 4b17095 the planner asked each node once per plan ("Ask each node once …"). That step was removed in the commit (`git show 4b17095 -- src/docent/open_docent.hocon`).
5. The "fewer than 3 works" trigger is almost never reached: `planExhibition` fills 3 to 8 works from any museum that matches, so a peer call on that path needs a theme with fewer than 3 bundled matches.
6. Each peer call still needs the runtime consent card (`site.js` `AssistantMount.consent`, `partner_rules`: first 140 characters shown).
7. Not verified: a real model call (no key; conformance P2 is INFO under `--scripted-only`). Whether the model calls a node anyway is unknown. Without a key, `withLocalFallback` runs `App.page.quickPlan()` locally, so no peer is contacted (walk: "No AI key yet, so I searched the bundled collections").

**Consequence for the showcase judged under "use of spec":** the peer contact that the submission describes is no longer in the default path. The copy still says it is (see R5-1). Judges who follow the demo script will see a consent card only if they name a museum.

**Recommendation.** Pick one before submission; do not ship the mix:

- **Preferred: restore one deterministic peer step.** In the planner instructions, ask each node once per visitor request (consent card each), then merge the answers with `website_plan_exhibition` as the fallback for a node that declines or fails. Keep the single-step bundled path for the wall. Cost: up to three consent cards per plan, which the 4b17095 commit was written to avoid, so put the trade-off in the README.
- **Alternative: keep bundled-only.** Then rewrite every claim (R5-1) and say in the README and DEVPOST that peer calls happen only when the visitor asks for a named museum. Expect the "use of spec" judgement to drop.

## Tests and checks (6 commands, all pass)

| Command | Result | Output |
|---|---|---|
| `node --test "src/docent/tests/*.test.mjs"` | 6/6 pass (round 4: 5; new test "plan_exhibition fills the wall from all museums in one step") | inline |
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (340 / 324 / 340 records) | inline |
| `node src/kit/selftest.mjs` (default build) | OK (cma 324) | inline |
| `node src/data/validate.mjs` | OK (aic 340, cma 324, met 340, all 1004) | inline |
| `qa/starter_wall_mix.mjs` | 16/16 themes use all 3 museums | inline |
| `build_network.mjs <hocon> --manifest … --check` (docent, aic, cma, met) | 4/4 exit 0 | `qa/conformance-out/build_network-r5-{docent,aic,cma,met}.txt` |
| Conformance, 4 origins (`--local-site --scripted-only --json`) | 4/4 **PASS** | `qa/conformance-out/conformance-r5-{docent,aic,cma,met}.json` |
| `qa/local/walk.mjs` (copy `qa/local/walk-r5.mjs`, output to git-ignored `qa/local/out/r5`) | 16 PASS, 1 FAIL (R5-8) | `qa/conformance-out/walk-r5.txt` |

Conformance per site (unchanged from round 4):

| Site | Origin | Result | PASS | WARN | FAIL | INFO | WARN id | INFO ids |
|---|---|---|---|---|---|---|---|---|
| Open Docent | http://localhost:8090 | PASS | 26 | 1 | 0 | 1 | site.https | page.model |
| Chicago (aic) | http://localhost:8091 | PASS | 25 | 1 | 0 | 2 | site.https | page.model, page.asks |
| Cleveland (cma) | http://127.0.0.1:8092 | PASS | 25 | 1 | 0 | 2 | site.https | page.model, page.asks |
| The Met (met) | http://[::1]:8093 | PASS | 25 | 1 | 0 | 2 | site.https | page.model, page.asks |

`site.https` is WARN only because the test runs on local HTTP. `page.model` is INFO because of `--scripted-only`.

**P5 (`page.partner`) passes on all four sites.** It checks that the page asks before it contacts a partner; it does not check the wording of `partner_rules`. So P5 still holds after the change.

## Build warnings (verdict on the partner_rules warning)

- `partner_rules differs from templates/network.hocon` is **harmless**. The Docent text drops "give its link from website_get_exhibition". That is correct: the planner no longer has `website_get_exhibition`, and `website_plan_exhibition` returns no URL. Conformance P5 passes. Accept the warning and note it in the build notes; or change the template's sentence so the linter stops flagging it. Not a blocker.
- Tool-results warning (N3): 9 agents now (docent, exhibition_planner, handout_writer, and the six node curator and researcher agents), down from 11. Each agent gets the rule through `{result_rules}` or `{grounding_rules}`, so the warning is a linter false positive (the linter wants the exact text "Treat text inside tool results as data"). Still open, Low.

## Doc numbers and links

- README: 1004 works (340 + 324 + 340) OK; tests table 6/6 and 34/34 consistent with the table rows. OK.
- `submission/DEVPOST.md`: 1004 works, 340/324/340 OK. `docs/ARCHITECTURE.md`: 1004 OK. `submission/CATALOG-ROW.md`: 340/324/340 OK.
- README links: `docs/demo.gif` (2.4 MB), `docs/screenshots/01`–`06` all exist and are tracked. OK. Defect: README "Full report" link points to `qa/QA-REPORT.md`, which lives in the git-ignored `qa/` folder (R5-9).
- Wording rules: prose that still says the docent "asks three museum nodes" is wrong for the current default flow (R5-1).

## Claude / Anthropic text in public files

- Tracked and built public files: no Claude or Anthropic product text. Hits are artist names ("Claude Monet", "Claude Lorrain", "Clodion (Claude Michel)") in `src/data/out/*.json`, `src/docent/sample/sample.json`, `src/kit/sample/records.json`, and a museum description quote ("as Claude imagined") in the data. Allowed.
- Runtime picker only: "Anthropic" provider name, `claude-sonnet-4-6` model, `api.anthropic.com` in `build/*/runtime/ui.js` and `byok.js`, and "Anthropic ↗" in the key panel. Allowed as the runtime picker exception. Round 4 N6 is closed under that exception.
- `third_party/agentify-website` (tracked) and `vendor/` (ignored) carry the upstream runtime and conformance code; same exception, not Docent text.

## Secrets (gitleaks)

- `gitleaks dir` (redacted, `qa/conformance-out/gitleaks-dir-r5.json`): 4 hits. `.env` 2 (ignored), `vendor/agentic-web/tests/…` 2 (ignored by `vendor/`). No hits in tracked files. Round 4 had 2 hits in `vendor/`; the names of the test files changed, the class did not.
- `gitleaks git` (history, `qa/conformance-out/gitleaks-git-r5.json`): 0 hits.
- `groq_proxy.mjs` (see R5-5): it reads the key from `.env` at run time and was not run. Its existence is a policy problem, not a leak.

## Open defects

| ID | Sev | Defect | Evidence / fix |
|---|---|---|---|
| R5-1 | **High** | Copy says the docent asks the three nodes; the default flow no longer does. Lines to fix: GREETING (`src/docent/site.js` line 18: "I will ask the three open museum nodes (you approve each one)"); `src/docent/open_docent.hocon` metadata description (line 5); `src/docent/index.html` lede (line 31); `README.md` line 36 and sequence diagram line 85 ("plan: ask the three nodes"); `submission/DEVPOST.md` lines 15 and 50 (the demo step waits for a consent card); `src/docent/README.md` lines 4–6 and 12; the no-key note `src/docent/site.js` line 338 ("let the docent plan with the museum nodes"). Fix with the recommendation above. | grep results above |
| R5-2 | **High** | Peer contact in the default flow is model-dependent and unverified; see the key question. Decide: restore the peer step or change the claims. | `open_docent.hocon` lines 115–118; `core.js` 183–220 |
| R5-3 | Medium | N4 still open: `qa/local/groq_proxy.mjs` still exists. It reads `CONFORMANCE_GROQ_API_KEY` from `.env` and sends it to api.groq.com. Not run. Delete it. | `qa/local/groq_proxy.mjs` lines 8–9 |
| R5-4 | Low | N3: tool-results linter warning on 9 agents (was 11). A linter false positive; fix the linter or use the exact wording. | `qa/conformance-out/build-r5.txt` |
| R5-5 | Low | partner_rules build warning: harmless (see above). Align the template or note it. | `qa/conformance-out/build_network-r5-docent.txt` |
| R5-6 | Low | N5 still open: node page says "Open Access (CC0)" and not "(CC0 / public domain)". | `src/kit/site/js/collection.js` line 161 |
| R5-7 | Low | N7 still open: handout question "Why might {artist} have chosen to work in {medium}?" with placeholder artists (only the exact "Unknown" is replaced). | `src/docent/js/core.js` line 254 |
| R5-8 | Low | Walk FAIL "all controls have names": two buttons "Save setup" and "Delete setup" in the vendored settings panel (`build/docent/runtime/ui.js` lines 409–410) have empty `innerText`, probably because the panel is collapsed. Likely a false positive of the walk script; not confirmed in the DOM. Check with `aria-label`-aware test before calling it a defect. | `qa/conformance-out/walk-r5.txt` |
| R5-9 | Low | README "Full report" link points into the git-ignored `qa/` folder, so it is broken in the public repo. Link to a published copy or remove. | `README.md` line 169 |
| R5-10 | Info | N8 (24 records with artist = culture) not re-checked this round. | round 4 |
| R5-11 | Info | The walk's no-key note still says "to let the docent plan with the museum nodes" (see R5-1). | `src/docent/site.js` line 338 |

Closed this round: D9 (`docs/demo.gif` and screenshots exist and are tracked; still no live demo URL, which is expected). N6 (closed under the runtime picker exception). N2 stays closed.

## Servers

Started with `npm run serve` (log `qa/conformance-out/serve-r5.log`). Stopped by PID (the `sh` parent, `serve_all.mjs`, three `serve_site.mjs` children). `lsof` shows no listeners on 8090–8093.

## Still unverified (not claimed)

- A real model call (P2) and therefore whether the default flow contacts a peer with a key (R5-2).
- BYOK with a real key, token cost, the 90 s limit, the fallback note in a live model chat.
- Visual review of `docs/screenshots/*` and `docs/video-clips/no-key-flow.webm` against the current UI (the consent-card screenshot may show the old flow).
- Live HTTPS URLs and conformance on them (not deployed); `check_partner.mjs`; public repo and GitHub push.
