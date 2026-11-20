"""The mask supervises what the model wrote, never what its tools returned."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "dataset"))
from mask import supervised_spans, token_labels, with_final_end  # noqa: E402

RENDERED = with_final_end((Path(__file__).parent / "fixtures" / "gemma4-rendered.txt").read_text())


def supervised(text):
    return "".join(text[a:b] for a, b in supervised_spans(text))


class MaskTest(unittest.TestCase):
    def test_should_supervise_the_tool_call_and_the_text_after_its_response(self):
        self.assertIn('<|tool_call>call:look{path:<|"|>a.png<|"|>}<tool_call|>It is right. DONE<turn|>', supervised(RENDERED))

    def test_should_never_supervise_a_tool_response(self):
        self.assertNotIn("TOOL OUTPUT", supervised(RENDERED))

    def test_should_never_supervise_the_system_or_the_user(self):
        out = supervised(RENDERED)
        self.assertFalse(any(s in out for s in ("SYS", "Render it.", "Again.", "declaration:look")))

    def test_should_skip_the_template_empty_thought_channel_and_close_the_last_turn(self):
        self.assertTrue(supervised(RENDERED).endswith("<turn|>DONE again<turn|>"))
        self.assertNotIn("<|channel>thought", supervised(RENDERED))

    def test_should_label_only_tokens_wholly_inside_a_span(self):
        text = "<|turn>user\nhi<turn|>\n<|turn>model\nok<turn|>"
        start = text.index("ok")
        offsets = [(0, start), (start, start + 2), (start + 2, len(text))]
        self.assertEqual(token_labels(offsets, supervised_spans(text)), [False, True, True])


# Rendered by the Qwen3.5-9B chat template Osaurus serves (chat_template.jinja of mlx-community/Qwen3.5-9B-OptiQ-4bit,
# enable_thinking false): a tool's response comes back in a user turn, and each assistant turn after the last real
# user message opens with the template's empty <think> block, which the model does not write.
QWEN = with_final_end((Path(__file__).parent / "fixtures" / "qwen35-rendered.txt").read_text(), "qwen")


def qwen_supervised(text):
    return "".join(text[a:b] for a, b in supervised_spans(text, "qwen"))


class QwenMaskTest(unittest.TestCase):
    def test_should_supervise_the_tool_call_through_the_turn_end(self):
        self.assertIn("<tool_call>\n<function=look>\n<parameter=path>\na.png\n</parameter>\n</function>\n</tool_call><|im_end|>", qwen_supervised(QWEN))

    def test_should_never_supervise_a_tool_response(self):
        self.assertNotIn("<tool_response>", qwen_supervised(QWEN))

    def test_should_never_supervise_the_system_or_the_user(self):
        out = qwen_supervised(QWEN)
        self.assertFalse(any(s in out for s in ("SYS", "Render it.", "Make it blue.", "<tools>")))

    def test_should_skip_the_template_empty_think_block(self):
        self.assertNotIn("<think>", qwen_supervised(QWEN))

    def test_should_supervise_the_text_before_a_call(self):
        self.assertIn("It reads well.\n\n<tool_call>", qwen_supervised(QWEN))

    def test_should_end_on_the_last_turn_close(self):
        self.assertTrue(qwen_supervised(QWEN).endswith("Done.<|im_end|>"))

    def test_should_refuse_a_row_with_reasoning_the_harvest_should_have_excluded(self):
        text = "<|im_start|>user\nhi<|im_end|>\n<|im_start|>assistant\n<think>\nhmm\n</think>\n\nok<|im_end|>"
        with self.assertRaises(ValueError):
            supervised_spans(text, "qwen")


if __name__ == "__main__":
    unittest.main()
