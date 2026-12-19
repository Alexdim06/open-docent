# QA report, round 7

Date: 2026-12-19 · QA (independent; did not write the code). Scope: scripted checks on all four origins, the browser walk-through (no model), a dry-run Docent build with production origins into a scratch folder, doc and link check, secret scan (gitleaks on the tree and on history). No real model calls, no pushes, no deploys, no accounts. `.env` was not printed. The four servers were started for this round and stopped at the end (ports 8090–8093 are closed). `build/` was not overwritten. The previous report is kept as `qa/QA-REPORT-round6.md`.

## Readiness: 53%

Average of three parts, each scored 0 to 1, same method as round 6:

- Scripted and build checks: 0.9. Everything passes except one walk-through check (see defects D1).
- Real-model flow: 0.0. Not run in this round (no real model calls allowed). Carried over from round 6, where the plan did not complete.
- Docs and links: 0.7. Description length in DEVPOST is out of spec (D2), and a few README and submission claims are unclear or inconsistent (D3–D6).

(0.9 + 0.0 + 0.7) / 3 = 53%. Round 6 was 60%.

## Scripted checks

| Command | Result |
|---|---|
| `node --test "src/docent/tests/*.test.mjs"` | 6/6 pass, exit 0 |
| `node src/kit/selftest.mjs build/{aic,cma,met}` | 3/3 OK (340 / 324 / 340 records) |
| `node src/data/validate.mjs` | OK (aic 340, cma 324, met 340, all 1004) |
| `node qa/starter_wall_mix.mjs` | 16/16 starter walls use all 3 museums |
| `build_network.mjs … --check` (aic, cma, met, docent) | 4/4 exit 0 |
| Conformance `check_site.mjs <url> --local-site --scripted-only` | 4/4 PASS: Docent 26 PASS, 1 WARN; each node 25 PASS, 1 WARN (WARN is HTTP on localhost) |
| `qa/local/walk.mjs shots` | 1 FAIL of 26 checks (D1), 0 console errors |

