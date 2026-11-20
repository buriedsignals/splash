#!/usr/bin/env bash
# Merged Splash Qwen3.5-9B (bf16, copied off the pod) -> 4-bit MLX for Osaurus, then the MLX gate. Runs on the Mac.
#
# mlx_vlm, not mlx_lm: mlx_lm drops the vision tower (Tom, scripts/qwen3.5-9b/merge.py). The output is a
# uniform 4-bit, group 64 quantisation; the untuned student Osaurus serves today is an OptiQ mixed 4/8-bit
# build, so a before/after comparison must quantise the untuned base the same way, or say it did not.
set -euo pipefail
MERGED="${1:?merged bf16 folder}"
OUT="${2:?mlx output folder}"
[ -e "$OUT" ] && { echo "refusing: $OUT exists" >&2; exit 1; }
ls "$MERGED"/*.safetensors >/dev/null
HERE="$(cd "$(dirname "$0")" && pwd)"
uv run -q --with mlx-vlm --with mlx-lm python -m mlx_vlm convert --hf-path "$MERGED" --mlx-path "$OUT" -q --q-bits 4 --q-group-size 64
cp "$MERGED/tokenizer_config.json" "$OUT/tokenizer_config.json"
uv run -q --with mlx-vlm --with mlx-lm python "$HERE/mlx_gate.py" "$OUT"
