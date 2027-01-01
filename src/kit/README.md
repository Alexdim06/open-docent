# Collection Node Kit

**Turn any museum, library or archive open collection into an open agentic website in one command.**

You give the Kit a records file (JSON or CSV) and a folder of thumbnails. It gives you a complete static website:

- a gallery: search, filters by kind of work and period, artwork cards (thumbnail, title, artist, date, license, link to the source), a detail view and favorites. It works with no AI and no key;
- an **AI curator** in the page: a two-agent network (curator + researcher) that answers only from the collection's records, through the site's own actions;
- the files that make it part of the **open agentic web**: `agent-manifest.json`, the agent network (`.hocon` source and built `.network.json`), discovery files, and an action bridge that lets any other agent website search your collection;
- hosting headers (`_headers`) for Cloudflare Pages, Netlify and compatible hosts.

The institution pays nothing for AI. Visitors bring their own key (Otari, Google AI Studio and Groq free tiers, OpenRouter, or a local model). The gallery itself needs no key at all.

## One command

```shell
node src/kit/make_node.mjs --config my-museum/config.json --data my-museum/records.json --img my-museum/img --out site/
```

Then upload `site/` to any static host. You need Node.js 22 or newer and nothing else: no npm packages, no accounts, no server.

The three Collection Nodes of Open Docent are built with exactly this command:

```shell
node src/kit/build_all.mjs        # build/aic, build/cma, build/met from src/data/out/
node src/kit/serve_all.mjs        # aic http://localhost:8091, cma http://127.0.0.1:8092, met http://[::1]:8093
node src/kit/selftest.mjs build/cma
```

## Input

### Records (JSON)

A JSON array of records in the format of `src/contracts/artwork.schema.json`:

```json
{
  "id": "cma:163042",
  "node": "cma",
  "title": "Apollo, God of Light, Eloquence, Poetry, and the Fine Arts with Urania, Muse of Astronomy",
  "artist": "Charles Meynier",
  "date": "1798",
  "year_start": 1798, "year_end": 1798,
  "culture": "France, late 18th century",
  "medium": "oil on canvas",
  "classification": "painting",
  "description": "Plain text, at most 600 characters, from the museum's open data.",
  "tags": ["light", "mythology"],
  "image": "img/cma-163042.jpg",
  "image_full": "https://openaccess-cdn.clevelandart.org/2003.6.3/2003.6.3_print.jpg",
  "license": "CC0",
  "credit": "Severance and Greta Millikin Purchase Fund",
  "source_url": "https://clevelandart.org/art/2003.6.3"
}
```

Required: `id`, `node`, `title`, `artist`, `date`, `image`, `license`, `source_url`. Only `CC0` and `Public Domain` records are accepted. The Kit skips any record that has a missing field, another license, a duplicate id or a missing image file, and says why. `image` is a site-relative thumbnail path (at most 600 px on the long edge is plenty). The Kit looks for the file of that name in `--img`.

### Records (CSV)

Give a `.csv` file and map its columns to record fields in the config:

```json
"csv": {
  "default_license": "CC0",
  "columns": {
    "id": "Object Number", "title": "Title", "artist": "Maker", "date": "Date",
    "year_start": "Begin Year", "year_end": "End Year", "classification": "Type",
    "medium": "Medium", "tags": "Subjects", "image": "Thumbnail", "source_url": "Permalink"
  }
}
```

Ids get the `<node>:` prefix. Tags are split on `;` or `|`. A missing artist becomes "Unknown".

### Config

```json
{
  "node": "aic",
  "name": "Chicago Open Collection",
  "museum": "Art Institute of Chicago",
  "museum_url": "https://www.artic.edu/",
  "accent": "#8f2a1d",
  "origin": "http://localhost:8091",
  "production_origin": "https://aic-open-collection.pages.dev",
  "tagline": "One sentence under the title.",
  "about": "A paragraph for the About section.",
  "focus": "Optional. What this collection is strongest in, so other agents can tell it from the rest.",
  "description": "Optional. What this site is for, in two sentences; shown to other sites and search engines. Default: a general line with the focus.",
  "guide": "Optional. What the curator should know about these records, e.g. that many have no description.",
  "suggestions": ["water", "portrait", "animals"],
  "sample_queries": ["What does this collection hold?", "…", "A request the site must decline"]
}
```

- `name` should be your own project's name, not the institution's. Unless you are the institution, the page says "Unofficial open-data node — data and images: <museum> Open Access (CC0)", links to the museum, and shows no museum logo.
- `accent` colours buttons and the chat. White text sits on it, so keep it dark (4.5:1 contrast with white).
- `origin` is the local address `serve_all.mjs` uses. `production_origin` is where you plan to host it.
- Optional: `model` (default `alibaba/qwen3.8-flash` on Otari), `snapshot_date`, `csv`.

## What the site offers agents

| Action | Effect | What it does |
| --- | --- | --- |
| `search_collection` | read | `{query?, classification?, year_from?, year_to?, limit? ≤ 12}` → `{node, total, results}` with absolute `image_url` |
| `get_artwork` | read | `{id}` → the full record, or `{ok: false, error}` |
| `collection_facts` | read | museum, record count, counts by kind, year range, license, common subjects |
| `save_favorite` | write | `{id}` → `{ok, favorites}`, kept in the visitor's browser; the heart button undoes it |

The gallery and the agents use the same functions (`js/collection.js`), so they always agree. The three reads are shared through `bridge/` with every origin (`"*"`), because they return only what the public page shows. The write is never shared. The network is `<node>_collection`, and its front agent is `<node>_curator`. Other agent websites, such as Open Docent, call it at `<site>/<node>_collection`.

## Hosting

Any static host works: Cloudflare Pages, Netlify, GitHub Pages, an S3 bucket, or a folder on the institution's own web server. The generated `_headers` file gives the agent files `Access-Control-Allow-Origin: *` and sets the sandbox worker's Content-Security-Policy on Cloudflare Pages and Netlify. On other hosts, set the same headers yourself (see the skill's `references/bundle_and_hosting.md`). Use HTTPS. Do not block framing for `bridge/`.

## Costs and privacy

- **Zero LLM cost for the institution.** Visitors who want the AI curator add their own key under **⚙ AI model settings**. The key stays in their browser and goes only to the provider they choose.
- No accounts, no tracking, no server, no API keys in any file.
- The curator's instructions and the agent network are public, as the open agentic web expects.

## Generated files

`index.html`, `styles.css`, `favicon.svg` (a monogram in your colour), `js/` (gallery, shared actions, `records.js` with the data), `img/`, `site.js` (mounts the assistant), `site-actions.js`, `<node>_collection.hocon` and `.network.json`, `agent-manifest.json`, `agent-mcp.json`, `links.json`, `.well-known/`, `bridge/`, `runtime/` (the agentify-website runtime, Apache-2.0, see `runtime/LICENSE.txt`) and `_headers`.

## Check it

```shell
node vendor/agentic-web/conformance/check_site.mjs http://localhost:8091/ --local-site --scripted-only
```

The three nodes pass the Stage 1 conformance check (`Result: PASS`).

Built on the agentify-website skill and runtime from the Worldwide Agentic Web project. Kit author: Aleksandar Dimitrov.
