/**
 * When a craft session is over though the model has not said so. A render that passed every check, then a look at
 * it, then a call that changes nothing (another look, a read, a listing): the beat is done. The model keeps the turn
 * right after its look to fix what it saw; once it spends that turn on anything but an edit or a render, the harness
 * ends the craft. sealed2-fr-france-italie (Qwen3.5-9B on Osaurus, 2026-11-26): a passing render at 5.5 min, a look,
 * "the render looks good", then every other card opened and the passing beat re-edited until the 15-minute cap.
 */
export function craftSettle() {
  let passing = false;
  let looked = false;
  return (tool: string, isError: boolean, text = ""): string | undefined => {
    if (tool === "render_beat") {
      passing = !isError;
      looked = false;
      return;
    }
    // A write that changed nothing leaves the passing render as it was: it is idle, not an edit.
    const idle = !isError && /nothing changed/.test(text);
    if ((tool === "write_file" || tool === "edit_file" || tool === "record_gestures") && !idle) {
      if (!isError) passing = looked = false;
      return;
    }
    if (!passing) return;
    if (!looked) {
      if (tool === "look" && !isError) looked = true;
      return;
    }
    return "rendered, looked at, and nothing changed since";
  };
}
