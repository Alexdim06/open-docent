# QA report, round 2

Date: 2026-12-19 · QA (independent; did not write the code) · Builds rebuilt fresh before testing (`src/kit/build_all.mjs`, `src/docent/build.mjs`).

## Readiness: 31%

Method: RULES.md items R1–R13 (R10 Otari and R13 shared tool excluded from the required set; R13 counted separately) and the PLAN.md Definition of Done (7 items), equal weight. The product side is now close: every round 1 defect is fixed or partly fixed, and all local checks pass. The score stays low because the submission side still does not exist: no HTTPS deployment, no public repo, no root LICENSE or README, no video, screenshots or English description. Round 1's 45% was not computed by this method, so compare with care.

## Tests: 35/35 checks pass (6 commands)

| Command | Result |
|---|---|
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (346 / 351 / 352 records) |
| `node --test "src/docent/tests/*.test.mjs"` | 4/4 pass |
| `node src/data/validate.mjs` | OK (aic 346, cma 351, met 352, all 1049) |
| `build_network.mjs <hocon> --manifest … --check` (third_party/agentify-website/scripts) | 4/4 exit 0 → `qa/conformance-out/build_network-{aic,cma,met,docent}.txt` |
| `qa/starter_wall_mix.mjs` (rewritten, see below) | 16/16 themes use all 3 museums → `qa/conformance-out/starter_wall_mix.txt` |
| Conformance (below) | 4/4 PASS |

`starter_wall_mix.mjs` now replicates `DocentPage.quickPlan` (src/docent/js/docent.js) step by step with the same `search`, `parseRequest` and `Exhibition.add` from core.js. It is a copy, not an import, because docent.js fetches the collection and touches the DOM at load. If quickPlan changes, the copy must change too.

## Conformance per site (`vendor/agentic-web/conformance/check_site.mjs <url> --local-site --scripted-only`)

Served locally with `src/kit/serve_all.mjs aic cma met` and `serve_site.mjs build/docent --port 8090`. Output in `qa/conformance-out/conformance-{docent,aic,cma,met}.txt`.

| Site | Origin | Result | PASS | WARN | FAIL | INFO |
|---|---|---|---|---|---|---|
| Open Docent | http://localhost:8090 | PASS | 26 | 1 (S2 https, local http) | 0 | 1 (P2) |
| Chicago (aic) | http://localhost:8091 | PASS | 25 | 1 (S2) | 0 | 2 (P2, P4) |
| Cleveland (cma) | http://127.0.0.1:8092 | PASS | 25 | 1 (S2) | 0 | 2 (P2, P4) |
| The Met (met) | http://[::1]:8093 | PASS | 25 | 1 (S2) | 0 | 2 (P2, P4) |

- **P4 on Docent is now PASS** (was INFO in round 1). The page asks before `publish_exhibition`.
- P4 on the three nodes stays INFO: they have no action marked irreversible, so there is nothing to ask about.
- P2 (real model) is INFO on all four: `--scripted-only`, no real key.
- S2 is WARN only because the test is on local HTTP. It goes away on the live HTTPS URLs.

## Defects from round 1: status

