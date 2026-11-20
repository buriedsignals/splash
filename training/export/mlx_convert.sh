#!/usr/bin/env bash
# Merged Splash student (bf16, copied off the pod) -> OptiQ MLX for Osaurus, then the gate through Osaurus. Runs on the Mac.
#
#   training/export/mlx_convert.sh MERGED_BF16 ~/MLXModels/splash/<name> PUBLISHED_OPTIQ_BUILD
#
# The bits come from the published OptiQ build of the same base (optiq_convert.py --map), not a uniform 4-bit: Tom
# measured plain 4-bit failing exact copy 3/3 (REMI §6). OUT must sit under Osaurus's model folder (~/MLXModels), where
# Osaurus serves it as the lowercased folder name; Osaurus must be running (`osaurus serve --port 1337`).
set -euo pipefail
MERGED="${1:?merged bf16 folder}"
OUT="${2:?output folder under ~/MLXModels}"
MAP="${3:?published OptiQ build of the same base, e.g. ~/MLXModels/mlx-community/Qwen3.5-9B-OptiQ-4bit}"
[ -e "$OUT" ] && { echo "refusing: $OUT exists" >&2; exit 1; }
case "$(cd "$(dirname "$OUT")" && pwd)/" in "$HOME/MLXModels/"*) ;; *) echo "refusing: $OUT is not under ~/MLXModels" >&2; exit 1 ;; esac
HERE="$(cd "$(dirname "$0")" && pwd)"
uv run -q --python 3.12 --with mlx-optiq==0.8.4 python -I "$HERE/optiq_convert.py" "$MERGED" "$OUT" --map "$MAP"
ID="$(basename "$OUT" | tr '[:upper:]' '[:lower:]')"
python3 -I "$HERE/mlx_gate.py" "$ID" --folder "$OUT" --report "$OUT.gate.json"
