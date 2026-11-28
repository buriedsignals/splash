// Every session stop ends in a next action the member can take (realignment plan 1.3, Tom REMI §4 "every cap ends
// with a next action"). The run report used to carry only the phase's resume line, so a storyboard that stopped on a
// cap or a server failure read the same as one that never started. The label is the one converse returns.

/** What the member can do about a session that stopped with `stop`; `openGap` is the first thing still missing. */
export function nextAction(stop: string, openGap?: string): string {
  const gap = openGap ? ` What is still missing: ${openGap}` : "";
  // "ended": a one-turn session (the editor) answered and stopped, as it should.
  if (stop === "done" || stop === "delivered" || stop === "ended") return "";
  if (stop.startsWith("provider error"))
    return `The model server failed (${stop.replace(/^provider error \d+x: /, "")}). Check that the server is running and serves the model, then run the story again: it resumes where it stopped.`;
  if (/^no (first|new) record/.test(stop))
    return `The model talked without recording anything. Answer its open question in one sentence of your own words, then run the story again.${gap}`;
  if (/tool calls refused in a row|^same failure/.test(stop))
    return `The model kept repeating a call the tools refused. Read the last refusal in the transcript: it names the field and a value that works. Give that value when the run asks, then run the story again.${gap}`;
  if (stop.includes("did not end the turn"))
    return "The model server stopped answering: it ignored the abort and no longer serves even a short request. Restart the server (for Osaurus, quit and reopen it), then run the story again: it resumes where it stopped.";
  if (stop.startsWith("token cap"))
    return `The model kept writing prose past the server's token cap without calling a tool. Run the story again; if it stops here again, run it with the other student model.${gap}`;
  if (stop.startsWith("hidden reasoning cut"))
    return "The model went silent several turns in a row. Run the story again with thinking off, or with the other student model.";
  if (stop.startsWith("turn ended mute"))
    return `The model kept calling tools and then ending its turn with nothing said to you. Run the story again; if it stops here again, run it with the other student model.${gap}`;
  if (/min cap$|^round cap$|^tool-call cap$/.test(stop))
    return `The session ran out of its ${stop}. Nothing is lost: run the story again and it resumes from the saved story directory.${gap}`;
  if (stop.startsWith("error:"))
    return `The harness itself failed (${stop.slice(7)}). Keep the transcript and report it; the story directory is unchanged since the last record.`;
  return `The session stopped (${stop}). Run the story again: it resumes from the saved story directory.${gap}`;
}
