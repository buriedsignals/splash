"""validate.problems refuses what must never be trained on."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "dataset"))
from validate import problems, served_keys  # noqa: E402


def row(story="stress-p-transport-ridership", messages=None):
    return {"meta": {"story": story}, "tools": [], "messages": messages or [{"role": "system", "content": "s"}, {"role": "assistant", "content": "ok"}]}


class ValidateTest(unittest.TestCase):
    def test_should_pass_a_clean_row(self):
        self.assertEqual(problems(row(), 32768), [])

    def test_should_refuse_a_held_out_story(self):
        self.assertIn("held-out story r8-chart-static-german-road-deaths-by-mode", problems(row("r8-chart-static-german-road-deaths-by-mode"), 32768))

    def test_should_refuse_an_empty_assistant_turn(self):
        self.assertEqual(problems(row(messages=[{"role": "assistant", "content": "  "}]), 32768), ["message 0: empty assistant turn"])

    def test_should_keep_an_assistant_turn_that_only_calls_a_tool(self):
        calls = [{"id": "c", "type": "function", "function": {"name": "look", "arguments": "{}"}}]
        self.assertEqual(problems(row(messages=[{"role": "assistant", "content": "", "tool_calls": calls}]), 32768), [])

    def test_should_refuse_an_image_that_does_not_exist(self):
        msg = {"role": "user", "content": [{"type": "image", "image": "/nowhere/x.png"}]}
        self.assertEqual(problems(row(messages=[msg]), 32768), ["message 0: image /nowhere/x.png does not exist"])

    def test_should_refuse_a_row_over_the_cap(self):
        self.assertTrue(problems(row(messages=[{"role": "assistant", "content": "x" * 400}]), 100)[0].endswith("over the cap of 100"))


if __name__ == "__main__":
    unittest.main()


class ServedToolsTest(unittest.TestCase):
    """A row is trained only under tool schemas the current harness serves (REMI §8)."""

    SERVED = [{"name": "edit_file", "description": "Edit.", "parameters": {"type": "object", "properties": {"old_text": {"type": "string"}, "content": {"type": "string"}}}}]

    def with_tool(self, parameters):
        r = row()
        r["tools"] = [{"type": "function", "function": {"name": "edit_file", "description": "Edit.", "parameters": parameters}}]
        return r

    def test_should_pass_a_row_whose_tools_are_served(self):
        self.assertEqual(problems(self.with_tool(self.SERVED[0]["parameters"]), 32768, served_keys(self.SERVED)), [])

    def test_should_refuse_a_row_built_under_a_tool_schema_no_longer_served(self):
        stale = {"type": "object", "properties": {"old_text": {"type": "string"}}, "required": ["old_text"]}
        self.assertEqual(problems(self.with_tool(stale), 32768, served_keys(self.SERVED)), ["tool edit_file: schema not served by the current harness"])

    def test_should_ignore_enum_values_a_kit_fills_in(self):
        served = [{"name": "edit_file", "description": "Edit.", "parameters": {"type": "object", "properties": {"do": {"type": "string", "enum": ["a"]}}}}]
        r = self.with_tool({"type": "object", "properties": {"do": {"type": "string", "enum": ["b", "c"]}}})
        self.assertEqual(problems(r, 32768, served_keys(served)), [])


class SealedTest(unittest.TestCase):
    """The sealed set (plan 0.4): no training row from it, and its files stay as they were sealed."""

    ROOT = Path(__file__).resolve().parents[2]
    SEAL = __import__("json").loads((Path(__file__).resolve().parents[1] / "sealed.json").read_text())

    def test_should_refuse_a_row_from_a_sealed_story(self):
        row = {"meta": {"story": self.SEAL["stories"][0]}, "tools": [], "messages": [{"role": "system", "content": "x"}, {"role": "assistant", "content": "DONE"}]}
        self.assertIn(f"sealed story {self.SEAL['stories'][0]}", problems(row, 65536))

    def test_should_find_every_sealed_file_unchanged(self):
        import hashlib
        changed = [p for p, h in self.SEAL["sha256"].items() if hashlib.sha256((self.ROOT / p).read_bytes()).hexdigest() != h]
        self.assertEqual(changed, [])
