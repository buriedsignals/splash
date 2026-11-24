import { describe, expect, it } from "bun:test";
import { fixedResources, nullFreeAssistantContent } from "../src/pi.ts";

// optiq serve's vision frontend iterates every message's content; an assistant turn that only
// calls tools is sent as content: null and crashes the request ("Stream ended without finish_reason").
const payload = () => ({
  model: "m",
  messages: [
    { role: "user", content: [{ type: "text", text: "look" }, { type: "image_url", image_url: { url: "data:," } }] },
    { role: "assistant", content: null, tool_calls: [{ id: "1", type: "function", function: { name: "f", arguments: "{}" } }] },
    { role: "tool", tool_call_id: "1", content: "ok" },
  ],
});

describe("assistant content sent to the local server", () => {
  it("should send an empty string when an assistant turn has no text", () => {
    expect(nullFreeAssistantContent(payload()).messages[1].content).toBe("");
  });

  it("should leave an assistant turn with text unchanged", () => {
    const p = payload();
    p.messages[1].content = "hi" as never;
    expect(nullFreeAssistantContent(p).messages[1].content).toBe("hi");
  });

  it("should apply the fix through the session's before_provider_request hook", async () => {
    const [ext] = fixedResources("sys").getExtensions().extensions;
    const [handler] = ext!.handlers.get("before_provider_request")!;
    const out = (await handler!({ type: "before_provider_request", payload: payload() }, {} as never)) as ReturnType<typeof payload>;
    expect(out.messages[1].content).toBe("");
  });
});
