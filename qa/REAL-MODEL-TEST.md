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
| Wall | 6 works, 2 per museum, each with museum page link and license (CC0 / Public Domain); on topic ("water" in the title) but literal: water jars and a water dropper rather than depictions of water |
| Handout | Not produced as a sheet. "Handout Writer could not complete" after throttled calls; the chat gave a plain summary of the works. Message 1 also ended with "AI unavailable, showing local results" (the planner fell back to the bundled copy for the last step). |

Conclusion: the flow reaches all three nodes and fills the wall within 90 s on the free tier, but the free Gemini tier throttles (429/503) a full multi-agent run, so the final steps (handout) can fall back. No code change was made: the failures were provider throttling, and the call budget did not allow a second run. A paid key or Otari credits is recommended for a reliable run.
