# QA report, round 11

Date: 2026-12-21 · QA (independent; did not write the code). Scope: the working tree at HEAD `43ae0b6`, `npm test`, the starter wall check, `npm run data`, `build_network.mjs --check` on four networks, the four local servers, `check_site.mjs --local-site --scripted-only` on four local URLs, `qa/local/walk.mjs` (no model), a truth audit of README.md, submission/DEVPOST.md, submission/VIDEO-SCRIPT.md, submission/CHECKLIST.md, submission/CATALOG-ROW.md and docs/DEPLOY.md, link and image existence, gitleaks (directory and git history), a `.env` value scan of tracked files, and the vendor-name scan. No model calls, no push, no deploy, no wrangler, no accounts. A GET-only read of the live Docent JS was made to compare the live version with the repo. `.env` was not printed. Round 10 report: `qa/QA-REPORT-round10.md`.

## Verdict

**No, this round does not have zero new SERIOUS defects.** There is 1 new SERIOUS defect (N1) and 1 SERIOUS carried over from round 10 that is only partly fixed (S4 remainder, deploy guide). Every scripted, build and Stage 1 local check passes. No failing test, no secret in tracked files, no broken Stage 1 item.

Readiness: (1.0 scripted + 0.65 docs + 0.4 real-model) / 3 = 68%. Docs went from 30% to 65% because round 10's S1, S2, S3, S5 are fixed and S4 is partly fixed.

## Scripted and build checks

| Command | Result |
|---|---|
| `npm test` | selftest OK: aic 340, cma 324, met 340. Docent unit tests: 10 pass, 0 fail |
| `node qa/starter_wall_mix.mjs` | 16/16 starter walls use all 3 museums |
| `npm run data` | OK: aic 340, cma 324, met 340, all 1004 |
| `build_network.mjs <hocon> --manifest <manifest> --check` (docent, aic, cma, met) | 4/4 exit 0. Output in `qa/conformance-out/build_network-r11-{docent,aic,cma,met}.txt` |
| Local servers | Started with `node src/kit/serve_all.mjs` (aic 8091, cma 8092, met 8093) and `serve_site.mjs build/docent --port 8090`. All four returned 200. Stopped at the end of the round |
| `check_site.mjs <url> --local-site --scripted-only` | 4/4 exit 0. Docent 26 PASS, 1 WARN; aic, cma, met 25 PASS, 1 WARN each; 0 FAIL. The WARN is `S2 site.https` (HTTP on localhost). Output in the scratchpad, summary above |
| `node qa/local/walk.mjs` (default `shots` mode) | 14 checks in the script (14 `check()` calls), 14 PASS, 0 FAIL, console errors: none, "ALL PASS". README says 14/14: matches. `git status` shows no change under `docs/` after the run |
| gitleaks, git history (`--source . `) | 0 findings |
| gitleaks, working directory | 5 findings: 3 in `.env` and 2 in `vendor/agentic-web/tests/...`. Both `.env` and `vendor/` are git-ignored and not tracked (`git ls-files` shows neither). Not a tracked-file leak |
| `.env` values vs tracked files | 3 values checked, 0 found in any tracked file |

## Live check (GET only, no model)

- `qa/live-check.txt` (git-ignored, dated 2026-12-21 10:46Z) holds a Stage 1 run on all four live `*.workers.dev` URLs. All four end "Result: PASS", with no FAIL. `check_partner` for aic, cma and met from the live Docent: all three report the bridge redirect as a WARNING only. The model request was skipped (no key set), as the file says.
- The live Docent is older than the repo. `https://open-docent.open-docent.workers.dev/js/core.js` does not contain the semantic selection that the repo has since `91c1502` (`SYNONYMS`, `hardenFetch`). So the live site is at least two code commits behind (`91c1502`, `77e2379`), not one. The nodes were not compared.
- The live Docent root returns 200.

## Real-model result

