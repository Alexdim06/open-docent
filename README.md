
# Open Docent

Made by one student. **Describe a lesson or a visit. Get a cross-museum exhibition and a printable class handout, built from three open museum collections, with no server and no cost to the host.**

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![Node >=22](https://img.shields.io/badge/node-%3E%3D22-339933)](package.json)
[![Conformance Stage 1](https://img.shields.io/badge/conformance-Stage%201%20PASS%20(live)-brightgreen)](#tests-and-qa)
[![Tests](https://img.shields.io/badge/scripted%20checks-100%25%20pass-brightgreen)](#tests-and-qa)
[![Open Agentic Web Challenge](https://img.shields.io/badge/Open%20Agentic%20Web-Challenge%202026--27-informational)](https://cognizant-agenticweb.devpost.com/)

<!-- LIVE-URLS:START (filled by scripts/fill_urls.mjs from prod.json) -->
**Live demo:** [https://open-docent.open-docent.workers.dev](https://open-docent.open-docent.workers.dev)

Collection Nodes: [Chicago](https://open-docent-aic.open-docent.workers.dev) | [Cleveland](https://open-docent-cma.open-docent.workers.dev) | [The Met](https://open-docent-met.open-docent.workers.dev)
<!-- LIVE-URLS:END -->

**Film, 1:56:** [one sentence, three museums, one lesson](https://youtu.be/NXydgJ1gbKI)

[![Open Docent in short cuts from the film: 3D hall, a painting taken off the wall, plan, consent, translation by another team's agent, the game](docs/demo.gif)](https://youtu.be/NXydgJ1gbKI)

| Plan with consent | Exhibition wall | Class handout |
|---|---|---|
| ![Consent card](docs/screenshots/02-consent-card.png) | ![Wall](docs/screenshots/03-exhibition-wall.png) | ![Handout](docs/screenshots/04-handout-a4.png) |

**Every museum has its own gallery.** The first screen is a museum cut open. A plan asks the three museum sites live, without a key or an AI model; the answers re-hang each museum's gallery and the chosen works travel down to your lesson hall. Step into any of the four rooms.

**Walk the finished exhibition in 3D.** Flat works hang at their real size, taken from the museum's own dimensions. Take a work off the wall: it comes into your hands, turns all the way round to a label with the museum's record, comes closer, and goes under a magnifying glass. The keepers wear what guards at each museum wear in published photographs; the people themselves are invented.

**Find the detail.** The class sees a small piece of one picture and walks the hall to find which work it comes from. Each wrong guess gives a better hint, and a bright frame shows the place once it is found. The page cuts the pieces out of the museums' own open photographs, so it needs no key and no model, and it works for the lesson you have just planned.

![A found detail in the 3D hall](docs/screenshots/11-find-the-detail.png)

**Sculptures stand in the room.** 31 sculptures from the Cleveland Museum of Art are the museum's own 3D scans, on plinths, at real size: pick one up and turn it all the way round. Come close to a picture and its larger photograph loads, so the brushwork is there when you zoom in. "What is it?" shows what the museum itself says about the work. A lesson can hold from 3 to 24 works.

| The hall | One work at real size |
|---|---|
| ![3D hall with the planned exhibition](docs/screenshots/07-walk-3d.png) | ![Monet's Water Lily Pond at 89.8 x 101 cm](docs/screenshots/08-walk-3d-work.png) |

Also: [home](docs/screenshots/01-home-docent.png), [a Collection Node](docs/screenshots/05-collection-node.png), [publish confirmation](docs/screenshots/06-publish-confirm.png).

Open Docent is an independent, unofficial project. It is not affiliated with or endorsed by the Art Institute of Chicago, The Cleveland Museum of Art, The Metropolitan Museum of Art or Cognizant.

## For judges: where each criterion lives

| Criterion | Short answer | Proof |
| --- | --- | --- |
| **Technical execution, use of the spec** | Four independent agentic sites, and a fifth by another team. Four docent agents plan, ask three museum sites through their action bridges, each after its own consent card, write the handout, and have [Lingo Bridge](https://lingo-bridge-271272218381.us-central1.run.app/) add a second language. All three effect types are used: read, write with Undo, irreversible with a question first. Other agent sites can call Open Docent too | [Architecture](#architecture), [agent network](src/docent/open_docent.hocon), [shared actions](src/docent/js/lesson.js) |
| **Design** | One wall that the teacher and the agents edit through the same functions, a class view, a printed handout, a 3D walk at real size and a game that makes pupils look closely | [Two-minute path](JUDGES.md), [film](https://youtu.be/NXydgJ1gbKI) |
| **Impact** | A sourced lesson for a teacher, and a kit that turns any open collection into an agentic site. No teacher has tested it yet | [Measured checks](#checked-not-promised), [Collection Node Kit](#collection-node-kit) |
| **Idea** | An agent's claim is checked against the open record before it hangs, and a museum you leave out stays out, whoever asks | [Refused claims](#an-agent-can-be-wrong) |

## The teacher decides who is asked

Press **Leave out** next to a museum. Its works leave the wall, the best matches from the other museums take their places, and every other work keeps its position and its note. The handout is made again. One Undo brings everything back.

![Leaving out Chicago: three works are replaced, three stay in place](docs/screenshots/09-leave-out.png)

The rule lives in the page, not in the prompt: a plan that contains a work from a museum you left out is refused, whether you or an agent made it ([test](src/docent/tests/core.test.mjs)). This is why the museums are separate sites and not one database: each can be asked, declined or replaced on its own.

Judging? [JUDGES.md](JUDGES.md) is a two-minute path with the proof for each claim.

## Another team's agent does what mine cannot

Some pupils in a class are new to English. Open Docent does not translate; [Lingo Bridge](https://lingo-bridge-271272218381.us-central1.run.app/), an agent site by another team, does. So the docent asks it: you approve its card, it gets the handout's lines and nothing about your class, and its Spanish, French, German, Portuguese, Chinese, Japanese or Korean is printed under the English.

![The handout with French under every English line](docs/screenshots/10-second-language.png)

The page checks what comes back before it prints it: every line once, no web address that was not there, not simply the English again ([test](src/docent/tests/translate.test.mjs)). The sheet says that no person has checked the translation. Without a key you can still press **Ask Lingo Bridge**: that site answers live from its own bridge which languages it speaks. If it is down or you decline, the English handout stays as it was.

## An agent can be wrong

During our own test a model called a Chicago work "CC0" although its record says "Public Domain". The page compares the id, museum and licence of every work an agent proposes with the open record. A false claim loses its place, the next best open work hangs there instead, and the teacher sees both versions.

![Three false claims are refused and shown with what the open record says](docs/screenshots/10-refused.png)

Try it without a key: **Try to fool it**, under "About the data".

## Checked, not promised

A lesson wall is only useful if a teacher can trust every picture on it. So we measured it ([qa/evidence.mjs](qa/evidence.mjs), last run 2026-12-23):

| Question | Result |
|---|---|
| Are the works we hang still open access today, according to the museums' own APIs? | **90 of 90** |
| Does the title match the museum's record? | **90 of 90** |
| Does every work in the collection carry an open licence and link to its museum's own site? | **1027 of 1027** |
| Do lesson requests on 16 different themes get works from all three museums? | **16 of 16** |
| Did a class, teacher or school name leave the browser while planning and printing a handout? | **0 of 153 requests** |

The 90 works are the ones chosen for those 16 themes. The privacy run filled in marker names and searched every outgoing request; its model endpoint was offline, so it covers the first request of each agent turn and the full local flow. Repeat the rest with `npm run build && node qa/evidence.mjs --live`. Raw numbers: [qa/evidence.json](qa/evidence.json).

## The problem

Museums publish large open-access collections (CC0 and public domain), but a teacher with 45 minutes and a class of 12-year-olds still has to search each museum's site separately, check licenses one by one, and assemble the result by hand. Small galleries, libraries and archives (GLAM institutions) hold open collections too, but have no budget to build an AI-assisted site on top of them.

**Who it is for**

- **Teachers** who want a short, sourced set of artworks for a lesson, with a handout they can print.
- **Museum educators** who prepare school visits across several collections.
- **Small GLAM institutions** that want their open collection to be searchable by people and by other agents, without running servers or paying for AI.

## Features

- Describe a request in plain language ("Plan a 45-minute lesson on water in art for 12-year-olds"). The docent asks three museum sites and hangs the chosen works on an exhibition wall.
- Every work shows its museum, license (CC0 or public domain) and a link to the museum's own page.
- Reorder (drag or arrow buttons), remove, add and annotate works. Undo on every write.
- Walk the exhibition in 3D. Paintings, prints, drawings, photographs and textiles whose record has matching dimensions hang at real size; everything else is labelled "Photograph, not to scale". The hall and its vases are invented. Click a work or the floor to stroll there, use W A S D, or step from work to work with the arrows; the light comes up on the work you walk to. Touch and reduced motion are supported.
- A printable A4 class handout at three levels (primary, secondary, adult).
- A work whose museum record mentions nudity or an adult subject never reaches a class wall by itself, whether the page or an AI agent picked it. The teacher can still add it from the search.
- A **Teacher / Class** switch in the header. The class side is exactly what a share link opens: the works in order, two questions to look with, the teacher's notes and the 3D walk. Looking at it publishes nothing.
- Publish a read-only share link. The link carries the brief and the work ids in its URL hash. The browser asks before publishing, because it cannot be undone.
- Works without an AI key: search, filters, a starter wall and the handout are all available by hand.
- Three Collection Nodes (Chicago, Cleveland, The Met), each a complete open agentic website on its own origin, built with the reusable Collection Node Kit.
- 1027 works in the bundled snapshot (340 + 347 + 340).

## Architecture

There is no backend. Everything is static files. The language model is called from the visitor's browser, with the visitor's own key.

```mermaid
flowchart LR
  V([Visitor browser])
  subgraph Static["Static hosting, no server"]
    D["Open Docent site<br/>agents: docent, exhibition_planner,<br/>handout_writer, handout_translator<br/>+ bundled snapshot (1027 works)"]
    subgraph Nodes["Collection Node origins"]
      A["aic: Chicago node"]
      C["cma: Cleveland node"]
      M["met: The Met node"]
    end
  end
  LB["Lingo Bridge<br/>another team's agent site"]
  CC{{"Consent cards<br/>one per site"}}
  B["Read-only action bridge<br/>search_collection, get_artwork, collection_facts"]
  P[("BYOK model provider<br/>Otari, Gemini free, Groq free, others")]
  S[("Static data snapshot<br/>src/data/out, CC0 / public domain")]

  V --> D
  D --> CC
  CC -- "visitor approves" --> B
  B --> A & C & M
  CC -- "handout lines only" --> LB
  A & C & M --- S
  D --- S
  V -. "key stays in the browser" .-> P
  D -. "model calls from the browser" .-> P
```

```mermaid
sequenceDiagram
  actor T as Teacher
  participant D as Open Docent (browser)
  participant L as Model provider (own key)
  participant K as Consent card
  participant N as Collection Nodes (aic, cma, met)

  T->>D: "Plan a 45-minute lesson on water in art for 12-year-olds"
  D->>L: docent -> exhibition_planner (request, no class details)
  L-->>D: plan: ask the three nodes
  loop each node
    D->>K: show node label, host, first 140 chars of request
    K-->>D: approve (or Always allow)
    D->>N: bridge: search_collection (read-only)
    N-->>D: works with museum, license, source link
  end
  D->>D: add_to_exhibition, reorder_exhibition (Undo available)
  D->>L: handout_writer (works' museum data only)
  L-->>D: handout text
  D-->>T: exhibition wall + printable A4 handout
  T->>D: Publish
  D-->>T: browser asks first, then a read-only share link
```

## How it works

The sites follow the Open Agentic Web MVP profile and use the agentify-website runtime from Cognizant AI Lab (see [Credits](#credits-and-third-party-code)). Each site publishes an `agent-manifest.json` and an agent network (a HOCON source compiled to `.network.json`). The runtime runs the network in the visitor's browser and calls the model from there.

- **Open Docent** has three agents: `docent` (front), `exhibition_planner` and `handout_writer`. They act on the page through the same functions the buttons use, so the agents and the manual interface always agree.
- **Each Collection Node** has a `<node>_curator` agent that answers only from that museum's records through the site's own actions, and shares three read actions (`search_collection`, `get_artwork`, `collection_facts`) with other sites through an action bridge. The write action `save_favorite` is never shared.
- **Open Docent can be called too.** Any agent site may use its two shared reads ([`lesson.js`](src/docent/js/lesson.js)): `suggest_exhibition` returns a ready classroom exhibition for a theme (works, museums, licenses, two looking questions each) and a link that opens it as a wall; `check_work` compares a claim about a museum or a license with the open record. They save nothing and never touch a teacher's wall.
- **Consent.** Before the docent calls a node, the visitor sees a card with the node's label, host and the first 140 characters of the request. "Always allow" lasts until the page is reloaded.
- **Fallback.** If a node declines, fails or is down, the planner uses the bundled copy and says so.
- **Discovery.** [`/.well-known/ai-catalog.json`](https://open-docent.open-docent.workers.dev/.well-known/ai-catalog.json) lists the four sites in the open [AI Catalog](https://ai-catalog.io) format (v0.9, a release candidate), so an agent that finds one site finds all four.
- **Contracts** between the parts are in [src/contracts/README.md](src/contracts/README.md) and [src/contracts/artwork.schema.json](src/contracts/artwork.schema.json).

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Collection Node Kit

A community tool: turn any museum, library or archive open collection into an open agentic website with one command.

```shell
node src/kit/make_node.mjs --config my-museum/config.json --data my-museum/records.json --img my-museum/img --out site/
```

Give it a records file (JSON or CSV with a column mapping) and a folder of thumbnails. It produces a static gallery (search, filters, detail view, favorites), an AI curator, the manifest and network files, a read-only bridge for other agent sites, and hosting headers for Cloudflare (Workers static assets or Pages) and Netlify. Upload `site/` to any static host. Needs Node.js 22 or newer, no npm packages, no accounts. Only `CC0` and `Public Domain` records are accepted. Full documentation: [src/kit/README.md](src/kit/README.md).

The three nodes in this project are built with exactly this command.

## Zero-cost design

- **No server.** Static hosting only (Cloudflare Workers static assets, Netlify, GitHub Pages or any web server).
- **Bring your own key (BYOK).** The visitor enters a key for the provider they choose: Otari, Google AI Studio (its free tier completed full plans, see qa/REAL-MODEL-TEST.md), Groq (free tier; its per-minute token limit is too small for a full plan), OpenRouter or a local model. The site's default router and model are the organizers' Otari default (`alibaba/qwen3.8-flash`, set in `src/docent/open_docent.hocon`). Visitors bring their own key and choose the provider in "Connect AI" (Otari, Gemini free, Groq free, OpenRouter); no key is shipped with the site, and the no-key local mode always works. Gemini and Groq are options, not defaults. The host pays nothing for AI.
- **No key needed to try it (always works).** Without a key the page asks the three museum sites itself (`src/docent/js/live.js`), with search words only, and checks each answer. If a site is down, it uses the bundled copy for that site and says so. No model takes part.
- No accounts, no tracking, no API keys in any tracked file of this repository.

## Run locally

Requires Node.js 22 or newer. Run `npm install` once: three.js and esbuild are used to build the 3D hall. The data snapshot is already in `src/data/out/`.

```shell
npm run data     # validate the bundled snapshot (1027 records)
npm run build    # build/aic, build/cma, build/met, then build/docent
npm run serve    # Docent on http://localhost:8090, nodes on :8091, :8092, :8093
npm test         # node self-tests for the 3 nodes + Docent unit tests
```

Open http://localhost:8090/. The three nodes use separate hosts so that the key cookie stays apart: `http://localhost:8091` (aic), `http://127.0.0.1:8092` (cma), `http://[::1]:8093` (met). Press Ctrl+C to stop all servers.

Equivalent commands without npm:

```shell
node src/kit/build_all.mjs
node src/docent/build.mjs
node src/kit/serve_all.mjs                         # the three nodes
node third_party/agentify-website/scripts/serve_site.mjs build/docent --port 8090 --open-as localhost
```

Build for real origins: `node src/docent/build.mjs --origins prod.json` with `{"aic":"https://...","cma":"https://...","met":"https://..."}`.

Optional: `npm run data:refresh` re-fetches the snapshot from the three museum APIs (takes roughly 10 to 20 minutes, needs Node 24 and macOS `sips` for thumbnails; see [src/data/README.md](src/data/README.md)).

Conformance check (needs a checkout of [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) in `vendor/agentic-web`: `git clone https://github.com/cognizant-ai-labs/agentic-web vendor/agentic-web`; `vendor/` is not part of this repository):

```shell
node vendor/agentic-web/conformance/check_site.mjs http://localhost:8090/ --local-site --scripted-only
```

## Tech stack

- Plain HTML, CSS and JavaScript (ES modules). No framework. The page itself is not bundled.
- three.js (MIT) for the building on the first screen and the 3D rooms: esbuild bundles it into one shared file (about 600 KB before compression) that loads after the page is ready. Without WebGL a plain diagram shows the same states.
- Node.js 22+ for data, build and test scripts (`node:test`).
- agentify-website runtime (Apache-2.0) from the Open Agentic Web reference implementation; agent networks in HOCON.
- Mermaid for the diagrams in this document.

## Tests and QA

QA reports, written by a separate reviewing agent and not by outside people: see [qa/QA-REPORT.md](qa/QA-REPORT.md) (latest round) for the current findings and readiness. Stable facts: the scripted and build checks pass; complete runs with a real model on a free key are recorded below.

| Check | Result |
|---|---|
| Scripted and build checks | 100% pass |
| Node self-tests (`src/kit/selftest.mjs`, aic / cma / met) | 3/3 OK (340 / 347 / 340 records) |
| Docent unit tests (`node --test`) | 45/45 pass |
| Data snapshot validation | OK (aic 340, cma 347, met 340, all 1027) |
| `build_network.mjs <site>/<network>.hocon --manifest <site>/agent-manifest.json --check` (4 networks) | 4/4 exit 0 |
| Starter wall uses all 3 museums (16 themes) | 16/16 |
| Stage 1 conformance, local, `--scripted-only` | 4/4 PASS (Docent 26 PASS, 1 WARN; nodes 25 PASS, 1 WARN each; the WARN is HTTP on localhost) |
| Browser walk-through (no model) | 14/14 pass, 0 console errors |
| Real-model test (Gemini free tier) | Complete plan in 14 to 32 s, handout in 9 s: see below |

Real-model test ([qa/REAL-MODEL-TEST.md](qa/REAL-MODEL-TEST.md)): on 2026-12-22, on a free Gemini key, the docent asked all three museums and hung the works the model chose in 14 to 32 s (five topics); one model-written handout took 9 s more. Earlier runs failed on the free limit; the report says why and what changed.

Honest limits:

- Not yet tried by real teachers or screen-reader users. The nodes are unofficial copies, not run by the museums. Accessibility checks are automated only.
- Two full plans within a minute can exceed a free key; the page then fills the wall from the bundled copy and says so. Otari is not tested here.
- Topic matching is synonym-expanded keyword scoring over title, tags, description and classification (a small built-in synonym table), not embeddings or semantic understanding. It works for concrete themes (water, animals, war, flowers, night) and is weak on abstract ones: for "love" only a few works carry the word or a close one, so the rest of the wall is loosely related. When few works match, or they match only a part of the topic, the page says so; a topic in another script, such as Cyrillic, is answered with a note, not with a wall. Checked on the bundled data only, not by people. It also prefers paintings, prints, drawings and photographs and penalises utensil titles such as "water jar".
- The four sites are live at the workers.dev URLs above. Stage 1 conformance (`check_site.mjs`) passed on all four live URLs on 2026-12-22 (20:50Z), on the current build.
- One full flow (plan and handout) took 46 s on the live site, under the 90 s limit. Token cost is not measured.

## Data sources and licenses

| Museum | Data | Images |
|---|---|---|
| Art Institute of Chicago | Public Domain, except descriptions: CC BY 4.0 | Per-record license only (no separate image-license field; unverified) |
| The Cleveland Museum of Art | CC0 | Per-record license only (no separate image-license field; unverified) |
| The Metropolitan Museum of Art | CC0 | Per-record license only (no separate image-license field; unverified) |

- AIC descriptions are credited in each record: "Description: Art Institute of Chicago, CC BY 4.0". Wherever an AIC description is shown, the credit is shown.
- Images are CC0 or public-domain works, each linked to the museum's own page: small pictures (at most 600 px) in the repository, larger ones (at most 1800 px) fetched by `node src/data/fetch_large.mjs` for the 3D rooms. Without the larger ones the site works with the small ones.
- The 3D sculptures are scans published by the Cleveland Museum of Art under CC0, made lighter for the web by [`src/data/fetch_models.mjs`](src/data/fetch_models.mjs). The small pictures of 23 of them are made from the scans.
- The people are [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars ([MIT](src/docent/people/LICENSE.txt)) in other clothes. None of them is a real person or a museum's real employee.
- Unofficial. Not affiliated with or endorsed by any museum. No museum logos are used.
- Details and API notes: [src/data/README.md](src/data/README.md).

## Privacy and security

- The model key stays in the visitor's browser and goes only to the provider the visitor chose. There is no server of ours that could see it.
- Text from a museum node is treated as data: the page checks every proposed work (id, museum, licence) against the open record in code, so a node or a model that is tricked still cannot hang a work under a wrong id, museum or licence. "Try to fool it" shows this without a key.
- The docent contacts only the sites named in its manifest (`peer_policy: closed`): the three nodes, and Lingo Bridge for a second language. An unclear answer to a consent card counts as a no.
- Lingo Bridge's agents run in the visitor's browser with the visitor's model. They receive the handout's intro and questions, never the class details, and what they return is printed as plain text after a check.
- Class details (class, teacher, school) stay in `localStorage` and reach only `make_handout` as `sly_data`, outside every model request. The planner's `to_downstream.sly_data` is empty, so none of it goes to a node.
- Consent card before every node call. A request to a node carries only theme, age and number of works. The agents are told not to include names, but the runtime does not filter requests, so check the card.
- The bridges share read actions only. Writes are never shared with other origins.
- Publishing is irreversible and always asks first.
- The agent networks and curator instructions are public, as the open agentic web expects.

## Project structure

```
README.md  LICENSE  NOTICE  package.json
docs/            architecture notes, demo.gif and screenshots/
src/contracts/   artwork schema and the contracts between parts
src/data/        fetch, normalize, validate; out/ = snapshot (JSON + thumbnails)
src/kit/         Collection Node Kit (make_node, build_all, serve_all, selftest)
src/nodes/       per-node config: aic, cma, met
src/docent/      the Open Docent site and its tests
qa/              QA scripts and QA-REPORT.md
research/        challenge analysis
third_party/     agentify-website runtime and scripts (Apache-2.0, unmodified)
build/           generated, git-ignored
```

## Credits and third-party code

- The agentic-web runtime and the agentify-website skill are by Cognizant AI Lab, Apache-2.0, from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web). A copy lives unmodified in `third_party/agentify-website/` with its license. See [NOTICE](NOTICE).
- Museum data and images: Art Institute of Chicago, The Cleveland Museum of Art, The Metropolitan Museum of Art (open access).

## How this meets the judging criteria

**Technological Implementation.** Spec features actually used (all in `src/docent`): three consent cards before each partner node call (`localhost:8091/8092/8093`, one per museum); `sly_data`/`allow` in `open_docent.hocon` (the class label, teacher and school names reach the page only through `make_handout`'s `slyData`, outside every model request; the agents have empty `allow` lists); effect marks on every action (`read`, `write`, `irreversible`); the irreversible `publish_exhibition` always asks the visitor first with its own dialog; the page bridge (`bridge/action-bridge.html`); `agent-manifest.json` with `agentTools`. Data: 1004 open-access works from three museums (340 Chicago, 324 Cleveland, 340 The Met) with licenses and source links. The Collection Node Kit (`src/kit`) generates each unofficial node from a data file; 3 node self-tests, Docent unit tests and Stage 1 conformance (`--local-site --scripted-only`) pass. Free-tier hardening: compact handout prompts, a deterministic local handout builder, retry with backoff and a session cache around provider calls, and a local fallback when the model fails. Real model: full runs complete on a free Gemini key (plan and handout in 46 s on the live site, 19 model requests); that run is on the page as "Watch the agents work (recorded)", next to its raw log in `qa/recorded-run.json`. Stage 1 passed on all four live workers.dev URLs on 2026-12-22 (20:50Z); the `--scripted-only` check skips the real model request.

**Design.** One page: chat on the left, the exhibition wall and the printable handout on the page. Every model step has a visible, plain-language consent or confirmation. The wall and handout work with no key (starter plan, local handout). Accessibility work: labelled controls, keyboard operation, focus and `aria` checks (automated scripts, see QA reports).

**Potential Impact.** Teachers get a cross-museum lesson wall and a class handout in one request, from open-access works only (CC0 or public domain), with the class's private details kept out of model requests. The Collection Node Kit lets any museum or archive with an open data file publish its own node, so the pattern is reusable beyond these three museums.

**Quality of the Idea.** Museums as independent agent nodes that a site's assistant asks (with consent), instead of one scraped index, applied to a concrete school task. Live: https://open-docent.open-docent.workers.dev (nodes: `open-docent-aic`, `open-docent-cma`, `open-docent-met` under `.open-docent.workers.dev`).

## Challenge context

Built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (Cognizant, December 2026 to January 2027).

## Author

**Aleksandar Dimitrov** ([@Alexdim06](https://github.com/Alexdim06)), a university student who works alone. Licensed under [Apache-2.0](LICENSE), copyright 2026 Aleksandar Dimitrov.
