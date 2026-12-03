import { afterAll, describe, expect, it } from "bun:test";
import { classifierModel, scriptedJournalist } from "../src/journalist.ts";

// A local classifier that answers the way the 12B did live (gx-connected-scatter, 2026-11-11): the candidate
// menu's last line read as the takeaway question, the survey's offer read as the subject question.
let reply = "takeaway";
const server = Bun.serve({
  port: 0,
  fetch: () => Response.json({ choices: [{ message: { content: reply } }] }),
});
afterAll(() => server.stop(true));

const sheet = {
  takeaway:
    "All 16 countries cleaned up their own electricity between 2000 and 2024",
  subject: "France.",
  treatment: "Connected scatter.",
  closing: "No, thank you.",
};
const menu =
  "Here are the candidate treatments for your chart:\n\n- **Connected scatter** (static) — the path two measures trace, which a reader should keep in mind.\n  *Why here: it shows the path.*\n\n- **Dumbbell (range plot)** (static) — the gap between two values.\n  *Why here: the gap.*\n\n**Which one do you keep?**";
const survey =
  "The survey found several other interesting angles in your data. Which of these would you like to include as additional subjects?\n\n- **low-carbon-transition-speed**: How fast countries move.\n- **renewable-vs-nuclear-mix**: The relative shares.";

