#!/bin/sh
# One-step deploy after approval. Usage: scripts/deploy.sh [prod.json] [--go]
# Rebuilds with the prod origins, runs the local checks, prints the 4 `wrangler deploy` commands (Workers static assets, *.workers.dev).
# Without --go: Docent is built into a temp dir, build/ is not touched, nothing is deployed.
set -eu
cd "$(dirname "$0")/.."
PROD=prod.json; GO=0
for a in "$@"; do case "$a" in --go) GO=1;; *) PROD=$a;; esac; done
[ -f "$PROD" ] || { echo "missing $PROD (copy scripts/prod.example.json)"; exit 1; }
proj() { node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).projects[process.argv[2]])' "$PROD" "$1"; }
if [ "$GO" = 1 ]; then
  npm run build
  node src/docent/build.mjs --origins "$PROD"
else
  TMP=$(mktemp -d)
  node src/docent/build.mjs --origins "$PROD" --out "$TMP/docent"
  echo "dry run: Docent built in $TMP/docent, build/ untouched"
fi
npm test
for n in aic cma met docent; do
  CMD="npx wrangler deploy --assets build/$n --name $(proj $n) --compatibility-date 2026-12-16"
  if [ "$GO" = 1 ]; then echo "+ $CMD"; $CMD; else echo "$CMD"; fi
done
[ "$GO" = 1 ] || echo "(printed only; add --go to run)"
