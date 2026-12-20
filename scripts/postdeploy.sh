#!/bin/sh
# Live checks on the 4 deployed sites. Usage: scripts/postdeploy.sh [prod.json]
# Writes qa/live-check.txt (override with LIVE_OUT=path).
cd "$(dirname "$0")/.."
PROD=${1:-prod.json}
[ -f "$PROD" ] || { echo "missing $PROD"; exit 1; }
V=vendor/agentic-web/conformance; S=third_party/agentify-website/scripts
u() { node -e 'console.log(new URL(JSON.parse(require("fs").readFileSync(process.argv[1]))[process.argv[2]]).origin)' "$PROD" "$1"; }
OUT=${LIVE_OUT:-qa/live-check.txt}; D=$(u docent); FAIL=0
{
  date -u +"live check %Y-%m-%dT%H:%MZ"
  for n in aic cma met docent; do
    echo "== check_site $(u $n)/"; node $V/check_site.mjs "$(u $n)/" || FAIL=1
  done
  for n in aic cma met; do
    echo "== check_partner $n from $D"; node $S/check_partner.mjs "$(u $n)/${n}_collection.network.json" --origin "$D" || FAIL=1
  done
  [ $FAIL = 0 ] && echo "ALL PASS" || echo "SOME FAILED"
} > "$OUT" 2>&1
tail -1 "$OUT"; exit $FAIL
