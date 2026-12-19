# QA report, round 6

Date: 2026-12-19 · QA (independent; did not write the code). Scope: scripted checks on all four origins, one real-model flow on Groq free, doc and link check, secret scan. Round 5 is kept as `qa/QA-REPORT-round5.md`. No pushes, no deploys, no accounts. `.env` was not printed; the Groq key was read only inside a Node process and never written to a report or log. The four servers and the Groq proxy were started for this round and stopped at the end (ports 8090–8093 and 8099 are free). No BYOK state is kept: every browser run used a fresh, discarded context, and nothing BYOK-related was written to disk.

## Readiness: 60%

Average of three parts, each scored 0 to 1:

- Scripted and build checks: 1.0. All checks pass (see table below).
- Real-model flow (Groq free, one plan): 0.0. The plan did not complete. The wall is empty and no handout was written.
- Docs and links: 0.8. The README links to the QA report, which was renamed in this round (fixed by this file). Two claims in DEVPOST are wrong or too strong (D5, D6).

(1.0 + 0.0 + 0.8) / 3 = 60%.

## Scripted checks: all pass

| Command | Result | Output |
|---|---|---|
| `node --test "src/docent/tests/*.test.mjs"` | 6/6 pass, exit 0 | inline |
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (340 / 324 / 340 records) | inline |
| `node src/data/validate.mjs` | OK (aic 340, cma 324, met 340, all 1004) | inline |
| `qa/starter_wall_mix.mjs` | 16/16 themes use all 3 museums | inline |
| `build_network.mjs <hocon> --manifest … --runtime third_party/agentify-website/runtime --check` (aic, cma, met, docent) | 4/4 exit 0 | `qa/conformance-out/build_network-r6-{aic,cma,met,docent}.txt` |
| Conformance `check_site.mjs --local-site --scripted-only` | 4/4 PASS | `qa/conformance-out/conformance-r6-*.txt` |

Conformance counts per site: Docent 26 PASS, 1 WARN; each node 25 PASS, 1 WARN (the WARN is HTTP on localhost). These match the README.

Note on commands: `node --test src/docent/tests` (directory argument) fails on Node 24. The glob form in `package.json` works. `build_network.mjs` needs `--runtime`; without it the build fails with "No runtime".

## Real-model flow: did not complete

