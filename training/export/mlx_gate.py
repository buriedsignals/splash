"""MLX gate for a converted Splash Qwen folder: it must speak, call a tool in Qwen's format, and keep its vision tower.

    uv run --with mlx-vlm --with mlx-lm python training/export/mlx_gate.py MLX_DIR

Adapted from buriedsignals/fine-tuning scripts/qwen3.5-9b/mlx_gate.py (tokenizer class Osaurus accepts, key
inventory, a tool call that closes its parameters), with a Splash tool and prompt.
"""
import glob
import json
import sys

import mlx.core as mx
from mlx_lm import generate, load

folder = sys.argv[1]
keys = [k for shard in glob.glob(f"{folder}/*.safetensors") for k in mx.load(shard)]
vision = sum("visual" in k or "vision" in k for k in keys)
print("MLX_KEYS", json.dumps({"total": len(keys), "vision": vision, "language": sum("language_model" in k for k in keys)}), flush=True)
if not vision:
    sys.exit("[gate:mlx] no vision tensor: convert with mlx_vlm, not mlx_lm")
if json.load(open(f"{folder}/tokenizer_config.json")).get("tokenizer_class") != "TokenizersBackend":
    sys.exit("[gate:mlx] Osaurus refuses this tokenizer class")
model, tok = load(folder)

TOOL = [{"type": "function", "function": {"name": "look", "description": "Look at a rendered file.", "parameters": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}}}]
prompt = tok.apply_chat_template([{"role": "user", "content": "In two sentences, say what makes a chart honest."}], add_generation_prompt=True, tokenize=False, enable_thinking=False)
text = generate(model, tok, prompt, max_tokens=120)
words = [w for w in text[:400].split() if w.isascii() and len(w) >= 4]
print(f"[gate:mlx] {len(words)} words: {text[:240]!r}", flush=True)
prompt = tok.apply_chat_template([{"role": "user", "content": "The still is at render/frame.png. Look at it with the tool."}], tools=TOOL, add_generation_prompt=True, tokenize=False, enable_thinking=False)
call = generate(model, tok, prompt, max_tokens=120)
print(f"[gate:mlx] tool call: {call[:240]!r}", flush=True)
sys.exit(0 if len(words) >= 8 and "<function=look>" in call and "</parameter=" not in call else "[gate:mlx] FAILED")
