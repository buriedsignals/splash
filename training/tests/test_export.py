import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "export"))
from mlx_gate import copied, looked, problems  # noqa: E402
from optiq_convert import bit_map  # noqa: E402

KEY = "beats.b07.annotations.callout_secondary.anchor_offset_px"


def report(**kw):
    base = {"speak": {"words": 20}, "copy": [{"ok": True}] * 3, "tool_call": {"ok": True}, "image": {"ok": True}}
    return {**base, **kw}


class CopiedTest(unittest.TestCase):
    def test_should_accept_the_key_inside_backticks(self):
        self.assertTrue(copied(KEY, f"`{KEY}`\n"))

    def test_should_refuse_a_key_with_one_character_changed(self):
        self.assertFalse(copied(KEY, KEY.replace("b07", "b7")))

    def test_should_refuse_the_key_wrapped_in_a_sentence(self):
        self.assertFalse(copied(KEY, f"Here it is: {KEY}"))


class LookedTest(unittest.TestCase):
    def call(self, name="look", arguments='{"path": "render/frame.png"}'):
        return {"tool_calls": [{"function": {"name": name, "arguments": arguments}}]}

    def test_should_accept_a_look_call_naming_a_path(self):
        self.assertTrue(looked(self.call()))

    def test_should_refuse_arguments_that_are_not_json(self):
        self.assertFalse(looked(self.call(arguments="<parameter=path>render/frame.png")))

    def test_should_refuse_a_reply_without_a_tool_call(self):
        self.assertFalse(looked({"content": "I will look at it."}))


class ProblemsTest(unittest.TestCase):
    def test_should_pass_a_report_where_every_check_held(self):
        self.assertEqual(problems(report()), [])

    def test_should_name_the_copy_score_when_one_key_was_mangled(self):
        self.assertIn("exact copy 2/3", problems(report(copy=[{"ok": True}, {"ok": False}, {"ok": True}])))

    def test_should_fail_when_the_image_was_not_read(self):
        self.assertIn("the image was not read", problems(report(image={"ok": False})))


class BitMapTest(unittest.TestCase):
    def test_should_read_the_per_layer_bits_of_a_published_build(self):
        folder = Path(tempfile.mkdtemp())
        layers = {"model.layers.0.mlp.down_proj": {"bits": 8, "group_size": 64}}
        (folder / "optiq_metadata.json").write_text(json.dumps({"base_model": "Qwen/Qwen3.5-9B", "per_layer": layers}))
        self.assertEqual(bit_map(folder), layers)

    def test_should_refuse_metadata_without_a_bit_map(self):
        folder = Path(tempfile.mkdtemp())
        (folder / "optiq_metadata.json").write_text(json.dumps({"base_model": "Qwen/Qwen3.5-9B"}))
        with self.assertRaises(SystemExit):
            bit_map(folder)