No new real-model call this round. `qa/REAL-MODEL-TEST.md` holds three Gemini free-tier runs (Run 1 plan 33 s with throttled handout; Run 2 38 calls, 21 x 429, plan fell back to local; Run 3 10-call cap, local fallback, no model handout). README matches them. No run shows a full model-written plan plus handout. Otari is not tested at all.

## Truth audit

Verified as true: DEVPOST description body 432 words (heading says 432; the 380 to 440 range holds). README test counts (npm test 10 + 3 selftests, 16/16 starter, 4/4 build_network, 4/4 local Stage 1 with 26 and 25 PASS + 1 WARN each, 14/14 walk). Works: 340 + 324 + 340 = 1004, matching the data. Licenses per museum: AIC all "Public Domain" with the "Description: ... CC BY 4.0" credit on every record (209 records have a description); CMA all CC0 (324); Met all CC0 (340). Thumbnails are at most 600 px (checked the largest of the 1004). The Kit accepts only CC0 and Public Domain. Consent card: 140-character slice in the runtime, "Always allow" kept in memory per origin (reload clears it). Default model `alibaba/qwen3.8-flash` on Otari. Bridge shares only the three read actions (`save_favorite` is not registered on the bridge). `third_party/agentify-website` matches the upstream checkout except the added LICENSE and UPSTREAM.txt. Every UI step in VIDEO-SCRIPT exists: Plan it, Allow, Make handout, Level, Print or save as PDF, Publish link…, Escape, Undo, starter chips, credits footer. Clip `docs/video-clips/no-key-flow.webm` is 26.7 s and has no audio stream. Images in README and DEVPOST exist (`docs/demo.gif`, six `docs/screenshots/*.png`). Tracked files have no key from `.env`. Vendor-name scan of tracked public files: the only Claude hits are artist names (Claude Monet, Claude Lorrain, Clodion (Claude Michel)); `src/contracts/README.md` names "OpenAI-compatible endpoint" (not on the list). Hosting wording in README and DEVPOST says Cloudflare Workers static assets at `*.workers.dev`, and `wrangler.jsonc` uses `assets`.

### SERIOUS

- **N1 (new). False statement that live conformance was never run.** README (Honest limits and "How this meets the judging criteria"), `submission/DEVPOST.md` (Honest limits, Technological Implementation, Quality of the Idea area) and CHECKLIST section 2 say conformance was checked "on local servers only, not on the live HTTPS URLs". `qa/live-check.txt` shows a Stage 1 PASS on all four live URLs (2026-12-21 10:46Z) on an older deploy. Fix: state the live result with its date and say it ran on the older deploy, or re-run after the redeploy and cite that run. Until then, do not say "not checked live".
- **S4 remainder (carried from round 10, partly fixed). The deploy guide and script contradict the Workers hosting claim.** The DEVPOST "Built with" line is fixed. But `docs/DEPLOY.md` still says "`wrangler pages deploy` delegates to Workers" and its CLI alternative and "One-step version" use `wrangler pages deploy` (`npx wrangler pages deploy build/$n --project-name ...` in `scripts/deploy.sh`). `scripts/prod.example.json`, `src/docent/prod.example.json` (`REPLACE-*.pages.dev`) and the placeholder pattern in `scripts/fill_urls.mjs` (`TODO-*.pages.dev`) all use `*.pages.dev`. Run as written, the script would publish Pages origins, not the `*.workers.dev` URLs in README, DEVPOST and CATALOG-ROW, and the node origins would not match the consent setup. Fix: make the guide and `deploy.sh` use `wrangler deploy` with `wrangler.jsonc` per site (or a Workers `assets` config per node), and change `*.pages.dev` to `*.workers.dev`.

### MINOR

