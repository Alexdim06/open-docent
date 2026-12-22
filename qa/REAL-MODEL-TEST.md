# Real-model test: Docent with the Gemini free tier

One end-to-end run, fresh browser context (no BYOK state), local proxy that adds the key and caps upstream calls. Prompt: "Plan a small exhibition on water in art for a class of 12-year-olds", then "Write the class handout for the works on the wall".

Model: `gemini-2.5-flash` returns 404 ("no longer available to new users"); `gemini-3.5-flash` and `gemini-flash-latest` returned 503 (high demand). The run used `gemini-3.5-flash-lite` (free tier).

| Measure | Result |
|---|---|
| Upstream LLM calls in the run | about 31 (23 x 200, 5 x 429, 3 x 503); about 38 including model discovery and probes, under the cap of 40 |
| Message 1 (plan), wall-clock | 33 s (target 90 s met) |
| Message 2 (handout), wall-clock | about 24 s to a chat answer |
| 429 responses | 5 (free-tier rate limit), plus 3 x 503 |
| Nodes contacted | all three (Chicago, Cleveland, Met); three consent cards, each approved |
| Wall | 6 works, 2 per museum, each with museum page link and license (CC0 / Public Domain); on topic ("water" in the title) but literal: water jars and a water dropper rather than depictions of water (not checked image by image) |
| Handout | Not produced as a sheet. "Handout Writer could not complete" after throttled calls; the chat gave a plain summary of the works. Message 1 also ended with "AI unavailable, showing local results" (the planner fell back to the bundled copy for the last step). |

Conclusion: the flow reaches all three nodes and fills the wall within 90 s on the free tier, but the free Gemini tier throttles (429/503) a full multi-agent run, so the final steps (handout) can fall back. No code change was made: the failures were provider throttling, and the call budget did not allow a second run. A paid key or Otari credits is recommended for a reliable run.

## Run 2 (after reliability and selection changes)

Same setup: local proxy with a 40-call cap, fresh Playwright context, model `gemini-3.5-flash-lite` (free tier), same two prompts. Changes under test: shorter handout prompt with compact wall rows, retry with backoff (3 tries, Retry-After) and a session cache around provider calls, a local handout builder, and semantic wall selection.

| Measure | Result |
|---|---|
| Upstream calls | 38 of the 40 cap (17 x 200, 21 x 429, 0 x 503); the retries add calls, so a hard 429 regime burns the cap fast |
| 429 / 503 | 21 / 0. From call 18 on, nearly every call was 429 (the free-tier limit, not the local cap) |
| Message 1 (plan), time | 45.8 s, ended with "AI unavailable, showing local results" |
| Message 2 (handout), time | 4.1 s, same note |
| Nodes contacted | All three consent cards shown and approved (Chicago, Cleveland, The Met). Node replies were not used: the model step after them was throttled, so I cannot say if the nodes answered usefully. |
| Wall (from the local planner) | Water Lily Pond (Chicago), Water Village (Cleveland), Salt Water and Fresh Water (The Met), The Water Fan (Chicago), Sea View, Calm Weather (Chicago), In the Sea (Chicago). Titles are about water; picks not checked image by image; 3 museums, 6 different artists. Chicago has 4 of 6 because the others had fewer matches. |
| Handout | Produced on the page for all 6 works, by the local builder (the writer agent could not run). One defect seen: the local fallback overwrote the brief with the theme "the wall" (the handout intro read "an exhibition on the wall"). Fixed afterwards in `site.js` (a handout message no longer re-plans); that fix was not re-run live because the call cap was used. |

Conclusion: the handout is now always produced and the wall is on topic, but this run did not show the model path working end to end: the free tier throttled it from the second step on. Not shown: a successful model-written handout, or the model choosing the final picks from the node replies. Unit tests (7/7), `starter_wall_mix` (16/16), and Stage 1 conformance (`--local-site --scripted-only`, PASS) were re-run after the fix.

## Run 3 (check of the fallback-title fix, hard cap of 10 calls)

Same setup (fresh Playwright context, local proxy, `gemini-3.5-flash-lite`), but the proxy cap was 10 upstream calls. Before the live run, the fix was checked locally at 0 calls (`qa/local/fallback-dead.mjs`: BYOK URL pointed to a dead port, so every model call failed). Result: wall of 6 works, brief title "Water in art" kept after the handout message, handout headed "Water in art", no "the wall" theme. The guard is now a function, `shouldReplan` in `core.js`, with a unit test.

