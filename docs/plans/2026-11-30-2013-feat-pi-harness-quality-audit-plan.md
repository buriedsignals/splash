---
title: Render Quality and Adaptability - Plan
type: feat
date: 2026-11-30
branch: feat-pi-harness
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Render Quality and Adaptability - Plan

**Target repo:** splash, worktree `feat-pi-harness`. Paths below are relative to `harness-pi/` unless they start with `shared/`, `skills/` or `stories/`.

---

## Goal Capsule

- **Objective:** every render a student delivers prints only numbers that are true for the place they sit beside. It is framed on its subject, written in its story's language, and composed from its story. The harness gets there without storyboard loops, and with cap hits at most half the sealed5 count, on both students (Gemma 4 12B and Qwen3.5-9B through Osaurus), and the eval score turns red on every defect the 2026-11-30 audit found.
- **Means:** first change the score so it reads the delivered picture (KTD1, KTD2). Then close each recurring defect class with one rule in code, tested first with a mutation check (KTD3–KTD10). Then measure on a new sealed set (KTD11).
- **Authority:** Rémy decides. Tom's method governs process (code before model; every refusal names a value that works or the next step; triage Tune/Harness/Helper; look at every render). Tom's claims stay unverified inputs. Where this plan and the code disagree on present behaviour, the code and its tests win.
- **Execution profile:** one model run or render at a time. No paid calls. Osaurus runs and training never overlap. Each phase ends with a seeded mini-run: one story per student, at the same HEAD.
- **Stop conditions:**
  - Stop and report if a phase's mini-run shows the class it closed still present after two fix attempts.
  - Stop before any edit under `shared/` or `skills/` other than `skills/storyboard/scripts/ground-claim.mjs`, `shared/chart-beat/render-still.mjs` (U8) and `shared/design-base/compose.mjs` (U23), which Rémy authorised on 2026-11-30 (KTD9).
  - Stop if a change would modify a sealed story, a sealed sheet or the Osaurus config.
- **Who finishes:** the implementing agent lands U1–U26 on `feat-pi-harness`. Rémy reviews after P0 and after P5. Pushing happens only on his request.

---

## Product Contract

### Summary

The plan has six phases. P0 makes the score read the delivered render. P1 closes the seven recurring defect classes in code. P2 removes the Europe assumption from every map path. P3 takes number and text formatting from the story's language. P4 lets the story shape the visual direction. P5 measures all of it on a sealed set of eight new stories.

### Problem Frame

Sealed5 scored 8/8 faithful on both students. A visual review of the same 16 renders scored them 71/112 (12B) and 62/112 (Qwen), with blockers on 6 of 8 stories. The audit found three things:

- `faithful` checks only that the first beat draws the headline and the credit (`eval/score.ts` `fidelity`).
- 266 fix commits closed cases, not classes. Storyboard loops, Europe geography, refusals, language leaks and wrong figures kept coming back.
- Every render shares one font pair, one ground and one set of Europe framing constants. All 400 DIRECTION.md files are identical.

The evidence is in the Appendix.

### Requirements

**Score**
- R1. A run is faithful only when its headline and credit are drawn, every number in its delivered strings matches the data for the place it is attached to, and no visual blocker is present.
- R2. The old headline-only result is kept beside the new one, so results stay comparable across dates.
- R3. Every run records its refusal class mix (A, B, C), cap hits, tool errors and seconds per phase.

**Truth in the picture**
- R4. A student never types a number into an annotation, callout, subtitle or label. It names the row and the words, and the kit prints the value.
- R5. A value missing from the source is drawn as a gap with a "no data" note, never as 0.
- R6. No text overlaps other text or is clipped by the frame in the delivered render.
- R7. The accent sits on the takeaway's subject, and comparators are neutral.
- R8. A title stays within two lines at its format's width, and the takeaway is still drawn on the beat.

**Process**
- R9. Every refusal names the field at fault and either a value that works or the next step. A raw JavaScript error never reaches the student untranslated.
- R10. Two refusals of the same class on the same storyboard slot make the harness put the question to the journalist itself.

**Geography**
- R11. Every map is framed by the countries or subdivisions it draws, for any region in the world.
- R12. A named subject too small to see gets a marker and a label.
- R13. A wide web or scrolly frame shows more of the map, not empty sea.

**Language**
- R14. Numbers, dates, country names and month names follow the story's language.
- R15. No reader-facing default string in one language ships in a story written in another.

**Composition**
- R16. The newsroom's typefaces reach the run direction.
- R17. Two different stories from the same newsroom get different directions, while the newsroom profile stays fixed.
- R18. Furniture (eyebrow, footer, legend ramp) follows the composed direction.

**Coverage**
- R19. A new sealed set covers what sealed1–5 never covered: portrait and square formats, a subject-convention palette, the Middle East and Canada, Polish and Greek, and treemap, waterfall, box plot and flow map.

### Success Criteria

These are measured on sealed6, run once on both students at the same HEAD:

- 8/8 faithful under R1 on both students.
- 0 visual blockers in the score, and 0 blockers found by a look at all 16 sealed6 renders against the same blocker list. U26 lists every blocker the look found that the score missed.
- At least 90% of refusals in class A, and none in class C.
- Storyboard and craft cap hits at most half the sealed5 count per run.
- At least three distinct directions across the eight stories.

### Scope Boundaries

- Arabic and right-to-left scripts. No font in the typeface ladders has Arabic glyphs (`shared/design-base/resolve-families.mjs`), so this needs a design decision first.
- Training or tuning. This plan is harness and kit work only. The tuning decision stays with Rémy.
- Windows support and the Tom hand-off. Both come after this plan.
- Rewriting the ~6100 `throw` sites one by one. R9 is enforced through one translator and a contract test (KTD5), not a sweep.

**Considered and not built**
- A label-vs-mark overlap check. `render-still.mjs` reads text only, and mark geometry is per kit. Text-vs-text and text-vs-frame (R6) cover every blocker the audit saw. It becomes worth building if sealed6 shows a label over a mark.
- Video-frame OCR for render-truth. The video's strings come from the same beat source as its stills, and U1 reads that source. It becomes worth building if a video path draws text the beat strings do not carry.

### Deferred to Follow-Up Work

- Cleaning up the stale `craft/README.md`.
- A Middle East and Russia NUTS-like subdivision layer. P2 frames any admin1 level that `craft/_shared/admin1.mjs` knows. It adds no new subdivision data.

### Open Questions

