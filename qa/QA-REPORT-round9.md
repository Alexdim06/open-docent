# QA report, round 9

Date: 2026-12-21 · QA (independent; did not write the code). Scope: the uncommitted changes in `src/docent/js/core.js`, `src/docent/site.js`, `src/docent/tests/core.test.mjs` and `qa/REAL-MODEL-TEST.md` (Run 2), plus the scripted checks, the four local servers, the browser walk-through (no model), the README and DEVPOST claim check, and the secret and vendor-name scans. No model calls, no push, no deploy, no wrangler, no accounts. `.env` was not printed; only value counts were checked. `qa/QA-REPORT.md` was written fresh (round 8 stays as `qa/QA-REPORT-round8.md`; no rename was done).

## Readiness: 63%

Average of four parts, each 0 to 1:

- Scripted and build checks: 1.0. Every command passes (details below).
- Real-model flow: 0.4. Two real runs exist. Run 1 planned in 33 s. In Run 2, the plan fell back to the local planner after 21 x 429 and the handout was built locally. No model handout has been shown in any run. No new real call was made this round.
- Docs and claims: 0.5. Numbers match. The README says only one real-model run exists (false), omits Run 2 from the README and DEVPOST, and its "26/26" walk count was not reproduced (14 checks printed).
- Code review of the new wrapper and selection: 0.6. The wrapper is bounded and keeps errors out of the cache, but it buffers streamed replies, has no tests, and the water and love picks are partly off-topic.

(1.0 + 0.4 + 0.5 + 0.6) / 4 = 62.5%, shown as 63%. Round 8 was 70% on three parts. The drop comes from the stricter checks in this round (Run 2 and the code review), not from a failing build.

## Scripted and build checks

| Command | Result |
|---|---|
| `node --test src/docent/tests/*.test.mjs` | 7/7 pass (round 8 said 6/6; one test was added in this diff) |
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (340 / 324 / 340) |
| `node src/data/validate.mjs` | OK (aic 340, cma 324, met 340, all 1004) |
| `node qa/starter_wall_mix.mjs` | 16/16 starter walls use all 3 museums |
| `build_network.mjs <hocon> --manifest <manifest> --check` (aic, cma, met, docent) | 4/4 exit 0 |
| Local servers | 4/4 returned HTTP 200: localhost:8090 (docent), localhost:8091 (aic), 127.0.0.1:8092 (cma), [::1]:8093 (met) |
| `vendor/agentic-web/conformance/check_site.mjs <url> --local-site --scripted-only` (all 4) | 4/4 exit 0. Docent 26 PASS, 1 WARN; each node 25 PASS, 1 WARN. The WARN is `S2 site.https` (HTTP on localhost) |
| `qa/local/walk.mjs shots` | ALL PASS, 14 PASS checks, 0 console errors (README says 26/26; see D3) |

Notes:

- Port 8090 was already held by a server from an earlier session (PID 54442, started 13:27). It died between my first check and the walk, so I started docent on 8090 myself and stopped it at the end. The other three were mine.
- `walk.mjs shots` rewrote the tracked files `docs/screenshots/03-exhibition-wall.png` and `04-handout-a4.png`. They already showed as modified before this round. I left them as they are: decide whether to commit them or restore them with `git checkout`.
- Another zsh job (PID 73438, not started by me) was running a script that writes `qa/local/fallback-dead.mjs` and runs `npm run build`. It was gone by the time I checked. I did not touch it, but whoever started it should know it ran during this round.

## Review of the changed code

### Provider fetch wrapper (`src/docent/site.js`, `hardenProviderFetch`)

- Scope: only POST requests to a URL matching `/chat/completions` with a string body are wrapped. Other fetches pass through unchanged. OK.
- Retries: at most 3 tries (`attempt < 3`). Retries only on a thrown network error or HTTP 429/503. OK.
- Retry-After: honored only when it is a number of seconds (`backoffMs`, capped at 15 s, plus up to 400 ms jitter). An HTTP-date value falls back to exponential backoff (1 s, then 2 s). Retry-After is also not readable on a cross-origin response unless the provider sends `Access-Control-Expose-Headers`. So in the browser it will often be null and the exponential delay is used. Not verified live (no model calls this round).
- Cost: each user turn can now make up to 3 upstream calls. Run 2 shows the 40-call cap was used up (38 calls, 21 of them 429). Retrying a free-tier 429 spends the quota faster and does not get a reply sooner.
- Errors are never cached: only `resp.ok` is stored. A 200 reply that carries an error body would be cached, but that is unlikely with this provider.
- Keys: the cache key is `"docent:llm:" + hash(url + body)`. The key is sent in the `Authorization` header (`third_party/agentify-website/runtime/llm.js` line 122), not in the body, so it is not in the cache key or the cached value. Checked by reading the code. Not tested.
- Cache key: a 32-bit djb2-style hash plus the length. A collision would return another request's reply. The risk is low for one session, but the key is not exact.
- Streaming (defect, D4): the runtime sends `stream: true` and reads the reply as it arrives (`llm.js` lines 93 and 231). The wrapper calls `await resp.clone().text()` before returning, so the whole reply is read first. Tokens no longer stream, and the first token arrives only after the full reply. Results are still correct.
- Storage: cached replies (which can contain text the visitor typed) are kept in plain `sessionStorage` for the tab. Acceptable for a demo, but the README privacy text does not mention it.
- Tests: none. The wrapper lives in `site.js`, which only runs in a browser, and `backoffMs` and the cache have no unit test (D5).