| Measure | Result |
|---|---|
| Upstream calls | 10 of 10 (the cap). 8 completed calls were logged, all 200; 0 x 429 and 0 x 503 from Gemini. Two more were counted but not logged as completed. |
| After the cap | The proxy answered about 24 further requests with its own local 429 ("cap reached"; not Gemini throttling). |
| Message 1 (plan) | 20.3 s. All three consent cards shown and approved. The model took the first steps (brief, planner, node requests), then the cap was hit and the turn ended with "AI unavailable, showing local results". |
| Message 2 (handout) | The model could not run (cap spent), so the local builder made the handout. |
| Wall | 6 works from 3 museums (Chicago, Cleveland, The Met), licence and museum link shown, from the local planner. |
| Brief / title | "Water in art" on the wall and on the handout; intro "a small exhibition on water". The old defect (brief replaced by "the wall") did not return. |

Conclusion: the fix holds on the live path and on the offline path. This run does not show a model-written handout: 10 calls are not enough for a full multi-agent run, and I did not test beyond the cap. Gemini itself did not throttle in this run.

## Run 4 (paced proxy, one full recorded run)

Setup: fresh Playwright context with video; local proxy `qa/local/gemini_proxy.mjs` now queues requests, keeps at least 6 s between upstream calls, retries only a 503 once, and has a hard cap of 40 upstream calls (key never printed). Model `gemini-3.5-flash-lite` (free tier). The app's retry layer was set to 2 tries (`window.__DOCENT_TRIES`) so the total stays under the cap. Flow: topic, planner, 3 consent cards, wall, handout. Frames and video: `research/real-run/` (git-ignored); 5 key screenshots in `qa/real-run-shots/`.

| Measure | Result |
|---|---|
| Upstream calls | 27 of 40: 25 x 200, 0 x 429, 2 x 503 (the 503s were retried once by the proxy) |
| Message 1 (plan) | Three consent cards shown and approved (Chicago, Cleveland, The Met) within 17 s. The turn then hit the app's own 90 s limit ("The agents did not finish within the 90 seconds each message gets"): with 6 s pacing the model path is slower than 90 s, so this is a pacing effect, not Gemini throttling. |
| Wall | Empty (0 works) after message 1: the turn timed out before the wall was filled. No local fallback fill happened in this run. |
| Message 2 (handout) | About 57 s to a model-written chat answer ("The class handout ... has been successfully generated"), after Get Exhibition, Get Wall Rows, Make Handout and Handout Writer steps. The printable handout sheet did not appear (the wall was empty). |
| Model-written handout | Model-written chat text yes; model-written handout sheet no. |

Conclusion: with a paced free-tier key there was no 429 and the model ran all steps, but pacing made message 1 exceed the 90 s limit, so no wall and no sheet. This run does not show a full plan-wall-handout pass on Gemini free. A faster provider (Otari) or a longer per-message limit is needed; Otari has not been tested here.


## Runs 5 to 9 (2026-12-22): the first complete runs with a real model

Setup as in Run 4, `gemini-3.5-flash-lite` on the free tier, at least 1.5 s between calls. A trace of every call showed two causes for the earlier failures:

1. Each museum's curator asked its researcher, which read works one by one: 5 or 6 model calls per museum, about 34 in all, against a free limit of roughly 15 a minute. A short list now takes one search and one answer.
2. The nodes' search rows did not carry the licence, so the model wrote "CC0" for a Chicago work whose record says "Public Domain". The page refused the whole plan, three times. Rows now carry the licence, and a false claim costs only that one work, which is shown to the teacher.

| Request | Plan | Result |
|---|---|---|
| Water in art, 12-year-olds | 14.4 s, 10 model calls | 6 works the model chose, 3 museums; handout with model-written questions 9.2 s later |
| Animals, 9-year-olds, 4 works | 20.4 s | 4 works, 3 museums |
| Leave Chicago out (same session) | 3.1 s | Chicago gone |
| Portraits of women, high school | 27.6 s | 6 works, 3 museums, all of women |
| Boats and the sea, 5 works, 30 minutes | 18.5 s | 5 works, 3 museums |
| Leave Chicago out (same session) | 2.1 s | 5 works, 2 museums, reply says so |
| Night in art, 45 minutes, on the live site, no pause between calls | 31.5 s, plan and handout 45.6 s, 19 model calls | 6 works, 3 museums, 12 questions; [raw log](recorded-run.json), replayed on the page |

An earlier try at "Portraits of women", started seconds after another run, hit the per-minute limit (429) and used the local wall. That is the expected behaviour: two full plans within a minute can still exceed a free key. Otari is still not tested here.