- **Resolved 2026-11-30:** Rémy authorised U8 to edit `shared/chart-beat/render-still.mjs` and U23 to edit `shared/design-base/compose.mjs`. Both take their authorised path; the fallbacks are kept only as the route if a `shared/` change breaks the carried-copies or root suites.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **The score reads delivered artifacts harness-side, after the run and before cleanup.** `eval/run-eval.ts` copies `export/` to `~/.splash-harness/kept-runs/<tag>/` before `rmSync`. The new checks run on the run root before that removal and get the same inputs again from the kept directory when re-scoring. `fidelity()` today reads only the first beat's newest render. It is extended to every beat. The old value is kept as `faithfulHeadline` (R2).
- KTD2. **Render-truth extends `src/figure-attribution.ts` rather than adding guards kit by kit.** That module already reads every beat string through `src/beat-strings.mjs` and `gestures.json`. Its gap is coverage: it checks only figures within 40 characters after a place name. The extension checks every figure against the beat's `data.json` and the row it is bound to. One module covers all four formats.
- KTD3. **Bound annotations live in the gesture schema.** A gesture's reader-facing text can carry `{value}` / `{row}` placeholders. The kit fills them from the marked row (`craft/_shared/gesture-core.mjs`). `namedReading` already fixes a figure beside a row name to that row's value. U6 turns the rest of that path into a refusal that names the placeholder to use.
- KTD4. **The gap guard compares against `data.json`, not against the drawn points.** The student's `Number(r[col])` turns null into 0 before `readPoints` (`craft/_shared/gesture-family-time.mjs`) sees it. Nevada's missing month is an absent row, not a null cell. The worked examples that teach `Number(r[...])` are swept to null-safe reads in the same unit, or the model keeps copying the defect.
- KTD5. **Refusals are enforced by one translator plus a contract test, not by a sweep.** `errorText` in `craft/_shared/guards.mjs` already translates errors at about 190 call sites. It gains mappings for the raw errors the logs show (stack overflow, `reduce` of an empty array, property of undefined), each naming the line and the next step. A contract test enumerates every `GestureRefusal` and `REFUSED` string under `craft/_shared/` and `src/`. Each must carry a `fixHint` or a value that works. The class mix is measured on real logs by U5.
- KTD6. **The storyboard rule is per slot.** `src/conversation.ts` keys its loop detection on identical call plus output, so a slot loop with varying text evades it. A per-slot counter in `src/tools/storyboard.ts` tracks refusals by class. On the second same-class refusal for a slot, the tool returns a refusal carrying a stable `ask the journalist "<question>"` and a slot-rule marker; `src/conversation.ts` routes a marked question to `harnessAsk` the first time it sees it (`harnessAsk` is a closure inside the loop, not callable from the tool). The per-trigger patches (50affc536, fbe842740, a34ed0f72) become regression tests of this one rule.
- KTD7. **One camera.** `craft/_shared/geo-frame.mjs` becomes the only place that turns codes into a camera. It learns subdivision codes through `craft/_shared/admin1.mjs`. The data-derived pattern of `frameFor` in `craft/_shared/gesture-geo-area-shapes.mjs` is the model: a Europe frame only when every drawn feature is in Europe, otherwise a regional frame. The Europe window survives as one exported constant in `geo-frame.mjs`. A lint test fails on any lat/lon window constant anywhere else under `craft/`.
- KTD8. **Locale is one helper, reachable from the examples.** `craft/_shared/locale.mjs` exposes number, date, country-name and month-name formatters keyed by `storyLanguage` (`craft/_shared/web.mjs`), built on `Intl.NumberFormat`, `Intl.DateTimeFormat` and `Intl.DisplayNames`. The 329 `fr-FR` literals sit mostly in worked examples that the student copies, so the examples import the helper too.
- KTD9. **Changes to `shared/` are gated; U8 and U23 are authorised (2026-11-30), and each keeps a harness-side fallback as the route if its `shared/` change breaks the root suites.** U8's fallback keeps the kit-side font measurement from b930bd47d, and U2's overlap pass in the score catches what slips through. U23's fallback composes harness-side. `src/driver.ts` builds a story-specific candidate list (subject convention first, then house) and passes it as `filed` to `composeRunDirection`, which already accepts filed directions. No `shared/` edit is needed.
- KTD10. **The accent follows the grounded subject.** `implicitAccent` in `craft/_shared/gesture-core.mjs`, and the time-family accent line in `gesture-family-time.mjs`, take the subject from `SUBJECTS.md` / the grounded claim before any gesture order. There is one central function. Its ~10 call sites pass the subject through and need no logic change.
- KTD11. **Sealed6 is authored blind to the defect list.** Rémy picks or approves the eight story topics against R19. The data comes from public primary sources. Nobody runs the set before the P5 measurement, so it stays sealed.

### High-Level Technical Design

How a delivered run is scored after P0. The flow carries the order of the checks and which inputs each one reads:

```mermaid
flowchart TB
  R[Run root: stories/slug] --> E[eval/run-eval.ts evaluate]
  E --> H[fidelity: headline + credit, every beat]
  E --> T[render-truth: figure-attribution over beat strings + data.json]
  E --> V[visual checks: final SVG / web DOM]
  E --> M[metrics: refusal class, caps, tool errors, phase seconds]
  H --> F{faithful = H and T and no V blocker}
  T --> F
  V --> F
  F --> J[eval/results/date-arm.jsonl: faithful, faithfulHeadline, defects, metrics]
  E --> K[kept-runs copy, then rmSync]
  K -.re-score.-> T
  K -.re-score.-> V
```

How a camera is chosen after P2, replacing about 30 per-kit Europe windows:

```mermaid
flowchart TB
  C[codes drawn: alpha-3 or admin1] --> S{all features in Europe set and inside Europe window?}
  S -->|yes| EU[Europe window, exported once from geo-frame.mjs]
  S -->|no| RG[padded union of main parts, clamped]
  RG --> W{span > 160 lon or > 110 lat?}
  W -->|yes| WD[world frame]
  W -->|no| RF[regional frame, margins scaled to frame aspect]
  EU --> SM[small-subject pass: area below threshold gets marker + label]
  RF --> SM
  WD --> SM
```

### Sequencing

The phases run in order, because each one makes the next measurable. Within a phase, units can land in any order once their dependencies exist. A phase is done when its tests pass, each mutation check turns its test red, and its seeded mini-run (one story per student, same HEAD) shows the class gone under the P0 score.

---

## Implementation Units

