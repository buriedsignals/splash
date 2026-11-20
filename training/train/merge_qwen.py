"""Merge the Splash Qwen3.5-9B LoRA into the base, keeping the vision tower (on the pod).

Adapted from buriedsignals/fine-tuning scripts/qwen3.5-9b/merge.py, Tom's measured path for this model:
plain peft merge_and_unload (never Unsloth's save_pretrained_merged), a standard save, a fresh reload, and
gates on each: the model must still write words in memory and after reload, then an inventory against the
base — every vision tensor present and unchanged, every linear-attention target moved. MTP is switched
off in the config because save_pretrained drops those tensors. The base's tokenizer and template files
replace the ones transformers rewrites, and tokenizer_class is set to the one Osaurus accepts.

No upload. The merged bf16 folder is copied off by the launcher; MLX conversion runs on the Mac
(training/export/mlx_convert.sh), because Osaurus serves MLX, not GGUF.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

BASE = "Qwen/Qwen3.5-9B"
BASE_FILES = ["preprocessor_config.json", "video_preprocessor_config.json", "vocab.json", "merges.txt", "chat_template.jinja", "tokenizer.json"]
SMOKE = "In two sentences, say what makes a chart honest."
LINEAR_TARGETS = ("linear_attn.in_proj_qkv", "linear_attn.in_proj_z", "linear_attn.out_proj")


def inventory_problems(report: dict) -> list[str]:
    """What the inventory says is wrong with a merged folder; empty means it passes."""
    found = []
    if report["missing"] or report["extra"]:
        found.append(f"{report['missing']} base tensors missing, {report['extra']} unexpected")
    if not report["vision"]:
        found.append("no vision tensor in the base: the inventory read the wrong folder")
    if report["vision_changed"]:
        found.append(f"{report['vision_changed']} vision tensors changed; the upstream projector no longer matches")
    if report["linear_changed"] != report["linear_targets"]:
        found.append(f"{report['linear_changed']} of {report['linear_targets']} linear-attention targets moved")
    return found


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--adapter", required=True, type=Path)
    p.add_argument("--workdir", required=True, type=Path, help="where the merged folder is written (under /root)")
    p.add_argument("--report", required=True, type=Path)
    args = p.parse_args(argv)

    base = json.loads((args.adapter / "adapter_config.json").read_text()).get("base_model_name_or_path")
    if base != BASE:
        raise SystemExit(f"adapter was trained on {base!r}; this merge and its inventory are measured on {BASE}")

    import torch
    from huggingface_hub import snapshot_download
    from peft import PeftModel
    from safetensors import safe_open
    from transformers import AutoModelForImageTextToText, AutoProcessor

    report: dict = {}

    def gate(model, processor, stage):
        messages = [{"role": "user", "content": [{"type": "text", "text": SMOKE}]}]
        inputs = processor.apply_chat_template(messages, add_generation_prompt=True, tokenize=True, return_tensors="pt", return_dict=True, enable_thinking=False).to(model.device)
        with torch.no_grad():
            out = model.generate(**inputs, max_new_tokens=120, do_sample=False, use_cache=True, eos_token_id=processor.tokenizer.eos_token_id)
        text = processor.decode(out[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
        words = [w for w in text[:400].split() if w.isascii() and len(w) >= 4]
        report[stage] = {"words": len(words), "text": text[:400]}
        print(f"[gate:{stage}] {len(words)} words: {text[:240]!r}", flush=True)
        if len(words) < 8:
            args.report.write_text(json.dumps(report, indent=2))
            raise SystemExit(f"[gate:{stage}] token soup")

    def tensors(folder):
        found = {}
        for shard in sorted(Path(folder).glob("*.safetensors")):
            with safe_open(shard, framework="pt") as f:
                for key in f.keys():
                    found[key] = (shard, key)
        return found

    def load(entry):
        with safe_open(entry[0], framework="pt") as f:
            return f.get_tensor(entry[1])

    out = args.workdir
    processor = AutoProcessor.from_pretrained(BASE)
    model = AutoModelForImageTextToText.from_pretrained(BASE, dtype=torch.bfloat16, device_map="cuda")
    model = PeftModel.from_pretrained(model, str(args.adapter)).merge_and_unload()
    gate(model, processor, "in-memory")
    text_config = model.config.text_config
    if getattr(text_config, "mtp_num_hidden_layers", 0):
        text_config.mtp_num_hidden_layers = 0
    model.save_pretrained(out, safe_serialization=True, max_shard_size="5GB")
    processor.save_pretrained(out)
    # The base ships no generation_config.json; the saved one stops only on <|endoftext|>, not <|im_end|> (Tom).
    Path(out, "generation_config.json").unlink(missing_ok=True)
    base_dir = Path(snapshot_download(BASE, allow_patterns=BASE_FILES))
    for name in BASE_FILES:
        shutil.copy(base_dir / name, out)
    config = Path(out, "tokenizer_config.json")
    config.write_text(json.dumps({**json.loads(config.read_text()), "tokenizer_class": "TokenizersBackend"}, indent=2, ensure_ascii=False))
    del model
    torch.cuda.empty_cache()
    gate(AutoModelForImageTextToText.from_pretrained(out, dtype=torch.bfloat16, device_map="cuda"), AutoProcessor.from_pretrained(out), "fresh-reload")

    base_t, merged = tensors(snapshot_download(BASE, allow_patterns=["*.safetensors", "*.json"])), tensors(out)
    vision = [k for k in base_t if ".visual." in k]
    linear = [k for k in merged if any(t in k for t in LINEAR_TARGETS) and k in base_t]
    report["inventory"] = {
        "base": len(base_t),
        "merged": len(merged),
        "missing": sum(k not in merged and not k.startswith("mtp.") for k in base_t),
        "extra": sum(k not in base_t for k in merged),
        "vision": len(vision),
        "vision_changed": sum(k in merged and not torch.equal(load(base_t[k]), load(merged[k])) for k in vision),
        "linear_targets": len(linear),
        "linear_changed": sum(not torch.equal(load(base_t[k]), load(merged[k])) for k in linear),
        "mtp_dropped": sum(k.startswith("mtp.") for k in base_t),
    }
    problems = inventory_problems(report["inventory"])
    report["problems"] = problems
    args.report.write_text(json.dumps(report, indent=2))
    print("INVENTORY", json.dumps(report["inventory"]), flush=True)
    if problems:
        print("FATAL: " + "; ".join(problems))
        return 1
    print("MERGE OK", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
