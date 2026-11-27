# TUNE — misses the harness cannot fix

Tom's triage (REMI §3): each miss has one owner. A miss lands here only when its exact state was replayed
and no harness change (refusal text, code-owned paperwork, bound) can fix it. Training waits until this
file holds such misses (plan K9); nothing below is proved untunable yet.

Source: `bun eval/replay-scan.ts --since 2026-10-28` (92 sessions, 58 kept runs, local 12B, route
`llama-server`), 2026-11-07. "Next call succeeds" = the refusal's feedback worked, through any tool.

## Recount 2026-11-27 — no clean training input since 2026-11-24

Every kept run since 2026-11-24 is a `sealed2-*` run (35 on the 12B, 37 on Qwen, Osaurus): seeded craft reruns with
harness fixes landing between cells. They are not training input and not a clean measure: the counts below only say
whether the tripwires moved, not why. Per craft session, against the non-sealed runs of 2026-11-14 to 11-24:

| | 12B before → since | Qwen before → since |
|---|---|---|
| craft sessions | 235 → 37 | 187 → 42 |
| T1 no-op edit + write, per session | 1.10 → 0.30 | 0.26 → 0.38 |
| T9 refused rereads, per session | 0.20 → 0.32 | 1.12 → 0.86 |
| T9 missing paths, per session | 0.03 → 0.08 | 0.57 → 0.36 |
| T3 runs with a hidden-reasoning cut (from 11-15) | 32 of 157 → 10 of 35 | 0 → 0 |
| T3 runs with a "no first record" stop (from 11-15) | 0 of 157 → 2 of 35 | 8 of 140 → 4 of 37 |