| U-ID | Title | Key files | Depends on |
|---|---|---|---|
| U1 | Render-truth checker | `src/figure-attribution.ts`, `eval/score.ts` | — |
| U2 | Frame checks on the delivered render | `eval/visual-checks.ts` (new) | — |
| U3 | Semantic visual checks | `eval/visual-checks.ts` | U2 |
| U4 | New `faithful`, re-score sealed4/5 | `eval/score.ts`, `eval/run-eval.ts`, `eval/RESULTS.md` | U1, U3 |
| U5 | Per-run metrics | `eval/score.ts`, `eval/refusal-class.ts` (new) | — |
| U6 | Bound annotations | `craft/_shared/gesture-core.mjs` | U1 |
| U7 | Gaps are not zeros | `craft/_shared/gesture-time-run.mjs`, `craft/**/beat.example.mjs` | — |
| U8 | Collision and clip pass (gated) | `craft/_shared/label-layout.mjs` (new), `shared/chart-beat/render-still.mjs` | U2 |
| U9 | Accent on the subject | `craft/_shared/gesture-core.mjs`, `gesture-family-time.mjs` | — |
| U10 | Refusal translator and contract | `craft/_shared/guards.mjs`, `src/tools/run.ts` | U5 |
| U11 | Storyboard per-slot rule | `src/tools/storyboard.ts`, `src/conversation.ts` | — |
| U12 | Title length rule | `craft/_shared/guards.mjs` | — |
| U13 | One camera with subdivisions | `craft/_shared/geo-frame.mjs`, `admin1.mjs` | — |
| U14 | Remove Europe constants | ~30 kit files, `src/craft-kit.ts` | U13 |
| U15 | Wide-frame framing on web and scrolly | `craft/_shared/geo-frame.mjs`, web/scrolly map kits | U13 |
| U16 | Small-subject marker | `craft/_shared/small-subject.mjs` (new) | U13 |
| U17 | Hex fallback outside Europe | `craft/{static,web}/hex-grid*/render-beat.mjs`, `src/craft-kit.ts` | U13 |
| U18 | Family × region test matrix | `test/geo-region-matrix.test.ts` (new) | U14, U16, U17 |
| U19 | Locale helper and sweep | `craft/_shared/locale.mjs` (new), kits, examples | — |
| U20 | Default strings by language | `craft/_shared/reader-strings.mjs` (new) | U19 |
| U21 | Country and month names from Intl | `craft/_shared/countries.mjs`, `gesture-family-time.mjs` | U19 |
| U22 | Typefaces reach the direction | `src/driver.ts`, `src/tools/palette.ts` | — |
| U23 | The story enters the composition (gated) | `src/driver.ts` or `shared/design-base/compose.mjs` | U22 |
| U24 | Furniture follows the direction | per-type static/web kits | U22 |
| U25 | Author sealed6 | `stories/sealed6-*/`, `eval/sheets/` | Rémy's topic approval |
| U26 | Run sealed6 and report | `eval/RESULTS.md` | U1–U24, U25 |

### P0 — A score that sees the picture

### U1. Render-truth checker

- **Goal:** flag every number in a beat's delivered strings that does not match the data for the place it sits beside, or that matches no data value at all.
- **Requirements:** R1.
- **Dependencies:** none.
- **Files:** `src/figure-attribution.ts`, `src/beat-strings.mjs`, `eval/score.ts`, `test/figure-attribution.test.ts`, `test/render-truth.test.ts` (new).
- **Approach:**
  1. Extend `misattributedFigure` beyond the 40-character window. Bind each figure to (place, time): the place the string names, and the time of the gesture mark or point the string is attached to, else a year named in the same string. Check it against that one reading. Use the place's full set of values only when no time can be derived. A figure in a string that names no row is checked for presence among the beat's drawn values; a derived figure (difference, share, rank) is accepted only when the string names the rows or the operation it derives from. Matching against every pairwise difference would let invented figures pass (about 1,225 differences on a 50-row beat).
  2. Add an `inventedFigure` result for figures that match nothing at the stated scale. Honour the same scale rules as `figuresIn` in `craft/_shared/gesture-core.mjs`.
  3. Export a `renderTruth(beatDir)` function that returns the list of defects with string, figure, expected value and row. `eval/score.ts` consumes it per beat (KTD1, KTD2).
- **Execution note:** write the three audit repros as failing tests first, with fixture `data.json` and `beat.mjs`/`gestures.json` built in `mkdtemp`. Use no sealed files.
- **Patterns to follow:** `attributionRefusal` and its fixtures in `test/figure-attribution-hook.test.ts`.
- **Test scenarios:**
  - A callout "Indonesia: 6%", where the Indonesia row holds 90, is flagged as misattributed with expected 90.
  - A callout "California 4.7", where 4.7 is Nevada's value, is flagged on California.
  - A subtitle giving Haiti 3% beside a tile that holds 6% is flagged.
  - A true subtitle "Haiti 6%, the region's lowest" passes.
  - A figure that is a derived difference ("+2.1 points" between two named rows) passes.
  - Time series: Indonesia holds 6 in 2000 and 90 in 2024; a callout attached to the 2024 point saying "Indonesia: 6%" is flagged with expected 90.
  - On a 50-row fixture, an invented figure that happens to equal some unnamed pairwise difference is still flagged as invented.
  - A figure in a string that names no row, and matches no value at any scale, is flagged as invented.
  - A year ("2025") and an ordinal ("3rd") are not treated as data figures.
- **Verification:** the new tests pass. Reverting the extension turns the three repro tests red. Run on the kept sealed5 runs, the checker flags Indonesia 12B, Nevada 12B and LatAm Qwen, and nothing on the runs the visual audit found clean.

### U2. Frame checks on the delivered render