### `shouldReplan` and `ensureHandout` fallback

- `shouldReplan` (`core.js` line 405): a handout request with works already on the wall no longer re-plans. This fixes the Run 2 defect where the brief was overwritten with the theme "the wall". OK.
- `ensureHandout` (`docent.js` line 91): returns null when a handout exists, when the wall is empty, or when the text has no "handout". The level regex is safe when there is no match (optional chaining). Runs in `withAfter`'s `finally`, so it still runs after a provider failure. OK.
- Minor: `isProviderFailure` matches any standalone 4xx/5xx-looking number in an error message (`\b[45]\d\d\b`). A message such as "found 412 matches" would be read as a provider failure and trigger the local fallback. Low impact (D6).

### `selectWorks` sanity run (over `src/data/out/all.json`, 1004 records, want 6)

Run with `src/docent/js/core.js` directly; the output is in the scratchpad, not in the repo.

- water (judged on title and depiction):
  1. Water Lily Pond (AIC, Monet, painting): depicts water. Relevant.
  2. Water Village (CMA, Wen Boren, painting): likely water village scene. Relevant.
  3. Salt Water and Fresh Water (Met, Rowlandson, print): title match; the image is needed to confirm the subject. Uncertain.
  4. The Water Fan (AIC, Homer, drawing): title match; unclear from the title whether it depicts water. Uncertain.
  5. Sea View, Calm Weather (AIC, Manet, painting): depicts the sea. Relevant.
  6. In the Sea (AIC, Böcklin, painting): depicts the sea. Relevant.
  Result: 4 clearly relevant, 2 uncertain. README/DEVPOST say the wall is "on topic"; "depictions of water" (Run 2) overstates this (D7).
- animals: 6 of 6 relevant or close (Muybridge animal locomotion, Farm Animals, Animal Studies, two guardian animal statues, a curly-tailed animal pendant). Mostly literal title matches.
- war: 6 of 6 relevant (battle scenes and battle myths). Three of the six are titled "Battle Scene" by different artists, so the wall is repetitive.
- love: 3 clearly relevant (Venus and Cupid, Portrait of a Couple, Springtime and Love), 3 weak (Venus from "Game of Mythology", Jupiter Rebuked by Venus, Bacchus Consoling Ariadne). The "venus" synonym under `love` pulls in mythology titles (D8).

## Real-model result (read only, plus Run 2 check)

- Run 1 (`qa/REAL-MODEL-TEST.md`, first table): plan 33 s, 3 consent cards, 6 works, handout throttled. Real.
- Run 2 (same file, "Run 2" section): 38 of 40 upstream calls, 21 x 429. Plan 45.8 s, ended with "AI unavailable, showing local results". Handout 4.1 s, from the local builder. The writer agent never ran. The wall came from the local planner, not from the model. The file states this clearly.
- Run 2 wall (checked against the data): Water Lily Pond, Water Village, Salt Water and Fresh Water, The Water Fan, Sea View / Calm Weather, In the Sea. This is the same list `selectWorks` gives. It is 3 museums (Chicago 4, Cleveland 1, The Met 1).

## Claims checked (README and DEVPOST)

- Numbers match: 1004 = 340 + 324 + 340 (data, selftest, README, DEVPOST). Conformance 26 PASS / 1 WARN (docent) and 25 / 1 (nodes). Tests 7/7.
- DEVPOST description: 429 words, and the heading says 429. Round 8 D4 is fixed. Checklist limit 300–450 is met.
- README "How this meets the judging criteria": the "Weak or unverified" text is honest about the full real-model run and about the `--scripted-only` check. It does not say that Run 2 still hit 21 x 429 or that the plan fell back to local results.
- README "Tests and QA" (line 174 on): says "Only one real-model run exists" (false: Run 1 and Run 2 are in `qa/REAL-MODEL-TEST.md`). It cites the wrong round (round 8 is correct, but the section also says "Full report: qa/QA-REPORT.md", which is now round 9).
- DEVPOST "Honest limits" says a real test "filled a 6-work wall from all three museums in 33 s" (Run 1 only). Run 2 is not mentioned. Both README and DEVPOST leave out that the water wall matched literally (round 8 D6 is still open).
- README line 13 and DEVPOST say the live demo is `https://open-docent.open-docent.workers.dev`. That URL returned HTTP 200 during this round (GET, not a model call), so something is deployed there. Round 8 said nothing was deployed. Whether that build matches the current code is not checked. The README "Live" claim and the "not deployed" limit in the same file disagree.
- `submission/` is ignored by git (`.gitignore`), so it is not in the public repo. Its TODO placeholders are still open (DEVPOST about 12, CATALOG-ROW 5, VIDEO-SCRIPT 1). The tracked README has no TODO now; its live links are real.