Prompt: "Plan a small exhibition on water in art for a class of 12-year-olds". Model: `openai/gpt-oss-120b` on Groq free through the local proxy (pacing 10 s, cap 39 upstream calls). Driver: `qa/local/real2-r6.mjs` (new; `real.mjs` stops at the planner's form). Logs: `qa/local/out/real2-r6.log`, `qa/local/out/real-r6.log`.

| Question | Observed |
|---|---|
| Planner contacted all three nodes with consent cards? | **No.** One consent card (Chicago, localhost:8091) at 13 s, approved. The Cleveland and Met cards never appeared. |
| Wall filled with works carrying museum and license? | **No.** Wall = 0 works. |
| Handout written? | **No.** |
| Upstream LLM calls | 13 in the run (calls 1–13; 2 were served from the proxy cache, not counted as upstream). Plus 1 earlier run that failed on the retired model name (404). Total about 14 of 40. |
| Wall-clock per user message | 93 s before the app stopped it with "The agents did not finish within the 90 seconds each message gets". The run went to 184 s before the driver's idle timeout. The 90 s limit was exceeded. |
| Groq throttling | HTTP 429 from Groq at upstream calls 10 and 12. |

Where it stopped: the planner's first turn returned a form (lesson duration and number of works) instead of calling the nodes. After the form was answered, the planner called the Chicago node. Its consent was approved at 13 s. The following upstream calls (3–9) succeeded and were large (about 10–14 KB of request each). Calls 10 and 12 hit the 429 limit. The message timed out at 93 s, before the planner reached the Cleveland and Met cards.

The 8000 tokens/min limit allows only about two to three requests of this size per minute. A full plan needs at least one call per node plus the planner and handout calls. A full plan on Groq free cannot finish within 90 s. This is a limit of the free tier and of the request size, not a Playwright problem.

Not verified: a full plan on a model with a higher limit, the handout, the consent for the second and third nodes, and the wall contents.

## Defects and findings

| ID | Severity | Finding | Where |
|---|---|---|---|
| D1 | High | On Groq free, a plan cannot finish inside the 90 s message limit. The app shows a timeout and the wall stays empty. The README and DEVPOST say only "a full plan may need a second try", which understates it. | `README.md` "Tests and QA", "Features"; `submission/DEVPOST.md` "Honest limits", tip in testing instructions |
| D2 | High | The test prompt gave no duration and no number of works, so the docent asked a form first. That is reasonable, but it costs an extra model round trip and a larger context on a rate-limited key. On a free key, the first turn should use defaults (for example 45 min, 6 works) when the prompt is a plan request, or ask in one line. | `src/docent/open_docent.hocon` (docent instructions) |
| D3 | Medium | The design says the planner calls all three nodes "in one turn", and the README and DEVPOST repeat it. Observed: one consent card in 184 s, the other two never appeared. Either the runtime serialises the partner calls or the planner stopped after the first card. The claim is not verified. | `src/docent/open_docent.hocon` line 115; `src/docent/README.md` line 56; `submission/DEVPOST.md` "How it uses..." |
| D4 | Medium | README links to `qa/QA-REPORT.md`, which was renamed in this round. Broken until this file was written. The README table still says "Independent QA round 4"; it should cite round 6. | `README.md` "Tests and QA" |
| D5 | Low | DEVPOST says class details "never in a model request". The consent text sent to each node includes "for 12-year-olds" (the audience). That is required by the design, so the sentence should name what is excluded (class, teacher, school names). | `submission/DEVPOST.md` "How it uses the open agentic web spec" |
| D6 | Low | DEVPOST testing step 1 says a chip named "Water in art, age 12". The UI label is "Water in art · age 12". | `submission/DEVPOST.md` testing instructions; `src/docent/index.html` line 38 |
| D7 | Low | `qa/local/real.mjs` defaults to `openai/gpt-oss-120b` but the proxy default `llama-3.3-70b-versatile` is no longer on Groq (model list checked: not present). The script also does not answer forms and exits after 90 s idle. | `qa/local/groq_proxy.mjs`, `qa/local/real.mjs` (QA tooling, git-ignored) |
| D8 | Low | The page requests `agent-manifest.json` from the BYOK router origin; the proxy answers 400. Probably a runtime probe, harmless with a real provider. Logged, not a Docent defect. | runtime (`third_party/agentify-website/runtime`) |
| D9 | Low | `.DS_Store` is untracked and not in `.gitignore`. | `.gitignore` |
| D10 | Info | `docs/screenshots/02-consent-card.png` was not overwritten: no consent screenshot was taken in this round. | `docs/screenshots/` |

## Links and docs

- README local links: all resolve except `qa/QA-REPORT.md`, which exists again after this round (D4).
- README external links (curl, following redirects): shields.io badges 200, GitHub profile and agentic-web repo 200. `cognizant-agenticweb.devpost.com` returns 403 to curl (likely bot blocking, not verified in a browser).
- DEVPOST placeholders still open: "TODO" for live URL, repo, video, node links, Cloudflare, Otari feedback. Not claimed as done.
- README "34/34 checks pass" = 3 selftests + 6 unit tests + 1 data validation + 4 build_network + 16 starter walls + 4 conformance. Still correct this round.

## Secret scan

- `gitleaks git` (full history, this repo): 0 findings.
- `gitleaks dir`: 4 findings, none in tracked files. Two are in `.env` (git-ignored, `git ls-files .env` returns nothing). Two are in `vendor/agentic-web/tests/...` (vendor is git-ignored and not part of this repo). Reports written to the scratchpad, not the repo; output redacted.

## Next steps

1. Decide the free-tier story (D1, D2): either shorten the planner's first turn and drop the form, or change the copy to say a full plan needs a higher-limit key or a second try. Then rerun the real flow once.
2. Verify the "one turn, three nodes" claim (D3) on a model without the 429 limit, and check the consent cards for all three nodes.
3. Fix the DEVPOST wording (D5, D6) and the README round reference (D4).