Note: `build_network.mjs --check` writes its bridge files into `build/` (the script's own behaviour; `build/` was not otherwise touched).

## Build outputs and deploy steps

- `_headers` in `build/aic`, `build/cma`, `build/met`, `build/docent`: each has `Access-Control-Allow-Origin: *` and `Content-Type: application/json; charset=utf-8` on `agent-manifest.json`, the `.network.json`, `links.json`, `agent-mcp.json` and `/.well-known/*.json`. The sandbox-worker CSP and the security headers are also present.
- Dry run of `node src/docent/build.mjs --origins <temp prod.json> --out <scratchpad>` with `https://open-docent-{aic,cma,met}.pages.dev`: exit 0, 1004 works, all three partner URLs swapped in the network, `link_labels`, `allowed_peers` and manifest. No `localhost`, `127.0.0.1` or `[::1]` left in the output. `build/` was not touched.
- `docs/DEPLOY.md` matches `package.json` (`npm run build` builds the nodes and Docent, `npm run serve` ports 8090–8093) and `src/docent/prod.example.json` (keys aic, cma, met; placeholder REPLACE-* origins, which the build accepts as bare origins). The steps are consistent.

## Walk-through (qa/local/walk.mjs)

PASS: landing title, empty-wall message, publish dialog and Escape, starter wall of 6 works from all 3 museums, reorder and undo, handout visible and print enabled, skip link first in tab order, landmarks, image alt text, no horizontal overflow on mobile (375 px).

FAIL: "all controls have names" lists two buttons, `ns-save-profile` ("Save setup") and `ns-delete-profile` ("Delete setup"), inside the collapsed AI model settings. The check uses `innerText`, which is empty for elements in a closed `<details>`, so this is probably a check artifact. Not confirmed by hand (D1).

## Defects

- D1. Walk check "all controls have names" fails on the two setup buttons. Probably a false positive from the closed `<details>`, but it has not been verified by hand. Action: open the AI settings and check the accessible names.
- D2. `submission/DEVPOST.md` description is about 515 words by `wc -w`. The header says "about 440 words", and the CHECKLIST asks for 300–450. Action: cut the description to 450 words or fewer and fix the header.
- D3. README test table: "Total 34/34 checks pass" does not add up from the listed rows (6 + 3 + 1 + 4 + 1 + 4 conformance = 19 items). Action: state the real count or drop the total.
- D4. README data table says AIC is "CC0, except descriptions", but `src/data/out/aic.json` has all 340 records labelled "Public Domain" (CMA and The Met are all CC0). The license wording in the README and the catalog row should follow the data.
- D5. `submission/SCREENSHOTS.md` asks for shot 05 as a node detail view; `docs/screenshots/05-collection-node.png` shows the node home (as its own notes say). Action: retake, or update the list.
- D6. `submission/CATALOG-ROW.md` rows start with `|TODO https://…` (broken table syntax) and the Agent URL link includes the literal `TODO`. Placeholder work, but the rows are not ready to paste.
- D7 (open from round 6, not fixed): the two classification values in the snapshot (`cma:142815`, `met:452795`) are still in the data files. Not checked against the source in this round.

Resolved since round 6: `qa/QA-REPORT.md` is renamed to `qa/QA-REPORT-round6.md`; this file is now the round 7 report, so the README link works.

## Claims checked

- Numbers: 1004 = 340 (aic) + 324 (cma) + 340 (met) in the data, the selftest and the README. Conformance counts in the README (Docent 26 PASS / 1 WARN; nodes 25 / 1) match this round's run.
- Flow: the consent card shows the first 140 characters of the request (`ui.js:978`) and has an "Always allow" button (`ui.js:981`), both in the runtime. The publish confirmation reads "Publish the link" / "Keep editing" (`site.js:29-30`). Buttons "Plan it", "Publish link…", "Make handout", "Print or save as PDF" match `index.html`. Handout credits list the museums (`docent.js:255`).
- Default model `alibaba/qwen3.8-flash` (`make_node.mjs:120`) matches the README.
- Node tool names (`search_collection`, `get_artwork`, `collection_facts`) match `make_node.mjs:198`.
- Unverified: the Groq "8000 tokens a minute" figure (README and DEVPOST), the "Otari" default model on a live account, and the "26.7 s" length of the reference clip.

## Claude / Anthropic text in public files

Checked: `README.md`, `LICENSE`, `NOTICE`, `src/docent`, `src/kit`, `src/nodes`, `src/contracts`, `src/data/README.md`, `docs/`. The only hits are artist names ("Claude Monet") in sample data, not product text. The "Anthropic ↗" link is in the runtime's provider picker, which is exempt. No other Claude or Anthropic text found.

## Secret scan (gitleaks)

- Working tree (`gitleaks dir`): 4 findings, all outside the repository's tracked files. Two are `.env` lines (ignored by `.gitignore`, not tracked). Two are in `vendor/agentic-web/tests/…` (ignored; `vendor/` is not part of the repo). `git ls-files` shows no `.env` or `vendor/` files.
- History (`gitleaks git`, 9 commits): no leaks found.
- `.gitignore` covers `.env`, `.env.*` (except `.env.example`), `build/`, `qa/local/`, `submission/`, `STATUS.md`, `RULES.md`, `PLAN.md`, `research/`, and `vendor/`.

## Definition of Done (PLAN.md), item by item

- Stage 1 conformance PASS on the 4 live URLs: not done (no live URLs). Localhost only: PASS.
- Public repo at github.com/Alexdim06, CV quality, push only after approval: not done (nothing pushed).
- Premium README: GIF at the top (`docs/demo.gif`) yes, badges yes, live demo link not yet ("coming soon"), Mermaid architecture and sequence diagrams yes, "How it works" yes, local run yes, stack yes, tests and QA yes, license yes.
- Author Aleksandar Dimitrov in README, LICENSE and DEVPOST: yes in README and DEVPOST; LICENSE not reviewed line by line this round.
- Pre-push secret scan and `.gitignore` check: done, see above.

## Unverified

- A real model call (P2), BYOK with a real key, the 90 s limit, the end-to-end plan on a free model.
- Conformance on live HTTPS URLs (not deployed); the `check_partner.mjs` step against live URLs.
- Hand check of D1 (the two setup buttons' accessible names) and the Groq rate figure.
- Live video and screenshots (only the local reference clip and local screenshots exist).
- The D7 classification values against the source records.
