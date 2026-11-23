// The render the harness runs itself after two idle edits, and whether it passed. A refusal comes back as a result
// with isError, not as a throw: counting every non-throw as a pass recorded gx-cartogram (12B, 2026-11-23) as repaired
// while its render refused a pull-back.
export async function idleRender(execute: () => Promise<{ isError?: boolean; content: { text: string }[] }>): Promise<{ passed: boolean; text: string }> {
  try {
    const out = await execute();
    const text = out.content[0]?.text ?? "";
    return { passed: !out.isError, text };
  } catch (e) {
    return { passed: false, text: String((e as Error).message) };
  }
}
