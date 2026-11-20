"""The trainer's per-family choices, checked without the training stack."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "train"))
import train  # noqa: E402


class FamilyTest(unittest.TestCase):
    def test_should_default_each_family_to_its_own_base(self):
        self.assertEqual(train.parse_cli(["--family", "qwen", "--rows", "r", "--image-dir", "i", "--out", "o", "--smoke"]).model, "Qwen/Qwen3.5-9B")

    def test_should_keep_gemma_as_the_default_family(self):
        self.assertEqual(train.parse_cli(["--rows", "r", "--image-dir", "i", "--out", "o", "--smoke"]).model, "unsloth/gemma-4-12b-it")

    def test_should_train_qwen_in_16_bit_not_4_bit(self):
        self.assertEqual(train.FAMILIES["qwen"].load, {"load_in_4bit": False, "load_in_16bit": True})

    def test_should_adapt_qwen_linear_attention_projections(self):
        self.assertTrue({"in_proj_qkv", "in_proj_z", "out_proj"} <= set(train.FAMILIES["qwen"].targets))

    def test_should_refuse_a_qwen_render_without_its_turn_markers(self):
        with self.assertRaises(RuntimeError):
            train.check_markers("<|turn>model\nok<turn|>", "qwen")


class ToolKeysTest(unittest.TestCase):
    TOOLS = [{"type": "function", "function": {"name": "look", "parameters": {"type": "object", "properties": {"path": {"type": "string"}}}, "description": "d"}}]

    def test_should_sort_tool_keys_the_way_osaurus_serves_them(self):
        self.assertEqual(list(train.served_tools(self.TOOLS, "sorted")[0]["function"]), ["description", "name", "parameters"])

    def test_should_leave_tools_untouched_in_plain_mode(self):
        self.assertEqual(list(train.served_tools(self.TOOLS, "plain")[0]["function"]), ["name", "parameters", "description"])


class FrozenVisionTest(unittest.TestCase):
    def test_should_name_an_adapted_vision_module(self):
        names = ["model.language_model.layers.0.self_attn.q_proj.lora_A.default", "model.visual.blocks.0.attn.qkv.lora_A.default"]
        self.assertEqual(train.adapted_vision(names), ["model.visual.blocks.0.attn.qkv.lora_A.default"])

    def test_should_pass_language_only_adapters(self):
        self.assertEqual(train.adapted_vision(["model.language_model.layers.3.linear_attn.in_proj_qkv.lora_B.default"]), [])


class QwenInventoryTest(unittest.TestCase):
    OK = {"missing": 0, "extra": 0, "vision": 333, "vision_changed": 0, "linear_targets": 72, "linear_changed": 72}

    def setUp(self):
        import merge_qwen
        self.problems = merge_qwen.inventory_problems

    def test_should_pass_a_merge_that_kept_vision_and_moved_every_target(self):
        self.assertEqual(self.problems(self.OK), [])

    def test_should_refuse_a_merge_that_changed_the_vision_tower(self):
        self.assertTrue(self.problems({**self.OK, "vision_changed": 1}))

    def test_should_refuse_a_merge_where_a_linear_attention_target_did_not_move(self):
        self.assertTrue(self.problems({**self.OK, "linear_changed": 71}))


if __name__ == "__main__":
    unittest.main()
