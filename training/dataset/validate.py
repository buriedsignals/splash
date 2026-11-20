"""Refuse training rows that would teach the wrong thing or never reach the model.

A row is refused when it holds an empty assistant turn (LEARNINGS: never train on one), an image
file that does not exist, a story held out for evaluation, more tokens than the sequence cap, or a tool
schema the current harness no longer serves (Tom, REMI §8: rows match the served tools). The served set
is `served-tools.json`, dumped by `harness-pi/eval/served-tools.ts`; enum values are left out of the
comparison because a gesture kit fills them per story.
Tokens are estimated at 3 characters each until the smoke run (U12) measures the real tokenizer;
the estimate errs long, so a row it passes fits.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HELDOUT = json.loads((Path(__file__).resolve().parents[1] / "heldout.json").read_text())
# The sealed set (plan 0.4) is held out the same way: no row may come from it.
SEALED = json.loads((Path(__file__).resolve().parents[1] / "sealed.json").read_text())["stories"]
CHARS_PER_TOKEN = 3
SERVED = Path(__file__).resolve().parents[1] / "served-tools.json"


def _canon(v):
    if isinstance(v, dict):
        return {k: _canon(x) for k, x in sorted(v.items()) if k != "enum"}
    if isinstance(v, list):
        return [_canon(x) for x in v]
    return v


def tool_key(name: str, description: str, parameters: dict) -> str:
    return json.dumps(_canon({"name": name, "description": description, "parameters": parameters}), ensure_ascii=False, sort_keys=True)


def served_keys(definitions: list[dict]) -> set[str]:
    return {tool_key(t["name"], t.get("description", ""), t.get("parameters", {})) for t in definitions}


def estimated_tokens(row: dict) -> int:
    return len(json.dumps(row["messages"], ensure_ascii=False)) // CHARS_PER_TOKEN + len(json.dumps(row.get("tools", []))) // CHARS_PER_TOKEN


def problems(row: dict, seq_cap: int, served: set[str] | None = None) -> list[str]:
    found = []
    for t in row.get("tools", []) if served is not None else []:
        f = t["function"]
        if tool_key(f["name"], f.get("description", ""), f.get("parameters", {})) not in served:
            found.append(f"tool {f['name']}: schema not served by the current harness")
    if row.get("meta", {}).get("story") in HELDOUT:
        found.append(f"held-out story {row['meta']['story']}")
    if row.get("meta", {}).get("story") in SEALED:
        found.append(f"sealed story {row['meta']['story']}")
    for i, m in enumerate(row["messages"]):
        if m["role"] == "assistant" and not (m.get("content") or "").strip() and not m.get("tool_calls"):
            found.append(f"message {i}: empty assistant turn")
        if isinstance(m.get("content"), list):
            for part in m["content"]:
                if part.get("type") == "image" and not Path(part["image"]).exists():
                    found.append(f"message {i}: image {part['image']} does not exist")
    tokens = estimated_tokens(row)
    if tokens > seq_cap:
        found.append(f"about {tokens} tokens, over the cap of {seq_cap}")
    return found


if __name__ == "__main__":
    # usage: validate.py <rows.jsonl> <seq-cap>
    rows, cap = Path(sys.argv[1]), int(sys.argv[2])
    if not SERVED.exists():
        sys.exit(f"{SERVED} is missing: run `bun eval/served-tools.ts > ../training/served-tools.json` in harness-pi/")
    served = served_keys(json.loads(SERVED.read_text()))
    bad = 0
    for n, line in enumerate(rows.read_text().splitlines(), 1):
        for p in problems(json.loads(line), cap, served):
            bad += 1
            print(f"row {n}: {p}")
    sys.exit(1 if bad else 0)
