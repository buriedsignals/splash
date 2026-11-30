---
title: Quality and adaptability audit — closing defect classes, not cases
date: 2026-11-30
branch: feat-pi-harness
status: draft — awaiting Rémy (one decision, see end)
---

# Goal

Sealed5 scored 8/8 "faithful" on both students. A visual review of the 16 delivered renders
scored them 71/112 (12B) and 62/112 (Qwen), with blockers on 6 of 8 stories. The gap shows
three things. The scoring measures the headline, not the picture. Fixes close cases, not
classes. And the renders are not adapted to the story: the same fonts, colours and Europe
assumptions show up everywhere.

The aim is that every render is true in every number it prints, is framed on its subject, is
written in its story's language, and is composed from its story. The process should get
there without loops or caps, on both students, and the plan proves it with a measure that
cannot be fooled by a true headline.

# Evidence (three audits, 2026-11-30)

**Visual audit.** It looked at the 16 final renders (`kept-runs/sealed5-*`), extracted the
frames and scored them on the doctrine rubric. The main findings were checked by eye.

| Story | Blocker |
|---|---|
| Nevada (both students) | The missing Oct 2025 is drawn as a drop to 0. |
| Nevada 12B | The callout gives "California 4.7"; that is Nevada's value. |
| Indonesia 12B | The callout reads "Indonesia: 6%". The data says 90. |
| Indonesia (both) | The accent is on World, not on the subject. |
| Oceania (both) | Drawn on the whole world; the final card paints every country. |
| LatAm Qwen | The subtitle gives Haiti 3%, the tile 6%; the tile grid is 60% empty and in the wrong places. |
| br-states | Labels collide (Alagoas over Piauí) and the map zooms out to the Atlantic. |
| US states, Asia | Small named subjects (DC, Laos, Timor) are not marked. |

Across all 16 renders:
- Fonts, colour and furniture are the same on every story.
- No pass checks for collisions or clipping after text goes in.
- The values the model writes into annotations are the weakest link.
- Titles copy the takeaway word for word, running up to 4 lines.

**Defect history (S2→S5, 266 fix commits).** Seven classes keep coming back:

| Class | Times it recurred | Fixes so far | Why it is still open |
|---|---|---|---|
| Storyboard record loops | 4 batches, 9 commits | One trigger at a time | There is no generic rule. |
| Geography assumes Europe | About 37 fixes | Kit by kit | There is no single camera. |
| Refusals with no working value | — | 31 fixes worded by hand | Only 47% of refusals give a value that works, and no test requires one. |
| Language leaks | 11 commits | Field by field | — |
| Wrong figure attributed to a row | — | One case | — |
| Grounding refutes true claims | — | Regex, case by case | — |
| Frame guard measures the wrong font | — | — | The fix is in `shared/`. |

Where the time goes:
- Storyboard is 32–57% of wall time.
- The 20-min storyboard cap was hit 27 times and the 15-min craft cap 29 times, in 41 logs.
- Qwen averages 24 tool errors per run.

The `faithful` field checks the headline and the credit only. Stories with a wrong series
or a wrong alt were counted faithful.

**Coverage and adaptability.**

| Area | Finding | Where |
|---|---|---|
| Format | Every sealed story is landscape. | — |
| Palette | Every story takes the house palette. | — |
| Types | About 6 of 40 chart types appear. | — |
| Direction | Typefaces are never passed in, and nothing in the story enters the composition sort. | `driver.ts:381-400` |
| Direction, measured | All 400 DIRECTION.md files are identical: creme, serif, white. | — |
| Europe bounds | The default `--bounds -25,34,42,68` is in 15 `bake.mjs` files. | `bake.mjs` |
| Europe cameras | Europe camera constants sit in about 12 per-type kits. | — |
| Number locale | Hardcoded `fr-FR` in 7 kits and `en-US` in 2 gesture families. | 350 locale literals under `craft/` |
| Default strings | French defaults (for example "Les N autres pays", "Lecture :") ship to English stories. | — |
| Language tables | They stop at en/fr/de/es/it/pt/nl. | — |

# Principles (Tom's recipe and Rémy's rules)

1. **Measure before fixing.** Phase 0 changes the score so that every defect above turns it red.
2. **Close the class, not the case.** Each unit replaces per-case code with one rule. Its test
   enumerates every site of the rule, not only the case that was seen.
3. **Code over model.** The student chooses (which row, which mark, which words). The code
   writes every number and every place.
4. **Test first, on a non-sealed repro.** Each test must turn red when the fix is reverted
   (mutation check). Tests run on true claims too.
5. **Compose, don't select.** Fonts, colours and framing come from the story; only the
   newsroom profile is fixed.
6. **Segment and watch.** One seeded cell first, read the log at the first gate, one render at
   a time.

# Phases

Phases run in order: each one makes the next one measurable. A phase is done when its tests
pass, each mutation check turns them red, and its seeded mini-run (one story per student, at
the same HEAD) shows the class gone.

## P0 — A score that sees the picture (process)