- **M1 (carried). "One deploy behind this repo" is vague.** The live Docent is behind by two code commits (`91c1502`, `77e2379`), which the live file confirms. Name the commit in README and DEVPOST and say "the Docent site".
- **M2 (carried). Per-museum image licenses are not in the data.** README says images are "CC0 only" (Cleveland) and "Public domain only" (AIC, Met). The snapshot has one `license` per record and no image-license field. Either record it as unverified or add the field.
- **M3 (carried). Two references point to a file that is not public.** README ("How this meets", Accessibility) and DEVPOST cite `qa/local/a11y-byok.mjs`. `qa/local/` is git-ignored, so judges cannot open it. Move the script into a tracked folder or drop the reference.
- **M4 (carried). Round 9 D7 wording still open.** `qa/REAL-MODEL-TEST.md` Run 2 says "Depictions of water, no water jars" about the wall. Round 9 found some picks are not clearly depictions. Soften the sentence or check the images.
- **M5 (new). "Otari credits are the reliable option" is unsupported.** DEVPOST (Testing tip, Honest limits) and README say Otari is the safest or reliable choice. No Otari run exists in `qa/REAL-MODEL-TEST.md`. Say "recommended, not yet tested here".
- **M6 (new). Testing tip misstates Run 1.** DEVPOST says free Gemini "the plan worked, the handout fell back". Run 1 in `qa/REAL-MODEL-TEST.md` also ended the plan with "AI unavailable, showing local results", and its handout did not finish. Align the wording.
- **M7 (new). Groq "8000 tokens a minute" has no source in the repo.** README and DEVPOST repeat it. Cite the provider page or remove the figure.
- **M8 (new). VIDEO-SCRIPT wording.** Row 0:25-0:45 says "Each museum has its own small website", which implies the museums built the nodes. README says they are unofficial. Row 0:12-0:25 says "press Send"; the plan control is "Plan it". Both are small.
- **M9 (new). DEVPOST typo** "Cognizant,, unmodified." (double comma).
- **M10 (new). CHECKLIST and DEVPOST word ranges differ.** CHECKLIST says 300-450 words; the audit target is 380-440. The body is 432, so it passes both. Align the checklist.
- **M11 (new). CATALOG-ROW PR text claims live Stage 1 PASS.** The draft says all four "pass the Stage 1 conformance check on their live URLs". That is true only for the older deploy in `qa/live-check.txt`. Re-check after the redeploy before the PR.
- **M12 (new). README "no API keys in any file of this repository".** Working tree contains `.env` (ignored) and `vendor/` test fixtures that match the key rule. Tracked files and history are clean. Say "no API keys in any tracked file".
- **M13 (carried). Placeholders still open (pre-submit).** DEVPOST code, Kit docs and video URLs, Otari account email and feedback; VIDEO-SCRIPT repo URL; CATALOG-ROW PR and repo URLs. Expected before submit.
- **M14 (new). `submission/` is git-ignored.** `.gitignore` lists `submission/`, so the DEVPOST, VIDEO-SCRIPT, CHECKLIST and CATALOG-ROW files are not in the repo. The judges do not need them, but a reader of the public repo will not find the links the README and DEVPOST cite to them (none are cited, so only a note).

## Resolved since round 10

- S1 DEVPOST word count: heading and body now both 432 (was 575).
- S2 README readiness number: removed; README points to `qa/QA-REPORT.md`.
- S3 VIDEO-SCRIPT "Show details" control: gone; the script now clicks Allow and Publish link.
- S5 README walk count: now 14/14, matching the script.
- S4 DEVPOST "Built with": now Cloudflare Workers static assets. Only the deploy guide and script remain (see S4 remainder above).

## Not checked this round

- Screenshots and the GIF beyond existence and the walk result.
- A real model run (none was made; no key use).
- Real Otari behaviour (no Otari run exists).
- Whether the live site serves the exact build of the repo HEAD. Only one JS file was compared.
- `docs/ARCHITECTURE.md`, `submission/SCREENSHOTS.md` and `submission/OTARI-QUESTIONS-DRAFT.md` were not in scope.