| ID | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| D1 starter wall misses a museum | Medium, open | **Fixed** | quickPlan searches once per museum; 16/16 themes use all 3 museums. "animals" gives aic, cma, met, aic (4 works, 3 museums). |
| D2 Docent has 9 Met works the node lacks | Medium, open | **Fixed** | Empty dates are now "Undated" (normalize.mjs). Docent has 1049 works = 346 + 351 + 352 on the nodes. No empty dates in collection.json. |
| D3 `vendor/` needed by the build | Medium, open | **Fixed** | `src/kit/make_node.mjs`, `serve_all.mjs`, `src/docent/build.mjs` read `third_party/agentify-website` (not git-ignored). No `vendor/` path in src/kit or src/docent scripts. |
| D4 "miscellaneou" / "codice" | Low, open | **Partly fixed** | `cls()` in src/data/fetch.mjs no longer strips the trailing "s". The visible type filter has 12 types (painting, metalwork, glass, ceramic, sculpture, print, other, drawing, photograph, textile, furniture, manuscript). Still open: the snapshot in src/data/out keeps 2 old raw values: `cma:142815` "miscellaneou" and `met:452795` "codice" (in `classification_raw`). Re-fetch or patch the snapshot. |
| D5 "age 9" not parsed | Low, open | **Fixed** | "japan for age 9" → audience "9-year-olds", level primary, theme "japan". |
| D6 P4 only INFO on Docent | Low, open | **Fixed** | P4 PASS. |
| D7 `.gitignore` lacks `.env.*` | Low, open | **Fixed** | `.gitignore` has `.env`, `.env.*`, `!.env.example`. gitleaks still not run (see below). |
| D8 a11y/content | Low, open | **Partly fixed** | Docent chat input has `aria-label` ("Message to the docent"). **Open:** the three node sites do not set it on `#ns-input`. The empty `<h2 id="detail-title">` is still in the markup, but it sits inside the closed detail dialog and is filled when opened. Still open: duplicate AIC titles and handout prompts that call a culture a maker. Not re-checked in the browser this round. |

## New finding

- **N1 (Low): AIC licence wording.** All 346 AIC records have `license: "Public Domain"`, but the AIC meta description (`build/aic/index.html`), the curator prompt (`aic_collection.network.json`) and the Docent meta say "open-access (CC0)". Cleveland and The Met are CC0. The AIC detail panel also shows the raw label "Public Domain". Fix the wording on AIC to "Public Domain" (or "CC0 / Public Domain"), or relabel the records, so the text matches the data.

## Not re-run this round (cheap or not possible)

- Browser walk-through (round 1's manual checks: add/remove/reorder, handout print, publish dialog, consent card, 375 px, keyboard). Only the scripted and Node checks above were redone.
- check_partner.mjs (round 1: 3/3 OK). Not re-run.
- Real LLM (P2), BYOK with a real key, token cost, the 90 s limit. No keys were used, and none were needed.

## RULES.md R1–R13

| # | Status | Note |
|---|---|---|
| R1 public HTTPS site | open | not deployed |
| R2 public JSON + CORS | partial | valid and CORS OK locally (M2, N2 PASS); not public |
| R3 runtime | done (local) | |
| R4 chat interface | done | Docent labelled; nodes' chat input still unlabeled |
| R5 BYOK | partial | UI done; not verified with a real key |
| R6 agents work with site and other sites | partial | consent and cross-origin bridge verified in round 1 with the mock router; no real model |
| R7 English description | open | |
| R8 video | open | |
| R9 screenshots | open | |
| R10 Otari (optional) | open | |
| R11 open-source licence | partial | no root LICENSE; repo absent |
| R12 free judge access | open | depends on deployment |
| R13 shared tool (optional) | partial | Kit README exists; not published |

## Definition of Done (PLAN.md)

| Item | Status |
|---|---|
| Conformance PASS on 4 **live** URLs | open (4/4 PASS locally only) |
| QA ≥ 95% | open (31%) |
| Public repo | open (no git repo yet) |
| Premium README | open (no root README) |
| Author everywhere | partial (Kit and data READMEs only) |
| Apache-2.0 LICENSE | open |
| Secret scan + `.gitignore` before push | partial: `.gitignore` now complete; scan is regex only (gitleaks not installed) |

## Readiness calculation

- RULES required set (R1–R9, R11, R12; 11 items, scores 1 = done, 0.5 = partial/local, 0 = open): 4.0 / 11 ≈ 36%.
- DoD (7 items, same scores; conformance local 0.5, author 0.5, secret scan 0.5): 1.75 / 7 = 25%.
- Average of the two, rounded: **31%**.

## Secrets and privacy

- Regex scan over `build/`, `src/`, `qa/` for common key formats: no new hits. The only hits are placeholders in the vendor runtime bundle, as in round 1.
- gitleaks is still not installed, so the DoD's "gitleaks or similar" scan is not done.

## Servers

The four local servers started for conformance (ports 8090–8093) were stopped. `lsof` shows nothing listening on those ports.
