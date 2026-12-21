# QA report, round 8

Date: 2026-12-21 · QA (independent; did not write the code). Scope: scripted checks, build checks, the four local servers, the browser walk-through (no model), the existing real-model result (read only), doc and claim check, secret scan (gitleaks on git history and the working tree, plus a value grep against `.env`). No real model calls, no pushes, no deploys, no accounts. `.env` was not printed. The four servers were started with `npm run serve` for this round and stopped at the end (ports 8090–8093 closed). `build/` was not rebuilt. The previous report is kept as `qa/QA-REPORT-round7.md`.

## Readiness: 70%

Average of three parts, each scored 0 to 1:

- Scripted and build checks: 1.0. Every command passes, and the walk-through that failed in round 7 (D1) passes 26/26 in this run.
- Real-model flow: 0.5 (partial). One real run exists (`qa/REAL-MODEL-TEST.md`, Gemini free tier). Planning works: all three nodes contacted, three consent cards approved, a 6-work wall in 33 s, under the 90 s target. The handout failed after 429/503 throttling. The wall matched "water" literally (water jars and a dropper, not paintings of water). This is not zero, and it is not full: the final step of the flow did not complete on the free tier. No new real call was made in this round.
- Docs and links: 0.6. Numbers in the README and DEVPOST match the runs (1004 = 340 + 324 + 340; conformance 26/1 and 25/1 per site). The README QA section is stale, the AIC license wording still disagrees with the data, and some placeholders remain (D2–D5).

(1.0 + 0.5 + 0.6) / 3 = 70%. Round 7 was 53%.

## Scripted and build checks

| Command | Result |
|---|---|
| `node --test "src/docent/tests/*.test.mjs"` | 6/6 pass |
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (340 / 324 / 340 records) |
| `node src/data/validate.mjs` (`npm run data`) | OK (aic 340, cma 324, met 340, all 1004) |
| `node qa/starter_wall_mix.mjs` | 16/16 starter walls use all 3 museums |
| `build_network.mjs <site>/<network>.hocon --manifest <site>/agent-manifest.json --check` (aic, cma, met, docent) | 4/4 exit 0 |
| `npm run serve` | 4 origins returned HTTP 200: localhost:8090, localhost:8091, 127.0.0.1:8092, [::1]:8093 |
| `check_site.mjs <url> --local-site --scripted-only` (all 4) | 4/4 PASS. Docent 26 PASS, 1 WARN; each node 25 PASS, 1 WARN (WARN is HTTP on localhost) |
| `qa/local/walk.mjs shots` | ALL PASS, 26 checks, 0 console errors |

Notes:

- `build_network.mjs --check` without `--manifest` exits 1 with "no manifest to find the website action". The check needs the manifest argument. The command is not written out in the README, so this is easy to hit.
- `build_network.mjs --check` writes its bridge files into `build/` (as in round 7). `build/` was not otherwise touched.

## Real-model result (read only)

Source: `qa/REAL-MODEL-TEST.md`. Not re-run in this round.

- Plan (message 1): 33 s, three consent cards, 6 works, 2 per museum, license and link on each work.
- Handout (message 2): not produced. "Handout Writer could not complete" after throttled calls. The chat gave a plain summary instead.
- Calls: about 31 upstream calls in the run (5 x 429, 3 x 503), under the cap of 40.
- Matching: literal. Works with "water" in the title, not works that depict water.

## Secret scan

- `gitleaks git` (full history): 0 findings.
- `gitleaks dir` (working tree): 5 findings, all in ignored or untracked paths. 3 are `.env` lines (`.env` is in `.gitignore` and not tracked). 2 are in `vendor/agentic-web/tests/…` (`vendor/` is in `.gitignore` and not tracked). Round 7 counted 4 here; the count is now 5 (3 in `.env`).
- Values from `.env` (3 keys, length 8 or more): 0 occurrences in tracked files and 0 in the full `git log --all -p` history. Only counts were checked; no value was printed.
- `git ls-files` contains no `.env`, `vendor/` or `build/` paths.

## Claims checked (README and DEVPOST)

- Numbers match: 1004 = 340 + 324 + 340 in the data, the selftest, the README and DEVPOST. Conformance 26 PASS / 1 WARN (Docent) and 25 PASS / 1 WARN (each node) match this run.
- Real-model text matches `qa/REAL-MODEL-TEST.md`: DEVPOST line 25 (33 s, 3 museums, 6 works, 429/503 stopped the handout) and README line 131 (free Gemini hit 429/503, handout not finished). Both state the limit honestly.
- Gaps in the same claims: neither the README nor DEVPOST says that the wall matched "water" literally. Both describe the wall as if it were topical.