**Reading.** T1 fell on the 12B (the 2026-11-15 record_gestures change and the sealed2 fixes); it did not on Qwen. T9 is
still Qwen's miss, a little lower. T3 holds on both: the 12B's hidden-reasoning cuts stay near one run in four to five,
and only one Qwen craft session since 11-24 ended without a `write_file` (sealed2-wp-half-seats: eleven reads, three of
CONTRACT.md and three of beat.example.mjs, then the cap). Nothing here changes the tune targets below; the next clean
count needs the sealed3 pass or new non-sealed runs. Counted by a one-off script over
`~/.splash-harness/kept-runs` (toolResult lines matching each refusal's text; T3 from `report.json`).

## Sealed3 baseline 2026-11-27 (before any tune)

Eight new `stories/sealed3-*`, one run per story per student. Detail: `eval/RESULTS.md` § Sealed3 baseline.

| | 12B | Qwen |
|---|---|---|
| Reached delivery | **5/8** | **7/8** |

None of the three failures is a Tune item: two are one harness deadlock (family read by exact name, S), one is a
ground-claim refusal in `skills/` (T). The one wrong visual delivered (Qwen, time intent → ranked bar) is a harness
hole too. Fix in code first, then re-measure; tuning waits.

## Sealed baseline 2026-11-23/24 (before any tune)

The eight `stories/sealed-*`, one run per story per student, Osaurus route (optiq serve, MLX OptiQ 4-bit), scored only:
nothing below was used to change the harness. Full log per cell: `eval/RESULTS.md` § Sealed baseline.

| | 12B | Qwen |
|---|---|---|
| Reached delivery | **3/8** | **4/8** |
| T1 no-op edit/write refusals | 8 | 8 |
| T9 rereads / missing paths | 24 / 2 | 28 / 26 |
| T3 hidden-reasoning cuts / "no first record" stops | 9 / 0 | 0 / 1 |

5 of 8 stories pass on at least one student; africa-gap, world-fall, least-connected and online-extremes fail on both.

**Owner of each failure (Tom's triage), first cause only:**

| Story | Student | First cause | Owner |
|---|---|---|---|
| africa-gap | 12B | need pick "two measures together" → connected scatter | **Tune (phase 3, need pick)** |
| africa-gap | Qwen | scrolly/line refuses a series whose peak is its first year | harness (never-fail rule broken) |
| map-2024 | 12B | choropleth refusal names `undefined` instead of "value missing", 3x | harness (refusal text) |
| world-fall | 12B | "no date" refusal 12x, never asks the journalist | harness (ask after N identical refusals) |
| world-fall | Qwen | talks without calling record_subject until the cap | harness first, T-loop if it persists |
| least-connected | 12B | video per-type fallback, hidden reasoning cut 3x | T3 |
| least-connected | Qwen | same message 7x; scripted journalist answers "A chart." to the format question | harness (journalist script + repeat stop) |
| online-extremes | 12B | WB aggregate rows kept, then "rows is empty" | harness (pre-split aggregates) |
| online-extremes | Qwen | beat.mjs reads rows as arrays, 15-min cap, then "no first record" | harness, then T3 |

**Reading.** One of nine failures is a Tune row (the need pick), and it is the phase-3 target. T1/T9 are present on
both but end no run on their own. Six have a harness owner first. Those six were seen only on sealed stories (no
non-sealed run or log carries them): fixing them from this evidence would contaminate the holdout, so they wait for
Rémy's ruling — fix and re-score on a fresh holdout, or keep them as known misses.

**Runner bug found and fixed during this baseline (fd1ab75e4).** "provider error 3x: Stream ended without
finish_reason" was optiq serve crashing on an assistant turn sent as `content: null` once an image was in context: the
model never saw its renders on that route. Live A/B: 4 crashes without the fix, 0 with it. The six sealed runs that hit
it all reached delivery anyway, so the pass counts above stand.

## Re-triage 2026-11-20 (realignment 2.2): counts on both students

Source: `eval/replay-scan.ts` and `eval/harvest.ts` over the kept runs since 2026-11-14 (Osaurus, MLX OptiQ 4-bit),
split by arm, sealed stories excluded. Gemma 4 12B: 203 runs, 262 sessions, 187 craft legs. Qwen3.5-9B: 181 runs,
229 sessions, 167 craft legs.

**The outcome is not what tuning would fix.** Gold-gated craft legs: 12B 164 of 187 (88 %), Qwen 148 of 167 (89 %).
Rejections: render 11/7, headline 12/9, repair 5/3 (and 2 thinking for Qwen). The "same failure" restarts (67 on the 12B, 73 on Qwen) do not share a dominant cause: place spellings, a Remotion still, a missing
column, a kit stack trace. Each of those is a harness or kit fix, not a training row. What remains for Tune is
**wasted turns**, not wrong visuals. Phase 4 (the procedure tune, RunPod) is justified only for the one competence below, not for a broad SFT. Phase 3 (the narrow need-pick tune) is
unaffected.

| # | What a tuned model must do differently | 12B | Qwen | Sealed stories that score it |
|---|---|---|---|---|
| T1 | After a refusal, change what the refusal names; after a render that passes, stop. Never re-send an edit or write that changes nothing | 208 no-op `edit_file` in 71 sessions (61 recovered next call) + 36 no-op `write_file` in 21 | 32 in 26 + 17 in 14 | all eight: count no-op edits/writes per craft session |
| T9 (new) | Read each file once, and open only paths the harness listed | 32 re-reads of data.json in 12 sessions | 183 re-reads of unchanged files (up to 77 sessions), 62 reads of paths that do not exist (it guesses `beats/<id>/…` names) | all eight: count "already read" and "does not exist" refusals per session |
| T3 | Write the first `beat.mjs` instead of reasoning silently | 2 hidden-reasoning cuts | 12 "no first record" stops | all eight: count sessions cut before the first write |
| T2 | (closed for Tune) Prose claims a record no tool made | 3 turns in 2 sessions | 2 turns in 1 session | — the harness nudge holds; reopen if a sealed run shows it |
| T6 | (watch) Names a mark the beat does not draw | ~8 refusals, most recovered | 6 refusals | sealed-cm-map-2024, sealed-itu-online-extremes (named places) |

T1 is the 12B's miss; T9 and T3 are Qwen's. Offered to the harness first (Tom's triage), measured by the beat's state when
each refusal fired (last render passed and unchanged since / last render refused / no render yet):

| Refusal | Student | after a passing render | after a refused render | before any render | edited since |
|---|---|---|---|---|---|
| no-op edit or write (T1) | 12B | 58 | 121 | 19 | 46 |
| no-op edit or write (T1) | Qwen | 11 | 27 | 9 | 3 |
| refused reread (T9) | 12B | 0 | 21 | 7 | 8 |
| refused reread (T9) | Qwen | 25 | 95 | 85 | 3 |

**After a passing render, the harness is already enough.** The 12B calls render_beat next 44 times out of 58. Ending the
session there would save one turn per case, so no change.

**What remains is one competence: acting on a refused render.** Both students loop when a render was refused:
- the 12B re-sends the same text;
- Qwen re-reads files instead of editing.

Qwen also re-reads files before its first write, which is T3 again. Both refusals already name the step to take (`fs.ts`
`NOTHING_CHANGED`, `insteadOfReread`), and the harness keeps showing a file that dropped out of context (`stillInContext`).
No further harness rule would add information the refusal does not already give.

**Tune target (phase 4, if Rémy goes):** given a refused render and its named field, the next call is an edit that changes
that field.
- **Rows:** the teacher's repair turns after a refused render, gated (the repair ends in a passing render, and the
  edit touches the named text).
- **Score on the eight sealed stories:** turns from a refused render to the next passing one, and the count of no-op and
  reread refusals per craft session.

## For Tom: the tune list as of 2026-11-15 (after stability steps 1–3)

Measured on Osaurus (MLX OptiQ 4-bit), both students: Gemma 4 12B and Qwen3.5-9B. Step 1–2b: every family renders in
all four formats with exact figures on the 12B, five of six on Qwen (`eval/RESULTS.md`, steps 2 and 2b). Step 3:
delivery completes in all four formats for both students (`eval/RESULTS.md`, step 3). Every miss below was first
offered to the harness; what is left is what code could not take.

| # | Miss | Owner now | Next |
|---|---|---|---|
| T1 | Re-sends an identical call after a refusal or a success (record lists, no-op edits) | **Harness** (2026-11-15) — the residual was an identical record_gestures re-rendering an unchanged still; the tool now answers it from the last render and says nothing changed (`test/gesture-record-repeat.test.ts`). Tune only if repeats persist after a refusal | Gold examples, if still needed: refusal → a different call Live 2026-11-16: not exercised in 5 cells. |
| T2 | Prose claims a record no tool made | **Tune** — re-measured 2026-11-15 on runs since 11-01: 12B 65 claim nudges, half recovered; Qwen 1. Code cannot force the call: Osaurus enforces `tool_choice: "required"` by validation only (HTTP 422 "completed without the required tool call"), not constrained decoding | Gold examples: say it only after the tool returns |
| T3 | A craft turn that stalls before the first `beat.mjs` | **Tune** — re-measured 2026-11-15: 21 of 341 craft sessions cut before a first write, but 18 of 21 had streamed no word and no tool call (17 cut by the hidden-reasoning or silence limits, 1 at the 16 384-token cap); only 2 (stock 12B) were cut mid-`write_file`; 11 recovered and wrote. Pre-seeding `beat.mjs` was weighed and dropped: it would move ~5 sessions in 341 and change the first step every gold row teaches | Gold examples of a direct first `write_file` |
| T4 | Keeps a figure the guard asked it to drop | **Seed fixed** — the cartogram's 44,9 % could not be computed from its data; the takeaway now keeps the 65,1 % (mean of 40 countries' low-carbon shares, recomputed) | **Re-judged 2026-11-15: passes on Qwen** (run `…-1794759116748`, 7 turns, 162 s; Russie 35,9, mean 65,09, Ukraine no-data). Three harness fixes on the way (3ac35ffca, c3c77998f, 3d38112bf). Left for tuning: its pull-back note repeats the mean as a "moyenne par tuile", a tautology on a tile cartogram. A guard on a note repeating the title's figure was weighed and dropped (2026-11-15): a reference line's note states the mean its title cites by design |
| T5 | Superlative without its scope ("11 août : 25,5 °C") | Watch — one occurrence | — |
| T6 | Names a mark the beat does not draw; repeats its own failing `check()`; declares a name twice | Watch — re-measured 2026-11-15: 92 "not a drawn row" refusals in 18 runs, 1 a containment typo; the rest are a different row ("2026 · Africa" for "2016 · Africa", "World" for "Africa"), so no automatic repair is safe. `check()` is now the kit's | — |
| H1 | Place names in English on a French page | **Skill (analyst)** — Rémy, 2026-11-15: translate. Measured: the kits compose and measure label text in ~40 places (13 runners × formats), and every name guard matches marks against data.json, so a kit-side rename weakens those guards. The one owner that keeps them whole is the analyst step that writes `beats/<id>/data.json` (`skills/analyst`): a localized display column there, written down in DATA-NOTES.md | **Done 2026-11-15 (865252336)**: on a non-English story the analyst adds `<name>_<lang>` from the ISO alpha-3 column (Intl region names), noted in DATA-NOTES.md. Measured on Qwen, one cell at a time: cartogram static (« Russie »), beeswarm static (« Arabie saoudite », « Trinité-et-Tobago », « Bahreïn », « Koweït »), area web (« Suisse »); no English name drawn, figures match data.json. Narrowed by 86c693c2e: only an ISO code keys the translation — a name column with no code (the locator's cities) gets none, after the 12B used a `country_fr` column as the label of every city (Kyiv drawn « Ukraine ») |
| H2 | Limits card placed last in a scrolly | **By design, not a model defect** — the scrolly kits close on the limits card (`gesture-cell-scrolly.mjs:2`, `gesture-geo-area-scrolly.mjs:2`, `gesture-cell-run.mjs:420`) and the doctrine sets no place for limits | Closed 2026-11-15 on the recommendation Rémy follows; reopen only if Rémy or Tom want the limits up front |
| T7 | A place name in another language left in the source's spelling (locator: Kyiv, Bucharest in English on a French page) | **Harness** (2026-11-15) — a bare place whose source spelling Natural Earth writes otherwise in the page's language is refused with both values that work, `{ name, label: "Bucarest" }` or the source spelling kept explicitly (`craft/_shared/place-labels.mjs`, table `place-names.json` from `scripts/place-names.ts`, all four gesture locator kits; `test/place-labels.test.ts`). The exonym stays a choice | — Live 2026-11-16: 12B bypassed it with `label: c.name` → now refused (48261b7a2); re-measured, 12B prints Kiev/Bucarest/Rostov-sur-le-Don; Qwen drew no places (not exercised). |
| H3 | Alt text states a figure no other line states (cartogram, thinking on: « 63,5 % en moyenne » beside a 65,1 % title) | **Harness** — done (d3d06f8ef): the alt's figures are held to the same check as the title's | Closed |
| T8 | Types a list of marks by hand where the beat already computed it (12B filter lists; Qwen thinking on: six big emitters typed in place of the six over 20 t) | **Harness** (2026-11-15) — a highlight/filter set beside a reference line, sized like one side of it but not that side, is refused with the side's rows as the fix (`gesture-core.mjs`, `test/gesture-set-threshold.test.ts`). A hand list sized differently still passes | Gold examples only for sets with no reference line Live 2026-11-16: fired on 12B beeswarm (4 hand-typed names refused, computed set taken) and on Qwen beeswarm. |

Harness fixes since the list began are not repeated here: they are in `eval/RESULTS.md` under each step.

## Candidates (watch, not yet owned by Tune)

| Miss | Evidence | Why not Harness yet |
|---|---|---|
| Re-records the same gesture list after a failed web/scrolly render instead of fixing `beat.mjs` | 41 "list already recorded" refusals in 10 sessions, next call succeeds 5 | The refusal stops the loop; the miss is the repair after a failed render. Re-measure on the hardest leg (T4) before owning it. |
| Names a mark the beat does not draw | 24+6 refusals in 13 sessions, next call succeeds 16+4 | The refusal recovers most of the time; whatever is left is the model's reading of the drawn names. |
| Prose claims a record no tool made | 16 turns in 10 sessions on the 12B; on the 26B (G2, gx-small-multiples) 4 turns in a row ended the run at framing | The harness's "nothing was recorded" nudge did not recover it once. Now on both models: a candidate for Tune unless a stricter nudge (name the tool and its arguments) recovers it on replay. |
| A generation that does not end (gantt video, G1; real-gwis static, 2026-11-08) | Gantt: one response ran past 7,632 tokens at 12 t/s until the 15 min run cap. real-gwis: the first write of beat.mjs was aborted after 14 min with no output kept, then the last turn ran ~9 min into the 30 min cap; beat.mjs never written | The output cap is Tom's (a quarter of the window, 16,384); a lower cap would hide the miss, not fix it. Two runs now, both on the first long write. The harness side (the aborted call then wrote "null") is fixed. |
| Repeats its own failing `check()` (connected-scatter scrolly, G1 after fix) | The same self-written invariant ("total sum of shares dropped by −516.2, but the title says 11.8") refused 5× in a row | The refusal is the model's own code naming itself; the harness has nothing to fill. Watch on the 26B (T3). |
| Declares a name twice in `beat.mjs` (parallel coordinates static, G1a) | `export const entities = entities;` after 18 writes, load refusal names the line, never repaired | One occurrence. |
| Writes place names in English on a French page | Step 2/2b (2026-11-14/15): Qwen beeswarm "Saudi Arabia", "Trinidad and Tobago", control "Bahrain + 5"; Qwen area web end label "Switzerland"; 12B locator "Kyiv", "Bucharest". The same Qwen wrote its own ISO→French table on the cartogram, so it can | A code-owned ISO-3 → language name table (Helper) would remove it without training; try that first. |
| Places the scrolly's limits card last | Step 2b: 12B area scrolly, 12B calendar scrolly | No guard orders cards by role yet; a harness rule could, if the doctrine fixes the limits card's place. |
| Keeps a figure the guard asked it to drop | Step 2b: Qwen cartogram video, 4 crafts restated "44,9" after the refusal offered the title without it; the 12B dropped it on the same story | The refusal already gives a title that works; the seed's figure is also uncomputable (no area column), so fix the seed before judging. |
| Re-sends an identical call after a refusal | Step 2: 12B re-sent a successful `record_gestures` 16× (dot-strip static); step 2b: 6 no-op edits in a row (12B cartogram video) | The repeat refusal stops the loop; extends the first row of this table. |
| States a superlative without its scope | Step 2b: Qwen calendar video "11 août : 25,5 °C" alone reads as the year's warmest day; it is August's (the year's is 30 July, 26,4) | One occurrence; the figure is true, the wording is the miss. |

Also for "a generation that does not end": step 2b, 12B marimekko video, one empty 16,384-token generation took 849 s of the craft (legit craft turns reach 11,118 tokens).