| Unit | What | Done when |
|---|---|---|
| P0.1 | **Render-truth checker.** It reads every number in the delivered labels, callouts, subtitle and alt. Each must match a data row *for the place it is attached to*. | It flags Indonesia 6%, Nevada CA 4.7 and Haiti 3% on the kept runs, and passes the faithful ones. |
| P0.2 | **Visual checks**, done in code, on the final frame and on the web DOM. They cover: label↔label collision, text clipped by the frame, accent not on the subject, a missing value drawn as a value, a named subject left unmarked, and a camera that does not fit the scope (share of empty frame). | Each check flags the matching sealed5 blocker and passes a clean render. |
| P0.3 | **`faithful` = headline ∧ render-truth ∧ no visual blocker.** Re-score sealed4/5 under the new rule and write a RESULTS.md section. The old score stays alongside for comparison. | Sealed5 re-scored, with the honest number published. |
| P0.4 | **Metrics on every run:** refusal class (A, B or C), cap hits, tool errors and seconds per phase, recorded in the results jsonl. | They appear in `eval/results/*.jsonl`. |

## P1 — Close the recurring classes (harness and kits)

| Unit | Class | Rule |
|---|---|---|
| P1.1 | Wrong figures | **Bound annotations.** The student writes `{mark: row, words}`; the kit prints the value from the row. A number the student types in an annotation, callout or subtitle is refused, and the refusal names the bound field. |
| P1.2 | Gaps drawn as 0 | A missing value in time families breaks the line, with a note ("no data"). The guard refuses a 0 where the source cell is empty. |
| P1.3 | Collision and clip | One shared layout pass runs after all text is placed. It nudges labels, then drops a label to a leader line, then reports what is left. It measures in the font actually used, which needs the `shared/chart-beat/render-still.mjs` fix (**needs authorisation**). |
| P1.4 | Accent | The accent goes on the subject of the takeaway, resolved in code from the grounded claim. Comparators are grey. |
| P1.5 | Refusals | A **refusal contract test** lists every `throw` and REFUSED site under `craft/` and `src/`. Each must name the field and either give a value that works or name the next step. Raw JS errors (stack overflow, `reduce` of empty) are wrapped with their line and cause. Goal: class A ≥ 90%, class C = 0. |
| P1.6 | Storyboard loops | **One generic rule:** after 2 identical refusals on the same slot, the harness puts the question to the journalist itself and records the answer. The existing per-trigger patches become tests of this rule. |
| P1.7 | Titles | A title is not the takeaway copied word for word, with a length cap of about 2 lines at the format's width. The student shortens the title and keeps the takeaway in the subtitle. |

## P2 — Geography without Europe (kits)

| Unit | What |
|---|---|
| P2.1 | **One camera.** `geo-frame.mjs cameraOnCountries`, which handles subdivisions too, becomes the only way to frame a map. Remove the 15 `bake.mjs` default bounds and the about-12 per-type kit windows. A test reads every kit and fails on any lat/lon constant outside `geo-frame.mjs`. |
| P2.2 | Region framing on scrolly and web maps. Fit the scope with margins scaled to the frame, so wide screens show more map and not empty sea. |
| P2.3 | **Small-subject marker.** A named row whose drawn area is below N px gets a locator dot and a label (DC, Laos, Timor, Pacific islands). |
| P2.4 | The per-type hex fallback stops being Europe-only. Build its grid from the story's countries, or refuse with a value that works. |
| P2.5 | A test matrix per family × region (Europe, Africa, Asia, Oceania, LatAm, US and BR states) on non-sealed fixture data. |

## P3 — Language and locale (kits)

| Unit | What |
|---|---|
| P3.1 | Number and date formatting come only from `storyLanguage`. A test fails on any `fr-FR` or `en-US` literal under `craft/`. |
| P3.2 | Reader-facing default strings are moved to a table keyed by language. A test fails if a French default string appears in an English render (and the reverse). |
| P3.3 | Country and month names come from `Intl.DisplayNames` / `Intl.DateTimeFormat` instead of tables that stop at 7 languages. Smoke tests in pl and el. Arabic stays out of scope: no font with Arabic glyphs is in the ladders. |

## P4 — Compose, don't select (harness and design base)

| Unit | What |
|---|---|
| P4.1 | `craftPhase` passes the newsroom typefaces and text-per-register into `composeRunDirection`. This is a harness change. |
| P4.2 | The story enters the composition: its subject, register and tone become sort inputs, and a subject convention (energy, water, heat, parties) is proposed before the house colours. This touches `shared/design-base/compose.mjs` (**needs authorisation**). A test checks that two different stories get different directions while the newsroom profile stays fixed. |
| P4.3 | Furniture (eyebrow, footer, ramp) follows the composed direction, not the kit's constants. |

## P5 — Coverage (eval)

| Unit | What |
|---|---|
| P5.1 | **Sealed6, 8 new stories**: portrait and square; a subject-convention palette; the Middle East and Canada; one Polish and one Greek story; untested types (treemap, waterfall, box plot, flow map). |
| P5.2 | Run it on both students at the same HEAD, segmented, under the P0 score. |

**Success criteria for sealed6:**
- 8/8 faithful under the new definition on both students.
- 0 visual blockers.
- Refusal class A ≥ 90%.
- Cap hits halved compared with sealed5.
- At least 3 distinct directions across the 8 stories.

# Order and cost

P0 → P1 → P2 → P3 → P4 → P5. Phases P1 to P4 use no model until their mini-run. Each mini-run
covers 2 stories × 2 students, about 3 h of local runs, with no paid calls. Sealed6 is about
16 runs.

# Decision for Rémy

P1.3 (the frame guard measures the right font) needs a change in `shared/`, and so does P4.2
(the story enters the composition). Without them, the clipping class and the template
sameness stay open. **May these two units touch `shared/` and `skills/`?** If not, both stay
as workarounds in `harness-pi/craft/_shared`, and this document says so.