## Defects

- D1 (round 7, "all controls have names" in the walk): not reproduced. The walk passes 26/26 in this run. I did not change the walk script or the app code, so I did not verify the cause of the change. Closed for this round.
- D2. README data table (line 200) says AIC is "Open access (CC0 / public domain), except descriptions: CC BY 4.0". `src/data/out/aic.json` has all 340 records labelled "Public Domain", and there is no CC BY label in the data. Fix the README text and the catalog row to match the data, or add the CC BY label to the data if it is true. Still open from round 7 (D4).
- D3. README "Tests and QA" section is stale and mixes units:
  - It cites round 6 and the link points to the report; it should cite round 8.
  - "Total 34/34 checks pass" adds 16 starter walls and 3 selftests to conformance and unit counts. The conformance row is 4 sites, not the 52 checks it holds. Use one unit and state it.
  - "The browser walk-through was done in round 1 only" and "Secret scan with gitleaks (only a regex scan so far)" are no longer true (round 7 and round 8 ran both).
  - "A real model call (P2), BYOK with a real key, … the 90 s limit" is listed as not verified, but `qa/REAL-MODEL-TEST.md` has a real run (plan 33 s). Update the line to say what was run, and what was not (handout, repeat runs, paid key).
- D4. `submission/DEVPOST.md` description heading says "418 words". The section counts 451 words by `awk` (cut at the next `##`). The CHECKLIST asks for 300–450. Fix the count or the text (cut about 5 words).
- D5. Placeholders before submission (expected, but not ready to paste):
  - README line 13: live demo link is `https://TODO-docent.pages.dev`.
  - `submission/CATALOG-ROW.md`: 5 TODO markers.
  - `submission/DEVPOST.md`: 12 TODO markers, including the Otari account and feedback.
  - `submission/VIDEO-SCRIPT.md`: 1 TODO.
- D6. The wall match limit (literal, not topical) is not stated in the README or DEVPOST (see the claims section above). Add one line to the honest-limits paragraph.
- D7 (round 7 D7, carried). The two classification values in the snapshot (`cma:142815`, `met:452795`) are still in the data. Not checked against the source in this round.
- D8 (carried). Round 7 D5 (`submission/SCREENSHOTS.md` shot 05 is the node home, not a node detail view) and D6 (`submission/CATALOG-ROW.md` broken table rows) were not re-checked in this round. D6 is still visible as TODO-prefixed rows.

## Definition of Done (PLAN.md), item by item

- Stage 1: conformance PASS on the 4 live URLs. Not done: nothing is deployed (deploy needs manager approval). Localhost `--scripted-only` PASS on all 4.
- Stage 1: QA round at 95% or more against RULES.md. Not met: 70%.
- Public repo at github.com/Alexdim06, push only after approval. Not done: no push in this round.
- Premium README:
  - Done: demo GIF at the top (`docs/demo.gif`), badges, Mermaid architecture, "How it works", local run, stack, license.
  - Not done: live demo link (still TODO, D5). Test and QA section is stale (D3).
- Author Aleksandar Dimitrov in README, LICENSE and DEVPOST: done (LICENSE line 189 "Copyright 2026 Aleksandar Dimitrov"; README and DEVPOST).
- Pre-push secret scan and `.gitignore` check: done this round. gitleaks git 0 findings; dir 5 findings, all ignored or untracked (D-secrets above). `.gitignore` covers `.env`, `build/`, `vendor/`, `qa/local/`.
- Every build passes `build_network.mjs --check` and conformance: done (4/4 and 4/4 local).

## Unverified

- Live HTTPS conformance (no deploy).
- Real model handout and repeat runs (no real calls allowed in this round).
- The Groq "8000 tokens a minute" figure and the Otari default model on a live account (carried from round 7).

## Top 3 improvements by score impact

1. Handout reliability on the free tier (real-model dimension, 0.5 to about 0.8, about +10 points). Retry 429/503 with backoff and a small call cap, and make the handout fall back to a local sheet instead of a chat summary. Then re-run one real test (needs a manager decision on the call budget).
2. Docs fix (docs dimension, 0.6 to about 0.9, about +10 points). Update the README QA section to round 8 numbers, use one unit for the test total, correct the AIC license line (D2), state the literal wall-match limit (D6) in README and DEVPOST, and cut the DEVPOST description to 450 words or fewer (D4). This takes under an hour and needs no model calls.
3. Live deploy and live conformance (DoD Stage 1, not in the score formula, but a hard gate). Deploy the 4 origins and run `check_site.mjs` on the live HTTPS URLs. Needs manager approval, then the README live link and the catalog rows can be filled in (D5).
