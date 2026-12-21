# Deploy to Cloudflare Workers static assets (4 separate Workers)

The live sites run as Workers with static assets at `*.workers.dev` (deployed with `wrangler deploy --assets`; nothing here uses Pages or `*.pages.dev`). Each node must be its own Worker, so it has its own origin (that is what makes the browser ask for consent).

## 1. Build
```shell
npm run build          # builds build/aic, build/cma, build/met, build/docent (local origins)
```
The node folders do not depend on the Docent origins. Only Docent needs the real node URLs, so build it again in step 3.

## 2. Create the 3 node projects
Create one Worker per row (dashboard: Workers & Pages > Create, upload static assets; or the CLI below):

| Project name | Upload folder |
|---|---|
| open-docent-aic | `build/aic` |
| open-docent-cma | `build/cma` |
| open-docent-met | `build/met` |

Origins will be `https://<project>.<account>.workers.dev`. Each folder already holds its `_headers` file (CORS `*` and `application/json` on `agent-manifest.json`, `<net>.network.json`, `links.json`, `agent-mcp.json` and `/.well-known/*.json`). No build command, no output setting.
(CLI alternative: `npx wrangler deploy --assets build/aic --name open-docent-aic --compatibility-date 2026-12-16`, same for the others.)

## 3. Build Docent with the real origins
```shell
cp src/docent/prod.example.json prod.json     # edit: the 3 real https origins, no trailing slash, no path
node src/docent/build.mjs --origins prod.json
```
The build stops if an origin is not a bare origin. It swaps the partner URLs in the network, `link_labels`, `allowed_peers` and the manifest, and rebuilds the network file. Then create the 4th Worker `open-docent` and upload `build/docent`. Its `_headers` is included.

## 4. Post-deploy checks (use the live URLs)
```shell
V=vendor/agentic-web/conformance; S=third_party/agentify-website/scripts
for U in https://open-docent-aic.open-docent.workers.dev https://open-docent-cma.open-docent.workers.dev https://open-docent-met.open-docent.workers.dev https://open-docent.open-docent.workers.dev; do
  node $V/check_site.mjs $U/        # no --local-site, no --scripted-only for the final run
done
D=https://open-docent.open-docent.workers.dev
node $S/check_partner.mjs https://open-docent-aic.open-docent.workers.dev/aic_collection.network.json --origin $D
node $S/check_partner.mjs https://open-docent-cma.open-docent.workers.dev/cma_collection.network.json --origin $D
node $S/check_partner.mjs https://open-docent-met.open-docent.workers.dev/met_collection.network.json --origin $D
```
Also check by hand:
- `curl -sI <url>/agent-manifest.json` shows `access-control-allow-origin: *` and `content-type: application/json`.
- In a private window, open Docent, press a starter chip (wall appears), and run one real plan with a free key (3 consent cards, wall, handout).
- No key text in any file of `build/` (secret scan), and the hosting stays free and public until 18.01.2027.
- Replace the TODO URLs in `submission/DEVPOST.md`, README and `CATALOG-ROW.md`.

## One-step version (after approval)
```shell
cp scripts/prod.example.json prod.json       # edit project names and the 4 live URLs
scripts/deploy.sh                            # dry run: temp build, local tests, prints the 4 `wrangler deploy` commands
scripts/deploy.sh --go                       # rebuilds build/ with --origins, runs npm test, runs the 4 deploys
scripts/postdeploy.sh                        # check_site on 4 URLs + check_partner from Docent -> qa/live-check.txt
node scripts/fill_urls.mjs                   # replaces https://TODO-<aic|cma|met|docent>.example in README.md and submission/*.md
```
The README live links sit in one block between `LIVE-URLS:START` and `LIVE-URLS:END`.

## Deploy notes
- Last deployed commit: `cc59b17`. The live version may be behind the repo until the next deploy.
- Live conformance was last run 2026-12-21 (`qa/live-check.txt`, PASS on all 4 URLs) on that older deploy. Re-run `scripts/postdeploy.sh` after the next deploy.