## Secret scan and public-file check

- `gitleaks git` (full history): 0 findings.
- `gitleaks dir` (working tree): 5 findings, all in ignored paths: 3 in `.env` (`.env` is in `.gitignore`), 2 in `vendor/agentic-web/tests/...` (`vendor/` is in `.gitignore`). Same as round 8.
- `.env` values (3 keys, length 8 or more): 0 occurrences in the 1171 tracked files. Only counts were checked; no value was printed or written. `git ls-files` contains no `.env`, `vendor/` or `build/` paths.
- Vendor names in tracked public files: all hits for "Claude" in `src/data/out/*.json`, `src/docent/sample/sample.json` and `src/kit/sample/records.json` are the artist "Claude Monet", "Claude Lorrain" or "Claude Michel". Allowed.
- Not allowed (D9): `third_party/agentify-website/runtime/` (`byok.js`, `llm.js`, `ui.js`, `engine.js`, `generated/agent-runner.bundle.js`) and `third_party/agentify-website/references/bundle_and_hosting.md` name a provider, Claude, vendor name and vendor name as providers. These are vendored upstream files, so they are tracked and public. They were probably not written for this project. The rule needs a decision: exclude `third_party/` from the check and say so, or strip the names.
- Also tracked: `qa/QA-REPORT-round4.md` to `round7.md` mention "Claude Monet" etc. only as artist names. Allowed.

## Defects

- D1 (open, round 8 D2): README data table says AIC is CC0 "except descriptions: CC BY 4.0". Data says Public Domain for all 340. Fix the text or add evidence. Not re-checked this round.
- D2 (open): README "Tests and QA" cites round 8 and links `qa/QA-REPORT.md`, which is now round 9. Update the text and the link when this report is accepted.
- D3: README "26/26" for the browser walk-through. This run printed 14 PASS checks and ALL PASS. Either the script changed or the README number is from another count. Use the count the script prints.
- D4 (code): `hardenProviderFetch` reads the whole reply before returning it (`await resp.clone().text()`). Streaming is lost; the first token waits for the full reply. Fix: pipe the body through a `TransformStream`, or skip the cache for streamed replies and cache only the final text.
- D5 (test gap): the retry, `backoffMs`, the cache and the key rules have no unit test. Move `hardenProviderFetch`'s logic into `core.js` (it is already partly there) and test: 429 retried, 400 not retried, Retry-After 2 gives 2000+ ms, errors not cached, no `Authorization` in the key.
- D6 (minor): `isProviderFailure` treats any 4xx/5xx-looking number in an error message as a provider failure.
- D7 (content): water wall includes two picks that are not clearly depictions of water (Salt Water and Fresh Water; The Water Fan). README/DEVPOST and Run 2 say "depictions of water". Check the images, or soften the claim.
- D8 (content): love theme is weak: the "venus" synonym pulls mythology titles into a love wall (3 of 6 weak).
- D9 (public files): a provider, Claude, vendor name and vendor name appear in tracked vendored runtime files under `third_party/`. Decide and document (see above).
- D10 (claims, high): README "Only one real-model run exists" is false; DEVPOST and README leave out Run 2 (21 x 429, plan fell back to local results, handout not from the model). Fix before the submission. This is the most serious claim problem.
- D11 (claims): README "Live" link and "not deployed" limit disagree (see claims section).
- D12 (open, round 8 D5, D6, D7): `submission/SCREENSHOTS.md` shot 05, `CATALOG-ROW.md` broken rows and the two classification values in the snapshot were not re-checked this round.

Resolved since round 8: D1 round 8 (walk "all controls have names") did not reproduce; the walk passes. DEVPOST word count matches the heading (429).

## Top improvements (in order)

1. Make the claims match the evidence: say "two real runs" in README and DEVPOST, add Run 2 (21 x 429, plan fell back to local results, handout built locally, writer agent did not run), and keep the "not verified" line. Remove "from all three museums in 33 s" as if it were the model's full result.
2. Stop buffering the streamed reply in `hardenProviderFetch` (D4). This is the biggest user-facing regression in the new code.
3. Cut retries on 429 to 1 retry with Retry-After honored only when the header is readable, or no retry at all on free tiers. Each retry spends the 40-call cap (D5 covers the tests).
4. Move the wrapper's logic into `core.js` and add the tests from D5. Without them the fetch wrapper is unverified.
5. Fix the water and love picks: check the two uncertain water images; remove the "venus" synonym from `love` or weight title matches higher (D7, D8).
6. Decide the public-file rule for `third_party/` (D9) and write it into the QA script so it is checked, not argued.
7. Re-check the README walk count (D3) and the live URL against the current build before the submission.

## Definition of Done (PLAN.md), this round

- Stage 1: local `--scripted-only` PASS on the four local URLs. Live conformance not re-run; the live URL returned HTTP 200 only.
- QA round at 95% or more: not met (63%).
- Public repo push: not done (no push in this round).
- Model call: none in this round.
