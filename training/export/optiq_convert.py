"""bf16 folder (merged on the pod, or an untuned base) -> MLX for Osaurus, quantised with OptiQ's per-layer map.

    uv run --with mlx-optiq==0.8.4 python training/export/optiq_convert.py BF16_DIR OUT_DIR --map PUBLISHED_OPTIQ_DIR
    uv run --with mlx-optiq==0.8.4 python training/export/optiq_convert.py BF16_DIR OUT_DIR --plain

Tom (REMI §6): the OptiQ build retyped a long dotted key 3/3, plain uniform 4-bit 0/3. OptiQ's own docs say a fine-tune
that keeps its base's architecture reuses the allocation measured on that base, so `--map` reads the per-layer bits of
the published `mlx-community/*-OptiQ-4bit` build of the same base (its `optiq_metadata.json`) instead of re-running the
sensitivity sweep. `--plain` is uniform 4-bit, group 64, through the same backend: the two builds then differ only in
the bit map, which is what the comparison measures.

Both go through OptiQ's `convert_llm_to_mlx` (the language tower) and `attach_sidecars` (the vision tower kept in bf16
in `optiq_vision.safetensors`, registered in the index at the root, where mlx-vlm-based loaders read it). The MTP head
is not kept: merge_qwen.py switches it off, so a merged folder has none, and the untuned base is built the same way.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path
from types import SimpleNamespace


def bit_map(published: Path) -> dict[str, dict]:
    """The per-layer {bits, group_size} of a published OptiQ build, keyed by layer path."""
    meta = json.loads((published / "optiq_metadata.json").read_text())
    layers = next((v for v in meta.values() if isinstance(v, dict) and v and all(isinstance(x, dict) and "bits" in x for x in v.values())), None)
    if not layers:
        raise SystemExit(f"{published}/optiq_metadata.json holds no per-layer bit map")
    return layers


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("source", type=Path, help="bf16 folder in transformers format")
    p.add_argument("out", type=Path)
    how = p.add_mutually_exclusive_group(required=True)
    how.add_argument("--map", type=Path, help="published OptiQ build of the same base, whose optiq_metadata.json gives the bits")
    how.add_argument("--plain", action="store_true", help="uniform 4-bit, group 64")
    args = p.parse_args(argv)
    if args.out.exists():
        raise SystemExit(f"refusing: {args.out} exists")
    if not list(args.source.glob("*.safetensors")):
        raise SystemExit(f"{args.source} holds no safetensors")

    from optiq.backends.mlx_backend import convert_llm_to_mlx
    from optiq.core.optimizer import make_quant_predicate
    from optiq.sidecars import attach_sidecars

    predicate, metadata = None, {"method": "uniform", "bits": 4, "group_size": 64}
    if args.map:
        layers = bit_map(args.map)
        base = json.loads((args.map / "optiq_metadata.json").read_text()).get("base_model")
        configs = [SimpleNamespace(layer_name=k, bits=v["bits"], group_size=v.get("group_size", 64)) for k, v in layers.items()]
        predicate = make_quant_predicate(SimpleNamespace(configs=configs))
        metadata = {"method": "optiq_map_reused", "map_from": str(args.map), "map_base": base, "layers": len(layers)}
    convert_llm_to_mlx(str(args.source), str(args.out), quant_predicate=predicate, metadata=metadata, preserve_mtp=False)
    report = attach_sidecars(str(args.source), args.out, mtp=False)
    if not report.get("vision"):
        raise SystemExit("no vision sidecar was attached: the student must still see its renders")
    # Osaurus accepts the merged folder's tokenizer class (merge_qwen.py sets it); convert may rewrite it.
    if (args.source / "tokenizer_config.json").exists():
        shutil.copy(args.source / "tokenizer_config.json", args.out / "tokenizer_config.json")
    print("OPTIQ_CONVERT", json.dumps({"out": str(args.out), **metadata, "vision": report["vision"]}, default=str), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
