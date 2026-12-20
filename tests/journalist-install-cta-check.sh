#!/usr/bin/env bash
# LLM reference documents must stay free of retired curl|bash or localhost credential paths.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
note() { echo "FAIL: $*" >&2; exit 1; }

[ -f llms.txt ] || note "missing llms.txt"
[ -f llms_full.txt ] || note "missing llms_full.txt"
grep -qF 'currently ships 17 directories containing executable `SKILL.md` contracts' llms_full.txt \
  || note "llms_full.txt skill inventory is stale"
if grep -qE 'curl .*install|setup\.html|configure\.html' llms.txt llms_full.txt; then
  note "LLM documents advertise a retired installer or credential page"
fi
echo "journalist install CTA checks passed"
