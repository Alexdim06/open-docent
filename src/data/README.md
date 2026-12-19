# src/data: open-access artwork snapshot

Static snapshot of CC0 / public-domain artworks from three museum APIs (no key, no account).
Records follow `src/contracts/artwork.schema.json`.

## Re-run

```
cd src/data
npm run data                              # all three nodes, then validate
node fetch.mjs --node met --per-theme 22  # one node (rebuilds all.json + stats.json from the node files present)
node validate.mjs                         # self-check; exits 1 on any invalid record
```

Needs Node 24 (built-in `fetch`) and macOS `sips` (built in) for thumbnails. No npm dependencies.
A full run takes about 10–20 minutes; requests are sequential (images: 4 at a time) with delays and retry/backoff on 429/5xx.

## Output (`out/`)

- `aic.json`, `cma.json`, `met.json`: 250–400 records per node.
- `all.json`: all nodes combined (Open Docent `search_all_local`).
- `stats.json`: counts per node, per classification, per theme (theme × node), total image bytes.
- `img/<node>-<objectid>.jpg`: thumbnails, max 600 px long edge, recompressed to ≤60 KB where possible.

How records are chosen: for each of 16 themes (light, water, portrait, animals, city, war, music, mythology,
everyday life, landscape, the sea, women artists, japan, ancient egypt, renaissance, impressionism) a few search
queries are run until the theme has `--per-theme` (default 22) new records. Duplicates are merged (the theme is added
to `tags`). Records whose image download fails are dropped. The theme name is always the first tag.

## Sources and licenses

| Node | API | License of the objects we keep | Notes |
|---|---|---|---|
| aic | `https://api.artic.edu/api/v1/artworks/search`, images via IIIF `https://www.artic.edu/iiif/2/{image_id}/full/600,/0/default.jpg` | `is_public_domain=true` only → `license: "Public Domain"` | Data is CC0, **except the `description` field, which AIC licenses CC BY 4.0** (see the API's `info.license_text`). We keep it, and every aic record's `credit` ends with "Description: Art Institute of Chicago, CC BY 4.0"; show `credit` wherever an AIC description is shown. API limit is 60 requests/min, so searches are 1.1 s apart. Header `AIC-User-Agent: open-docent-hackathon` is sent. A few public-domain IIIF images return 403; those records are dropped. `total` in search pagination ignores `q` (always the full public-domain count). |
| cma | `https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&q=…` | `share_license_status = "CC0"` only → `CC0` | Uses the 900 px `images.web` JPEG, shrunk to 600 px. `description` falls back to `did_you_know`. "women artists" tag is also added when `artists_tags` contains `female`. |
| met | `https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=…&hasImages=true&offset=0&limit=N` then `/public/collection/v1/objects/{id}` | `isPublicDomain=true` with `primaryImageSmall` only → `CC0` (Met Open Access is CC0) | `/v1/search` is retired (HTTP 410). `v1.1/search` returns IDs only and ignores an `isPublicDomain` filter, so each object is fetched and filtered. The Met API has no descriptive text, so `description` is always `null`. **Bot protection answers HTTP 403 after a burst of ~60 fast requests** (it clears after a few minutes), so Met calls run at 1 request/s and a 403 is retried with 15/30/60 s backoff. |

Courtesy attribution (not legally required for CC0 / public domain, but please show it):
"Images and data: Art Institute of Chicago, The Cleveland Museum of Art, The Metropolitan Museum of Art, open access
(CC0 / public domain). AIC descriptions © Art Institute of Chicago, CC BY 4.0."

These are unofficial snapshots. They are not endorsed by the museums; do not use museum logos.

Author: Aleksandar Dimitrov.
