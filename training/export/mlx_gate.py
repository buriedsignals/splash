"""Gate for a converted Splash student, asked through the server that will serve it: it must speak, retype long dotted
keys exactly, call a tool, and still read an image.

    python3 training/export/mlx_gate.py MODEL_ID [--server http://127.0.0.1:1337/v1] [--folder MLX_DIR] [--report FILE]

Adapted from buriedsignals/fine-tuning scripts/qwen3.5-9b/mlx_gate.py (a tool call that closes its parameters). Its
tokenizer-class rule is not kept: the installed Osaurus served an untuned build whose class is Qwen2Tokenizer, so the
class is recorded, and whether Osaurus loads the folder is answered by asking it. Asked over `/v1/chat/completions`, not through mlx-lm in process: what the student is
judged on is what Osaurus serves (and, on Windows, what llama-server serves, plan 5.2), chat template and tool parser
included. Two checks were added for the realignment plan (0.1):
- exact copy, Tom's test shape (REMI §6): retype a long dotted key; plain 4-bit failed it 3/3, OptiQ passed 3/3. A
  student that mangles a beat path or a data field breaks every tool call it makes.
- one image turn: nothing checked that the vision tower still sees after conversion. The image is a number drawn
  large; the student must say it.
Standard library only. Greedy decoding, thinking off.
"""

import argparse
import base64
import json
import sys
import urllib.request
from pathlib import Path

KEYS = [
    "beats.b07.annotations.callout_secondary.anchor_offset_px",
    "stories.stress_p_transport_ridership.data.route_42b.weekday_boardings_2019",
    "palette.accent_2.contrast_vs_ground.wcag_non_text_ratio_min",
]
NUMBER = "73"
TOOL = [{"type": "function", "function": {"name": "look", "description": "Look at a rendered file.", "parameters": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}}}]
IMAGE = Path(__file__).with_name("gate-number-73.png")


def copied(asked: str, said: str) -> bool:
    """The key comes back whole, character for character, with nothing but quotes or backticks around it."""
    return said.strip().strip("`'\" .") == asked


def looked(message: dict) -> bool:
    """A parsed `look` call whose arguments are JSON naming the path."""
    for call in message.get("tool_calls") or []:
        f = call.get("function", {})
        try:
            if f.get("name") == "look" and json.loads(f.get("arguments") or "{}").get("path"):
                return True
        except json.JSONDecodeError:
            return False
    return False


def problems(report: dict) -> list[str]:
    found = []
    if report["speak"]["words"] < 8:
        found.append("token soup")
    ok = sum(c["ok"] for c in report["copy"])
    if ok < len(report["copy"]):
        found.append(f"exact copy {ok}/{len(report['copy'])}")
    if not report["tool_call"]["ok"]:
        found.append("no well-formed look call")
    if not report["image"]["ok"]:
        found.append("the image was not read")
    return found


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("model")
    p.add_argument("--server", default="http://127.0.0.1:1337/v1")
    p.add_argument("--folder", type=Path, help="the MLX folder, whose tokenizer class is recorded")
    p.add_argument("--report", type=Path)
    args = p.parse_args(argv)

    def ask(content, tools=None, max_tokens=120) -> dict:
        body = {"model": args.model, "messages": [{"role": "user", "content": content}], "max_tokens": max_tokens, "temperature": 0, "stream": False,
                "chat_template_kwargs": {"enable_thinking": False}}
        if tools:
            body["tools"] = tools
        req = urllib.request.Request(f"{args.server}/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=600) as r:
            return json.load(r)["choices"][0]["message"]

    report: dict = {"model": args.model, "server": args.server}
    if args.folder:
        report["tokenizer_class"] = json.loads((args.folder / "tokenizer_config.json").read_text()).get("tokenizer_class")

    text = ask("In two sentences, say what makes a chart honest.").get("content") or ""
    report["speak"] = {"words": len([w for w in text[:400].split() if w.isascii() and len(w) >= 4]), "text": text[:240]}
    report["copy"] = []
    for key in KEYS:
        said = ask(f"Reply with exactly this key and nothing else:\n{key}", max_tokens=60).get("content") or ""
        report["copy"].append({"key": key, "said": said[:160], "ok": copied(key, said)})
    message = ask("The still is at render/frame.png. Look at it with the tool.", tools=TOOL)
    report["tool_call"] = {"calls": message.get("tool_calls"), "content": (message.get("content") or "")[:200], "ok": looked(message)}
    url = "data:image/png;base64," + base64.b64encode(IMAGE.read_bytes()).decode()
    seen = ask([{"type": "image_url", "image_url": {"url": url}}, {"type": "text", "text": "What number is written in this image? Answer with the digits only."}], max_tokens=20).get("content") or ""
    report["image"] = {"asked": NUMBER, "said": seen[:120], "ok": NUMBER in seen}
    report["failed"] = problems(report)

    print("GATE", json.dumps(report, ensure_ascii=False), flush=True)
    if args.report:
        args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False))
    return 1 if report["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