- **Goal:** detect text-on-text collision, text clipped by the frame, and a camera that leaves most of the frame empty, on the final render of every beat.
- **Requirements:** R1, R6, R13.
- **Dependencies:** none.
- **Files:** `eval/visual-checks.ts` (new), `test/visual-checks.test.ts` (new).
- **Approach:**
  1. Static and video: read the beat's newest SVG still. Measure text boxes with the font family each `<text>` declares, using the same resvg font files the render used (the measurement `shared/chart-beat/render-still.mjs` gets wrong, per the memory note on b930bd47d). Flag overlaps above 50% of the smaller box (the same threshold as `assertNoOverlappingText`) and any box outside the frame.
  2. Web: load the delivered HTML in the pinned Chrome at two widths (desktop first, per Rémy's rule) and read the boxes from the DOM.
  2b. Scrolly: load the delivered HTML in the pinned Chrome and read the text boxes at each card state.
  2c. A beat with no render at all is recorded as a `no render` defect, never a pass.
  3. Empty frame: for map beats, the share of frame pixels that are neither land nor mark, measured on the still. Flag above a threshold set from the sealed5 renders the audit judged good.
- **Patterns to follow:** `svgFacts` in `src/tools/review.ts`; the browser launch used by `web.mjs` verifiers.
- **Test scenarios:**
  - A fixture SVG with "Alagoas" drawn over "Piauí" is flagged as a collision naming both strings.
  - A fixture SVG whose title runs past the right edge is flagged as clipped.
  - A text run in a wide serif face that fits under the default font but overflows in its own face is flagged. This is the font-family case.
  - A clean fixture SVG produces no defect.
  - A map still where 70% of the frame is empty sea is flagged, and a fitted regional map is not.
  - Rotated or transformed text runs are measured in their transformed box, not skipped.
- **Verification:** the tests pass. Removing the font-family lookup turns the font-family test red. On the kept sealed5 runs, the checks flag br-states (collision and zoom-out, read from its scrolly cards), the web maps the audit found mostly empty (US states, LatAm), and Oceania drawn on the whole world. The kept br-states 12B run with no render is flagged `no render`. Kept sealed5 map runs hold web or scrolly HTML and PNGs, not SVG, except Asia; the verification relies on the DOM paths for them.

### U3. Semantic visual checks

- **Goal:** detect an accent off the subject, a missing value drawn as a value, and a named subject that is not visible.
- **Requirements:** R1, R5, R7, R12.
- **Dependencies:** U2.
- **Files:** `eval/visual-checks.ts`, `test/visual-checks.test.ts`.
- **Approach:**
  1. Accent: read the accent colour from the run direction and the subject from `SUBJECTS.md`. Find which marks carry the accent in the SVG still, or in the web and scrolly DOM (by fill or stroke attribute) and which row each mark belongs to (from the kit's `data-row` attributes where present, else the nearest label). Flag when the subject is not among them.
  2. Gap: for time beats, list the (series, time) pairs absent or null in `data.json`. Flag a drawn point or line vertex at any of them.
  3. Unmarked subject: for map beats, flag a named subject whose drawn area is below the U16 threshold and that has no marker element, reading the SVG still or the web and scrolly DOM, whichever the beat delivered.
- **Execution note:** confirm which kits emit `data-row` before relying on it. Where they do not, add the attribute in the kit as part of this unit rather than guessing from geometry.
- **Test scenarios:**
  - An Indonesia-like fixture with the accent fill on the World line is flagged as accent-off-subject.
  - The same fixture with the accent on Indonesia passes.
  - A Nevada-like fixture with October 2025 absent from `data.json` and a vertex drawn at that month is flagged.
  - A fixture with a null cell drawn as a break in the line passes.
  - A US-states fixture where DC is a subject with no marker is flagged, and one with a marker passes.
- **Verification:** the tests pass. Each check turns red when its comparison is inverted. On kept sealed5, the checks flag Indonesia (both), Nevada (both), US states and Asia.

### U4. New `faithful` and re-score of sealed4/5

- **Goal:** make `faithful` mean R1 and publish the honest sealed4/5 numbers.
- **Requirements:** R1, R2.
- **Dependencies:** U1, U3.
- **Files:** `eval/score.ts`, `eval/run-eval.ts`, `eval/rescore.ts` (new), `test/score.test.ts`, `eval/RESULTS.md`.
- **Approach:**
  1. `fidelity()` iterates over every beat. `scoreRun` sets `faithfulHeadline` (the old value), `faithful` (R1) and `defects` (the U1–U3 lists).
  2. `evaluate()` runs the checks before `rmSync`.
  3. `eval/rescore.ts` re-scores from `kept-runs/` without rerunning a model. Every check takes a resolver that maps a beat id to its renders directory, its beat directory and the story files. A live run uses the `stories/<slug>/beats/<beat>/renders` resolver; a kept run uses the flattened `renders/<beat>/` and `beats/<beat>/` layout `evaluate()` writes. A check that needs a file kept runs do not carry (NEWSROOM.md, `source/`) reports `not rescorable` instead of passing.
  4. Write a RESULTS.md section that sets the old and new numbers side by side.
- **Patterns to follow:** the `score()` literal builder in `test/score.test.ts`, which gains the new fields.
- **Test scenarios:**
  - A run whose second beat draws a misattributed figure is not faithful, while `faithfulHeadline` stays true.
  - A run with one visual blocker is not faithful. Blockers are: a misattributed or invented figure (U1); text on text, text clipped by the frame, an empty frame or a beat with no render (U2); an accent off the subject, a gap drawn as a value, and a named subject not visible (U3). Every other finding is advisory and recorded in `defects` without blocking.
  - A run with no defects is faithful on both fields.
  - Re-scoring a kept-run directory gives the same result as scoring the live root it came from, through the two resolvers on the same fixture laid out both ways.
- **Verification:** tests pass. Sealed4 and sealed5 are re-scored and RESULTS.md shows both columns. The new numbers are expected to be lower.

### U5. Per-run metrics

- **Goal:** record refusal class mix, cap hits, tool errors and seconds per phase on every run.
- **Requirements:** R3.
- **Dependencies:** none.
- **Files:** `eval/refusal-class.ts` (new), `eval/score.ts`, `test/refusal-class.test.ts` (new), `test/score.test.ts`.
- **Approach:**
  1. Classify each refusal in the session log. A: names the field and a value that works or the next step. B: names the field only. C: raw error or no field.
  2. Read the cap hits from the run log stop reasons.
  3. `phaseSeconds` and `toolErrors` already exist in `RunScore`. Add `refusals: {a, b, c}` and `capHits: {storyboard, craft}`.
- **Test scenarios:**
  - "REFUSED: title states 15 — the drawn values are 12.4 and 18.1; use one of them" is class A.
  - "REFUSED: title figure not drawn" is class B.
  - "RangeError: Maximum call stack size exceeded" is class C.
  - A log with a storyboard cap stop records `capHits.storyboard = 1`.
- **Verification:** tests pass. Label 50 sampled sealed5 refusals by hand and compare with the classifier; agreement below 90% means the classifier is fixed before U10 relies on it. Re-scored sealed5 shows a class mix close to the audit's measured 47% A and 13% C.

### P1 — Close the recurring classes

### U6. Bound annotations

- **Goal:** the student names the row and the words, and the kit prints the number.
- **Requirements:** R4.
- **Dependencies:** U1, for the shared figure parser.
- **Files:** `craft/_shared/gesture-core.mjs`, `craft/_shared/gesture-registry.mjs`, the gesture kits' `CONTRACT.md` files, `test/gesture-bound-annotation.test.ts` (new).
- **Approach:**
  1. Reader-facing gesture text (`note`, `card`, `title` on a gesture, `limits`, `eyebrow`, `alt`) accepts `{value}`, `{value:row}`, `{row}` and `{delta:rowA,rowB}` placeholders. They are filled from data at render time.
  2. A typed figure that `namedReading` can bind is rewritten to the placeholder. One it cannot bind is refused. The refusal names the placeholder that would print it (KTD3).
  3. The contract and worked examples show placeholders instead of typed numbers.
- **Execution note:** test-first, on time, part and geo-area families before widening.
- **Test scenarios:**
  - A note "{row} reached {value}" on the Indonesia row renders "Indonesia reached 90%" in the story's number format.
  - A note "Indonesia reached 6%" is refused with a message naming `{value}` and the row's real value.
  - A note "twice the regional average" with no figure passes untouched.
  - A `{delta:NV,CA}` placeholder renders the signed difference with the beat's precision.
  - An unknown row in a placeholder is refused, listing the nearest row names.
- **Verification:** tests pass. Disabling the refusal turns the typed-figure test red. A U1 run on a fresh render of a non-sealed repro finds no misattributed figure.

### U7. Gaps are not zeros

- **Goal:** a missing source value breaks the line and is labelled, and a 0 drawn at a missing value is refused.
- **Requirements:** R5.
- **Dependencies:** none.
- **Files:** `craft/_shared/gesture-time-run.mjs`, `craft/_shared/gesture-family-time.mjs`, every `craft/**/beat.example.mjs` that reads `Number(r[` (429 files, mechanical sweep), the time kits' `CONTRACT.md`, `test/gesture-time-gap.test.ts` (new).
- **Approach:**
  1. Add `refuseGapAsZero(points, here)` beside `refuseRewrittenSeries` in `gesture-time-run.mjs`. It reads `data.json` and refuses a 0-valued point where the source cell is null, empty or absent for that series and time (KTD4). The refusal names the time and gives the null-safe read to use.
  2. Add a small `readingOf(row, col)` helper in `craft/_shared/` that returns null for null, empty and "-".
  3. Sweep the examples to use it, through a scripted replace whose diff is reviewed.
- **Patterns to follow:** `refuseRunningTotal` / `refuseRewrittenSeries` and their tests in `test/gesture-time-running-total.test.ts`.
- **Test scenarios:**
  - Covers the Nevada repro: a series with no row for October 2025 and a student point of 0 at that month is refused, naming the month.
  - A series with a null cell and a student point of NaN draws a break labelled with `labelFor(lang)` "no data".
  - A genuine 0 in the source passes.
  - A lint test fails if any `beat.example.mjs` under `craft/` still contains `Number(r[` without the helper.
- **Verification:** tests pass. Removing the guard turns the Nevada test red. The lint test turns red on one reverted example.

### U8. Collision and clip pass (gated)

- **Goal:** no delivered text overlaps other text or leaves the frame.
- **Requirements:** R6.
- **Dependencies:** U2.
- **Files:** `craft/_shared/label-layout.mjs` (new), static gesture kits that place labels (`GestureCellStatic.tsx`, `GestureGeoAreaStatic.tsx`, `GestureGeoPointStatic*.tsx`, `GestureXYStatic.tsx`), `test/label-layout.test.ts` (new). Gated: `shared/chart-beat/render-still.mjs`.
- **Approach:**
  1. One layout pass runs after all text is placed. In order, it nudges a label within its anchor's tolerance, moves it to a leader line, and drops it with a note in the render log.
  2. It measures in the declared family. It reuses the existing helpers in `craft/_shared/geo-label-clear.mjs` and `gesture-time-notes.mjs` rather than duplicating them.
  3. **If authorised:** `assertWithinFrame` / `assertNoOverlappingText` in `shared/chart-beat/render-still.mjs` measure with the declared font family.
  4. **Fallback (KTD9):** keep the kit-side font measurement and max-width wrap from b930bd47d. U2's overlap pass in the score catches what slips through.
- **Test scenarios:**
  - Two map labels whose boxes overlap 60% are separated by a nudge within tolerance.
  - A label with no free space within tolerance moves to a leader line.
  - A label that cannot be placed is dropped and logged, and the beat still renders.
  - A title in a wide face that would clip is wrapped before render.
- **Verification:** tests pass. Turning the pass off makes U2's collision check flag a fresh render of the br-states repro.

### U9. Accent on the subject

- **Goal:** the accent goes on the takeaway's subject, and comparators are neutral.
- **Requirements:** R7.
- **Dependencies:** none.
- **Files:** `craft/_shared/gesture-core.mjs` (`implicitAccent`), `craft/_shared/gesture-family-time.mjs` (accent line ~782), `craft/_shared/web.mjs` (subject read), `test/gesture-accent-subject.test.ts` (new).
- **Approach:** `implicitAccent` takes the grounded subject first, then the highlight, then the gesture order (KTD10). The subject comes from `SUBJECTS.md` through one reader in `web.mjs`. A highlight that excludes the subject is refused, naming the subject.
- **Test scenarios:**
  - Covers the Indonesia repro: a takeaway subject Indonesia, with gestures listing World first, accents Indonesia.
  - A story with no `SUBJECTS.md` falls back to today's order.
  - A highlight naming World only, when the subject is Indonesia, is refused with the subject named.
  - A subject spanning two rows (a region pair) accents both.
- **Verification:** tests pass. Reverting the order turns the Indonesia test red. U3's accent check passes on a fresh render of the Indonesia repro.

### U10. Refusal translator and contract

- **Goal:** every refusal names the field and a value or next step, and no raw JavaScript error reaches the student.
- **Requirements:** R9.
- **Dependencies:** U5, for the classifier the contract reuses.
- **Files:** `craft/_shared/guards.mjs` (`errorText`), `src/tools/run.ts` (`refusalHint`), `test/refusal-contract.test.ts` (new), `test/refusal-fix-hint.test.ts`.
- **Approach:**
  1. `errorText` maps RangeError (call stack), `reduce` of an empty array, `Cannot read properties of undefined` and `x is not a function` to class-A text. Each names the beat line (from the stack) and the next step (KTD5).
  2. The contract test walks `craft/_shared/` and `src/` for `new GestureRefusal(` and `REFUSED`. It fails on any site with neither a `fixHint` argument nor a value or next-step clause, judged by the U5 classifier on the literal text.
  3. Fix the sites the test lists. The five worst refusals from the audit come first: stack overflow, BR states "Europe only", "title states 15", HTI→"Chile", and the Nevada `check()` throw.
- **Test scenarios:**
  - A beat that recurses forever yields a refusal naming its line and "a gesture calls itself", not the raw RangeError.
  - `reduce` on an empty filter result names the filter and the rows it could have matched.
  - The contract test fails on a fixture `GestureRefusal` with no `fixHint`, and passes once the hint is added.
  - The HTI repro refusal names Haiti's row, not Chile's.
- **Verification:** tests pass, and the contract test lists zero offending sites. On the phase mini-run, U5 shows at least 90% class A and no class C.

### U11. Storyboard per-slot rule

- **Goal:** two same-class refusals on one storyboard slot hand the question to the journalist.
- **Requirements:** R10.
- **Dependencies:** none.
- **Files:** `src/tools/storyboard.ts`, `src/conversation.ts`, `test/storyboard-slot-loop.test.ts` (new), `test/storyboard-tools.test.ts`, `test/storyboard-refusal-hands-question.test.ts`.
- **Approach:**
  1. Keep a `slotRefusals` map keyed by slot and refusal class, beside `menuUnanswered`.
  2. On the second hit, the tool returns a refusal with a stable `ask the journalist "<question>"` built from the refusal's own field and options, plus a slot-rule marker. `src/conversation.ts` routes a marked question to `harnessAsk` on first sight; unmarked hand-overs keep the existing two-sightings rule. Record the answer as the journalist's turn (KTD6).
  3. Keep the existing per-trigger patches. Their tests become cases of this rule.
- **Test scenarios:**
  - Two `record_slot` refusals on slot 2 for the same class, with different wording, trigger one journalist question naming slot 2's field.
  - Two refusals on different slots trigger nothing.
  - The journalist's scripted answer is recorded and the next `record_slot` on that slot succeeds.
  - The 50affc536, fbe842740 and a34ed0f72 scenarios still pass unchanged.
- **Verification:** tests pass. Raising the threshold to 99 turns the first test red. On the phase mini-run, storyboard cap hits are 0.

### U12. Title length rule

- **Goal:** a title fits in two lines at its format's width, and the takeaway still appears on the beat.
- **Requirements:** R8.
- **Dependencies:** none.
- **Files:** `craft/_shared/guards.mjs` (`applyStoryboard`), `test/guards-title-length.test.ts` (new).
- **Approach:** `applyStoryboard` already tries title forms and drops forms that lose the claim. It gains a two-line cap measured at the format's title size. When no form fits, the shortest form that keeps the claim becomes the title and the full takeaway moves to the standfirst. The refusal suggests that move.
- **Execution note:** check `skills/doctrine/SKILL.md` before coding, for whether the doctrine requires title equal to takeaway. If it does, raise it with Rémy rather than override it.
- **Test scenarios:**
  - A 140-character takeaway at landscape width yields a two-line title plus the takeaway in the standfirst.
  - A 60-character takeaway stays the title, unchanged.
  - A form that drops the takeaway's figure is still rejected.
  - Portrait width caps at two lines too, with its own measure.
- **Verification:** tests pass. `fidelity` still finds the takeaway drawn.

### P2 — Geography without Europe

### U13. One camera with subdivisions

- **Goal:** `geo-frame.mjs` frames any set of alpha-3 or admin1 codes.
- **Requirements:** R11.
- **Dependencies:** none.
- **Files:** `craft/_shared/geo-frame.mjs`, `craft/_shared/admin1.mjs`, `craft/_shared/gesture-geo-area-shapes.mjs` (`frameFor` wraps the shared decision), `test/geo-frame.test.ts`.
- **Approach:**
  1. One decision function in `geo-frame.mjs`: the Europe window only when every feature is in Europe, otherwise the padded union box with the antimeridian rule. No per-kit fallback window.
  2. `cameraOnCountries` returns that box. Admin1 features come in through `withRegions` and its existing `iso` accessor (`REGION_CODE`).
  3. `frameFor` keeps returning a projection frame, built by wrapping the same decision, so the two never disagree. The Europe window becomes the one exported `EUROPE_WINDOW` (KTD7).
- **Test scenarios:**
  - The 27 BR states frame Brazil, not the Atlantic.
  - US-NV alone frames Nevada with padding.
  - Oceania codes (AUS, NZL, FJI, PNG) frame the Pacific region, not the world.
  - Europe codes alone return the Europe window.
  - A mix spanning Europe and Brazil returns a regional or world frame, never the Europe window.
  - Codes crossing the antimeridian (FJI, NZL) produce a box that does not span the globe.
- **Verification:** tests pass. Forcing the Europe window turns the BR and Oceania tests red.

### U14. Remove the Europe constants

- **Goal:** no kit carries its own lat/lon window.
- **Requirements:** R11.
- **Dependencies:** U13.
- **Files:** the window and bounds sites listed in the Appendix (about 30 across four formats), the 15 `bake.mjs` files with the default `--bounds -25,34,42,68`, `src/craft-kit.ts` (`fallbackFits`), `test/geo-no-window-constants.test.ts` (new).
- **Approach:**
  1. Each site calls `cameraOnCountries`. `bake.mjs` takes bounds from the camera, not a default.
  2. `craft/web/choropleth/render-beat.mjs` stops refusing "outside the Europe camera".
  3. `fallbackFits` drops its Europe-only branch for kits that now frame anything.
  4. The lint test scans `craft/` for numeric window literals (pairs within lat/lon ranges in an array shape, and `--bounds` defaults) and fails outside `geo-frame.mjs`.
- **Test scenarios:**
  - The lint test fails on a fixture kit containing `[[-25,34],[42,68]]`, and passes on the cleaned tree.
  - `fallbackFits` accepts a choropleth kit for a BR-states beat.
  - The web choropleth renders an Indonesia beat without refusing.
- **Verification:** the lint test lists zero sites. A static and a web map of a non-sealed Africa fixture render framed on Africa.

### U15. Wide-frame framing on web and scrolly

- **Goal:** a wide frame shows more map, not empty sea.
- **Requirements:** R13.
- **Dependencies:** U13.
- **Files:** `craft/_shared/geo-frame.mjs` (aspect-aware fit), web and scrolly map kits (`craft/web/*/camera.ts`, `study-bounds.mjs`, `craft/scrolly/*/render-beat.mjs`, `seats.mjs`), `test/geo-frame-aspect.test.ts` (new).
- **Approach:** the camera fits the scope's box to the frame's aspect by growing the short side, never by shrinking the scope or letterboxing. Margins scale with the frame. There is no side column and no width cap (Rémy's wide-maps rule).
- **Test scenarios:**
  - A 21:9 frame on the LatAm scope widens east-west and keeps the whole scope.
  - A 9:16 frame on the same scope grows north-south.
  - The empty-frame share from U2 on a 1920-wide web render of the LatAm repro stays under threshold.
- **Verification:** tests pass. U2's empty-frame check passes on fresh web renders.

### U16. Small-subject marker

- **Goal:** a named subject too small to see gets a dot and a label.
- **Requirements:** R12.
- **Dependencies:** U8, U13.
- **Files:** `craft/_shared/small-subject.mjs` (new), geo-area and geo-point kits in all formats, `test/geo-small-subject.test.ts` (new).
- **Approach:** after projection, a subject whose drawn area is below a pixel threshold (set from DC at the US-states scale) gets a locator dot at its centroid and a label placed by U8's pass. It reuses `dotUnderLabel` from `geo-label-clear.mjs` and `COUNTRY_AREA_KM2`.
- **Test scenarios:**
  - DC on a US-states map gets a marker and a label.
  - Timor-Leste on an Asia map gets a marker. India does not.
  - A small country that is not a subject gets no marker.
- **Verification:** tests pass. U3's unmarked-subject check passes on fresh renders of the US and Asia repros.

### U17. Hex fallback outside Europe

- **Goal:** the per-type hex kit works for any story's countries, or refuses with a value that works.
- **Requirements:** R11, R9.
- **Dependencies:** U13.
- **Files:** `craft/static/hex-grid*/render-beat.mjs`, `craft/web/hex-grid*/render-beat.mjs`, `craft/_shared/gesture-geo-area-shapes.mjs` (`gridCodes`), `src/craft-kit.ts`, `test/hex-grid-any-region.test.ts` (new).
- **Approach:** `GRID = beat.grid ?? gridCodes(rows)`. The kits reuse the generator the gesture path already has. `EUROPE_GRID` stays only as the curated layout for an all-Europe set.
- **Test scenarios:**
  - A LatAm country set yields a grid with every country placed and no empty band wider than one row.
  - An all-Europe set yields the curated grid.
  - A set with an unknown code is refused, naming the code and the nearest known codes.
- **Verification:** tests pass. A fresh render of the LatAm repro fills its grid.

### U18. Family × region test matrix

- **Goal:** prove every geo family frames and labels each region.
- **Requirements:** R11, R12, R13.
- **Dependencies:** U14, U16, U17.
- **Files:** `test/geo-region-matrix.test.ts` (new), fixtures under `test/fixtures/regions/` (new, not sealed data).
- **Approach:** for each geo family (choropleth, hex, locator, symbol, dot density, flow, contour, cartogram) and each region (Europe, Africa, Asia, Oceania, LatAm, US states, BR states, Middle East, Canada), compute the camera and the small-subject list without rendering. Render one still per region on one family in the heavy lane.
- **Test scenarios:**
  - Every family × region cell returns a frame that contains all its features and is not the world frame unless the span requires it.
  - The rendered still per region passes U2's empty-frame and clip checks.
- **Verification:** the matrix passes. Forcing the Europe window in `geo-frame.mjs` turns most cells red.

### P3 — Language and locale

### U19. Locale helper and sweep

- **Goal:** number and date formatting comes only from the story's language.
- **Requirements:** R14.
- **Dependencies:** none.
- **Files:** `craft/_shared/locale.mjs` (new), the non-example kits with `fr-FR` or `en-US` (Appendix list), the worked examples, `test/locale-helper.test.ts` (new), `test/no-locale-literals.test.ts` (new).
- **Approach:** `formatNumber(here, value, opts)` and `formatDate(here, date, opts)` read `storyLanguage(here)`. When it is null, they fall back to the newsroom language, then English (KTD8). Kits and examples call them. The lint test fails on any `'fr-FR'`, `'en-US'` or `toLocaleString('<tag>')` literal under `craft/` outside `locale.mjs`.
- **Test scenarios:**
  - 12345.6 formats as "12 345,6" in fr, "12,345.6" in en and "12 345,6" in pl.
  - A story with no language falls back to English.
  - The lint test fails on a fixture kit with `toLocaleString('fr-FR')`.
- **Verification:** tests pass, and the lint test lists zero sites.

### U20. Default strings by language

- **Goal:** reader-facing defaults come from a table keyed by language.
- **Requirements:** R15.
- **Dependencies:** U19.
- **Files:** `craft/_shared/reader-strings.mjs` (new), `craft/static/box-plot/DirectedBoxplot.tsx`, `craft/static/flow-map*/DirectedFlowMap.tsx`, `craft/_shared/GestureGeoPointStaticFlow.tsx`, `craft/static/treemap/DirectedTreemap.tsx`, `craft/static/scatter-and-bubble/DirectedScatter.tsx`, `craft/static/small-multiples*/DirectedSmallMultiples.tsx`, `craft/_shared/gesture-family-part.mjs`, `craft/_shared/guards.mjs` (`READING_LABEL`), `test/reader-strings.test.ts` (new).
- **Approach:** one table holds every default ("Lecture :", "Les N autres pays", "pays basculés", "no data", "Source") in en, fr, de, es, it, pt, nl, pl and el. Kits look strings up by key. A missing key in the story's language refuses at build time, not at render.
- **Test scenarios:**
  - An English story's treemap renders "countries switched", not "pays basculés".
  - A Greek story gets Greek defaults.
  - A test greps the rendered SVG of an English fixture for every French default and finds none.
  - A missing key for pl fails the table test.
- **Verification:** tests pass. Reverting one kit to its literal turns the leak test red.

### U21. Country and month names from Intl

- **Goal:** country and month names follow any supported language.
- **Requirements:** R14.
- **Dependencies:** U19.
- **Files:** `craft/_shared/countries.mjs` (`ENGLISH()` and siblings), `craft/_shared/gesture-family-time.mjs` (`labelFor`), `craft/_shared/guards.mjs` language tables, `test/locale-names.test.ts` (new).
- **Approach:** names come from `Intl.DisplayNames(lang, {type: 'region'})` and `Intl.DateTimeFormat(lang, {month})`. Curated overrides (short press forms) stay in a small table. Admin1 names keep their source names.
- **Test scenarios:**
  - BRA in pl is "Brazylia". In el it is "Βραζιλία".
  - March in el is "Μάρτιος", or its short form in the short context.
  - A curated override ("Czechia" vs "Czech Republic") wins over Intl.
- **Verification:** tests pass. Smoke renders of a pl and an el fixture show no English or French names.

### P4 — Compose, don't select

### U22. Typefaces reach the direction

- **Goal:** the newsroom's typefaces and text-per-register enter `composeRunDirection`.
- **Requirements:** R16.
- **Dependencies:** none.
- **Files:** `src/driver.ts` (`craftPhase`, ~380), `src/tools/palette.ts` (`newsroomOf`), `test/driver-direction.test.ts` (new).
- **Approach:** harness `newsroomOf` parses `typefaces:` from NEWSROOM.md the same way it already parses `accents:`. `readNewsroomBasics` lives under `skills/` and stays untouched. `craftPhase` passes the faces as `newsroom.typefaces`, plus `textPerRegister` from the beat, into the generated `.harness/direction.mjs`. `composeRunDirection` already reads both. This is harness-only.
- **Test scenarios:**
  - A NEWSROOM.md with `typefaces: Source Serif 4, Inter` yields a DIRECTION.md that names those faces.
  - A NEWSROOM.md with no typefaces keeps today's ladder.
  - A face missing from the ladder is reported as refused in DIRECTION.md, not silently dropped.
- **Verification:** tests pass. Removing the field from the generated call turns the first test red.

### U23. The story enters the composition (gated)

- **Goal:** different stories get different directions under the same fixed newsroom profile.
- **Requirements:** R17.
- **Dependencies:** U22.
- **Files:** **if authorised**, `shared/design-base/compose.mjs` (sort inputs, ~595-640). **Fallback:** `src/driver.ts` and `src/direction-candidates.ts` (new). Either way: `test/direction-varies-by-story.test.ts` (new).
- **Approach:**
  1. **If authorised:** the sort takes subject, register and tone. A subject convention (energy, water, heat, political parties) is offered before the house colours, following the palette skill's order.
  2. **Fallback (KTD9):** `src/direction-candidates.ts` builds story-specific filed directions from the subject (convention palette from `skills/palette` data, read-only) and the register. It passes them as `filed`, which `run-direction.mjs` already prefers.
  3. Either way, the newsroom ground and typefaces stay fixed. The accent follows the palette skill's order: a subject convention a reader already holds comes first, the house accent second, and DIRECTION.md says which one won and why. A house palette no longer drops every filed convention before ranking.
- **Test scenarios:**
  - An energy story and an election story, under the same NEWSROOM.md, get different chosen directions.
  - Both keep the newsroom ground and typefaces.
  - A story with no convention subject gets the house direction and says so in DIRECTION.md.
- **Verification:** tests pass. Across sealed5's eight takeaways composed offline, at least three distinct directions appear.

### U24. Furniture follows the direction

- **Goal:** eyebrow, footer and legend ramp read the composed direction.
- **Requirements:** R18.
- **Dependencies:** U22.
- **Files:** the per-type static and web kits that hard-code furniture colours or fonts (audited at the start of the unit), `craft/_shared/web.mjs` (`pickDirection`), `test/furniture-follows-direction.test.ts` (new).
- **Approach:**
  1. Grep the kits for literal hex values and font names in furniture components.
  2. Replace each with a `pickDirection` read.
  3. A lint test fails on hex or font-family literals in furniture files outside the direction readers.
- **Test scenarios:**
  - A fixture direction with a dark ground renders the footer in that direction's ink, not the kit's constant.
  - The lint test fails on a fixture furniture file with `#FFFFFF`.
- **Verification:** tests pass. Two fixture directions produce visibly different furniture in rendered stills.

### P5 — Coverage

### U25. Author sealed6

- **Goal:** eight new sealed stories covering R19.
- **Requirements:** R19.
- **Dependencies:** Rémy approves the topic list (KTD11).
- **Files:** `stories/sealed6-*/source/{article.md,data.csv}` (8 stories), `eval/sheets/sealed6-*.json`.
- **Approach:** propose eight topics to Rémy against R19 (formats, convention palette, regions, languages, types). Build each from public primary data, with the sheet in the existing flat format. Commit once. Nobody runs the set before U26.
- **Test expectation:** none -- data authoring. The guard is that no run touches the set before U26.
- **Verification:** the eight stories and sheets are committed in one sealing commit, and the commit message lists R19 coverage per story.

### U26. Run sealed6 and report

- **Goal:** measure the Success Criteria on both students.
- **Requirements:** R1–R19, through the Success Criteria.
- **Dependencies:** U1–U24, U25.
- **Files:** `eval/RESULTS.md`.
- **Approach:**
  1. One cell first, then the rest, segmented, reading the log at the first gate (Rémy's segment-and-watch rule).
  2. Both arms at the same HEAD.
  3. Look at every render, and triage each failure as Tune, Harness or Helper.
- **Test expectation:** none -- measurement run.
- **Verification:** RESULTS.md has a sealed6 section with the new score, the class mix, cap hits, distinct direction count and a triage line per failure.

---

## Verification Contract

| Scope | Command | When |
|---|---|---|
| One unit | `bun test harness-pi/test/<file>.test.ts`, from the worktree root | Every unit, red before the fix and green after |
| Mutation check | Revert or invert the unit's core line, rerun its test, confirm red, restore | Every feature unit, before commit |
| Fast suite | `bun test harness-pi/test` (last known 3487/0) | End of each phase, never during a model run |
| Re-score | `bun harness-pi/eval/rescore.ts <kept-run dirs>` (from U4) | After U4, and after each phase |
| Phase mini-run | `bun harness-pi/eval/run-eval.ts --stories <one non-sealed repro> --arm osaurus`, then `--arm osaurus-qwen`, same HEAD | End of P0, P1, P2, P3 and P4 |
| Sealed6 | `run-eval.ts --stories <sealed6 list>` per arm, segmented | U26 only |

Each phase's first unit builds its mini-run repro outside the sealed sets: P0 and P1, a time beat with a named subject and typed figures (Indonesia-like); P2, a non-Europe admin1 map with a small subject; P3, a Greek-language story; P4, two stories with different convention subjects under one NEWSROOM.md. One story only confirms the fix live. Class-wide evidence comes from the unit tests, the U18 matrix and the U20 leak test.

No `shared/` or `skills/` test runs are required unless KTD9's gated paths are authorised. Then `bun run test` from the repo root covers `skills/splash/test/carried-copies.test.ts`.

---

## Definition of Done

- Every unit's tests pass, and its mutation check turned them red.
- Each phase's mini-run shows its class gone under the P0 score, on both students.
- The fast suite is green at the end of each phase.
- Sealed6 meets the Success Criteria, or RESULTS.md names each miss with its triage.
- No code from abandoned attempts is left in the diff, and no `.bak` files exist.
- Nothing excluded is committed: `eval/seeds/`, `eval/results/`, `craft/gestures/research/` and `training/need-pick/`.
- Commits use explicit pathspecs. Nothing is pushed without Rémy's request.

---

## Risks

| Risk | Mitigation |
|---|---|
| The new score drops sealed4/5 sharply and looks like a regression | U4 keeps `faithfulHeadline` beside it, and RESULTS.md explains the change |
| The 429-file example sweep (U7) breaks an example | Scripted replace, reviewed diff, and the heavy lane renders a sample per family |
| U3 cannot map marks to rows in kits without `data-row` | U3 adds the attribute in the kit, and the plan does not guess from geometry |
| Removing about 30 window constants changes a good Europe frame | U13 returns the identical Europe window for all-Europe sets, and U18 checks Europe cells |
| A 12B regression from longer contracts (placeholders, locale) | The phase mini-run on both students catches it, and each change is triaged Tune/Harness/Helper |
| `shared/` authorisation never comes | KTD9 fallbacks ship. U8 and U23 close their requirements harness-side with the weaker guarantees named in the units |

---

## Appendix

### Audit evidence (2026-11-30)

| Story | Blocker |
|---|---|
| Nevada (both) | The missing October 2025 is drawn as a drop to 0 |
| Nevada 12B | The callout gives "California 4.7", which is Nevada's value |
| Indonesia 12B | The callout reads "Indonesia: 6%", while the data says 90 |
| Indonesia (both) | The accent is on World |
| Oceania (both) | Drawn on the whole world |
| LatAm Qwen | The subtitle gives Haiti 3% and the tile 6%; the grid is 60% empty |
| br-states | Labels collide, and the map zooms out to the Atlantic |
| US states, Asia | DC, Laos and Timor are unmarked |

Defect history across sealed2–5 is 266 fix commits. Storyboard takes 32–57% of wall time. There were 27 storyboard-cap and 29 craft-cap hits in 41 logs. Qwen averages 24 tool errors per run. 47% of refusals are class A and 13% class C.

### Europe window sites (for U14)

- `craft/video/choropleth/map-plan.mjs:15`
- `craft/video/contour-isoline/map-plan.mjs:67`, `subject.mjs:15`
- `craft/video/dot-density/map-plan.mjs:16,30`
- `craft/video/proportional-symbol*/map-plan.mjs:16,31`
- `craft/video/locator/subject.mjs:16`; `craft/video/locator.gestures/bake.mjs:9`, `render-beat.mjs:147,173`
- `craft/{static,web,video}/contour-isoline.gestures/field.mjs`; `craft/static/contour-isoline/field.mjs:17`
- `craft/web/contour-isoline/{sea-distance.mjs:17,camera.ts:18}`; `craft/web/cartogram*/camera.ts:18`
- `craft/web/dot-density/study-bounds.mjs:6`; `craft/web/proportional-symbol*/study-bounds.mjs:8`
- `craft/scrolly/locator/render-beat.mjs:63`; `craft/scrolly/dot-density/render-beat.mjs:47`; `craft/scrolly/proportional-symbol*/render-beat.mjs:52`; `craft/scrolly/choropleth/seats.mjs:24`
- `craft/_shared/gesture-geo-area-shapes.mjs:44,59,98-99`; `craft/_shared/gesture-geo-area-run.mjs:130,161`
- `craft/static/choropleth/choropleth-machinery.mjs:7`
- `craft/web/choropleth/render-beat.mjs:353`, the "outside the Europe camera" refusal
- `craft/video/hex-grid*/map-plan.mjs:52`; `craft/video/cartogram*/subject.mjs:73`; `craft/video/flow-map*/map-plan.mjs:19`
- 15 `bake.mjs` files with the default `--bounds -25,34,42,68`

### Locale sites (for U19)

- `craft/{static,video}/line/crossing-geometry.ts:22`
- `craft/web/diverging-bar/DirectedDivergingBarWeb.tsx:826`; `craft/web/bump-ranking-over-time/DirectedBumpWeb.tsx:254`; `craft/web/beeswarm/DirectedSwarmWeb.tsx:259`
- `craft/static/{scatter-and-bubble/DirectedScatter.tsx:59, grouped-bar/DirectedGroupedBar.tsx:60, diverging-bar/DirectedDivergingBar.tsx:73, waterfall-bridge/DirectedWaterfall.tsx:81, area-and-stacked-area/DirectedArea.tsx:66}`
- `en-US`: `craft/_shared/gesture-geo-area-run.mjs:402`, `gesture-time-run.mjs:98,131`, `gesture-family-time.mjs:647`
- 329 `fr-FR` occurrences in 262 files, mostly `beat.example.mjs`