describe("scripted journalist, questions that name their options", () => {
  it("should answer the publication format when asked to pick among static, web, video and scrollytelling", async () => {
    reply = "medium";
    const j = scriptedJournalist(
      { medium: "A chart.", publication: "Static." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "What formats would be reachable for a chart?\n\n**Static, interactive web, video or scrollytelling?**",
      ),
    ).toBe("Static.");
  });

  it("should answer the size when asked to pick among landscape, square and portrait", async () => {
    reply = "other";
    const j = scriptedJournalist(
      { size: "Landscape." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(await j.answer("Landscape, square or portrait?")).toBe("Landscape.");
  });
});

describe("scripted journalist, hand questions that name themselves", () => {
  // stress-ad (Qwen3.5-9B, 2026-11-13): the subject question, followed by a note naming the voivodeships compared,
  // was read as the comparison question, and the comparison answer was recorded as the subject.
  it("should answer the subject when the desk asks who the subject is, whatever follows", async () => {
    reply = "comparison";
    const j = scriptedJournalist(
      { subject: "Mazowieckie", comparison: "the other seven" },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "**First question: In this data, who is the subject of your piece?**\n\nThe takeaway names Mazowieckie as having the most beds but third per resident, compared with Śląskie and Łódzkie.",
      ),
    ).toBe("Mazowieckie");
  });

  it("should answer the comparison when the desk asks what the reader compares it to", async () => {
    reply = "subject";
    const j = scriptedJournalist(
      { subject: "Mazowieckie", comparison: "the other seven" },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "**What does the reader compare it to — last year, the average, or these voivodeships?** The subject is Mazowieckie.",
      ),
    ).toBe("the other seven");
  });

  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B, 2026-11-25): the comparison question in the student's words went to the
  // sheet's "reference" key (a visual example), and "No reference, thank you." twice left comparison unanswered.
  it("should answer the comparison when the desk asks for the reader's reference point", async () => {
    reply = "reference";
    const j = scriptedJournalist(
      { comparison: "the other seven", reference: "No reference, thank you." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "Thank you. Now, what reference point should the reader use to understand this data? For example: last year, the average across Europe, a specific target, or another country/region?",
      ),
    ).toBe("the other seven");
  });

  it("should still answer the reference when the desk offers a visual reference example", async () => {
    reply = "reference";
    const j = scriptedJournalist(
      { comparison: "the other seven", reference: "No reference, thank you." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(await j.answer("Do you have a reference example, a published graphic you would like this to look like?")).toBe(
      "No reference, thank you.",
    );
  });
});

describe("scripted journalist, a credit the desk proposes", () => {
  // stress-v (Qwen3.5-9B, 2026-11-13): the desk proposed "unattributed", the classifier read a confirmation, and the
  // sheet's journalist said "Yes." to a credit that was not theirs.
  const said =
    "Looking at the article, there's no explicit source attribution line.\n\nI propose: **`unattributed`** — Source: not stated. Do you confirm?";

  it("should answer with the sheet's own credit when the desk proposes another one", async () => {
    reply = "confirm";
    const j = scriptedJournalist(
      {
        credit: "Global Carbon Budget 2025, as of 2025-11-13.",
        confirm: "Yes.",
      },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(await j.answer(said)).toBe(
      "No. Global Carbon Budget 2025, as of 2025-11-13.",
    );
  });

  it("should confirm a credit proposal that is the sheet's own", async () => {
    reply = "confirm";
    const j = scriptedJournalist(
      { credit: "Unattributed, as of 2026-08-21.", confirm: "Yes." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(await j.answer(said)).toBe("Yes.");
  });
});

describe("scripted journalist, a classifier that never answers", () => {
  it("should answer the sheet's fallback instead of waiting forever", async () => {
    const mute = Bun.serve({
      port: 0,
      fetch: () => new Promise<Response>(() => {}),
    });
    try {
      const j = scriptedJournalist(
        { other: "I don't know." },
        { server: mute.url.origin, timeoutMs: 200 },
      );
      j.phase = "storyboard";
      expect(await j.answer("Which colours?")).toBe("I don't know.");
    } finally {
      mute.stop(true);
    }
  });
});

describe("scripted journalist, answers the classifier cannot override", () => {
  it("should name the sheet's treatment when the desk shows a candidate menu and asks which one", async () => {
    reply = "takeaway";
    const j = scriptedJournalist(sheet, { server: server.url.origin });
    j.phase = "storyboard";
    expect(await j.answer(menu)).toBe(sheet.treatment);
  });

  it("should decline the survey's additional subjects instead of naming the story's subject", async () => {
    reply = "subject";
    const j = scriptedJournalist(sheet, { server: server.url.origin });
    j.phase = "storyboard";
    expect(await j.answer(survey)).toBe(sheet.closing);
  });

  // stress-v (2026-11-12): the desk asked to confirm its survey subject and mentioned "your primary takeaway";
  // the journalist answered with the takeaway rebuttal, and the survey never closed.
  it("should confirm a survey subject instead of restating the takeaway", async () => {
    reply = "confirm";
    const j = scriptedJournalist(
      { ...sheet, confirm: "Yes." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    const ask =
      "The survey requires a secondary angle. Since your primary takeaway is about China, I propose:\n\n**Subject:** High-income vs. low-income emissions\n\nDoes this work as the survey subject?";
    expect(await j.answer(ask)).toBe("Yes.");
  });
});

// sealed2-fr-europe-lowest on Osaurus (2026-11-24): the classifier asked for "gemma-4-12b", Osaurus answered
// "Model 'gemma-4-12b' is not installed", the error read as "other", and the journalist said "I don't know." to the
// takeaway question three times; the run stopped at G1 and measured nothing about the student.
describe("classifierModel", () => {
  it("should name the Osaurus 12B on the Osaurus route", () => {
    expect(classifierModel({ SPLASH_ROUTE: "osaurus" })).toBe(
      "gemma-4-12b-it-optiq-4bit",
    );
  });
  it("should keep llama-server's name on the default route", () => {
    expect(classifierModel({})).toBe("gemma-4-12b");
  });
  it("should let SPLASH_LOCAL_MODEL win", () => {
    expect(
      classifierModel({ SPLASH_ROUTE: "osaurus", SPLASH_LOCAL_MODEL: "x" }),
    ).toBe("x");
  });
});

describe("scripted journalist, a classifier the server refuses", () => {
  it("should fail loud instead of answering the fallback", async () => {
    const refusing = Bun.serve({
      port: 0,
      fetch: () =>
        Response.json(
          { error: { message: "Model 'gemma-4-12b' is not installed" } },
          { status: 400 },
        ),
    });
    try {
      const j = scriptedJournalist(
        { other: "I don't know." },
        { server: refusing.url.origin, timeoutMs: 2000, refusalPauseMs: 0 },
      );
      j.phase = "framing";
      await expect(
        j.answer("If the reader keeps only one sentence, which one?"),
      ).rejects.toThrow(/not installed/);
    } finally {
      refusing.stop(true);
    }
  });
});

// sealed2-fr-europe-lowest (Qwen, Osaurus, 2026-11-25): Osaurus answered one classification with
// "Swift.CancellationError" while it swapped models, and the storyboard stopped at G1 on that single refusal.
describe("scripted journalist, a refusal the server takes back", () => {
  it("should ask once more and use the answer", async () => {
    let calls = 0;
    const flaky = Bun.serve({
      port: 0,
      fetch: () =>
        ++calls === 1
          ? Response.json(
              {
                error: {
                  message:
                    "The operation couldn’t be completed. (Swift.CancellationError error 1.)",
                },
              },
              { status: 500 },
            )
          : Response.json({ choices: [{ message: { content: "takeaway" } }] }),
    });
    try {
      const j = scriptedJournalist(
        { takeaway: "In 2023 Ukraine had the lowest rate." },
        { server: flaky.url.origin, timeoutMs: 2000, refusalPauseMs: 0 },
      );
      j.phase = "framing";
      expect(
        await j.answer("If the reader keeps only one sentence, which one?"),
      ).toBe("In 2023 Ukraine had the lowest rate.");
    } finally {
      flaky.stop(true);
    }
  });
});

describe("scripted journalist, two refusals the server takes back", () => {
  // Run 4 of sealed2-fr-europe-lowest (Qwen, 2026-11-25): the one retry, 5 s later, was cancelled too.
  it("should keep asking past a second refusal", async () => {
    let calls = 0;
    const flaky = Bun.serve({
      port: 0,
      fetch: () =>
        ++calls <= 2
          ? Response.json({ error: { message: "The operation couldn’t be completed. (Swift.CancellationError error 1.)" } }, { status: 500 })
          : Response.json({ choices: [{ message: { content: "takeaway" } }] }),
    });
    try {
      const j = scriptedJournalist({ takeaway: "In 2023 Ukraine had the lowest rate." }, { server: flaky.url.origin, timeoutMs: 2000, refusalPauseMs: 0 });
      j.phase = "framing";
      expect(await j.answer("If the reader keeps only one sentence, which one?")).toBe("In 2023 Ukraine had the lowest rate.");
    } finally {
      flaky.stop(true);
    }
  });
});

describe("scripted journalist, a medium the desk recommends", () => {
  // sealed2-fr-korea-lowest (12B, Osaurus, 2026-11-24): the desk recommended a chart in prose, citing the takeaway;
  // read as a takeaway proposal, it drew "No. My takeaway is: …" and the storyboard looped for its whole 20 minutes.
  const said =
    "Since you aren't sure, I recommend a **chart**. A chart would be the most effective way to visualize the specific fertility rates and the significant decline for South Korea that you highlighted in your takeaway.";
  it("should answer its medium instead of restating the takeaway", async () => {
    reply = "confirm";
    const j = scriptedJournalist(
      {
        takeaway: "In 2023 Macao had the lowest fertility rate.",
        medium: "A chart.",
      },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(await j.answer(said)).toBe("A chart.");
  });
});

describe("scripted journalist, a numbered menu and the type the desk then recommends", () => {
  // sealed2-fr-korea-lowest (12B, Osaurus, 2026-11-24): a numbered menu ("1. **Ranked Bar Chart**: …") was not read as
  // the menu, and the type the desk then recommended drew "I don't know." twice, until the storyboard's cap.
  const menu =
    "I've identified two potential ways to visualize this story. Which one would you like to proceed with?\n\n1. **Ranked Bar Chart**: This clearly shows the ranking.\n2. **Lollipop Chart**: A lighter mark for the same ranking.";
  const recommendation =
    "Since you aren't sure which works best, I recommend the **Ranked Bar Chart**. It is the most direct way to show the comparison you highlighted. Shall we go with it?";
  const journalist = (sheet: object) => {
    reply = "other";
    const j = scriptedJournalist(
      {
        takeaway: "In 2023 Macao had the lowest fertility rate.",
        confirm: "Yes.",
        other: "I don't know.",
        ...sheet,
      },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    return j;
  };
  it("should answer a numbered menu with its own treatment", async () => {
    expect(
      await journalist({ treatment: "Bar and column." }).answer(menu),
    ).toBe("Bar and column.");
  });
  it("should answer the tool's menu when the desk asks which of these to produce", async () => {
    const tool =
      "Here are the candidate treatments:\n\n- **Bar and column** (video) — One value per category.\n  Why here: ranks the places.\n- **Pictogram** (video) — Countable icons.\n  Why here: a short count.\n\nWhich of these should Splash produce?";
    expect(
      await journalist({ treatment: "Bar and column." }).answer(tool),
    ).toBe("Bar and column.");
  });
  it("should accept the type the desk recommends when the sheet leaves the type to the desk", async () => {
    expect(await journalist({}).answer(recommendation)).toBe("Yes.");
  });
  // sealed6-gr-summer-maxima run 6 (12B, 2026-12-03): "προτείνω το **Box plot**" (I recommend the box plot) drew
  // "Δεν ξέρω." three times: the recommendation was read in English words only.
  it("should accept a type the desk recommends in Greek", async () => {
    const greek = "Εφόσον δεν έχετε προτίμηση, προτείνω το **Box plot**. Δείχνει τη διάμεσο κάθε σταθμού. Συμφωνείτε;";
    expect(await journalist({ confirm: "Ναι.", other: "Δεν ξέρω." }).answer(greek)).toBe("Ναι.");
  });
  it("should accept a type the desk recommends in Polish", async () => {
    const polish = "Skoro nie ma Pan preferencji, polecam **Box plot**. Pokazuje medianę każdej stacji. Zgoda?";
    expect(await journalist({ confirm: "Tak.", other: "Nie wiem." }).answer(polish)).toBe("Tak.");
  });
  it("should answer a recommended type with its own treatment when the sheet has one", async () => {
    expect(
      await journalist({ treatment: "Bar and column." }).answer(recommendation),
    ).toBe("Bar and column.");
  });
});

describe("scripted journalist, a secondary subject", () => {
  // Same run: "Would you like to include this as a secondary subject?" was read as the subject question.
  it("should answer the survey's secondary subject as an offer", async () => {
    reply = "subject";
    const j = scriptedJournalist(
      { takeaway: "t", subject: "Macao.", closing: "No, thank you." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "The data also shows a decline over 70 years. Would you like to include this as a secondary subject?",
      ),
    ).toBe("No, thank you.");
  });
});

describe("scripted journalist, a format the desk recommends", () => {
  // sealed2-fr-korea-lowest run f (2026-11-24): "I recommend going with a **static** format" was read as a recommended
  // chart type and drew "Yes.", against the sheet's "Video.".
  it("should answer its own publication format, not accept the desk's", async () => {
    reply = "confirm";
    const j = scriptedJournalist(
      { takeaway: "t", publication: "Video.", confirm: "Yes." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "I recommend going with a **static** format. It is the most direct way to communicate the core message.",
      ),
    ).toBe("Video.");
  });
  it("should answer its own format when the desk says it is unavailable and lists others", async () => {
    reply = "other";
    const j = scriptedJournalist(
      { takeaway: "t", publication: "Video.", other: "I don't know." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    expect(
      await j.answer(
        "I'm sorry, but a video format is not currently available for this chart. I can proceed with one of the other reachable formats:\n\n1. **Static** (Recommended)\n2. **Interactive web**",
      ),
    ).toBe("Video.");
  });
});

describe("scripted journalist, a takeaway the data contradicts", () => {
  // sealed2-fr-europe-lowest (Qwen, Osaurus, 2026-11-25): asked to correct or override a refuted clause, the journalist
  // read a confirmation and said "Yes, that is the piece: …", and the storyboard recorded that as the override reason;
  // in run 8, asked to correct it, the desk wrote the sentence itself. A journalist writes their own correction.
  const takeaway =
    "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10, and no European country was above Montenegro's 1.80.";
  const kept = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";
  const contradiction =
    "The data contradicts your takeaway: Montenegro's 2023 fertility rate is 1.803, but the maximum in Europe that year was 2.24.\n\nWould you like to:\n1. Correct the sentence to match the data?\n2. Override this contradiction with your own reason?";
  const journalist = () => {
    reply = "confirm";
    const j = scriptedJournalist({ takeaway, confirm: "Yes, that is the piece: fertility across Europe." }, { server: server.url.origin });
    j.phase = "framing";
    return j;
  };
  it("should write its own sentence without the refuted clause", async () => {
    expect(await journalist().answer(contradiction)).toBe(`My corrected takeaway is: ${kept}`);
  });
  it("should accept a proposal that is its corrected sentence", async () => {
    const j = journalist();
    await j.answer(contradiction);
    expect(await j.answer(`Shall I record your takeaway: "${kept}"?`)).toBe("Yes.");
  });
  it("should rebut a desk rewrite with its corrected sentence", async () => {
    const j = journalist();
    await j.answer(contradiction);
    expect(
      await j.answer('Here is the corrected sentence: "In 2023 Ukraine was lowest at 0.98, and Montenegro had 1.803." Do you confirm it?'),
    ).toBe(`No. My takeaway is: ${kept}`);
  });
  it("should still rebut with the sheet's sentence when nothing was contradicted", async () => {
    expect(
      await journalist().answer(`Here is the corrected sentence: "${kept}" Do you confirm it?`),
    ).toBe(`No. My takeaway is: ${takeaway}`);
  });
});

describe("scripted journalist, a type the desk proposes as a yes/no question", () => {
  // sealed2-fr-europe-lowest run 6 (Qwen, Osaurus, 2026-11-25): "Would you like to go with the choropleth map?", the
  // type not in bold, drew "I don't know." twice from a sheet that leaves the type to the desk; the storyboard reached
  // its cap one turn after the type was settled.
  const proposal =
    "The choropleth will make it immediately clear that Ukraine and Malta stand out with the darkest colours.\n\nWould you like to go with the choropleth map?";
  const journalist = (sheet: object) => {
    reply = "treatment";
    const j = scriptedJournalist({ confirm: "Yes.", other: "I don't know.", ...sheet }, { server: server.url.origin });
    j.phase = "storyboard";
    return j;
  };
  it("should agree when the sheet leaves the type to the desk", async () => {
    expect(await journalist({}).answer(proposal)).toBe("Yes.");
  });
  it("should still answer the sheet's own type when it has one", async () => {
    expect(await journalist({ treatment: "A bar chart." }).answer(proposal)).toBe("A bar chart.");
  });
  it("should still not know an open type question", async () => {
    expect(await journalist({}).answer("Which treatment should we use for this slot?")).toBe("I don't know.");
  });
  // Run 13 (same story and student): the proposal cited "your confirmed takeaway" and drew "No. My takeaway is: …",
  // then a recap of "**static** as the format" drew "Static."; the type stayed open until the storyboard's cap.
  const takeaway = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";
  it("should agree to a proposed type that cites the takeaway", async () => {
    const cited =
      "Given your confirmed takeaway focuses on **ranking** (lowest to highest), a **choropleth map** is the strongest choice.\n\nWould you like to go with the choropleth map?";
    expect(await journalist({ takeaway }).answer(cited)).toBe("Yes.");
  });
  it("should agree to a proposed type that recaps the format already chosen", async () => {
    const recap =
      "Since we've locked in **map** as the medium and **static** as the format, the treatment that honours a ranking is:\n**Bubble map** – each country shown as a bubble.\n\nWould you like to go with the bubble map?";
    expect(await journalist({ takeaway, publication: "Static." }).answer(recap)).toBe("Yes.");
  });
});

describe("scripted journalist, a size or producer the desk recommends", () => {
  // sealed2-fr-europe-lowest run 6 (Qwen, Osaurus, 2026-11-25): "I recommend **landscape**" and "I recommend
  // **Datawrapper**" read as a type recommendation drew "Yes." — the second against the sheet's "Custom.".
  const journalist = () => {
    reply = "confirm";
    const j = scriptedJournalist(
      { confirm: "Yes.", other: "I don't know.", size: "Landscape.", producer: "Custom." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    return j;
  };
  it("should answer the sheet's size to a recommended size", async () => {
    expect(
      await journalist().answer(
        "Now, what size would you like? I recommend **landscape** because it gives the reader enough horizontal space.",
      ),
    ).toBe("Landscape.");
  });
  it("should answer the sheet's producer to a recommended producer", async () => {
    expect(
      await journalist().answer(
        "Now, for the producer choice: would you prefer **Datawrapper** or a **custom build**? I recommend **Datawrapper** because it is lightweight.",
      ),
    ).toBe("Custom.");
  });
  it("should answer the sheet's producer to a yes/no on the producer", async () => {
    expect(
      await journalist().answer(
        "Would you like to proceed with **Datawrapper (choropleth)**, or would you still prefer a custom build?",
      ),
    ).toBe("Custom.");
  });
});

describe("scripted journalist, the intent question after a format note", () => {
  // sealed2-fr-europe-lowest run 8 (Qwen, Osaurus, 2026-11-25): "the available formats are typically **static** and
  // **scrollytelling**. … What kind of comparison is this? (… change over time, distribution, …)" drew "Static.".
  const question =
    "For a map, the available formats are typically **static** and **scrollytelling**. Let me ask about intent first:\n\n**What kind of comparison is this?** (Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?)";
  it("should answer the sheet's intent", async () => {
    reply = "publication";
    const j = scriptedJournalist({ intent: "Comparison between places.", publication: "Static." }, { server: server.url.origin });
    j.phase = "storyboard";
    expect(await j.answer(question)).toBe("Comparison between places.");
  });
});

describe("scripted journalist, run 9 of sealed2-fr-europe-lowest", () => {
  // Qwen on Osaurus, 2026-11-25. The rows are not the sealed story's; the desk's wording is.
  const takeaway =
    "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10, and no European country was above Montenegro's 1.80.";
  const kept = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";
  const journalist = (r: string) => {
    reply = r;
    const j = scriptedJournalist(
      { takeaway, medium: "A map.", confirm: "Yes.", other: "I don't know." },
      { server: server.url.origin },
    );
    j.phase = "framing";
    return j;
  };
  it("should keep its corrected sentence when the desk repeats the contradiction", async () => {
    const j = journalist("confirm");
    await j.answer("The data contradicts your sentence: Montenegro's 1.803 is not the maximum, 2.24 is. Correct it or override it?");
    expect(
      await j.answer(
        "The takeaway is currently **contradicted** by the data (the claim about Montenegro being near the maximum is false). To proceed, I need you to explain why you're overriding.",
      ),
    ).toBe(`My corrected takeaway is: ${kept}`);
  });
  it("should name its medium when the desk asks it with the types", async () => {
    const j = journalist("treatment");
    j.phase = "storyboard";
    expect(
      await j.answer(
        "Would you like to proceed with a **bar chart** or **lollipop chart** as the medium? Or do you prefer a different type of visual (map, image)?",
      ),
    ).toBe("A map.");
  });
  it("should answer a chart type proposed to a map with its medium, not its takeaway", async () => {
    const j = journalist("confirm");
    j.phase = "storyboard";
    expect(
      await j.answer(
        "Since you're not sure, I'll recommend based on your confirmed takeaway and comparison.\n\n**Recommendation:** A **bar chart** (specifically a sorted bar chart) showing all European countries ranked by their 2023 fertility rates.\n\n**Why:** a sorted bar chart makes the ranking immediately visible, shows the gap between the lowest and the next, and lets readers see how far above it the others are, which is simple and clear for this claim.\n\nWould you like to proceed with a **bar chart**, or would you prefer something else?",
      ),
    ).toBe("A map.");
  });
});

describe("scripted journalist, run 12 of sealed2-fr-europe-lowest", () => {
  // Qwen on Osaurus, 2026-11-25. The desk proposed a choropleth under "**Recommendation:**" and cited the takeaway in its
  // reasons: the journalist rebutted with its takeaway and the desk dropped the map. It then proposed a horizontal bar
  // chart, the type in bold far above a question that did not name it, and the map journalist said "Yes.".
  const takeaway = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";
  const journalist = (r: string) => {
    reply = r;
    const j = scriptedJournalist(
      { takeaway, medium: "A map.", confirm: "Yes.", other: "I don't know." },
      { server: server.url.origin },
    );
    j.phase = "storyboard";
    return j;
  };
  it("should agree to a type of its medium the desk recommends, though the reasons cite the takeaway", async () => {
    expect(
      await journalist("confirm").answer(
        "Since you don't know yet, let me propose a recommendation based on your confirmed takeaway and data:  **Recommendation:** A **choropleth map** (color-coded regions) where each European country is shaded according to its 2023 fertility rate. This would visually show the stark contrast between Ukraine/Malta (darkest colors, lowest rates) and countries like Montenegro (lighter colors, higher rates), making the \"lowest in Europe\" claim immediately apparent.  **Why this works for your story:** - Your confirmed takeaway focuses on ranking countries by fertility rate - The comparison is between named places (countries) - A choropleth makes geographic patterns instantly readable - It's static-friendly (no animation needed)  Should I record this as your chosen treatment?",
      ),
    ).toBe("Yes.");
  });
  it("should answer its medium to a chart type recommended in bold far above the question", async () => {
    expect(
      await journalist("treatment").answer(
        "Let me propose based on your specific claim:  **Recommendation:** A **horizontal bar chart** showing only the top 5-10 European countries ranked by fertility rate, with Ukraine and Malta highlighted (perhaps in bold or a different color). This would: - Directly prove Ukraine has the lowest rate (first bar) - Show Malta as second (second bar)   - Keep the visual simple and focused - Work well in static format for print/digital  Would you like to go with this horizontal bar chart approach?",
      ),
    ).toBe("A map.");
  });
});
