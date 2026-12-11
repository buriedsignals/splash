# Evaluation results — stock Gemma 4 12B on the Splash Pi harness

Measured on the target machine (Apple M2 Max, 32 GB; llama.cpp, Gemma 4 12B Q4_K_M + mmproj, one 96k slot),
scripted journalist (`harness-pi/eval/sheets/`), production CLI (`harness-pi/eval/run-eval.ts`), scored from
disk (`harness-pi/eval/score.ts`). Raw lines: `harness-pi/eval/results/*.jsonl` (gitignored); kept sessions and
renders: `~/.splash-harness/kept-runs/`.

`completed` = every export delivered with its hand-over and both closing offers answered. `headline` = the
delivered render opens with the journalist's takeaway word for word (read from the SVG).

## Consistency batch — 2026-10-25, harness at `263840b15`…`0c3545160`

| Story | Held out | Completed | Headline | Gate refusals | Wall clock | Storyboard | Craft |
|---|---|---|---|---|---|---|---|
| r8-chart-static-german-road-deaths-by-mode | yes | ✅ | ✅ | 5 | 20.5 min | 7.4 min | 9.1 min |
| stress-q-safety-incidents | no | ✅ | ✅ | 4 | 12.6 min | 7.6 min | 2.3 min |
| stress-ad-polish-hospital-beds | no | ✅ | ✅ | 11 | 16.6 min | 6.8 min | 6.7 min |
| stress-p-transport-ridership | no | ✅ | ✅ | 4 | 12.1 min | 6.6 min | 2.6 min |

4/4 completed, 62 minutes for the batch (15.5 min per story on average).

## Second pass — 2026-10-25 21:29–22:29, harness up to `c31672262`

| Story | Completed | Headline | Gate refusals | Wall clock | Storyboard | Craft |
|---|---|---|---|---|---|---|
| r8-chart-static-german-road-deaths-by-mode (held out) | ✅ | ✅ | 2 | 17.1 min | 8.0 min | 4.9 min |
| stress-q-safety-incidents | ✅ | ✅ | 8 | 12.4 min | 7.7 min | 1.9 min |
| stress-ad-polish-hospital-beds | ✅ | ✅ | 3 | 14.7 min | 5.7 min | 5.8 min |
| stress-p-transport-ridership | ✅ | ✅ | 6 | 15.5 min | 10.1 min | 1.8 min |

4/4 again, 60 minutes. **Across both passes: 8/8 completed with the takeaway as headline.**

Renders looked at: r8 drew a true line (the journalist asked for Line; the earlier substitution is fixed),
36 → 214 with the 2015 level marked. The Polish ranking was right but every bar read "0,004"; the bar kit now
refuses sub-0.1 values and labels that collapse distinct values (`cc624c98d`). Re-measured on a ninth run
(completed, headline faithful, 3 refusals): beds per 1,000 residents, labels 4,05 / 4,02 / 3,88 …, Mazowieckie
third and accented — though the base "per 1,000" is not printed. (Its wall clock is not comparable: the Mac
went into low-battery sleep for 2.5 h mid-run.)

## What the renders show (first pass) (looked at, not inferred)

- **r8 (held out):** the all-areas pedelec series from the table, 36 (2015) → 214 (2025), takeaway as title,
  the journalist's limits as standfirst, dated Destatis credit. The 12B chose an area treatment after telling
  the journalist Line was not available (false; fixed since in `7692e0dd6`), and the area kit's cumulative-share
  annotation ("2016–2025 · 95 %") is honest but not the journalist's claim.
- **safety incidents:** incidents per 100,000 residents, Sul 233 accented above Centro 205 — proves the claim.
- **Polish beds:** beds per resident ranked, Mazowieckie third and accented behind Śląskie and Łódzkie — proves
  the claim; values printed per resident (0.0039) rather than per 10,000 (contract fixed in `0c3545160`).
- **Portuguese transport:** Lisboa 214 accented, bracket "The other five together: 180 million" — proves the claim.

## Known limits

- **Arabic:** Splash's typeface ladders (`shared/design-base/resolve-families.mjs`) hold no Arabic-capable family,
  so `stress-x-tunisian-water` cannot render a static chart with any model. Splash limit, not fixed here.
- **Measure-level fidelity** (drawing a computed rate rather than a raw column) is guarded only when the headline
  carries figures or the claim names a column; otherwise it rests on the contracts and the craft prompt.
- **Scripted journalist** approves every render; `headline` and the looked-at renders above are the quality check.
- **Variance:** one run per story in this batch. Earlier runs of the same stories on earlier harness revisions
  stalled or drew wrong series; the fixes are in `git log`.

## Release rule (R20)

`releaseDecision` (score.ts) compares completions with a faithful headline, then gate refusals; a tie ships stock.
No tuned model exists yet: teacher gold generation (`eval/teacher.ts`) and training (`training/pod/`) are
spend-gated and have not run.

## First map — 2026-10-26, harness `7037e62df`…`52299a98d`

| Story | Format | Completed | Headline | Gate refusals | Wall clock | Storyboard | Craft |
|---|---|---|---|---|---|---|---|
| stress-t-europe-recycling (Choropleth) | static | ✅ | ❌ (shorter form) | 7 | 17.2 min | 8.5 min | 4.8 min |

- First attempt failed in craft: the 12B wrote beat.mjs's content, then degenerated on the `path` argument after it
  (`{"path":{"path":…` to the token cap). The craft step's write tools now take no path (`7037e62df`).
- Render looked at: the eleven reporting countries in classes, Germany darkest, Macedonia ringed and named, the
  misspelt "Belgiumm" and "Holland" joined through `rename` by the 12B after the join refused them. Defects found
  and fixed in the kit since: no class key (the key treatments apply from 20 cells, a grid threshold;
  `52299a98d`) and the MapTiler/OSM attribution replaced by the journalist's credit (`applyStoryboard`'s
  `basemap`).
- Headline: the plate prints the 12B's shorter form ("Germany has the highest rate (67.8%) vs Macedonia (18.4%).").
  The 171-character takeaway does not fit four lines of the headline register even at the widest panel, and the
  map kit's ladder shortens the headline rather than shrink the map — measured by re-rendering the 12B's beat
  with a short standfirst form added. Faithful to the figures, not word for word.
- Still open: countries absent from the data are drawn as plain land while the key's "no data" swatch is grey.

## First web run — 2026-10-26, harness up to `1c32c8e1d`

| Story | Format | Completed | Headline | Gate refusals | Wall clock | Storyboard | Craft |
|---|---|---|---|---|---|---|---|
| stress-p-transport-ridership (Bar and column) | web | ✅ | ✅ | 14 | 23.1 min | 17.3 min | 2.0 min |

- Fourth attempt. The three before it stopped on harness defects, each fixed: the web bar kit refused a
  leader nothing below it reaches (`09bbd7863`); the 12B passed "interactive web" as the format code, then
  switched the slot to a map nobody asked for (`9a49ea093`); the medium refusal did not say to ask
  (`1c32c8e1d`). A size recorded before the format was known is now dropped for web/scrolly slots
  (`008aac256`, after this run).
- Page looked at: the takeaway as headline word for word, the journalist's limits as standfirst, Lisboa
  accented, the stack control offering all six cities; verify-web passed on the delivered page.
- Storyboard dominates the wall clock (17 of 23 minutes) — the format and size gates of a web slot.

## Web choropleth — 2026-10-26, four attempts, not completed

| Story | Format | Completed | Attempts | 12B time | Furthest reached |
|---|---|---|---|---|---|
| stress-t-europe-recycling (Choropleth) | web (live MapTiler map) | ❌ | 4 | ~2 h 40 | craft: classing and join refusals |

The storyboard closed every time (6–14 min). The craft never produced a page. Each attempt surfaced a harness
refusal the 12B could not act on, fixed in turn: numbers read as country names (`3d5ec97be`), a missing field or no
default export (`40bb92202`, `ef5f07c22`), `iso3Of` read by name (`6fa288512`), an empty class and the extremes
given as class limits (`ed140a44c`, `379cc152d`). On the fourth attempt every refusal named what to change, and the
12B still cycled between known errors (a variable declared twice, the misspelt "Belgiumm" handled after the call
that refuses it, named exports), editing a 4 KB `beat.mjs` in small pieces.

Reading: the web choropleth's contract — four classing rules each with words and a note function, the join, the
missing-value sentence — is past what the stock 12B holds across edits; the static choropleth (one rule, no
control) completed. This is the case the tuned model is for: the teacher's gold `beat.mjs` for this kit is the
training example the stock model lacks.

## First video run — 2026-10-26

| Story | Format | Completed | Headline | Gate refusals | Wall clock | Storyboard | Craft |
|---|---|---|---|---|---|---|---|
| stress-v-top-emitters (Bar and column) | video | ✅ | ✅ | 6 | 19.6 min | 7.3 min | 8.6 min |

- A story shaped like the bar video's choreography (China against the next five together, OWID 2024): the video
  kits keep their worked example's gesture, which fits data of that shape only.
- The 12B's own `check()` first summed regional aggregates (102.6 Gt for "the next five"), refused itself, and
  fixed the selection in the next attempt.
- Frames looked at, extracted from the mp4: the takeaway word for word on the title card; the next five stacked
  under China; the final ranking with the bracket "11,652,210,000 t" against China's "12,289,037,000 t", credit
  dated. Defect: values printed to the tonne where the worked example reads "12,3 Gt" — the legibility guard now
  refuses labels of 8 digits or more and asks for millions or billions (after this run).

## Gesture composition probe (U10) — 2026-10-26, harness `366418348`

The 12B was given each story's takeaway, the journalist's subject and comparison answers, the rows the bar plate
draws and the draft static contract (`craft/static/bar-and-column.gestures/CONTRACT.md`), and asked for the
`gestures` field only; the gesture core validated, refusals went back in the same conversation (3 attempts,
20 min). No rendering. Script: `harness-pi/eval/probe-gestures.ts`; raw lines `eval/results/probe-gestures-*.jsonl`.

| Story (runs as in the 9/9 baseline) | Accepted | First try | Attempts | Time | Refusal chain | Takeaway staged |
|---|---|---|---|---|---|---|
| stress-p (Lisboa) #1 | ✅ | ✅ | 1 | 54 s | — | share (Lisboa of the whole) ✅, ratio to Porto ✅ |
| stress-p (Lisboa) #2 | ✅ | — | 2 | 62 s | `gestures[0].mark` | share ❌ (bracket on all six: the 394 total, not 214 of 394), ratio ✅ |
| stress-q #1 | ✅ | — | 2 | 72 s | `gestures[2].note` | Sul against Centro ✅ |
| stress-q #2 | ✅ | — | 3 | 139 s | `gestures[0].mark` → `gestures[4].note` | Sul against Centro ✅ |
| stress-ad #1 | ✅ | ✅ | 1 | 52 s | — | Mazowieckie against Śląskie and Łódzkie ✅ |
| stress-ad #2 | ✅ | — | 2 | 108 s | `gestures[0].mark` | ✅ |
| stress-ad #3 | ✅ | ✅ | 1 | 50 s | — | ✅ |
| stress-v (China) | ✅ | ✅ | 1 | 48 s | — | China against the next five together ✅ |

**Stop condition: not fired.** The 12B composed an admissible list for Lisboa within budget in both runs, and every
refusal it met was fixed in the next attempt. Staging differs between runs and stories (Lisboa #1 highlight →
bracket → compare; stress-q #2 filter → reorder → highlight → compare → annotate → pull back; China filter →
highlight → bracket → compare).

What the probe showed the core does not yet check:
- **Superlatives.** stress-q #1 annotated Centro "Highest rate (205)": the figure is Centro's, the claim is false
  (Sul is highest at 233; Centro has the highest raw count). The core checks a note's numbers, not words like
  "highest", "lowest", "third". Added after the probe (see the commit following this one).
- **Note language.** The Polish story's notes came in English. The contract must state the story's language; the
  kit (U4) carries it as the static kits do.
- Lisboa #2 shows a share half can be dropped while still passing: the core accepts any claim-touching list; it does
  not require every half of the takeaway. Judged at U11/U9 on the render (KTD11), not refused here.

## Gesture kits, static and video end-to-end gate (U11) — 2026-10-27

Gesture kits only: `SPLASH_GESTURES_STATIC=1`, fallback off (`SPLASH_GESTURE_FALLBACK=0`), repair on (Rémy: the gesture
kit must never fail; a repaired run would be reported apart — none was needed).

| Story | Format | Completed | Headline | Refusals | Wall clock | Craft | Gestures the 12B composed | Repairs |
|---|---|---|---|---|---|---|---|---|
| stress-p (Lisboa) | static | ✅ | ✅ | 3 | 12.4 min | 1.6 min | highlight Lisboa → bracket Lisboa of the whole "214 of 394 million" → compare Lisboa/Porto "more than twice Porto's 96 million" | 0 |
| stress-p (Lisboa) | video | ✅ | ✅ | 1 | 17.1 min | 2.7 min | highlight Lisboa → compare Lisboa/Porto → bracket Lisboa of the whole | 0 |
| stress-v (China) | video | ✅ | ✅ | 4 | 27.8 min | 15.0 min | highlight China → compare China against the next five "China (12289.0) vs. next five (11652.2)" → pull back | 0 |

**Gate: passed.** Every run delivered with the takeaway as headline through the gesture kit; Lisboa reached `done` in
video for the first time (the per-type bar video refuses it at every `drawCount`). Judged on the renders (KTD11):
- Lisboa static and video draw both halves of the takeaway, the share of the whole and the Porto ratio; the 12B
  ordered them differently in the two formats.
- China's comparison is right, but the 12B's rows kept OWID aggregates: "Africa (GCP)" is drawn among the countries,
  between Russia and Japan, and the remainder reads "7 / 222". A defect of data selection, not of a gesture. Fixed
  after the run: `assertNoAggregates` (guards.mjs) refuses a drawn row whose three-letter code column is not a
  country code; both gesture kits call it. To re-run in U9.
- Fixed during the gate: the core read a note's figure glued to its unit ("12.289037Gt") as "12" and refused it
  with a broken fix (first China attempt stopped and restarted on `719828cf0`).

## Gesture kits, full measurement (U9) — 2026-10-27/28

All four gesture kits on the local 12B (port 8091), fallback off (`SPLASH_GESTURE_FALLBACK=0`), static gesture kit on
(`SPLASH_GESTURES_STATIC=1`), one run at a time. Every render below was looked at: scrolly cards, the web page at rest
and its controls, frames taken from the mp4 for video. KTD11: `done`, headline faithful, every drawn gesture states the
takeaway's entity or one of its figures, and (as applied here) nothing drawn is false or misleading.

U9 ran in two parts. The **working pass** stopped at each defect a run showed, fixed it with a test that fails when the
fix is removed, and re-ran (17 runs, 14 commits `6fdb27744`…`83f980f64`). The **clean pass** then ran the measured set
once on the frozen kit `83f980f64`, with no change in between.

### Clean pass on `83f980f64` (the measurement)

| Story | Format | Completed | Headline | KTD11 (looked at) | Wall | Craft | Gestures the 12B composed | Repairs |
|---|---|---|---|---|---|---|---|---|
| China | scrolly | ✅ | ✅ | ✅ bracket over the five (11,652M), China 12,289M accented; the compare is China against the United States only | 21.8 min | 10.1 min | highlight → bracket the five → compare → pull-back | **5** (counted apart) |
| Lisboa | static | ✅ | ✅ | ⚠️ true, but the plate prints "more than twice Porto's `${96}` million" | 14.1 min | 1.4 min | highlight → bracket of whole "214 of 394 million" → compare Porto | 0 |
| Lisboa | static | ✅ | ✅ | ✅ | 11.5 min | 1.4 min | highlight → bracket of whole "214 of 394" → compare Porto "more than twice Porto's 96 million" | 0 |
| stress-q | static | ✅ | ✅ | ❌ a reference rule at 412 (Centro's raw count) across the per-100,000 axis | 16.7 min | 5.8 min | highlight → annotate "233 per 100,000" → compare Centro → reference 412 → filter → pull-back | 0 |
| stress-q | static | ✅ | ✅ | ✅ "raw count (412)" as a note on Centro | 12.2 min | 2.8 min | highlight → name "233 per 100,000" → compare Centro → annotate Centro | 0 |
| stress-ad | static | ✅ | ✅ | ✅ "o 13,25 punktu mniej niż Łódzkie" (the true gap) | 21.5 min | 9.0 min | highlight → compare Łódzkie | 0 |
| stress-ad | static | ❌ craft | — | — | 23.2 min | 13.1 min | (the 12B's text crashed the renderer, then its `format()` collapsed the labels, six attempts) | — |
| stress-ad | static | ✅ | ✅ | ⚠️ true, but "Suma: 3023" is a sum of per-100,000 rates | 14.0 min | 4.2 min | highlight → name "3. miejsce" → compare Śląskie → bracket of whole → filter top 3 → pull-back | 0 |

**Static bar runs: 6/7 completed, 3/7 pass KTD11 strictly, 5/7 counting the two ⚠️.**

### The baseline, re-judged under the same rule (per-type kit, 2026-10-25)

| Run | Verdict | Looked at |
|---|---|---|
| stress-q 17:58 | ✅ | Sul 233 accented |
| stress-ad 18:28 | ❌ | draws raw beds: Mazowieckie first, where the takeaway says third per resident |
| stress-p 18:43 | ✅ | bracket "The other five together: 180 million" |
| stress-q 21:46 | ✅ | Sul 233 accented |
| stress-ad 21:59 | ❌ | every label "0,004" |
| stress-p 22:13 | ✅ | bracket "Total trips of the next five: 180" |
| stress-ad 22:29 | ✅ | per 1,000, Mazowieckie third accented ("per 1,000" not printed) |

**5/7 under KTD11** (the "9/9" counted completion and headline only). The baseline draws one or two gestures per plate;
the gesture kit draws three to six, and every defect it showed came from one of those extra gestures.

### Working pass (stopped and fixed as it went)

| Story | Format | Kit | Outcome | What the render or log showed |
|---|---|---|---|---|
| Lisboa | web | `dbc0cb7d0` | ✅ (superseded) | `beat.mjs` typed its rows after three crashes on `data.json` |
| Lisboa | web | `6fdb27744` | ✅ ✅ | controls 214/394 and 214/96 |
| Lisboa | scrolly | `6fdb27744` | ✅ ❌ | no highlight → every bar grey; pull-back card said nothing of the takeaway |
| Lisboa | scrolly | `df3ed5129` | ✅ ✅ | Lisboa accented on every card |
| China | scrolly | — | ❌ storyboard | twelve turns of talk, `record_slot` never called |
| China | video | `d1eb9dfff` | ✅ ✅ | no aggregate drawn (the U11 defect); others drawn in a light accent (fixed) |
| Lisboa | static ×2 | `d1eb9dfff` | ✅ ✅ ×2 | |
| stress-q | static | old | stopped | a true note (412, another column) refused, and the fix offered was false |
| stress-q | static | `f6730bef7` | ❌ craft | read `stories/stress_q_…` six times over |
| stress-ad | static | `f6730bef7` | ✅ ❌ | "13% fewer" drawn; the gap is 3.3 % |
| stress-ad | static | `17a7a4e39` | ✅ ⚠️ | two copies and three notes on one row |
| stress-ad | static | — | ❌ storyboard | the journalist's off-menu choice looped ten turns |
| China | scrolly | `df3ed5129` | ❌ craft | five names in one string → a chain of false fixes |
| stress-q | static | `da67f9756` | ✅ ✅ | "28 more", "raw count: 412" |
| stress-ad | static | `da67f9756` | ✅ ✅ | two accents (the regions ahead), subject grey |
| China | scrolly | → `210e2b07d` | ✅ ❌ | shipped "12,289.037 more than the 11,652.21" |
| China | "scrolly" | `210e2b07d` | ✅ ❌ | moved to web on a "Yes."; repair delivered "12,289,037,000 … is more than the 12,289,037,000 … of the next five" |

### Fixes, each with a test that fails when it is removed

| Commit | Defect | Fix |
|---|---|---|
| `6fdb27744` | typed rows after `data.json` load errors | load error answered with `data.json`'s shape; typed rows refused |
| `d1eb9dfff` | subject grey without a highlight; empty pull-back card | subject accented when no highlight (4 formats); a figureless card carries the takeaway |
| `52e59e8d2` | storyboard silent, no slot | 3 silent turns with no slot → ask for `record_slot` field by field |
| `f42f1838f` | video's other rows in a light accent; Kosovo as an aggregate | neutral rows; `OWID_KOS` accepted |
| `f6730bef7` | a true figure from another column refused, false fix offered | `rowFacts`; a value printed once |
| `17a7a4e39` | story folder misspelt | `_` for `-` resolves; refusal names the folder |
| `585274378` | "13% fewer" passed as a share | a compare's percent is its gap |
| `df3ed5129` | crowded row | one note, one copy per row on a still plate |
| `da67f9756` | off-menu choice looped | harness records the journalist's catalogue type |
| `4b042f5af` | rows in one string; "(12B)" loop | listed rows read as rows; magnitude suffixes |
| `3bef31b03` | fixes swapping one false figure for another | fixes offer only what the gesture draws; far → note dropped |
| `210e2b07d` | "60% more" for 151 % more; bracket on one row under a card naming five | direction from the note's word; bracket rows from its words |
| `444b1c607` | "12,289.037 more than the 11,652.21"; grouped decimals misread | a figure stated as a gap is the gap; grouped decimals read |
| `83f980f64` | journalist moved off scrolly; repair printed China's total as the five's | the journalist's format kept; true figures of other rows never swapped in |
| `9205a3490` | (after the clean pass, not measured) `${96}` printed; a list in `mark`; a rule at another column's figure; a number crashing the still renderer | words coerced and `${x}` unwrapped; `mark: [..]` read as marks; such a rule refused |

### Success Criteria

- **Lisboa in all four formats through the gesture kit — met.** static (clean pass, U11), video (U11), web, scrolly:
  `done`, headline faithful, the share (214 of 394) and the Porto ratio drawn.
- **China in video and scrolly — met, scrolly only with repair.** Video without repair (no aggregate drawn). Scrolly
  reached `done` once in the clean pass, after five repairs, with true text; its four earlier scrolly runs failed
  (storyboard, craft, a false card, a move to web).
- **The 7 static bar runs re-pass under KTD11 — not met.** 3/7 strictly (5/7 with the two ⚠️), against 5/7 for the
  re-judged baseline. The static default stays the per-type kit.
- **Two stories of one type get different staging — met.** Lisboa: share bracket and Porto compare. stress-q: a name,
  a compare, the raw count from a second column. stress-ad: the third place named, the regions ahead filtered. China:
  the next five bracketed, then compared.

### Open, for Rémy

1. **A bracket "of the whole" over rates** prints a sum of rates ("Suma: 3023") or a share of it; seen three times.
   Refuse it when the measure is a rate? The kit cannot tell a rate from a count without the unit.
2. **One accent:** two highlights left the subject grey (stress-ad). Keep the subject always accented?
3. **Words are checked through their numbers only.** A true figure under a false label passes; rank words are
   checked in English only.
4. **Repair delivers, but rarely and riskily.** Two repaired deliveries: the first (old kit) printed a false note, the
   second (clean pass) was true. Repair stays on; its fixes no longer invent a figure, but the evidence is one run.
5. **Label collapse is still a refusal** ("format() prints … as only … labels"): under the never-fail rule the kit
   should choose the decimals itself.
6. **The storyboard** cost three of the 17 working runs (silent slot, menu loop, a move off scrollytelling); fixed, not re-measured
   across many runs.

## Static re-measure after the review decisions — 2026-10-28

Rémy's decisions applied (`37e14c039`): the subject always accented, a bracket or count over a rate refused,
rank words in the stories' languages, decimals chosen by the kit. Measured with **seeded runs** (`--seeds`, the
storyboard of an earlier run laid in, `bb7ade813`) and **stopped at the craft render** (`SPLASH_STOP_AFTER_CRAFT=1`,
`af7f72971`): a run is 2–13 min instead of 12–24.

**First seeded pass** (`37e14c039`; delivery still on): Lisboa ✅ ✅, stress-q ⚠️ ✅, stress-ad ⚠️ (repaired) / seed
artefact (no `SUBJECTS.md`) / ❌ (the 12B rounded the rates to whole numbers: eight bars of 4). Each gesture-kit miss was a
kit defect, fixed: a plate's own note printed the raw value ("204.97512437810946"), an empty note counted as a note,
rows rounded until they tie were drawn, a note was read at ten times the drawn value (`02b954653`, `69b348265`).

**Second seeded pass** (`69b348265`…`a2ecb57c5`, stopped at the render):

| Story | Craft | KTD11 (looked at) | Gestures |
|---|---|---|---|
| Lisboa | 13.2 min | ✅ | highlight → bracket of whole "214 of 394 million" → compare Porto |
| Lisboa | 1.8 min | ✅ | the same three |
| stress-q | 4.0 min | ✅ | highlight Sul → compare Centro "233 vs Centro's 205" → annotate Centro "Highest raw count (412)" |
| stress-q | 2.6 min | ✅ | the same three |
| stress-ad | 8.0 min | ✅ | highlight → compare Śląskie "Śląskie wyprzedza Mazowieckie (405 vs 388)" → annotate Łódzkie "402" |
| stress-ad | 8.6 min | ⚠️ repaired (true; the note lost its unit) | highlight → compare Śląskie "o 1,62" |
| stress-ad | 38.3 min | ✅ | highlight → annotate "Najwięcej łóżek w liczbie bezwzględnej" → compare Śląskie |

**6/7 pass KTD11 without repair, 7/7 true**, against **5/7** for the per-type baseline re-judged under the same rule.
Fixed after the pass (`b1afbc011`): a unit base after "na"/"per" ("na 10 tys.") was read as a figure; a check()
refusal now says an inverted condition may be the cause (the 38-minute run lost three attempts to one).

## Phase 2 — every family, lean seeded measurement (2026-10-27/28)

Gemma 4 12B Q4_K_M on the local llama-server, seeded runs (`eval/seed-matrix.ts --lean --run`, storyboard laid in,
stopped at the craft render, fallback off). For each family, its first type in static plus one more format chosen by
rotation, and the proportional symbol map in static. A run ends at 15 min. Pass = a render that every guard and the
gesture core accept (the KTD11 rule without the human judgment of the plate; plates looked at: beeswarm, calendar
heatmap). Raw lines: `results/2026-10-27-phase2.jsonl`, `results/2026-10-28-phase2-reruns.jsonl`.

**18/27 pass.** Six failures in the first pass were our own defects. Each was fixed, then its run was re-run:

| defect | fix |
|---|---|
| marks written as `{ t: 1988 }`, fixed one entry per refusal (area looped 40 min) | `3446735a1` |
| an area of readings the 12B added up itself | `987eded77` |
| 24 seeds' claim fields failed G1 (invented shapes) | `39083b316` |
| a gantt row with no run inside the axis was refused (never-fail rule) | `b8fd8e92c` |
| video seeds lost their size; a profile beat keyed by columns got "undefined" as its fix | `d2ca6cc4e` |
| the proportional symbol run had no MAPTILER_KEY | environment |

Every other failure was a model error, and in each case the core's refusal was the correct one:
- cartogram static: false threshold note, then highlighted the wrong country;
- connected-scatter static: derived weight miscomputed;
- connected-scatter scrolly: rows in the wrong shape;
- marimekko static: a note figure not drawn;
- small-multiples static: `check` missing;
- small-multiples web: inverted check;
- bullet static: the French takeaway's "Pologne" against the data's "Poland";
- bullet scrolly: wrong series;
- gantt static: no render in 15 min.

Also fixed along the way:
- a Position filter now rings every row it keeps (`80715f726`);
- a `check()` that prints the same decimal twice is asked for a tolerance (`e15c170b3`).

**Decision:** the families that failed every format they were measured in (xy, multiples, paired) go back to their
per-type kits by default (`MEASURED_OFF`). The other 11 families, including length, keep gesture kits as the default
in all four formats.

**Limits:**
- one type per family and one run per cell, so a family's other types are covered by unit tests and hand renders only;
- paired's two failures are model errors against a sound kit, so it is a candidate to re-measure on another type
  (lollipop) before it is turned off for good;
- six geo map video kits are built but were never rendered as mp4;
- left open: the Inde/Chine compare note sits far from its bracket (beeswarm), and the calendar heatmap draws its
  compare connector across the whole grid.

## Phase 2, second pass — after the free harness fixes (2026-10-28)

The same lean matrix plus the proportional symbol map, `SPLASH_GESTURES_ALL=1` so xy, multiples and paired run on
their gesture kits as in the first pass. Fixes in force:
- output cap `1b7ce2115`;
- fold at 20,480 tokens, keeping 4,000, with last-turn narrowing `867073f69`;
- `record_gestures` `2d18ba340` / `18b3bcab8`;
- `check()` in code `4fff9fc89`;
- strict title figures `56ddea02c`.

The pass exposed three defects of the new tool, fixed mid-pass (`c12f2057e`, `38693db00`, `1cc175a8f`):
- a set could not be given as one mark;
- composed names were not known;
- recording re-rendered pages and videos, which cost minutes per call.

The 17 cells those defects distorted were re-run; their last run counts. Raw results:
- `results/2026-10-28-phase2.jsonl`;
- `results/2026-10-28-phase2b-reruns.jsonl`.

| | first pass | second pass |
|---|---|---|
| static | 8/14 | **10/14** — gained bullet, cartogram, small-multiples, gantt; lost calendar heatmap, proportional symbol |
| web, video, scrolly | 10/13 | **5/13** — kept beeswarm video, cartogram video, gantt video, marimekko web; gained small-multiples web |
| total | 18/27 | 15/27 |

The new failures in web, video and scrolly come from the typed tool's extra step: write `beat.mjs`, record the
gestures, render.
- **Area web:** the 12B never recorded its gestures (refused: `missing gestures`).
- **Histogram and sankey scrollys:** looped on one refusal.
- **Parallel-coordinates video:** a syntax error in `beat.mjs`.

**Decision (pre-made, G0):** keep `record_gestures` in static, where it gains, and give web, video and scrolly back their
inline `gestures`. Then re-measure those 13 cells before the thinking-on check.

## G0 — free-fix re-measure closed, thinking checked (2026-10-28)

**Animated formats after `4e87ddee9`.** Typed `record_gestures` is kept for stills only; pages, scrollys and videos write
their gestures inline. Re-measured: **6/13** (`results/2026-10-28-phase2c-animated*.jsonl`).
- **Passed:** beeswarm video, bullet scrolly, cartogram video, likert web, marimekko web, parallel-coordinates video.
- **Failed:** area web (data read), calendar web (note figure of other rows), connected-scatter scrolly (no render in
  time), gantt video (beat.mjs never written), histogram scrolly (code error), sankey scrolly (invented
  "Germany – Nuclear", the failure the typed tool stops in static), small-multiples web (note figure not drawn).

| | first pass | after the free fixes |
|---|---|---|
| static | 8/14 | **10/14** |
| web, video, scrolly | 10/13 | **6/13** |
| total | 18/27 | **16/27** |

Every failure is the 12B's, and the refusal named it. One run per cell, so a cell's result varies between passes:
- gantt video passed in pass 2 and failed in pass 3;
- bullet scrolly failed in pass 2 and passed in pass 3.

**Thinking on** (`SPLASH_THINKING=on`, llama-server `--reasoning-budget 400`): the 7 static cells checked, which all
passed with thinking off, went **0/7** (`results/2026-10-28-g0-thinking-on.jsonl`).
- **Failures:** beat.mjs never written (2), broken JavaScript (likert), wrong data read (bullet, sankey), a highlight
  off the takeaway (cartogram), the analyst's hash text read as data (histogram).
- **Stopped early:** the last 3 cells were stopped once the result was decided.

**Decision (KTD4):** thinking stays **off** for every arm (teacher, student, dataset). To report to Tom (his question 4).

## U11 — held-out set and stock baseline (2026-10-28/29)

Held-out stories (`training/heldout.json`, `d3e1d808c`):
- r8 and real-gwis, as before;
- three that the stock 12B fails, or passes only sometimes:
  - `gx-connected-scatter` (xy) and `gx-small-multiples` (multiples): both failed every format in the lean measurement;
  - `stress-t-europe-recycling` (web choropleth).

Stock 12B, full runs to delivery, shipped defaults (thinking off, gesture fallback on, xy, multiples and paired on
their per-type kits), 45-minute cap, **one run per story**. The two gx stories were re-run once after their sheets
gained the as-of date (`08abfe2a7`); their first runs stalled on `effectiveDate`, a defect in the sheets.

| story | result |
|---|---|
| r8 | ✅ delivered, headline faithful (35 min) |
| real-gwis | ❌ cap at craft (stacked area) |
| gx-connected-scatter | ❌ cap at craft; the last render refused by a guard |
| gx-small-multiples | ⚠️ delivered, **headline not faithful** |
| stress-t (web) | ❌ cap at craft (web choropleth) |

**Baseline: 1/5 faithful completions.** Raw: `results/2026-10-28-u11-baseline.jsonl`.

The plan asks for at least three runs per story. They are moved to U9, where both arms run on one RunPod pod at least
three times each (KTD8), because local full runs took 20–45 minutes apiece (Rémy, time). This single local run
confirms the selection.

## G1a — lean static matrix on the launch runner (2026-11-07, route `llama-server`, local 12B)

Runner aligned with Tom's launch (T1): window 65,536, fold 32,012, watchdog 16/12/6, thinking off. Same 14 static
cells as G0, one run each, 15 min cap, `SPLASH_GESTURE_FALLBACK=0`, gesture defaults as they stand (xy, multiples
and paired on their per-type kits — G0's second pass ran `SPLASH_GESTURES_ALL=1`). Pass = G0's rule: the last
render accepted by every guard and the gesture core, exit 0, no `NaN` in its output. Raw lines:
`results/2026-11-07-g1a-static.jsonl` (first attempt), `results/2026-11-07-g1a-static-r2.jsonl`.

**13/14, against G0's 10/14.** Gained calendar heatmap and proportional symbol (G0's two losses), kept the rest;
lost parallel coordinates (model error: `export const entities = entities;` after 18 writes, the load refusal named
it and the model never repaired it — a Tune candidate in `TUNE.md`).

The first attempt measured one cell and stopped, which produced three fixes:
- area looped 80 turns re-recording one gesture list with a `reference` drawn at `NaN`, and every accepted repeat
  reset the 12-turn bound (`4e885ef75`: a repeat is not progress unless a file was written since);
- a registry `ConnectionRefused` in `bun install` ended the matrix (`7953a9b58`: three attempts, a cell that cannot
  start is recorded and the matrix goes on);
- a `reference` with no value (`a237414d2` refused it; the 12B then resent the same list nine times and never
  rendered the cartogram, so `7cad760ab` reads the value from the note's figure in code, or drops the gesture).

**Limits:** `7cad760ab` landed mid-rerun; only small multiples and the cartogram re-run (650 s, pass, the re-run
counts) started on it, the other twelve ran on `a237414d2`. One run per cell.

## G1 — the lean matrix's web, video and scrolly cells (2026-11-07, route `llama-server`, local 12B)

Same runner and rules as G1a, `--further` (13 cells, one family each, formats by rotation). Raw lines:
`results/2026-11-07-g1-further.jsonl`, `results/2026-11-07-g1-further-fix.jsonl`. Pass = the model's last render
accepted (G0's rule); a cell the driver's repaired render (`SPLASH_GESTURE_REPAIR=1`, the core's own fixes) delivered
is counted apart, as in G0.

**7/13 by the model, 8/13 delivered (cartogram video repaired), against G0's 5/13** (G0 ran `SPLASH_GESTURES_ALL=1`;
xy, multiples and paired ran here on their per-type kits, so the comparison is indicative). Passed: area web, beeswarm
video, bullet scrolly, calendar heatmap web, marimekko web, parallel coordinates video, sankey scrolly.

| Failed cell | Owner | What |
|---|---|---|
| connected scatter scrolly | Harness → fixed | the kit refused the data's shape ("every entity's x fell"); card 3 is now left out instead. Re-run: the refusal is gone, the cell fails on the model's own `check()` repeated 5× (TUNE) |
| small multiples web | Harness → fixed | the kit refused 2 years ("needs at least 3"); two years now draw a slope per panel. Re-run: the refusal is gone, the cell fails on `announce()` lacking the option's label |
| gantt video | Tune (watch) | one generation ran 7,632+ tokens until the 15 min cap; output cap is Tom's 16,384 |
| histogram scrolly | model, cap | 15 renders, varied refusals and runtime errors (`counts["0–4"]` key with an en dash), cap reached before the driver's repair could run |
| diverging stacked bar web | model | ends on the web page verification (labels), not on gestures, so the repair does not apply |
| cartogram video | delivered by repair | the session ended on a refused note ("40,0 %" of a count); the repaired render passed |

**Limits:** one run per cell; the two fixes (`connected-scatter` scrolly and `small-multiples` web kits, never-fail
rule) were verified by re-running the cell — the refusal no longer occurs — not by a unit test: no test renders a
per-type kit. Three cells hit the 15 min cap (Rémy's bound), which also skips the driver's repair.

## G2 — T3 on the 26B-A4B, run locally (2026-11-07, route `llama-server`, `local26` arm)

Rémy chose the local 26B over OpenRouter for T3 (free, the Mac is the target): `ggml-org/gemma-4-26B-A4B-it-GGUF`
Q4_0 + mmproj Q8_0, same `serve/llama-server.sh` (64k, q8_0 KV, reasoning budget 400). Full runs to delivery, gesture
fallback off, **15 min cap** (Rémy's bound; U11's 12B baseline ran with 45 min), one run per story. $0 spent.
Gold gates: delivered, headline faithful, last render exit 0, no code repair, no fallback.

| story | 26B local (15 min) | 12B, U11 (45 min) |
|---|---|---|
| stress-p (Lisboa) static | ✅ gold, 8.6 min | ✅ |
| stress-t recycling, web map | ✅ gold, 10.6 min | ❌ |
| r8 static | ❌ cap at craft: refused "two readings for Pedelecs at 2025", data.json never filtered | ✅ |
| real-gwis static | ❌ cap at craft (stacked area) | ❌ |
| gx-connected-scatter (full sheet) | ❌ cap at craft: filtered to 1 entity, refused (3 to 20) | ❌ |
| gx-small-multiples (full sheet) | ❌ storyboard blocked by a harness defect (below); after the fix, cap at craft: low-carbon share computed as 0 for every panel, same refusal 7× | ⚠️ headline not faithful |

**2/6 gold** against the 12B's 1/5 on the held-out five (2 counting Lisboa). The storyboard takes 6–9 min on every
story and the 15 min cap stops four runs inside craft, so the craft misses are measured on 5–6 min of craft.

Misses by owner:
- **Harness (fixed, `77721b0e6`):** `record_claim` refused a correct `shape: "none"` six times because the
  journalist said "Aucune de ces formes"; ownership of a closed-list value now accepts the shape named in the
  journalist's language. Test fails without the fix. Re-run: the storyboard passes.
- **Operator (mine):** the first held-out pass gave the two gx stories the matrix's short sheets (no claim, intent or
  confirm answers), so the scripted journalist answered "I don't know." until the bounds; re-run on the `.full` sheets.
- **Model / cap:** r8, real-gwis, connected-scatter, small-multiples craft. Each refusal names the field and a value
  that works; whether the 26B repairs them given more than ~5 min is not measured.

### G2 addendum — the four capped stories re-run with a 30 min cap (2026-11-08)

| story | 26B, 30 min |
|---|---|
| real-gwis static | ✅ gold, 14.4 min (render exit 0, no repair, no fallback) |
| gx-connected-scatter (full) | ⚠️ delivered, render exit 0, headline not faithful. Replayed: `beat.mjs` gives the takeaway word for word as the title's first form (the `applyStoryboard` guard holds it), then two shorter forms in French although the storyboard says `language: en`; the plate's ladder took the second form ("headline 2"). With the takeaway as the only form the plate refuses: no rung leaves 84 px of plot with 16 names |
| r8 static | ❌ 30 min cap at craft: the plate still draws other columns' values (357, 347, 331) under the claim on `Getoetete_Pedelecs_ab_2014`; the refusal names the column every time |
| gx-small-multiples (full) | ❌ stopped at framing after 4.5 min: the 26B wrote "I've recorded your takeaway" four times without calling a record tool (the run before got past storyboard, so this is not deterministic) |

**3/6 gold** with 30 min where needed (Lisboa, recycling web map, real-gwis); the 12B's U11 baseline is 1/5 on the
held-out five. The cap explains one of four (real-gwis); the other three are not time.

Misses by owner:
- **Open question (doctrine vs gate):** the plate's ladder may shorten the headline (doctrine, `shared/chart-beat/type-at-size.mjs`), while the gold gate wants the takeaway drawn verbatim. The model's miss is the language of the shorter forms.
- **Model:** r8 (repair ignores a refusal naming the column), small-multiples (prose record claims, see TUNE.md).

## G3 — T4 model ladder, first rung: the 12B on the held-out five (2026-11-08)

Local 12B (`stock` arm, Q4_K_M), route `llama-server`, k=3, 30 min cap (the 26B's re-run bound), fallback off, $0.

| story | 12B, k=3 | 26B, k=1 (G2) |
|---|---|---|
| gx-connected-scatter (full) | ✅✅✅ gold | ⚠️ headline shortened in French |
| gx-small-multiples (full) | ✅ 1/3 (two delivered with the headline not drawn verbatim; one stopped in delivery after 12 turns without a record) | ❌ framing |
| stress-t recycling, web map | ❌❌❌ cap at craft: chart-web verification refused 3–6 failures each time (labels too long) | ✅ gold |
| real-gwis static | ❌❌❌ cap at craft: continent and World rows refused as aggregates, a running total, one beat.mjs never written | ✅ gold |
| r8 static | ❌❌❌ cap at craft: the same refusal as the 26B (draws 357, 347, 331 or 1357, … under the Pedelec column) | ❌ same |

**12B: 4/15 runs gold, 2/5 stories at least once. 26B: 2/5 stories (k=1).** The two models pass different stories:
the 12B the two scatter-family seeds, the 26B the web map and the stacked area. r8 fails on both with the same
refusal, so by K2 it is the harness's to replay first (the refusal is not understood by either size), not Tune's.

Per the plan, smaller rungs (E4B, LFM3) run only if the 12B passes the held-out stories at least as often as the
26B's gold rate: 27 % of runs against 40 %, so not yet. Proposed student for now: the 12B; the 26B's lead is in craft
on web maps and stacked areas, the 12B's in the storyboard of the two seeded stories.

### r8 replayed: the refusal was the harness's (2026-11-08)

Both sizes were refused until the cap for drawing exactly what the storyboard asked: the pedelec column (the claim)
beside bicycles without a motor (the comparison). `assertDrawsClaimColumn` took every value outside the claim column
as foreign. Fixed in fc7581b29: values one other column of data.json holds pass while the claim column is drawn too
(three tests; the acceptance one red before). The kept 12B beat replays clean (24 values).

Re-run on the 12B, k=1: **delivered, render exit 0, 1182 s, 2 refusals** — but `headline=false`: the takeaway (204
characters) is the title's first form, and the plate drew the second, "Pedelec fatalities vs. non-motorized
bicycles". Same case as the 26B's connected scatter, now in English: a plate-shortened headline. It joins the
question for Tom (does a shortened form, in the storyboard's language, count as faithful?). r8 leaves TUNE.md.

### real-gwis replayed: four harness defects, then gold on the 12B (2026-11-08)

Same method as r8: replay each refusal, fix the harness when the refusal is its own, re-run once (12B, k=1, 30 min cap).

| Run | Outcome | What it showed | Fix |
|---|---|---|---|
| 1 | production, capped | the aggregate guard refused the aggregates the takeaway names ("Africa", "World") | `08ca68140` named aggregates pass |
| 1 | — | the running-total guard read blank `code` cells as zeros and named the `code` column | `08ca68140` text columns and blanks skipped |
| 2 | production, capped | a plate of continents alone was refused as "regions mixed among countries" | `664ab8fba` |
| 3 | delivery, REPAIRED | the "World" series summed every row of each year (3,104,880 drawn in 2012, 1,027,500 held) — no guard saw it | `1794d2efd` a series named like a row draws that row |
| 4 | delivery, clean | the model renamed the sum "Rest of World" (every row but Africa, 2,494,770 in 2012) and passed | `c2b9a1336` no composed series or stack exceeds the year's total |
| 5 | **gold** (1472 s, 2 refusals in the beat, both recovered) | stacks the six continents as data.json holds them | — |

Both new guards replayed over the kept beats: 18 pass, 2 refused (the two wrong real-gwis beats), 0 false positive;
the 26B beat passes. Gold here is the gate's gold; looking at the plate still shows three defects no guard owns yet:
2026 is drawn although the standfirst says "2026 excluded as incomplete"; the y axis reads 0–1,250 for values in the
hundreds of thousands (no "thousands" in the unit); one annotation reads "962,619 · 6.8 %" with no words.

#### Looking at the gold plate (2026-11-08)

The gold run above still printed wrong figures. Five defects, all the harness's, fixed in `430f2576e` and `ff8b2bf1f`:
the time kits stripped ",000" from whole ticks as decimals (1,250,000 drawn as 1,250, every format); the note guard
offered the nearest pool figure regardless of meaning (Africa's 60% share of 2015 for "49% decline", where the readings
fell 11.4%) — a percent named as a change now answers only to the compare's own change; a bracket printed
"962,619 · 6.8 %" with no words (now "962,619 in 2022 · 6.8 % of 2012–2026"); a year the limits exclude was drawn
(all 8 kept real-gwis beats drew 2026 under "2026 excluded"; 0 other kept beat refused); the offered fix dropped a
minus ("-48%" offered as "68%", a fall printed as a rise). Re-run (1009 s): delivery, headline faithful, no repair,
axis in full figures; the storyboard now writes "2026 data is incomplete" and draws it; its compare note still carries
the dropped minus ("68% vs 2015 peak"), the defect the last fix closes.

Last re-run (1202 s): delivery, headline faithful, no repair, 2026 left out under "2026 excluded as incomplete" (the
new guard refused it once, the model filtered the rows), the stack is Africa over "World - Africa" as data.json holds
them, axis in full figures, "~65% of world total" true (64.9%). One note still wrong: the guard offered "-43% since
2015" for the model's "-45%", the change read backwards (2015 against 2024); Africa fell 30.2%. Fixed in `f92b4ff3c`: a
signed or change-named percent on a compare answers only to the later reading against the earlier.

### A memory-sampled real-gwis re-run (2026-11-08)

Run for the hand-off's memory table, same setting. **Capped at craft, beat.mjs never written** (1802 s): the
model's first write was aborted after 14 min with no output kept, a second write sent content `"null"`, which
write_file wrote as a 4-character beat.mjs (fixed in `94dd28683`: a write carrying no content is refused with what
to give), and its last turn ran ~9 min into the cap. The non-ending generation is the model's (TUNE.md, now two
runs). So real-gwis on the 12B stands at 2 gold of the last 3 runs, not proved stable; k=3 would say.
Peak memory: llama-server 18.3 GB, harness under 200 MB (HANDOFF.md).

## Osaurus / MLX, first runs (2026-11-08)

Route `osaurus`: Osaurus 0.25.31 (Homebrew cask), `mlx-community/gemma-4-12B-it-OptiQ-4bit` rev `de9e1838…`, port 1337,
arm `osaurus`, `SPLASH_LOCAL_MODEL=gemma-4-12b-it-optiq-4bit`. Tool calls and image input work (smoke-tested).
Three real-gwis runs, 30 min cap, fallback off; none delivered.

| Run | Ended in | What cost the time | Harness fix |
|---|---|---|---|
| 1 | craft, cap | every `-` typed as `_` in run and story folders: five refused reads of `data.json`; a stacked area adding Africa to the world (refused, rightly) | `e27651ac7` path fold |
| 1 | storyboard | asked to record `interaction` three more times after it was set | `69b584034` repeat answered |
| 2 | storyboard, cap | **my own setting**: disk KV cache off ⇒ full prefill each turn (~2 min/turn). Not a model result. | cache back on, capped |
| 3 | storyboard 1,498 s | one turn ran 16,384 hidden reasoning tokens with thinking off (>10 min, 18 chars streamed); then 12 turns with no record | `2c9955ca4` 90 s cut |

Runtime facts measured: Osaurus refuses a request with no `model` (fixed in the journalist classifier); no request
or environment form of a reasoning budget is honoured (7 tried); `osaurus stop` stops the server but leaves the app
process alive (five accumulated, killed by PID). Disk: the block-disk KV cache wrote 21 GB in one run uncapped;
`cache.blockDisk.maxSizeGB: 8` in `~/.osaurus/config/server-runtime.json` held it at ≤8.9 GB, but local Time Machine
snapshots retain what it churns (free disk 57 → 16 GB over the day). Peak memory: Osaurus RSS 11.6 GB, footprint
9.9 GB, system wired 17.4 GB; harness ≤ 350 MB.

### Runs 4–6 on Osaurus (2026-11-08)

| Run | Outcome | What cost the time | Harness fix |
|---|---|---|---|
| 4 | craft, cap | 5 hidden-reasoning cuts (the watchdog worked; one turn had 9,739 chars of thought); the stack again added World and Africa to countries | `b64c302fa` names the total rows on read |
| 5a | void | the Mac slept: a 24 GB `sleepimage` filled the disk, the sampler stopped the run | runs now under `caffeinate -i` |
| 5 | craft, cap | refused for drawing 2026 (limits: "excluded"), then 20 min failing to edit the filter in; each whole read of the 3,900-row data.json cost ~32k tokens, ~200 s of prefill, four times | `f401109c1` drops excluded times; `d550b819c` reads a large table as a digest (~2k tokens) |
| 6 | **delivered**, headline faithful, 1,519 s, 3 refusals | craft 900 s (26 turns, median 39 s) | — |

Turn time, Osaurus vs llama-server, same story: storyboard median 5–8 s vs 3–5 s; a ~32k-token turn 195–256 s vs
207–248 s. Osaurus is not the slower server; the whole-table reads were the cost on both.

Run 6's plate draws 2026 although the limits say "2026 is incomplete" (not "excluded", which `dropExcludedTimes`
reads), so the last year plunges by half. Not gold until that is settled.

### Runs 7–11 on Osaurus, disk cache 2 GB (2026-11-09)

The disk was too full for the 8 GB block cache (Time Machine local snapshots kept every deleted cache file), so
`maxSizeGB` went to 2 for these runs.

| Run | Cap | Outcome | Note |
|---|---|---|---|
| 7 | 30 min | craft, cap | storyboard 859 s; 9 refusals |
| 8 | 30 min | storyboard, cap | 3 hidden-reasoning cuts; limits "2026 data incomplete" missed by the year drop (fixed `046763238`) |
| 9 | 45 min | craft, cap | the stack counted World with the continents; refused twice with the totals, not repaired in time |
| 10 | 45 min | **headline faithful, render made**, cap during delivery | 2026 dropped as the limits ask; the 2015 peak annotation draws two overlapping rules and labels |
| 11 | — | void | the Mac went on battery for 4 s; the run stops on battery since a low-power sleep wrote a 19.7 GB sleepimage and filled the disk |

Craft turn median: 39 s in run 6 (8 GB cache) against 60–72 s in runs 9–10 (2 GB), on contexts of 20–29k tokens.
Likely the smaller cache re-prefilling, not proved: the runs differ in other ways too.

### Runs 12–14 on Osaurus, disk cache back to 8 GB (2026-11-09)

After `1cd385355` (a compare naming one row twice is refused). On AC power, 45 min cap.

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 12 | **delivered**, headline faithful | 1,986 s | 5 | 2026 dropped; the World's 1,148,499 peak is labelled on Africa's mark; a zero "Rest of World 0" series is drawn and labelled |
| 13 | **delivered**, headline faithful | 1,454 s | 2 | 2026 dropped; "Rest of world 0" again; the compare's copy draws as a solid black bar at 2024 |
| 14 | **delivered**, headline faithful | 1,440 s | 5 | 2026 dropped; World's peak labelled on Africa's mark again; same black compare bar |

3/3 delivered (k=3 on Osaurus for the first time). Craft turn median 8–18 s against 60–72 s at 2 GB: the cache size was the cost.
Not gold: three plate defects recur and are harness work — a figure of another series labelled on the subject's mark,
a series that is zero in every year kept in the stack, and the compare copy painted black in a time stack.

### Runs 15–17 on Osaurus, after the three plate fixes (2026-11-09)

After `246cb53a9` (a stack total alone on one layer is refused), `b35b7c8ee` (a layer zero at every time is left out)
and `a1427568a` (the compare copy draws as a dashed outline). On AC power, 8 GB cache, 45 min cap.

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 15 | **delivered**, headline faithful | 981 s | 5 | gold: six continents stacked, Africa's 2015 note reads "689,651 of 1,148,499", no zero layer |
| 16 | craft, not rendered | 2,702 s | 4 | storyboard chose web; beat.mjs never read its points (`points` empty, then `t: null`), every final render refused |
| 17 | **delivered**, headline faithful | 1,152 s | 6 | not gold: "World peak: 1.15 million" on Africa's layer, and "Africa's count down 1%" for 2015→2016, where Africa rose 1.5% |

2/3 delivered, 1/3 gold. Run 17's two false notes passed guards with holes, fixed in `8f8467e9f` (a change word's
direction is read; a stack total written at a scale is matched). Run 16 is a craft miss on the web kit, not triaged yet.
Disk free fell from 31 GB to 16 GB over the three runs; `runs/` holds 1.5 GB of it.

Run 16 triaged: beat.mjs read `col("Entity")` and `col("Year")` where data.json names them `entity` and `year`;
the refusal never said which names exist. Fixed in `16eb2a980` (an empty or timeless reading names data.json's columns).

### Runs 18–20 on Osaurus, after `16eb2a980` (2026-11-09/10)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 18 | storyboard ran to its 20 min cap; craft cut by the 45 min run cap | 2,703 s | 3 | none |
| 19 | **delivered**, headline faithful | 2,262 s | 8 | gold: Africa's 2015 note "689,651 of 1,148,499", compare "41% lower than peak" (2015→2025, 689,651→406,220: −41.1%) |
| 20 | craft cut by the 45 min run cap, last beat never rendered | 2,702 s | 5 | none |

1/3 delivered, 1/3 gold. Both misses are time, not judgment: two storyboard turns in run 18 (864 s, 868 s) and one
craft turn in run 20 (859 s) streamed nothing until a run of `<|channel>thought` tokens at their end. The
hidden-reasoning cut arms on the first thought token, so it fired thirteen minutes late. Fourteen other empty turns
were cut at 90 s as designed (115–134 s wall). Fixed in the next commit: a turn that sends no word and no tool call
within 300 s of its request is cut and asked again. Osaurus wrote no log that says why it stalled.

### Runs 21–23 on Osaurus, after `a668c30a4` (2026-11-10)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 21 | **delivered**, headline faithful | 2,193 s | 5 | not gold: "peak: 689,651" on Africa's 2015; compare "down 41.1%" (2015→2025) is right |
| 22 | **delivered**, headline faithful | 1,319 s | 1 | not gold: "Africa's peak" on 2015; "up ~1.5%" (2015→2016) is right, and contradicts the peak on the same plate |
| 23 | **delivered**, headline faithful | 1,597 s | 6 | not gold: "Peak: 689,651" on Africa's 2015 |

3/3 delivered, 0/3 gold. No turn ran past 250 s, so the silent-turn cut never had to fire: whether it would have saved
runs 18 and 20 is not measured. All three plates call Africa's 2015 its peak; the world peaked in 2015 (1,148,499),
Africa in 2016 (699,806). No guard read the word. Fixed in the next commit: "peak" on one reading holds only at its
series' highest, or on a stack where the whole stack peaks and the note states its total. Replayed, all three kept
beats are refused with a value that works ("2015: 689,651", "Africa's 2015").

### Runs 24–26 on Osaurus, after `3ac3d26f5` (2026-11-10)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 24 | **delivered**, headline faithful | 1,373 s | 6 | not gold: "2015: 689,651" (the peak guard's own fix, taken) is right, but the compare 2016 vs 2015 says "up 1% since peak" |
| 25 | **delivered**, headline faithful | 1,847 s | 6 | gold on the figures: "689,651 of 1,148,499", "up 1.5%"; axis numbers without separators, and two one-event territories (Northern Cyprus, Akrotiri and Dhekelia) drawn as layers |
| 26 | **delivered**, headline faithful | 1,589 s | 4 | gold: "Africa: 689,651", "Down 41% from 2015" (Africa 2025 vs 2015: −41.1%) |

3/3 delivered, 2/3 gold. Over runs 21–26: 6/6 delivered, no stalled turn. Run 24's miss is the peak word again, this
time in a compare's note, which the guard did not read (it held single-reading notes only). Fixed in the next commit:
a compare's peak word is held on its earlier reading; replayed, run 24's beat is refused with "up 1% since 2015".

### Runs 27–29 on Osaurus, after `9f79f0dd5` (2026-11-10, on battery at Rémy's request)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 27 | **delivered**, headline faithful | 1,358 s | 3 | gold: "2015: 689,651", "30% lower" (Africa 2024 vs 2015: −30.2%) |
| 28 | stopped at the storyboard | 1,541 s | 1 | none |
| 29 | **delivered**, headline faithful | 1,724 s | 6 | gold: "689,651", "fallen by 41.1%" (Africa 2025 vs 2015) |

2/3 gold, and no plate since the peak guards carries a false figure (runs 25–27, 29). Run 28: the storyboard listed
treatments in prose without `show_candidates`; the scripted journalist answered "Area (and stacked area)." ten times,
and the 12B refused it each time on a rule it invented ("Static does not support Area"), never calling
`record_slot`. The session stopped on "no new record in 12 model turns"; the two resumes were cut for hidden
reasoning three times each. Fixed in the next commit: after three silent turns with a slot standing and nothing
chosen, the harness asks for `record_slot chosen` with the journalist's own words and narrows the turn to the record
tools; the tool, not the model, says what is reachable.

Battery: 100% at the start of run 27, 76% and charging at its end (the charger came back during run 27); no sleep image, disk 12–21 GB free.

### Runs 30–32 on Osaurus, after `06f1edb5e` (2026-11-10, on AC power)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 30 | stopped at the chart beat | 2,703 s | 2 | none |
| 31 | stopped at the chart beat | 2,704 s | 5 | none |
| 32 | **delivered**, headline faithful | 2,439 s | 6 | gold: "down 30% since 2015" (Africa 2024 vs 2015: −30.2%); "nearly half since it peaked in 2015" (World 2025 vs 2015: −45.5%) |

1/3 gold. All three storyboards closed (no repeat of run 28's stall). Runs 30 and 31 both stacked the World row on
the six continents it is the exact sum of (data.json: World = Σ continents at every year); the render refused the
doubled stack, and the 12B put World back after each of two or three refusals until the 45-minute cap. Fixed in the
next commit: a stacked layer that equals the sum of the other layers at every time is the stack's own total and is
left out, and a gesture marked on it moves to the beat's entity at the same time, where the existing guard turns a
total written on one layer into "part of total". Replayed on run 30's beat, the render then asks for
"689,651 of 1,148,499", a refusal the repair loop applies.

### Runs 33–35 on Osaurus, after `00205ed15` (2026-11-10, on AC power)

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 33 | **delivered**, headline faithful | 2,703 s | 4 | gold: "2015: 689,651"; "up 1% since 2015" (Africa 2016 vs 2015: +1.5%, a compare the repair moved off 2026) |
| 34 | **delivered**, headline faithful | 1,222 s | 2 | gold: "689,651 events" on Africa 2015 |
| 35 | **delivered**, headline faithful | 1,198 s | 3 | gold: "down 41%" (Africa 2025 vs 2015: −41.1%) |

**3/3 gold: the target batch.** No plate carries a false figure. Neither new mechanism fired: no storyboard reached
the "nothing chosen" nudge (run 33's first storyboard session stopped on "no new record in 12 model turns" and its
resume closed the gate), and no beat stacked World on the continents. The batch therefore shows the pipeline holds,
not that the two fixes were exercised; both rest on their tests and on the replay of run 30's beat.

Remaining form defects: the peak/total references the model writes ("World peak", "peak: 1.15 million") are dropped by
the repair rather than kept as "part of total"; run 33's compare is true but weak (+1% is not the story). Run 33 spent
2,703 s, at the cap, of which 962 s in the storyboard.

### Segmented runs on Osaurus, after `819c11c71` (2026-11-11, on AC power)

Full runs take 20–45 minutes; the craft and the storyboard were measured apart instead.

**Craft only** — five runs seeded from run 32's storyboard (`--seeds`, `SPLASH_STOP_AFTER_CRAFT=1`), stacked area:

| Run | Time | Plate figures |
|---|---|---|
| c1 | 1,431 s | end labels only (one refusal: points at one time) |
| c2 | 1,330 s | end labels only (one refusal: World row added for 2015 alone, stack doubled) |
| c3 | 723 s | "0.69 of 1.15 million", "Down 30% since 2015" (repaired) |
| c4 | 1,367 s | "689,651 of 1,148,499"; end labels unformatted ("406220.0") |
| c5 | 1,324 s | "689,651 of 1,148,499" (repaired) |

5/5 plates rendered, none with a false figure. Run 30's fix fired through the render's guard ("of 1,148,499" in c4,
c5). c2 escaped it: the 12B pushed one World point, from `data.rows.find`, and `dropStackTotal` required the total at
every time. Fixed in `007332244`: the total is judged at the times the layer is drawn. Two plates (c1, c2) carry no
annotation; c4's end labels print raw floats.

**Storyboard only** — five unseeded runs (`SPLASH_STOP_AFTER_STORYBOARD=1`): 550, 604, 965, 1,454, 1,418 s. The first
three closed the gate (r1 after one "no new record" stop). r4 and r5 hit the 20-minute storyboard cap with the same
cause: the 12B looped on `<|channel>thought` in a talk turn; the harness cut it at 90 s, but Osaurus generated on to
the 16,384-token request cap and the next turn waited behind it (r5: turns of 301 s and 610 s). The "nothing
chosen" nudge never fired. Fixed in `40e4a4ba1`: talk owners (editor, storyboard, designer, deliver) request 2,048
output tokens at most — 879 talk turns wrote 695 at most — so a loop ends server-side in about 70 s.

### Runs 36–38 on Osaurus, after `40e4a4ba1` (2026-11-11, on AC power) — the validation batch

| Run | Outcome | Time | Refusals | Plate |
|---|---|---|---|---|
| 36 | **delivered**, headline faithful | 2,680 s | 2 | gold: "down 30% since 2015", "peak: 0.69 of 1.15 million" |
| 37 | **delivered**, headline faithful | 1,387 s | 5 | gold: "Africa: 689,651", "Africa: 481,688 (down 30%)" (2024 vs 2015: −30.2%) |
| 38 | **delivered**, headline faithful | 1,497 s | 6 | gold: "up 1% since 2015" (weak), "peak: 0.69 of 1.15 million" |

**3/3 gold, second batch in a row.** The talk cap fired once (run 36's storyboard): a `<|channel>thought` loop ended
at 2,048 tokens and the session moved on two minutes later, where runs r4 and r5 had lost ten. Run 36 still spent
1,709 s in craft. Runs 36 and 38 printed end labels as "406220.0": the beat's compact format (406K) collapsed the
values and the legibility fallback added a decimal without grouping. Fixed in the next commit: whole values fall
back to grouped integers ("406,220"), checked on run 38's beat replayed with its delivered repair.

### Held-out batch on Osaurus (2026-11-11, on AC power) — four stories the harness was not tuned on

| Story | Variant | Outcome | Time | Where the time went |
|---|---|---|---|---|
| gx-connected-scatter | full | production, cap | 2,702 s | storyboard 1,246 s: the scripted journalist read the candidate menu as the takeaway question and the survey's "additional subjects" as the subject question |
| gx-small-multiples | full | **delivered**, headline **unfaithful** | 1,443 s | the plate's fit ladder shortened the title before it traded the grid |
| stress-t-europe-recycling | web-map | production, cap | 2,703 s | storyboard: empty turns cut at the 2,048-token length cap, answered "I don't know."; craft: the phone frame overflowed by 95 then 39 px, and the 12B passed only by cutting the journalist's limits |
| r8-german-road-deaths | static | headline faithful, cap during delivery | 2,702 s | craft 1,918 s: five rewrites against "the title states 214, which the drawn line do not contain" while 214 sat in the all-locations row of the pedelec column |

**1/4 delivered, 0/4 gold.** No miss was the model's alone; each traced to the harness and was fixed with a test that
fails without the fix:

- `579a043ec` — the scripted journalist answers the candidate menu with its treatment and declines the survey.
- `52ddf75ee` — a turn that ends with nothing said and no tool called is asked again, and stops after `sameFailure`.
- `f42111151` — the small-multiples ladder keeps the takeaway headline before trading the grid (replayed: full
  takeaway, 16 panels, deltas kept).
- `7a1c17037` — the web choropleth draws the last limits form on a phone (replayed with the full limits plus a short
  form: 211 checks, phone fits), and a phone-overflow refusal names the height and the shorter form instead of "a label
  too long".
- `ab1a3c9c4` — a title figure the drawn marks miss is located in data.json: column, row, and that its cells are
  strings.

Next: re-run the four, one at a time, on AC.

### Held-out batch 2 on Osaurus (2026-11-11, on AC power) — the same four, after the five fixes

| Story | Variant | Outcome | Time | The render, looked at |
|---|---|---|---|---|
| gx-connected-scatter | full | delivered, headline drawn | 1,939 s | **wrong**: the title is France's 11.8-point loss of share; the plate draws bioenergy against other renewables in TWh, labelled with ambiguous initials |
| gx-small-multiples | full | **delivered** | 1,836 s | **gold** |
| stress-t-europe-recycling | web-map | production, cap | 2,702 s | storyboard 1,348 s again (hidden reasoning cut three times); craft stuck on "no shape for Holland, Belgiumm…": rows keyed by country name |
| r8-german-road-deaths | static | delivered | 1,266 s (craft 344 s, was 1,918 s) | data right (36 → 214), but the axis starts in 1980: two thirds of the plate are empty years |

**3/4 delivered, 1/4 gold.** `headline=true` on the scatter only meant the title text was drawn. The three new misses
were traced to the harness and fixed with a test that fails without the fix:

- `d0a7e84ce` — a choropleth row keyed by a country name is refused with the code it takes ("Holland" → "NLD",
  "Belgiumm" → "BEL", closest: belgium), and the four choropleth contracts name `iso3Of(names, here)`.
- `1f6916cdb` — the time axis starts and ends at the years some series reads (r8 replayed: 2014–2025, both series).
- `bae2061a3` — the headline guard took 11.8 as the gap of two of the scatter's 64 marks; with that many marks 97 % of
  figures in range were "derivable". The sum-or-gap rule now counts only where it still excludes most figures (≤ 25 %
  of the drawn range, ≤ 200 marks); a figure no cell of data.json holds is named as computed, with the instruction to
  draw the computed measure. The kept scatter beat is now refused with that message.

Still open: stress-t's storyboard (≈ 1,350 s, hidden-reasoning cuts) and r8's "214 killed" / "36 killed" notes
touching the lines.

### Held-out batch 3 on Osaurus (2026-11-12, on AC power) — after `d0a7e84ce`, `1f6916cdb`, `bae2061a3`

| Story | Variant | Outcome | Time | The render, looked at |
|---|---|---|---|---|
| gx-connected-scatter | full | delivered | 2,094 s | **on topic, not gold**: axes are each country's share of the group's renewables and nuclear (France 61 → 47); the 11.8-point loss is in no mark or note; crowded labels in the lower-left; x axis ticks 0 and 20 only |
| gx-small-multiples | full | delivered | 1,362 s | **gold** (second time) |
| stress-t-europe-recycling | web-map | **delivered** | 1,994 s | right map, right classes; Macedonia (the lowest) marked but not labelled; storyboard still 1,275 s |
| r8-german-road-deaths | static | delivered | 2,113 s | axis 2014–2025 now; the series is named by its raw row label ("Innerhalb und außerhalb von Ortschaften"), the bicycle comparison line is gone, "36 pedelec riders killed" is struck through by the line |

**4/4 delivered, 1/4 gold** (from 1/4 and 3/4 delivered). Every run under the 45-minute cap.

**Fixes after batch 3**, each with a test that fails without it, each replayed on the kept beat and looked at:

- `b4b221bd5`: the headline guard matches a figure at the precision the title writes (11.8 is no longer met by
  Germany's 11.71). The kept scatter beat is refused with the computed-figure message.
- `5bab483a9`: a lone time series takes the beat's `entity` as its name, and its gestures follow. r8 now reads
  "Pedelecs 214", not the filter value of its rows.
- `3811aff9d`: a time still's notes step clear of the drawn lines, not only of each other. r8's
  "36 pedelec riders killed" now sits above the line.
- `0fc3c8c3a`: a map highlight that rings a place beside the subject also names it with its value. stress-t shows
  "Macedonia 18.4 %".

Still open: stress-t's storyboard (≈ 1,300 s). r8's bicycle comparison line: the model drew pedelecs alone, which
is a choice of the beat, not a harness defect.

### Held-out batch 4 on Osaurus (2026-11-12, on AC power, r8 paused mid-run) — after the four fixes above

| Story | Variant | Outcome | Time | The render, looked at |
|---|---|---|---|---|
| gx-connected-scatter | full | capped in chart-beat | 2,704 s | — |
| gx-small-multiples | full | delivered | 2,703 s | **not gold**: 11 of 16 countries, the subject (Denmark) dropped, TWh on one 0–550 scale where the takeaway is a share |
| stress-t-europe-recycling | web-map | delivered | 2,705 s | **gold**: "Macedonia 18.4 %" labelled |
| r8-chart-static-german-road-deaths-by-mode | static | capped | — | the run was frozen at 38 min and resumed past the cap; it does not count |

**2/4 delivered, 1/4 gold.** The same stories flip between batches (small-multiples gold in batches 2 and 3, not
in 4; the scatter delivered in 3, capped in 4): four batches on these four stories now measure the 12B's variance
more than the harness. Per the exit criterion set before the batch, one harness fix, then fresh stories.

- `fddeca0bd`: the small-multiples kits (static, web) refuse panels that leave out entities of data.json without
  `foldNote` or a "drawn of all" standfirst, naming the missing ones and pointing to the measure the takeaway names.
  The kept beat is now refused ("11 of the 16 … missing: Czechia, Denmark, Greece, Ireland, Portugal").

Owner of the rest (Tom's triage): drawing TWh where the takeaway is a share, and chart-beat running past the cap,
are the model's choices — **Tune**, not Harness.

### Fresh batch 1 on Osaurus (2026-11-12, on battery with a 30% guard) — four stories never run before

| Story | Result | Time | Triage |
|---|---|---|---|
| stress-x-tunisian-water | production capped (chart-beat) | 2703 s | **Tune**: the kept `beat.mjs` drops `gestures` from the default export after a `rows` redeclaration; the refusals already name the field and the fix. |
| stress-v-top-emitters | storyboard stopped (14 refusals) | 809 s | **Harness**, fixed in `3f7901620`: `record_subject` blamed a real id when only medium/format were "none"; the scripted journalist answered the survey-subject confirmation with its takeaway rebuttal. |
| stress-ad-polish-hospital-beds | delivered | 1733 s | Near gold: 8 of 16 voivodeships, said in the standfirst; title right. |
| stress-p-transport-ridership | delivered | 2126 s | Near gold: Lisboa accented, bracket "214 of 394 million". The "unattributed" credit is the sheet's own. |

Both delivered renders carry the compare gesture's copy (the compared length laid in the subject's
band, `DirectedGestureColumns.tsx` copies): it reads as a second bar inside the subject's. It is the
grammar working as designed, not a defect — whether it reads well is a design question for Rémy.

### Next rung: Gemma 4 E4B on Osaurus, the same four fresh stories (2026-11-12) — arm `osaurus-e4b` (`737e40658`)

Journalist classifier kept on the 12B so the instrument matches the 12B batch. stress-v's first run was lost to a pause
(killed, not suspended) and re-run from scratch.

| Story | E4B | 12B (fresh batch 1) |
|---|---|---|
| stress-x-tunisian-water | ❌ production capped, 2210 s | ❌ capped |
| stress-v-top-emitters (video) | ⚠️ delivered, 2208 s: the arithmetic is right (12,289 − 11,652 = 637), the fold says "11 / 215", but the unit has no "tonnes" ("12,289 million") | ❌ storyboard (harness, since fixed) |
| stress-ad-polish-hospital-beds | ❌ delivered, 2311 s, **not faithful**: draws absolute beds (Mazowieckie first) under a title that says per resident it is third; the rings on Śląskie and Łódzkie point at shorter bars | ⚠️ near gold |
| stress-p-transport-ridership | ❌ delivered, 1101 s: the two notes are in **French** on an English chart ("214 millions sur les 394 millions au total"), eyebrow in Portuguese | ⚠️ near gold |

**E4B: 3/4 delivered, 0/4 gold. 12B: 2/4 delivered, 2/4 near gold.** The exit criterion set before the batch
counted deliveries, and by it the E4B passes; by the renders it regresses on faithfulness. The 12B stays the student.
Tune candidates the two rungs share: choosing the measure the takeaway names (12B: TWh for a share in batch 4; E4B:
absolute beds for a per-resident rank), and the language of what the model writes on the plate.

### Next rung: Qwen3.5-9B on Osaurus, the same four fresh stories (2026-11-12/13) — arm `osaurus-qwen` (`c6a50097a`)

Tom's shipped main model (`qwen3.5-9b-optiq-4bit`, base, not his tuned r3). The journalist classifier and the editor
stay on the 12B. Run **segmented**, as Rémy asked: storyboard alone first, then craft alone
(`SPLASH_STOP_AFTER_CRAFT=1`), so a defect shows in ten or twenty minutes rather than at the 45-minute cap. Each
defect got a failing test, a mutation check and a commit before the next run.

**Storyboard (Gate 2), compared field by field with each story's sheet:**

| Story | Outcome | Fidelity to the sheet |
|---|---|---|
| stress-x-tunisian-water | DONE (qsb5) | all fields |
| stress-v-top-emitters | DONE (qsb6, after resume) | all fields; the credit "unattributed" came from the scripted journalist saying "Yes" to the desk's proposal (instrument, fixed `f385d8122`) |
| stress-ad-polish-hospital-beds | DONE (qsb6, after resume) | all fields; the subject held the comparison because the classifier misread the subject question (instrument, fixed `64d909796`) |
| stress-p-transport-ridership | DONE (qsb6, again qc2) | all fields |

**4/4 storyboards close, faithful.** The 12B on the same four: one stopped on a harness defect (stress-v, since
fixed). Getting there cost twenty-odd harness fixes, below; the runs that hit them stopped in minutes, not at the cap.

**Craft (chart-beat, static):**

| Story | Outcome | The render, looked at |
|---|---|---|
| stress-x-tunisian-water | stopped by hand (qc1) | not drawable: Arabic plate, and Splash has no Arabic typeface (Known limits). The second refusal was right: Sfax's value, in Eastern Arabic digits, drawn as 89,000,000 |
| stress-p-transport-ridership | rendered on attempt 3 (qc2, 2,286 s, 5 refusals, 109 turns) | **near gold on the numbers**: title "Lisboa alone carries 214 of the 394 million trips… more than twice Porto's 96 million", bars 214/96/31/28/14/11, Lisboa accented, bracket at 394. **Not gold on the language**: notes "214 contra 96" and "de 394", eyebrow "TRANSPORTE · PORTUGAL" in Portuguese on an English plate |

The Portuguese plate is Qwen writing in the data's language. Two of the refusals before attempt 3 were on that, one
string at a time; `3f68ad299` names every foreign string in one refusal (shorter standfirst forms included, never
checked before), and `6855c1ed9` reads notes too short for `languageOf` against a narrow list of non-English function
words. That list was scanned over the 238 beats kept so far: one new refusal (this plate), no false one; the broad
stopword lists would have made 21 ("per cent", "as", "CHE"). The eyebrow "TRANSPORTE" is still not caught (one word,
no function word).

**Harness fixes from this rung** (Tom's triage: each is routing the model could not do, moved into code):

- Storyboard routing: `f5351dbb5`, `8f8e4073b`, `48d83d5fd`, `b49dee6bf`, `ea49a695b`, `61dfc37cb`, `f28cc9f89`,
  `b25a229cf`, `4412a125f`, `b41c91ad3`, `0bcde0f32` (record the journalist's own words when the model rewords them),
  `8bd101fe5`.
- Reads that went nowhere: `6bbc391c8`, `3d2b1123f`, `1afd7b00b` (proof/ held finished beats of the eval stories),
  `39cfe3fa1`, `6c213a8c2` and `5314a09ea` (refuse a second read of an unchanged file or directory, naming the
  question to ask), `1f7e24264` (answer the hunt for the Datawrapper mapping with the producer question).
- Language: `2c728947f` and `7f650402a` — the journalist said "English." eleven times while Qwen proposed `fr` from
  the newsroom list; the nudge now names `record_language en` and leaves every tool on.
- Craft: `46595e9a4` (quote the whole closest passage of a near-miss edit, in any script), `3f68ad299`, `6855c1ed9`.
- Instrument (the scripted journalist, not the harness): `4e12175de` (a hung classification is asked once more),
  `f385d8122`, `64d909796`.

**Tune** (the model's, not routing): Qwen ignores a refusal that names the next step and repeats the call (three
rereads of `article.md` for placement after "do not reread"); it re-asks a question the journalist already answered;
it writes the plate in the data's language. Resume recovers the first two. These are what a procedure tune would
target (Tom's 26 examples, masked loss).

| | Storyboards (4) | Craft rendered | Faithful render |
|---|---|---|---|
| 12B (fresh batch 1, before the fixes) | 3 | 2 delivered | 2 near gold |
| E4B | 4 | 3 delivered | 0 |
| Qwen3.5-9B (after the fixes) | **4, all faithful** | 1 of 1 drawable (x stopped: Arabic) | 1 near gold on numbers, wrong language on 3 strings |

Not like for like: the Qwen arm ran on a harness twenty-odd commits ahead, segmented, with resumes. What it shows:
the storyboard is no longer the wall for a 9B model. What it does not show yet: a delivered Qwen render that passes
every guard on the first try. A re-run of stress-p on `6855c1ed9` is the check.

**Re-run qc3 (2026-11-13, on `6855c1ed9`):** storyboard DONE again (1,081 s), craft **287 s** (vs about 1,200 s in qc2),
1,418 s in all. One render refused, the next passed. The plate is entirely English: eyebrow "Transport · Portugal",
standfirst "Annual trips, in millions. One year only (2025); six city networks…", bracket "214 of 394", note "more
than twice Porto's 96", values 214/96/31/28/14/11, Lisboa accented. **Gold** on what the sheet asks; the credit
"unattributed" is the sheet's own. The compare gesture's copy inside Lisboa's bar is the same design question as in
the 12B batch.

### Stability matrix: bullet and bubble map × four formats, Qwen3.5-9B and the 12B (2026-11-13/14)

Rémy's goal for this rung: static, web, video and scrolly stable for charts **and** maps. One chart type
(`gx-bullet`) and one map type (`gx-proportional-symbol-symbol-bubble-map`), each in the four formats, both students,
seeded, `SPLASH_STOP_AFTER_CRAFT=1`, one cell at a time. Every final render was looked at and its figures checked
against data.json (Poland 13.8 → 31.1, +17.3 pts; the 100 largest plants 43.0 % of the capacity, 65 of them
nuclear; France 97 GW, UK 49, Spain 39, Germany 35, Russia 32, Norway 31; 72 nuclear sites, 69 at 500 MW or more).

| | Bullet static | web | video | scrolly | Map static | Map web | Map video | Map scrolly |
|---|---|---|---|---|---|---|---|---|
| **Qwen3.5-9B** | ✅ | ✅ | ✅ | ✅ | ⚠️ "880 sites nucléaires" (one plant's MW as the group's count) | ⚠️ "un cercle par centrale" under one circle per country | ✅ | ✅ after 3 empty passes |
| **12B** | ✅ | ✅ | ✅ (15-min cap, final render passed) | ✅ | ✅ after `bca6a130a` | ✅ after `e8388c532`, then unstable (below) | ✅ | ✅ |

**15 of 16 cells are stable on a first full pass; the bubble map web is not.** The 12B's web cell, re-run on its own
after each fix, failed a different way each time, every one a false plate that passed every guard of the day:

| Run | What the plate drew | Fix |
|---|---|---|
| matrix | two copies of the beat in beat.mjs | `e8388c532` names the second copy and the lines to delete |
| i13 | 41 of 46 countries, Syria filtered under a name data.json does not write; the review PNG showed the whole world | `14d1b2d2d` (UN official names), `2f1ffe2f1` (re-take the desktop picture after the page re-fits) |
| i14 | every fuel but Nuclear, under a subject that names the nuclear plants: France 34 GW for 97 | `c1184ed3f` refuses symbols that leave out every row of one category |
| i15 | stuck on two refusals that named the problem and no value | `64d4a465a`, `5ee4d261e` (the sentence to add: « Hors carte : Algérie, Irak, Maroc, Syrie, Tunisie. »), `f9a1d41e9` |
| i16 | **figures right** (France 97 GW, 41 drawn + 5 named off the map = 46), standfirst still "Un cercle par centrale" | `34aeecdd7` holds "one circle per X" to what the symbols sum |
| i17 | **figures right, standfirst right** ("Un cercle par pays", 41 drawn + 5 named = 46); after a "Suède 19.9 px under 22 px" refusal its own filter emptied `labelled`: no name on the map, and the prose reads "viennent ensuite ." | `0e1851bde` refuses a plate sentence whose spliced list or value came out empty |
| i18 | no render (45 turns, 2256 s): a first kit pass hit the 15-min cap on a legibility-floor refusal, then three passes stuck on "Unterminated string literal (line 162: `,)" — a stray backtick and comma after the closing "};", a shape the stray-quote refusal did not name | `e61250138` names that line and says to delete it |
| i19 | **renders, figures right** (France 97 GW, UK 49, Spain 39, Germany 35, Russia 32, Norway 31 — data.json; 41 drawn + 5 named off the map = 46; title true: the 89 largest of 8 900 sites, one hundredth, carry 40.8 %). Two passes (15-min cap each); the first final render was refused for 24 places left out unsaid. Alt: "Ces 100 premiers sites couvrent 100 %" — `ranked.slice(0, 100)` over the 41 country circles. Open: the standfirst is cut mid-sentence at every desktop width — the kit's caveat is the limits plus the required Mercator sentence (~330 characters), and `skills/chart-web` clamps it to one line above 1100 px | `f67b46bb1` refuses a top N stated to make up 100 %, in all four bubble-map kits |
**Choropleth static, both students (2026-11-14).** Story: « Sept pays européens dépassent 94 % d'électricité
bas-carbone — six au nord-ouest, et l'Albanie ». Checked against data.json (low-carbon ÷ total generation): Albania 100,
Iceland 100, Sweden 98.8, Norway 98.6, Switzerland 98.1, Finland 95.3, France 94.9 — seven at 94 % or more; next is
Luxembourg at 90.7 and Ukraine has no data. The title is true.

| Student | Run | What the plate drew | Fix |
|---|---|---|---|
| 12B | exit 0, 22 turns, 544 s | kept beat filters the seven ≥ 94 under the note "13 pays à 99 % ou plus"; the final repair offered "7 pays à 99 % ou plus" (99 passed on Sweden's 98.8 rounded, France kept at 94.9). The kept PNG shows only Albania in colour; replaying the kept beat with a true note draws the seven, so that PNG is not reproducible from the kept beat | `868c9866f`: a threshold on a filter must be reached by every kept place and by no other; the repair now gives "7 pays à 94 % ou plus" |
| Qwen3.5-9B | exit 0, 33 turns, 1051 s (three passes on a title-shortening refusal and a 15-min cap) | classes right, but the old guard forced its true "94 %" to "95" (the kept minimum rounded up): the filter keeps six, the legend's top limit reads 95 and the title says seven at 94 | `868c9866f` (same rule: 94 holds, 95 is no longer offered) |
| both | | "Albanie, 100.0 %" — an English decimal on a French plate | `2a051521e`: the plate's own words take a comma-decimal story's decimal mark |

Re-run after both fixes (12B, 2026-11-14): exit 0, 27 turns, 556 s, one pass. **The plate is true**: the top class
(94 % and over) holds exactly the seven of data.json — Iceland, Norway, Sweden, Finland, France, Switzerland, Albania —
the note reads "Albanie, 100,0 %" with the French decimal mark, and the breaks keep the model's own 94.

Qwen re-run (2026-11-14): exit 0, 13 turns, 795 s. Its filter listed six by hand, leaving out France (94.9 %), under
"6 pays à 94 % ou plus"; the threshold rule repaired the NOTE to "95" — true of the six, but the plate greyed France
under a title of seven at 94. `f8f0c9e98`: when every kept place reaches the stated threshold and some left out
do too, the filter is the error — the fix adds them to `marks`, and the count rule then writes "7 pays". Replayed on
the kept beat: two repairs, the seven drawn, France included.

Open: the beat's `check()` is replaced by code's `claimCheck`, which decides maximum/minimum/comparison claims only — a
"seven countries at 94 %" count in the title is held to nothing but the filter's own note.

**Tile cartogram web, 12B (2026-11-14).** Two passes, 20 turns, 1824 s: the first hit the 15-min cap before writing
beat.mjs, the second rendered. Figures checked against data.json: the mean by country is 65.09 % over the 40 reporting
countries (title 65,1 %, pull-back note 65,1 %), Russia 35.9 %, Ukraine shown as not reported. Open: the title's
second figure, "au kilomètre carré, à 44,9 %", is the seeded takeaway's — data.json has no area column, nothing on the
plate draws or derives it, and no guard asked; a tile cartogram cannot show it, so it is the storyboard's to drop or
the data's to carry. Closed by 26f9fb446: on a map whose values are percentages the headline guard now checks the
title's % figures too (the mean counts as a reading) and offers the title without the clause; replayed on the kept
beats it refuses 44,9 and passes both true choropleth titles. The bubble web kit's standfirst cut (Mercator sentence)
is closed by 77d3efae2: the sentence moves to the reading line, which chart-web folds into the readings disclosure.


The same pass carried the guards the web and video kits gained to the static (`.gestures`, the default) and scrolly
bubble-map kits (`20a46e5b6`), kept a point-map note off the plate's circles (`1489cef26`), and made `iso3Of`'s
refusal give the rename that works, once per name (`80a5a5a27`: the 12B had retried "Gerany"/"Belgiumm" eleven
times). Each has a test that fails with the fix removed.

**Triage.** Harness: the five rows above, all routing or guards moved into code. Tune: the 12B drops a category or a
place by hand-written filter lists, and Qwen spends passes before writing a first file — both a procedure tune's
targets. Open: the long craft turns (12B writes of 16k characters in 5–6 min, Qwen thinking past 30k characters) are legitimate work
the watchdogs cannot tell from a runaway.

**Step 1 — the two maps re-run after the fixes (2026-11-14).** First pass 0/3: the 12B looped on a stray `` `, ``
after the closing `};` (closed by 33777a91a, `trimStrayTail`), a spaced key broke a beat (d86f73513,
`quoteSpacedKeys`), the cartogram's two guards asked for opposite titles (2b33684ab), and the bubble web kit drew one
circle per country under a takeaway about sites, so both students stated site figures from country circles. That
last one is closed by d26fcd535: the web kit draws one circle per row (at most 1000, none under 1 px), `limits(cut)`
must print the threshold, and a circle wholly tiled by smaller ones may be missed by the pointer probe, nine in ten
must be found (906/985 at 1600x800).

| cell | arm | result | turns | wall | checked against data.json |
|---|---|---|---|---|---|
| bubble map web | 12B | rendered, 0 refusals | 7 | 645 s | 88 largest of 8 813 sites carry 41,3 %; cut at 61 MW, 7 828 left out; largest 6 000 MW (Ukraine), France's 5 460 MW |
| bubble map web | Qwen3.5-9B | rendered, 0 refusals | 12 | 624 s | the same figures |
| tile cartogram web | 12B | rendered, 0 refusals | 15 | 425 s | 40 reporting countries, mean 65,1 %; Russia 35,9 %; Ukraine not reported |

3/3. The cartogram counts `headline=false`: its title drops "au kilomètre carré, à 44,9 %", the clause no column of
data.json can carry (see above) — the eval's headline check still wants the whole takeaway. Caveat: the two bubble
beats stay within 14 lines of the worked example, which tells the same story; the cells measure that a student
follows the kit, not that it composes a different site story.

### Step 2: one type per family, static, Qwen3.5-9B then the 12B (2026-11-14/15)

Seeded runs, `SPLASH_STOP_AFTER_CRAFT=1`, one at a time on Osaurus. Every render was looked at and its figures
checked against the run's own `data.json`. Each batch ran the code of its start; the fixes below landed between or
during them.

| Cell (family) | Qwen3.5-9B turns · time · headline | 12B turns · time · headline | 12B render vs data.json |
|---|---|---|---|
| lollipop (length) | 44 · 880 s · yes | 14 · 281 s · yes | clean: China 2.87 → 8.56 (+198 %), USA 21.4 → 14.3 |
| stacked-bar (stack) | 14 · 333 s · no | 24 · 340 s · yes | compare note "+119 TWh contre +119 TWh pour la France" (France +50.1) → `071b748f0` |
| dot-strip (position) | 29 · 623 s · yes | 34 · 904 s · yes | clean figures (Poland 1.6 → 31.1); one turn spent 454 s in a `<\|channel>thought` token loop → `3905d43f9` |
| line (time) | 9 · 229 s · yes | 18 · 284 s · yes | clean (peak 46.2 Mt in 1973, 32.1 Mt in 2024); a refusal offered "1963 de 1963 : 29,1 Mt" → `3df346029` |
| pictogram-isotype (units) | 5 · 117 s · yes | 9 · 182 s · yes | clean: 16 + 6 + 18 = 40 countries |
| pie-and-donut (part) | 13 · 169 s · yes | 15 · 307 s · yes | clean: China 32.9 %, USA 13.3 %, ratio 2.5 |
| heatmap-matrix (cell) | 6 · 141 s · yes | 10 · 351 s · yes | "Islande : 13,5 % d'hydraulique": 13.46 is TWh, the cell is drawn at 70.7 % → `6bcc2dfb1` |
| locator (geo) | 53 · 935 s · no | 10 · 267 s · yes | clean (6 000 MW, the largest); Dnipro's dot sat on the subject's label → `3b87a6529` |

Qwen also ran the bubble map (19 · 252 s · headline no). Fixes from the Qwen pass, in order: `579634157`,
`18a14932a`, `eb59ea145`, `53b89b999`, `421fa0774`, `f25fef26f`, `4fd6c05a5`, `7e6942c2e`, `2a5637e2b`.

Triage of the 12B pass: five Harness fixes (guards and kits, each with a test that fails when the fix is removed),
nothing for Helper. Tune candidates: the 12B re-sent an identical successful `record_gestures` 16 times after a
refusal on the dot-strip; English place names (Kyiv, Bucharest) on a French locator; "NPP" left untranslated.
Still open, minor: a stray "533" label on the stacked bar after its note was dropped.

Reading: on static, both students now produce a figure-true plate in all eight families. The 12B is slower per turn
but needs fewer turns than Qwen on lollipop and locator; Qwen is faster where it gets it first time. The defects
left are not wrong figures but wording (Tune) and placement (minor).

### Step 2b: one representative per family in web, video and scrolly, the 12B then Qwen3.5-9B (2026-11-15)

Seeded runs, `SPLASH_STOP_AFTER_CRAFT=1`, one at a time on Osaurus, 18 cells per student. Every render was looked at
and its figures checked against the run's own `data.json`.

| Family (story) | 12B web · video · scrolly | Qwen web · video · scrolly | Figures vs data.json |
|---|---|---|---|
| likert (diverging stacked) | rendered ×3 | 10 · 37 · 21 turns, rendered ×3 | exact (France nuclear 67.7, fossil 5.1, renewable 27.2) |
| beeswarm | rendered ×3 | 5 · 56 · 9 turns, rendered ×3 | exact (6 countries above 20 t, 0.55 % shown "0,6 %") |
| area | rendered ×3 (web on rerun) | 14 · 35 · 13 turns, rendered ×3 | exact (3 158; 1 575.1; peak 46.2 in 1973; 32.1 in 2024) |
| marimekko | rendered ×3 | 32 · 20 · 16 turns, rendered ×3 | exact (1 637.5 TWh; coal 200.9 = 12.3 %; DE+PL 99.5 %) |
| calendar heatmap | rendered ×3 | 26 · 14 · 35 turns, rendered ×3 | exact (31 days above 20 °C, 18 Jul–17 Aug; August 22.2) |
| tile cartogram | rendered ×3 (web, video on rerun) | 74 · 72 · 96 turns, **none** | 12B exact (65.1 by country; Russia 35.9) |

The cartogram takeaway's second clause ("44,9 % au kilomètre carré") needs each country's area, which `data.json`
does not hold: the 12B dropped the clause, as the headline guard offers (`guards.mjs` `droppedFigureClauses`); Qwen
kept restating 44.9 in video, crashed its own beat on a null mean in web (`sum()` called on the mapped row objects),
and lost the scrolly to gesture refusals.

Fixes from the pass: `be8b16b7f`, `6b806ffe4`, `a823ae0e1`, `1cdc03c5d`, `cc754442d`, `a91fc0be1`, `0d5f0ae99`.

Open, by triage:
- Tune: English country names on French pages (both students); the limits card placed last in a scrolly (12B);
  re-sending an identical call after a refusal (12B); one empty 16 384-token generation (12B, 849 s); Qwen keeps a
  figure the guard asked it to drop; "11 août : 25,5 °C" stated without "the warmest day of August" (Qwen video).
- Harness: a beat that throws while loading is answered with `data.json`'s shape even when the throw is a null in
  the model's own arithmetic — the refusal should name the beat's line instead; the calendar key breaks at 19 while
  the claim's threshold is 20.
- Seed: the cartogram story claims a figure its data cannot produce.

Reading: the 12B renders all six families in all three moving formats with exact figures; Qwen renders five of six,
in fewer seconds per cell where it succeeds, and fails only where it must drop a clause of the journalist's own words.

### Step 3: delivery measured, area story × four formats × both students (2026-11-15)

The journalist's sheets for this leg (`approval`, `delivery: owned-file`, `closing`) were missing from `eval/sheets/`:
a first batch ran ~5 h with every run looping on "I don't know." at the approval gate. Measured instead one cell at a
time, sheets read from `SPLASH_SHEET_DIR` (`4019dd02b`), seeded from the designer leg where a kept run existed and
watched at each gate. Every export was opened and its figures checked against the run's `data.json`.

| Cell | Result | Turns · seconds | Export |
|---|---|---|---|
| 12B static | delivered | 163 s | svg + png + HANDOVER |
| 12B web | delivered | 165 s | html + png + HANDOVER |
| 12B video | delivered | 164 s | mp4 + final frame + frames.svg + props.json |
| 12B scrolly | delivered | 167 s | html + 4 card PNGs |
| Qwen static | delivered (designer leg) | 22 · 432 s | svg + png |
| Qwen web | delivered (designer leg) | 18 · 388 s | html + png |
| Qwen video | delivered (full cell, craft → deliver) | 56 · 846 s | mp4 21.2 s + final frame |
| Qwen scrolly | delivered (full cell), on the second deliver session | 55 · 616 s | html + 4 cards |

Figures, every export: 49.9 % after 1986 over 38 years, 3 158 Mt stock, peak 46.2 in 1973, 32.1 in 2024 — exact.

Fixes from the pass:
- `11dd8d0d7` — a seeded designer or delivery leg had no `BRIEF.md`, so `completionState` refused every approval
  (`currentBriefBinding` needs its `planVersion`/`findingIds`).
- `a269df13b` — a kept run now keeps `export/`.
- `5cc5c2fcf`, `51b39754a` — the handover alt was the first `aria-label` in the render ("Le stock entier", a gesture's
  label); now `<desc>`, then the `role="img"` figure, then the root svg. Replayed on four real renders.
- `86b23e303` — `read_file` on a PNG returned its bytes as text (Qwen's static designer leg: 308 s against the 12B's
  59 s); it now refuses and names `look` with the same path.
- `57988e71b` — Qwen called `offer_forms`, then ended its turn with no word; the journalist was sent "" and the
  session stopped at "no first record in 16 model turns". The forms the tool listed are now what the journalist sees.

Open, by triage:
- Skill (`skills/deliver/scripts/format-handover.mjs:140-155`, not ours to edit): files are described by extension
  only — a video's `frames.svg` is called the vector file "à donner au CMS", `props.json` "livré avec ce visuel",
  and each scrolly card PNG "une copie matricielle"; the cards are listed 2, 3, 1, 4.
- Tune: the video alt is the title, not the alt sentence the static carries (the video render has no `<desc>`).
- Harness, fixed after the pass (`0df72df32`): Qwen guessed paths in every designer and delivery leg —
  `beats/beat-1/` for `beats/1/`, and `skills/…/references/` under the story folder.

Reading: delivery completes in all four formats for both students once the journalist's answers exist; the
remaining defects are in the handover text the skill writes, not in either model's choices.

### Step 4b: the cartogram re-judged on Qwen3.5-9B after the seed decision (2026-11-15)

Rémy kept only the 65,1 % in the takeaway (the 44,9 % "au kilomètre carré" clause could not be computed from the data).
Four static runs of `gx-cartogram-area-distortion-and-tile-cartogram` on `osaurus-qwen`; each failure was read at its
first gate and fixed before the next run.

| Run | Outcome | Cause | Fix |
|---|---|---|---|
| 1 | refused | the title's 65,1 is the marks' mean; the guard accepted only a mark or a pair | `02ec1174e` the marks' mean is a figure the plate carries |
| 2 | same failure 3x | the recorded `gestures.json` said "Russie, 12 %"; Qwen edited beat.mjs, which the kit no longer reads | `3ac35ffca` a gesture refusal on a recorded staging names `record_gestures` |
| 3 | no new record in 12 turns, then refused | `render_beat("beats/1/beat.mjs")` refused (7 turns lost); its measure left `other_renewables` out (mean 65,01) and the refusal said to compute a measure it was already computing | `c3c77998f` a file path names its beat; `3d38112bf` a near-miss mean names the average and the columns |
| 4 | **crafted**, 7 turns, 162 s | — | — |

Run 4 checked against data.json: 40 tiles drawn and Ukraine as no-data, Russia 35,9 % (noted 36 %), mean 65,09 %
(title 65,1 %), legend breaks 40/60/75/94. One editorial weakness is left to tuning: the pull-back note gives the same mean twice
("moyenne par pays : 65,1 % ; moyenne par tuile : 65,1 %").

## H1: place names in the story's language (2026-11-15)

Owner: `skills/analyst` (865252336). On a story whose `language` is not English, `build-data.mjs` gives
the column of names a sibling `<name>_<lang>` derived from the ISO alpha-3 column (`Intl.DisplayNames`),
keeps the source's name for any code that is no country, and records the column in DATA-NOTES.md.
Tests: `skills/analyst/test/place-names.test.ts` (3; the two French ones fail with the call removed).

Measured on one cell, cartogram static, Qwen3.5-9B (run 1794759842107, 9 turns, 322 s, 0 refusals):
the analyst wrote `entity_fr`, the beat read it and its RUS note says « Russie ». The plate draws
ISO codes on the tiles (the kit's choice) and no English name. The pull-back tautology from run 4
(« moyenne par pays : 65,1 % ; moyenne par tuile : 65,1 % ») did not recur: the note is now
« Moyenne par pays : 65,1 % ».

**Three more cells, one at a time (Qwen3.5-9B, thinking off).** Beeswarm static (run 1794761561698, 13 turns,
196 s): the six countries over 20 t drawn « Arabie saoudite », « Trinité-et-Tobago », « Bahreïn », « Koweït »,
« Brunei », « Qatar »; 6 countries and 0,55 % of people recomputed from data.json (printed 0,6 %). Area web (run
1794761776846, 26 turns, 927 s, stopped by the 15-min cap): `Entity_fr` read, eyebrow « Climat · Suisse », no
English name on the page (the one "Switzerland" in the HTML is a comment in the kit's runtime); 1 575,1 of 3 158 Mt
after 1986 (49,9 %) and the 1973 peak of 46,2 Mt recomputed.

**One regression caught and narrowed (86c693c2e).** A first widening (ca79a090e) also translated a column of country
names with no code. On the locator, 12B (run 1794761306248), the model then wrote
`places: cities.map((c) => ({ name: c.name, label: c.country_fr }))` and printed « Ukraine » for Kyiv, Kharkiv and
Odessa. Reverted to code-keyed only; a test holds it. The cities left in English (Kyiv, Bucharest) are **Tune** (T7):
the locator contract already takes `places: { name, label }` and the model never fills `label`; exonyms are editorial.

**Two follow-ups found by the same cells.** Bun's region table names CN « Chine continentale » in French; the press
writes « Chine » (0054c4a20, a per-language table of press names ahead of Intl, test fails without it). The area web
page printed the bracket's chip "= 1 575,1" beside the resting option « Le stock entier », which reads as "the whole
stock = 1 575,1"; Qwen spent its last ten minutes on that line. The chip now reads « 1 575,1 · 49,9 % »
(`gesture-time-web.mjs`, test fails without it).

## Thinking on Qwen3.5-9B (2026-11-15)

Tom's order is thinking before training. On the 12B it was measured on 2026-10-28 (7/7 → 0/7 with thinking on;
KTD4 keeps it off). Qwen had not been measured. Two static cells, one at a time, `SPLASH_THINKING=on`, compared with
the same cells run with thinking off the same day:

| Cell | Thinking off | Thinking on |
|---|---|---|
| beeswarm static | 13 turns, 196 s; the six countries over 20 t named and tinted | 4 turns, 103 s; `record_gestures` names six countries typed by hand (China, India, the United States, Russia, Saudi Arabia, Canada) where the beat's own `above` held the six over 20 t — five of them sit under the line the title draws |
| cartogram static | 7 turns, 162 s (run 4) | 10 turns, 388 s; title right (65,1 %), but `entity_fr` ignored for a hand-written name table, the alt says « 63,5 % en moyenne » (Ukraine's empty tile counted as 0 over 41) and the standfirst « 41 pays dont la production est rapportée » (40 are) |

The thinking itself was short (103, 79 and 663 characters in the beeswarm turns): it did not plan, it skipped the
reading the beat already did. **Verdict: thinking stays off on both students** (KTD4 holds). Two of two cells
lost a fact they kept with it off; the time saved on one was spent on the other. Triage: Tune (hand-typed lists
over the beat's own computation, same class as the 12B's filter lists); the alt's mean is a guard gap (alt is not
held to the headline figures), noted as H3.

## Local gold from kept runs (2026-11-15)

No model call. `eval/harvest.ts` reads the kept runs since 2026-11-14 and keeps a craft leg when its last render
passed, the takeaway is drawn, no repair or fallback carried it, and thinking was off (78698b54a: the thinking
measurement's beeswarm, 1794762737021, typed the wrong six countries and had passed every other gate). Held-out
stories are excluded. Each candidate is then re-rendered under today's kits and guards (MapTiler key sourced):

| | Runs |
|---|---|
| craft legs since 2026-11-14 | 91 |
| harvest candidates | 67 |
| re-rendered OK, all four formats | 54 (static + web 32, video + scrolly 23, less the thinking run) |
| refused by a newer guard | 13 (Nuclear rows left out, "100 % of the whole", Syria cropped but drawn, a threshold note at 99 % with a place at 94,9 %, a scrolly baked for another stage size…) |

Two harness fixes came out of the re-render. H3 (d3d06f8ef) holds the geo-area alt to the title's figure check;
its first version refused "7 atteignent 94 % ou plus" on three choropleths, a count of places, not a measure
(7aab21f2d lets the alt count marks). The build step dropped 27 of 77 rows for an empty assistant turn: each was a
stall or token loop the harness cut and answered with a notice. `build_from_pi.py` now drops the cut turn and its
notice, keeping the recovered run (e61969800). Result: 71 sessions, 75 rows under a 32k cap (p50 ≈ 11k tokens by
the 3-chars estimate), 12B and Qwen about even, all four formats.

Hand-typed mark lists (T8) were scanned in `beat.mjs` and `gestures.json`: three literal lists, one the thinking
run (now excluded), two checked against data.json (the six over 20 t in the beeswarm, a year sequence in the area).

**Local training does not fit.** mlx-lm 0.32.2 has `gemma4` and `qwen3_5`. A LoRA smoke on Qwen3.5-9B 4-bit
(batch 1, grad checkpointing) crossed the 8 GB-free floor before its first step at 16k tokens and 8 layers (peak
footprint 10,4 GB while loading), and again at 8k tokens and 4 layers (guard stopped it at 7,3 GB free). With
the apps already open the machine leaves about 10 GB to the job; the 12B is larger. Gold examples can be made
locally; training them needs either memory freed for the run or a rented GPU.

Re-measured with the guard on macOS's own pressure level instead of free pages (the first guard did not count
the file cache macOS gives back). Apps left open, Qwen3.5-9B 4-bit, 8 layers, 8k tokens: loading and the initial
validation pass every time (val loss 2,992, 17 s); the first training step never completes. A guard at "warn"
stops at once, a guard on swap growth stops at +1,3 GB, and with only "critical" as the guard the step ran 654 s
before pressure turned critical (swap +0,9 GB). Training on this machine needs the apps closed, or a rented GPU.

Same smoke, apps still open, per model (mlx-lm 0.32.2, 4-bit, 8 LoRA layers, batch 1, grad checkpointing):

| Model | 1k tokens | 4k tokens | 8k tokens |
|---|---|---|---|
| Qwen3.5-9B | critical in 35 s, no step | — | critical, no step (563–654 s) |
| Gemma 4 12B | 3 steps in 39 s, pressure normal, ~140 tok/s | 3 steps in 150 s, pressure warn, ~120 tok/s | critical in 66 s, no step |

Qwen fails even at 1k, so its block is mlx-lm's training path for Qwen3.5, not memory headroom. Gemma trains, but
only up to about 4k tokens, and the gold rows are longer: median 9,264 tokens (max 49,835), with the system prompt,
tool schemas and first user turn alone at 3,250 (max 5,748). A 4k cap keeps almost nothing past the first answer,
so local training as-is would not teach the multi-turn behaviours T1/T3/T8 target.

### 2026-11-15 — T8 and T1 moved from Tune to Harness

Re-triaged by asking whether code can take the decision away from the model.

- **T8 (hand-typed set).** The thinking beeswarm drew a reference line at 20 t and highlighted six countries typed
  by hand, five of them under the line. `validateGestures` now reads a highlight or filter of several rows beside a
  reference line as one side of it: a set the size of a side (above, at or above, below, at or below) that is not
  that side is refused on `gestures[i].marks`, with the side's rows as the value that works. Test
  `test/gesture-set-threshold.test.ts` (4 cases, from the kept run's figures); mutation (guard disabled) → 2 fail.
  Limit: a hand list of another size still passes; the semantic check is size-anchored to avoid refusing a
  deliberate sub-set.
- **T1 (identical call).** Since the step-1 refusal, repeats fell to 1.7 % of calls, mostly an identical
  record_gestures right after a render, which re-rendered an unchanged still. The tool now returns the previous
  render with "identical to your previous call … not rendered again"; any beat.mjs write (refresh) clears it.
  Test `test/gesture-record-repeat.test.ts` (3 cases); mutations (short-circuit off → 2 fail; reset off → 1 fail).

### 2026-11-15 — triage T2–T7: what code can take

Question per item: can code remove the decision from the model? Measured on kept runs since 2026-11-01.

- **T2 (claimed record).** 12B: 65 claim nudges, half recovered; Qwen: 1. Forcing the call was tested on Osaurus:
  `tool_choice: "required"` and a named function are enforced by validation (HTTP 422 "The model completed without
  the required tool call"), not by constrained decoding. Stays Tune.
- **T3 (stall before the first beat.mjs).** 21 of 341 craft sessions were cut before a first write; 18 of those had
  streamed no word and no tool call (17 cut by the hidden-reasoning or silence limits, 1 at the 16 384-token cap),
  2 stock 12B runs were cut mid-`write_file`, and 11 sessions recovered. The premise "a long write that does not end" does not hold. Pre-seeding beat.mjs from the example was
  dropped: about 5 sessions in 341 would move, and every gold row teaches a first `write_file`. Stays Tune.
- **T6 (undrawn name).** 92 "is not a drawn row" refusals in 18 runs; 1 is a containment typo, 91 name another row
  ("2026 · Africa" vs "2016 · Africa", "2015 · World" vs "2015 · Africa"). No automatic repair is safe. Watch.
- **T7 (locator labels) → Harness.** `craft/_shared/place-labels.mjs` refuses a bare place on a non-English page when
  Natural Earth 10m populated places (5.1.2, public domain; 2 932 places whose name differs in fr/de/es/it/pt/nl/pl/sv,
  `craft/_shared/place-names.json`, built by `scripts/place-names.ts`) prints it otherwise, matched by data.json's
  coordinates (±0.25°) and spelling. The refusal gives both values that work (`label: "Kiev"` or `label: "Kyiv"`).
  Wired in the four gesture locator kits. Test `test/place-labels.test.ts` (8 cases); mutation (refusal off) → 3 fail.
  Replayed on the Qwen locator beat (`gx-locator-seeded-osaurus-qwen-1794693722817`) with bare places: refused on
  "Kyiv" → "Kiev"; with the example's labels kept: passes this guard.
- **T4 residue (tautological pull-back note).** A guard on a note repeating the title's figure was dropped: a
  reference line's note states the mean the title cites by design. Stays Tune.
- **H3** row in TUNE.md was stale: closed by d3d06f8ef.

## 2026-11-16 — live re-measure of T1/T7/T8

Seeded static cells, thinking off, one model at a time.

| Cell | Model | Run | Turns | Outcome |
|---|---|---|---|---|
| beeswarm | 12B | before d0e8f2882 | — | "Kuwait" refused by record_gestures; the reread then said "edit beat.mjs", 3 rereads, stop "same failure 3x". |
| beeswarm | 12B | after d0e8f2882 | 7 | T8 fired: Allemagne, Canada, Norvège, Turkménistan refused; computed set taken; French render. |
| locator | 12B | before 48261b7a2 | 10 | Render exit 0, but `label: c.name` bypassed T7: page printed "Bucharest". |
| locator | Qwen | before 48261b7a2 | 25 | Same `label: c.name` bypass. |
| beeswarm | Qwen | before 2f168824d | 7 | Set computed (T8 not needed), but drew `col("entity")`: "Saudi Arabia", "Kuwait" on a French page. |
| locator | 12B | gx-locator-seeded-osaurus-1794786931537 | 15 | T7 refused "Kyiv", then "Rostov"; final labels Kiev, Bucarest, Rostov-sur-le-Don. Exit 0. |
| locator | Qwen | gx-locator-seeded-osaurus-qwen-1794787218362 | 9 | Wrote `places: []` first: T7 not exercised. Exit 0. |
| beeswarm | Qwen | gx-beeswarm-seeded-osaurus-qwen-1794787363682 | 16 | Page-language guard refused 138 English names → `col("entity_fr")`; then T8 refused Chine/États-Unis/Russie/Australie beside the 20 t line → computed six. Exit 0, French. |

Fixes:
- **d0e8f2882** — a reread after a record_gestures refusal points back at record_gestures with the refusal, not at beat.mjs.
- **48261b7a2** — T7: a label equal (folded) to the source spelling is refused like a bare name; the refusal no longer offers the source spelling as a value.
- **2f168824d** — new: a drawn name read from column X when data.json carries `X_<lang>` with a different value, on a non-English page, is refused with `col("X_<lang>")` as the value that works. Lives in assertNoAggregates (all gesture families). Mutation: guard call removed → 2 fail.

Open: T1 not exercised in any of the 8 cells. T7 refuses one place per render (12B needed two rounds); could list all at once.

### T7 in one refusal (3f72c94e6), re-measured

| Cell | Model | Run | Turns | Outcome |
|---|---|---|---|---|
| locator | 12B | gx-locator-seeded-osaurus-1794825030802 | 9 (was 15) | One refusal named Kyiv, Bucharest and Rostov; one edit fixed all three. Exit 0, 217 s (was 284 s). |

## 2026-11-16 — teacher runs on the local 26B-A4B (T7/T8 cells)

Route llama-server, 26B-A4B Q4_0 + mmproj Q8_0, seeded, craft only, fallback off, 30 min cap, $0.

| Cell | Run | Turns | Outcome |
|---|---|---|---|
| locator | gx-locator-seeded-local26-1794825282159 | 7, 62 s | Wrote a FRENCH table without Rostov; T7 named it once; one edit; exit 0. |
| beeswarm | gx-beeswarm-seeded-local26-1794825350813 | 31, 657 s | Page-language guard refused `col("entity")`; then edit_file was sent write_file's `{ content }` twelve times, Pi's schema error never named write_file, the beat stayed unchanged under the same refusal; stop "same failure 3x"; recovered with write_file; exit 0. |
| beeswarm | gx-beeswarm-seeded-local26-1794826333766 (after ee9eca9f5) | 13, 116 s | Read `col("entity_fr")` first time; two note refusals (gap 38,2 → 38,0) taken; exit 0. Did not call edit_file, so ee9eca9f5 is not exercised live here. |

Fix **ee9eca9f5** — edit_file accepts `content` in its schema only to refuse it: "edit_file takes old_text and new_text,
not content: nothing was written. To replace the whole file, call write_file …". Tested through Pi's own
`validateToolArguments`; mutation (branch off) → 1 fail.

Harvest since 2026-11-16: 7 gold candidates (local26 3, 12B 2, Qwen 2), all static, 2 stories. The first 26B beeswarm
passes the craft gates but its session holds the twelve-call loop: not a gold row to train on as is.

## 2026-11-16 — moving formats (web, video, scrolly) on beeswarm and locator

Seeded, craft only, fallback off, osaurus, $0. Kits: beeswarm on gesture kits, locator on per-type kits (POINT_MAPS).

### Qwen3.5-9B, first pass

| Cell | Turns | Time | Exit | Notes |
|---|---|---|---|---|
| beeswarm web | 12 | 149 s | 0 | |
| beeswarm video | 30 | 379 s | 0 | edit_file loop on curly quotes (fixed 22e2bc781); a width disagreement Bun 206.29 px vs Chrome 210.98 px (`shared/chart-video/embedded-faces.ts:230`, out of scope) |
| beeswarm scrolly | 12 | 196 s | 0 | |
| locator web | 73 | 1790 s | 0 | own FRENCH_PLACE table; 5 vantage + 4 site-frame refusals; "La région" shows nearly all of Europe |
| locator video | 14 | 449 s | 0 | the film printed Bucharest / Kyiv: T7 guarded only the gesture kits (fixed 4e77e17ca) |
| locator scrolly | 98 | 1922 s | 1 | live guard "canvas undrawn" on every card — a kit defect, below |

Fixes:
- **22e2bc781** — `edit_file` / `edit_beat` match old_text with curly and straight quotes folded.
- **4e77e17ca** — T7 (`sourceSpelling`) in the per-type web and video locator kits (`printed: "name"` for the web kit, whose places print their name).
- **3256805b1** — locator scrolly drive: `scrolly-live` hands the reader its warm map once the warm is done
  (`handle.map = warmMap`); the drive confirmed its MapTiler label filter once, as a flag, on the FIRST map, so the
  reader got the style's 43 default country labels, in English, with white halos — counted as undrawn on a white
  ground. The confirmation now belongs to one map. The worked example failed the same guard on the seed's white
  ground; Qwen's beat re-rendered with the fixed drive: live guard 0 failures.
- **1efcb516e** — video locator: the kit's subject reading runs before the beat's own check; a point equal to the
  positions of data.json's lon/lat columns is named ("read Number(r[LON]), not Number(LON)"). Qwen's re-run wrote
  `lon: Number(LON)`, its check said "it stands in null" three times and the first session stopped.

### Qwen re-run after the fixes

| Cell | Run | Turns | Time | Exit | Notes |
|---|---|---|---|---|---|
| locator video | gx-locator-video-seeded-osaurus-qwen-1794833603575 | 69 | 1324 s | 0 | first session stopped on the column-index read (now 1efcb516e); second: T7 named Kiev, Bucarest, Rostov-sur-le-Don in one refusal, one edit, passed |
| locator scrolly | gx-locator-scrolly-seeded-osaurus-qwen-1794834929798 | 26 (was 98) | 459 s (was 1922) | 0 (was 1) | live guard green; five refusals, each taken (title form, river shape, empty card, empty note) |

Open, not harness-pi's to fix:
- The committed proof page `proof/scrolly-locator-zaporizhzhia` carries the same drive (identical copy): its reader
  gets MapTiler's default labels after the warm. The skill-side copy should be checked too (skills/ off-limits here).
- Width agreement Bun vs Chrome in `shared/chart-video/embedded-faces.ts`.
- Locator web: vantage refusals cost Qwen ~30 turns; "La région" frames nearly all of Europe.

### 12B (Gemma 12B, mv12, after the Qwen fixes)

| Cell | Run | Turns | Time | Exit | Notes |
|---|---|---|---|---|---|
| beeswarm web | gx-beeswarm-web-seeded-osaurus-1794835397961 | 28 | 392 s | 0 (repair loop) | gesture refusals taken; then 16 no-op edits after a verify refusal that said "fix the words" for a motion failure (now a9c3054e0) |
| beeswarm video | gx-beeswarm-video-seeded-osaurus-1794835791923 | 22 | 431 s | 0 (repair loop) | Remotion width agreement: "20 t : 6 pays" 206.29 px in Bun, 210.98 px in Chrome (2.3 % > 2 %), three times; same family as Qwen's |
| beeswarm scrolly | gx-beeswarm-scrolly-seeded-osaurus-1794836225101 | 11 | 484 s | 0 | clean |
| locator web | gx-locator-web-seeded-osaurus-1794836711472 | 32 | 1671 s | 1 | T7 refused "Rostov" correctly; the model's fix never landed: 10 of 11 edits had four leading spaces before `const FRENCH_PLACE` (now fad649df4); 15-min cap |
| locator video | gx-locator-video-seeded-osaurus-1794838384419 | 12 | 501 s | 0 | one T7 refusal naming five places, taken |
| locator scrolly | gx-locator-scrolly-seeded-osaurus-1794838887331 | 18 | 1399 s | 0 (second session) | first session: card 2 claimed a fact the file does not hold (refused, Tune), and title form 3 printed "Zaporizhzhia, NaN MW" (`biggest.mw` on objects carrying `value`), refused as "drops the takeaway's claim" without naming the NaN |

Fixes:
- **a9c3054e0** — web verify: when every failure is about motion (idle frames differ, rest does not restore), verify
  once more; a persistent motion failure now names the gesture, not the words. Measured residuals across kept runs:
  true reds ≥ 220 ‰ of pixels, flakes 0.07–2.1 ‰ — no clean threshold, so a second look rather than a wider one.
- **fad649df4** — `edit_file` / `edit_beat`: an old_text that only adds indentation before its first line, and that
  the file holds exactly once without it, is applied (new_text loses the same prefix).
- **f0f8ab29b** — `applyStoryboard` refuses any printed string (top-level fields, their forms, gesture
  note/card/label) that holds the word NaN or undefined, naming the field and index and the usual cause.

12B summary: 6 cells, 5 pass (two only after the repair loop), locator web failed on edits that never landed (fixed).

## 2026-11-16 — coverage before tuning: the harness's own difficulties, then the chart-type choice

Rémy (2026-11-16): cover the moving formats for every remaining family on both students before tuning, and read
each miss for what could be redesigned, not as pass/fail. Also: study whether choosing the chart type belongs in
code or in a narrow small model.

### Error classes across the kept moving-format runs, and the four redesigns they led to

Read across the kept web/video/scrolly sessions (scratchpad `errclass.py`), the largest repeated costs were not
craft at all but the student fighting the harness:

- **497005e45** — a reread was refused even after compaction had dropped the first read, so the model could no
  longer see the file it was told it had already read. Now refused only while that first read is still in context.
- **cda960ded** — the read tools' description named folders the session cannot read; Qwen tried them. The
  description now names only the session's own roots.
- **9e0ffed4b** — 48 of 227 old_text misses were edits the model had already applied (it retried the same edit
  after a refusal elsewhere). An edit whose new_text is already in the file, as whole lines, now answers as done.
- **13b68b083** — 33 repeat looks across 25 cells at a render whose bytes had not changed (Qwen histogram scrolly
  passed on its first render, then spent 12 turns looking again). A second look at an unchanged render, while the
  first is still in context, answers in text: judge from that look, stop if it reads right.

Each with a test that fails without the fix (mutation-checked). Remaining classes, to be read the same way:
true old_text misses (12B 66, Qwen 113), title/copy and gesture refusals, Qwen reads of paths that do not exist
(doubled story path).

### Qwen3.5-9B, mvq3 (histogram, gantt, sankey; after the four fixes)

| Cell | Run | Turns | Time | Exit |
|---|---|---|---|---|
| histogram web | gx-histogram-web-seeded-osaurus-qwen-1794841343251 | 26 | 258 s | 0 |
| histogram video | gx-histogram-video-seeded-osaurus-qwen-1794842084526 | 14 | 327 s | 0 |
| histogram scrolly | gx-histogram-scrolly-seeded-osaurus-qwen-1794842413307 | 18 | 502 s | 0 (12 of the turns were repeat looks: now 13b68b083) |
| gantt web | gx-gantt-web-seeded-osaurus-qwen-1794842917581 | 9 | 150 s | 0 |
| gantt video | gx-gantt-video-seeded-osaurus-qwen-1794843069604 | 4 | 139 s | 0 |
| gantt scrolly | gx-gantt-scrolly-seeded-osaurus-qwen-1794843210952 | 7 | 143 s | 0 |
| sankey web | gx-sankey-web-seeded-osaurus-qwen-1794843355913 | 14 | 177 s | 0 (one read of a non-existent beat.mjs, one reread refused) |

### Chart-type choice: code or a narrow model?

Today `show_candidates` takes two free candidates from the student; code canonicalises them, refuses
near-duplicates and checks `drawable`. In non-seeded storyboards the students' proposals were often generic or
near-duplicates (12B 31 ok / 9 refused calls, Qwen 22 / 1). The question is which part of the choice a small model
should make at all.

Probe (`eval/choice/`, both students on Osaurus, 39 gx seeds × 3 repetitions = 117 answers each). Gold = the type
the seed was written for — a harsh target, since a story usually admits more than one right type; 10 seed types
(radar, pictogram, beeswarm, marimekko, gantt, contour, population pyramid, cartogram, parallel coordinates,
streamgraph) are never in the top 2 of any table, by design of the sheet.

**Flat** (`flat-probe.ts`): free pick from the 40 catalogue names, or one intent from the 20 of `chart-choice.md`.

| | Qwen | 12B |
|---|---|---|
| free: gold in the two named types | 29 | 35 |
| one of 20 intents, story only | 15 | 26 |
| one of 20 intents, plus the seed author's intent line | 46 | 37 |

Both collapse onto attractor intents (Qwen: "compare composition" 34–40 times of 117; 12B: "before and after",
"composition", "rank"). The 9-column energy dataset alone pulls Qwen to composition, whatever the takeaway says.
A 20-way choice is too wide for either student; data shape cannot decide either — five datasets carry the 39
stories, so the takeaway is the only signal.

**Hierarchical** (`hier-probe.ts`): the coarse family comes from the journalist (simulated as the family of the
gold type's best intent; 7 families: compare categories, change over time, distribution, relationship,
part-to-whole, sequence or flow, location). The student then picks one intent among that family's 2–5, and —
measured on its own — one type among that intent's table rows given their use-when / not-when text.

| | Qwen | 12B | Code alone |
|---|---|---|---|
| intent inside the family (2–5 options) | **82** | **90** | 18/39 seeds = 54 of 117 (first option) |
| type: gold first | 50 | 63 | 57 (table rank 1) |
| type: gold in the two proposed | 83 | 91 | 87 (table ranks 1–2) |

Reading:
- The intent step is where a narrow model earns its place: 70–77 % against 46 % for code's default, and against
  13–39 % for the same model facing all 20 intents. Misses sit almost all in "compare categories" (5 options:
  rank vs several series vs gap vs deviation vs survey balance) and in location (locate vs regions vs field).
  Survey balance and deviation from a reference are partly detectable in the data and the comparison field — a
  later code narrowing.
- The type step adds nothing reliable over the sheet's own ranking (12B +4, Qwen −4 on the top two, out of 117).
  Code keeps it: deterministic, free, and the "why" is the table's use-when text, not prose the student invents.

Proposed design (Tom's "code > model for routing; the 2B makes the narrow decision"):
1. Journalist answers the coarse family (today's 4-way question widened to the 7 families, or code proposes
   location / time from the data's columns and the journalist confirms).
2. One narrow model decision: the intent inside that family, closed list, JSON `{pick}`. The student can make it
   now (12B 77 %); it is also the cleanest Tune row in the pipeline (story → intent number) and the natural slot
   for a 2B decision model later.
3. Code: drawable filter on the data profile, table ranking, two distinct candidates, use-when as the reason.
4. The journalist chooses between the two — the editorial decision stays theirs.

Not yet built: it changes `show_candidates` and the storyboard question; to be done after the coverage batches.

## 2026-11-17 — moving-format coverage on Qwen3.5-9B, family by family (mvq4–mvq47)

One cell at a time (seeded, `SPLASH_STOP_AFTER_CRAFT=1`, so `completed=false` is expected), each watched render by
render; a cell is stopped at the second repeated refusal, its story copied, the fault fixed test-first on the
decomposed element (mutation-checked), and the cell re-run. A cell passes on `headline=true, refusals=0` AND on
looking at the output (web: desktop page; video: an ffmpeg tile of the mp4, never the still alone; scrolly: the cards).

| Family / type | Web | Video | Scrolly |
|---|---|---|---|
| sankey | pass (mvq3, 14 t) | pass (mvq4, 13 t) | pass (mvq4, 27 t) |
| small-multiples | pass (mvq13, 23 t; mvq4–12 stopped or failed) | pass (mvq15, 8 t) | pass (mvq16, 21 t) |
| connected-scatter | pass (mvq19, 20 t) | pass (mvq20, 35 t) | pass (mvq22, 52 t) |
| lollipop (length) | pass (mvq25, 29 t) | pass (mvq26, 23 t) | pass (mvq28, 17 t) |
| stacked-bar (stack) | pass (mvq29, 40 t) | pass (mvq30, 4 t) | pass (mvq31, 7 t) |
| dot-strip (position) | pass (mvq35, 11 t; mvq32–34 stopped) | pass (mvq36, 28 t) | pass (mvq37, 15 t) |
| line (time-series) | pass (mvq38, 14 t) | pass (mvq39, 15 t; kit fix after looking) | pass (mvq40, 12 t) |
| pictogram-isotype (units) | pass (mvq41, 4 t) | pass (mvq43, 13 t; mvq42 stopped on a repeated refusal, 2 fixes) | pass (mvq44, 7 t; kit fix after looking) |
| pie-and-donut (part) | pass (mvq45, 8 t) | pass (mvq46, 13 t) | pass (mvq47, 17 t) |
| heatmap-matrix (cell) | pass (mvq48, 14 t) | pass (mvq49, 13 t) | pass (mvq50, 17 t) |
| calendar-heatmap (cell) | pass (mvq51, 25 t) | pass (mvq52, 17 t) | pass (mvq54, 27 t) |
| area-and-stacked-area (time) | pass (mvq90, 33 t) | pass (mvq92, 19 t; mvq91 shipped a false share, kit fix) | pass (mvq93, 16 t) |
| grouped-bar (length) | pass (mvq94, 18 t) | pass (mvq95, 12 t) | pass (mvq96, 10 t) |
| diverging-bar (length) | pass (mvq97, 19 t) | pass (mvq98, 16 t) | pass (mvq99, 14 t) |
| population-pyramid (length) | pass (mvq101, 19 t) | pass (mvq102, 28 t) | pass (mvq103, 17 t) |
| dumbbell-range-plot (position) | pass (mvq104, 8 t) | pass (mvq105, 7 t) | pass (mvq107, 8 t) |
| box-plot (position) | pass (mvq108, 12 t) | pass (mvq109, 9 t) | pass (mvq110, 12 t) |
| bump-ranking-over-time (position) | pass (mvq111, 35 t) | pass (mvq112, 19 t) | pass (mvq113, 22 t) |
| diverging-stacked-bar-likert (stack) | pass (mvq114, 7 t) | pass (mvq115, 19 t) | pass (mvq116, 14 t) |
| marimekko-mosaic-plot (part-to-whole) | pass (mvq117, 4 t) | pass (mvq118, 11 t) | pass (mvq119, 11 t) |
| treemap (part-to-whole) | pass (mvq121, 7 t) | pass (mvq122, 9 t) | pass (mvq123, 7 t) |
| parallel-coordinates (misfit) | pass (mvq124, 19 t) | pass (mvq125, 14 t) | pass (mvq126, 12 t) |
| radar-spider (misfit) | pass (mvq127, 11 t) | pass (mvq128, 10 t) | pass (mvq129, 18 t) |
| scatter-and-bubble (position) | pass (mvq130, 22 t) | pass (mvq131, 10 t) | pass (mvq132, 15 t) |
| slope-slopegraph (time) | pass* (mvq133, 8 t) | pass (mvq134, 17 t) | pass* (mvq135, 11 t) |
| streamgraph (time) | pass (mvq136, 13 t) | pass (mvq137, 28 t) | pass (mvq138, 14 t) |
| waterfall-bridge (part-to-whole) | pass (mvq139, 8 t) | pass (mvq140, 23 t) | pass (mvq141, 13 t) |

Reading:
- Every cell ends passing once the harness answers the failure it showed; none needed a model change. Turns fall
  sharply on the formats run after a family's web fixes (stacked-bar video/scrolly 4 and 7 turns).
- The one refusal every non-English cell still pays is the first render reading `entity` where the page prints
  `entity_fr`: 77 kit examples read `col("entity")`/`at("entity")`, each localizing its own way (some carry a typed
  FRENCH table). Not rewritten mechanically; costs one turn, self-corrected every time. Open (names-from-data).
- Polishing after the first passing render is the main turn sink (mvq36: the model reconciled the strip's printed
  +29,5 with a title's "30 points" for ~10 turns). Answered by printing what the kit draws on its own (f009b9f37,
  36d10bbac); mvq37, the first cell with it in scrolly, took 15 turns against 28 for the video.
- A passing cell can still carry a kit defect only the picture shows: mvq39 (line video, refusals=0) set the peak's
  note on the plateau beside it, its halo erasing the line. Fixed in the kit (f107996a0), re-rendered from the kept
  beat. Open: a level note wider than the free space beside the line still crosses it once (wrap to two lines).
- Two refusals that named no cause, both on mvq42 (pictogram video): a filter on `YEAR = 2023` where data.json
  holds only 2024 emptied `units` ("must be a non-empty array" twice), then blocks counted with inverted bounds
  noted "0 pays seulement" ("drop the note" three times: no figure is ever within half of 0). Each refusal now names
  the cause and a value (e94c01ee8, d29cf491c); mvq43 passed. mvq44 (scrolly, refusals=0) clipped "6 sur 40" at the
  stage's edge: the label column was measured while the label was still empty (368f0e6b2). Open, kit: the video
  prints the count twice ("6 6 pays seulement") and a stray spine tick shows one frame before the bracket.
- pie-and-donut: all three cells spent their first render on a shorter title form copied from the kit's own example,
  which the shorter-form guard refuses (fixed in the four examples, ce19df276; the cells ran before it). Seen, open:
  the web donut leaves India (3rd of 9) unlabelled at 1920x940 while smaller parts are named — its arc sits at six
  o'clock and the label below the ring needs a 1656px plot; the scrolly's 375px header kept title form 1 while a
  shorter form was available (one turn; mobile, after desktop validation).
- heatmap-matrix web (mvq48): two refusals ".chart-gesture-N changes nothing" on a filter written without a note —
  the control revealed an empty sentence, and the model could only answer by trading the filter for a reveal. The
  control now reveals its own pieces, and a matrix filter's carry the kept cells' span (18e356790). The page itself is
  clean: seven rows, three paths (hydro, nuclear, mixed) readable at a glance. Video and scrolly passed with no
  refusal; open, kit: the scrolly's prose card covers the compare's second cell (France · nuclear) on cards 2-4.
- calendar-heatmap web (mvq51): the first render was refused for the example's short title form, which drops the
  year (1c64a2ae0); the second passed and is the page kept. The model then kept polishing, rewrote the run's loop
  wrongly (17 days), and the trace-note guard answered with a broken value: matched by value alone, its 17 passed
  (the run ends on a 17th) and the length went into the start date, "du 31 août". Figures are now read by role
  (a92328e5d). Open, kit: the key's top class reads "≥ 19" against the takeaway's 20.
- calendar-heatmap scrolly (mvq53 stopped, mvq54 pass): mvq53 was refused twice for a title that "did not match
  the takeaway" — it did, but typed with the "ﬁ" ligature; mvq54 then lost one letter ("afilée"). The literal-title
  repair now compares NFKC-normalised text with straight quotes (dfae5f629) and forgives a slip of two characters
  when every figure matches (84c5b420b); a title one figure off is still refused.
- locator web (mvq55 stopped): the model walked its three radii between 130/320/800 and 470/1150/2900 for the
  whole cell, refused in turn for "site frames no peer" and "voisinage and europe frame the same window" — neither
  named a value. Both are now refused before the bake with rising radii computed from the peers' own distances
  (f8be30787); on mvq55's own beat it offers 500 · 650 · 1300, which pass both checks.
- locator web (mvq56 stopped): the model took those radii and was refused, after the bake, for a 1.77x step —
  vantage.ts asks each frame to be twice the last, and the offer ignored it. On this data no ladder of four removes
  fits under the file's 3766 km. The offer now holds the 2x step, is checked before the bake, and when nothing
  fits says what to change: settlements off, then one non-default remove dropped (4b0966903).
- locator web (mvq57 stopped): the radii passed; a place-name refusal (data.json's "Bucharest") carried a
  row-access hint that was false — the beat had mapped rows to objects by index, then filtered them as objects
  under the same name — and the model rewrote its working access into a broken one (others read as {}). The hint
  now searches only the callback a .rows method was handed and the body of a loop over .rows (fa0760107).
- locator web (mvq58 PASS, 20 turns, 924 s): took the place names, then the ladder the refusal offered (site
  dropped, settlements off, region 500 · voisinage 1200 · europe null) and rendered. Looking at it: with
  JavaScript on, every remove shows the widest view. skills/map-web/assets/live-locator.ts (line 691) caps the
  zoom where the two closest marks stand 18 px apart; here they already do at the widest fit, so the ceiling is
  the widest zoom and fitBounds cannot reach region (+5.0 zoom needed) or voisinage (+2.4). The scale bar then
  states the region's 20 km over a continent. The earlier locator web cell (1794827803674) shows the same.
  Out of this harness's reach (skills/): the ceiling should be at least the narrowest remove's fitted zoom.
- choropleth web (mvq59 PASS, 6 turns, 140 s): one title refusal (a short form dropped 94), then rendered; seven
  of forty above 94 %, Albania called out. Looking at it: the ramp's foot (< 40 %) and "non rapporté" are two
  near-identical greys, so Russia and Belarus read as either.
- proportional-symbol web (mvq60 PASS, 14 turns, 1063 s): rendered; 985 of 8 813 sites drawn, area-true legend. The
  largest site is labelled by its country ("Ukraine 6 000 MW"), not its name.
- dot-density web (mvq61 stopped, mvq62 PASS, 12 turns, 144 s): two kit defects, neither the model's. The title-form
  guard read the takeaway's "8 900" as 8 and 900 (47a36412b reads a spaced thousands group as one number). Then
  verify-web refused the page five times "on motion" for a filter that was right: 8 900 dots drawn as one circle each,
  in every state, never finished painting between two frames (phone idle frames 515-816 px apart; "rest" off by
  216 k px). 249e4b726 draws one path per group and style; mvq61's story replayed outside the model passed twice,
  201/0. Left: the filter note prints a stray "· 1 · 72 – 72"; the height-bound map leaves wide margins at 1600.
- contour-isoline web (mvq63 stopped): no beat could pass. The takeaway says 132 km median, 682 km deepest; the
  per-type web kit measured the claim on its own 7 km raster (132.50 → "133", 681.41), every other contour kit on the
  6 km LAEA grid (131.73, 681.81). The model looped between its check() refusing 132 and the title guard refusing a
  computed title. 3eabde01a measures the claim on the 6 km grid (a byte-for-byte copy of the static kit's field.mjs)
  and keeps drawing on 7 km; mvq63's story replayed outside the model renders with the title's 132/682.
- contour-isoline web (mvq64 PASS, 11 turns, 776 s, 0 refusals): title 132/682 as the takeaway says, labelled
  isolines, step control. Looking at it: height-bound at 1920, so wide empty basemap either side (as dot-density);
  "CÔTE" in capitals in the subtitle (model).
- locator web, the zoom ceiling (mvq58's page): 43216d60e (skills/map-web, at Rémy's go) raises the ceiling to the
  narrowest remove's fitted zoom when the closest-pair separation alone sits lower. mvq58's beat re-rendered and driven
  in Chrome: leash 3.771..5.486 (was 3.771..3.771), and Europe, voisinage and région now each show their own frame.
  Left, model-side: the région bar says 20 km, a few pixels on a 1 000 km frame.
- flow-map web (mvq65 stopped): the per-type web kit (first measurement) required a population column for its
  per-inhabitant measure; the seed's table is entity, code, month, people. Three refusals on "no column population",
  none naming a value that works. b1d2ad580: `population: null` gives a two-measure page (count, per 1 000 km²), and a
  beat naming a missing column is told that value. mvq65's beat, adapted, replayed outside the model: rendered, lead
  passes from Germany to Malta, 7 bands under the floor at per area. Seen: the frozen frame centres on a wide Atlantic.
- flow-map web (mvq66 PASS, 40 turns, 1013 s, 0 refusals counted): population: null taken on the first turn. The
  model's own check() read c.leaders as the top two by count (they are each measure's leader) and refused itself 3x
  before reading c.ranked. Looking at it: two-measure control, bands right; the map is height-bound at 1920, so the
  Atlantic and Kazakhstan fill the sides; the subtitle repeats "une bande par pays d'accueil" (model: standfirst + limits).
- hex-grid web (mvq67 PASS, 15 turns, 201 s, 0 refusals counted): one title-form refusal (short form dropped 36,1 and
  1 000), fixed next turn. Looking at it: Czechia accented with its value, comparison toggle, honest origin hex. The
  five-class ramp is hard to tell apart in its middle (5-12, 12-18, 18-25 sit close in lightness).
- cartogram web (mvq68 PASS, 9 turns, 204 s, 0 refusals): rendered on the first try. Looking at it: equal tiles, Russia
  outlined with "36 %", Ukraine as "not reported", Russia / Norway toggle. Same close mid-ramp classes as the hex grid.
  With mvq67 the eight maps now pass in web on Qwen3.5-9B.
- choropleth video (mvq69 PASS, 24 turns, 507 s, 0 refusals counted): short title form without 94, then
  `${format(v)} %` with a format that already ends in " %" gave "100 % %"; the hole check read the second % as a hole
  and offered "100 % 100 %". 4861f4eba names a unit written twice and offers it once. Looking at the mp4 (4 frames):
  title card, reveal, filter on the 7 countries at 94 % or more, Albania named; the whole map closes. No class legend in
  any frame, while the reading line says the breaks are printed under the map: a reader cannot read a class.
  38116e453: the gesture kit had dropped the per-type kit's key; the area maps' video now prints one swatch per class
  under the unit line (labels as on the web page, the missing label last), each arriving with its class. Replayed
  outside the model on mvq69's beat and on the tile cartogram's example: the key reads in the mp4's own frames.

- mvq70 proportional-symbol video (Qwen3.5-9B): PASS, 9 turns, 308 s, 0 refusals. Title card, the hundred circles
  climbing to « 100 sites : 43,0 % » against « 8 800 autres : 57,0 % », key 4 000 / 400 MW. The end frame credited
  « © MapTiler © OpenStreetMap » only: the longer forms found no corner of open sea, and the last form, copied from
  the kit's own example, named the basemap alone. 0f028cb32 refuses that form in the four point-map video kits (field +
  « WRI · © MapTiler © OpenStreetMap ») and drops it from the bubble and contour examples; replayed on the bench, the
  WRI form fits the same corner. Left as is: the map is wide-bound, so the Atlantic fills the left third.
- mvq71 dot-density video (Qwen3.5-9B): PASS, 19 turns, 499 s. The 72 reactors ringed in teal over the 8 872
  plants, but nothing said what a ring was (the gesture kit's key carried only the unit line, where the per-type kit
  named the subject), and the filter's note was the takeaway again under the title. b2996829c names each ringed group
  in the key (« ○ nucléaire »); a new guard refuses a note whose words, figures aside, are the takeaway's, and repairs
  it away; a one-row compare's refusal now gives real rows (« marks: ["Nuclear", "Hydro"], or of: "whole" ») instead
  of a shape. Replayed on the bench: the guard refuses the beat as written, and without the note the subject frame
  reads by its key alone.
- mvq72 contour video (Qwen3.5-9B): PASS, 22 turns, 663 s, one title refusal recovered (form 2 dropped 132 and
  682). Title card, then the sweep: « 50 % à moins de 132 km » with the cumulative curve and the bands filling, to
  « 100 % à moins de 682 km » and the deepest point ringed; check() holds both figures against the field. Kit residue
  (backlog, not model): the « hors mesure » swatch is the land's own grey, so it reads as nothing; isoline labels
  inside the filling band are grey on green mid-sweep; the credit lands just above the readout in the left panel.
- mvq73 flow-map video (Qwen3.5-9B): PASS, 17 turns, 844 s, 0 refusals. Title card, the bands drawn out of Ukraine,
  the count climbing to 4 504 080, the others stepping back while « Allemagne + Pologne » counts up to 49,1. The
  readout printed « Pologne: 49,1% »: the kit's example carried the no-break spaces, the model dropped them, and
  applyStoryboard normalised a beat's fields but never what its functions return. Now a French plate gets the
  no-break space before : ; ! ? % where none was written, and count/share/host/figure's words pass through the same
  apostrophe, decimal and spacing rules; replayed on the bench, « Allemagne + Pologne : 49,1 % ». Kit residue
  (backlog): a destination label can sit on another flow's line (Tchéquie, then Autriche once the wider readout moved
  the map); an unlabelled thin flow leaves Romania southward.
- mvq74 hex video (Qwen3.5-9B): PASS, 28 turns, 932 s. Title card, the grid revealed by class with the top class
  (CZE, SVK) arriving last, « La Tchéquie : 36,1 pour 1 000 habitants », then Germany ringed beside it, « Une
  différence de 2,4 fois ». The guards did their work in the loop: a short title form without the figures, a
  « double » for a 2.44 ratio (refused, rewritten 2,4), a pull-back note restating the subject's figure. No new
  defect; the grid sits small in the frame (the map-frame backlog item).
- mvq75-77 cartogram video (Qwen3.5-9B): PASS at mvq77, 21 turns, 562 s. Two guard defects stopped the first runs.
  mvq75: the storyboard kept one clause of the article's sentence and the model titled with both; the refusal called
  the literal title "computed" (the model was already through it when I stopped the cell, too early). The plate now
  prints the takeaway when the title is the takeaway with a clause run on after « ; : — , ». mvq76: the takeaway's verb
  « est » named the row coded EST, so a name on Russia (the storyboard's own subject) was refused as not serving a
  takeaway "about Estonia", twice; a 2-3 letter code is now read only in capitals. The render: « Moyenne par pays :
  65,1 % », Russia ringed « Russie, 35,9 % », the whole grid. Kit defect (backlog, first of the geo frame items): the
  tile grid is drawn ~580 px wide at 1920, its tiles ~52 px, so the type floor binds and the codes spill onto their
  neighbours (« NOBSWEFIN »), and Russia's value sits across its tile's edge.
- Model-side residue (Tune, not Harness): mvq36's title names the ceiling's +2 that the three-gesture video never
  shows; "l'Chine" elision (mvq28).

Harness fixes, in order (each with a test that fails without it):

- e509a12e7 fix(craft): a syntax error names its column, and a number followed by a method names the parentheses that fix it
- 9ca983bf1 fix(craft): a sankey gesture on a zero flow is told it has no ribbon and offered a ribbon from the same source
- 4d296534f fix(craft): the web small-multiples kit draws up to 24 panels, so a takeaway about all sixteen is not refused both ways
- 9e26dff4a fix(craft): name the line, key column and missing entries when a hand-written lookup table finds no entry
- 7e8c9ce25 fix(craft): name an empty array read at its ends, and the beat.mjs line of any runtime TypeError
- fe700eb99 fix(craft): count a panel drawn under the entity's localized name or code as drawn
- dc74af2ab feat(craft): members() and a row-function y take the name and measure decisions out of the beat
- 2b21598e6 fix(harness): three stalls of Qwen3.5-9B on gx-small-multiples web, answered by code
- dd81bb637 fix(craft): refuse a fraction of one printed as a percentage
- eaa3d022f fix(craft): quote the web small-multiples example's article keys
- 32b38fff7 fix(craft): name the splitting column and m.where when two rows give one year
- f4a02f2da fix(craft): say an undefined bare name that is also a received key is a helper to define
- 3ae81475d fix(craft): build the video small-multiples example on members() and series()
- a02b9e49b fix(craft): build the scrolly small-multiples example on members() and series()
- 045d3441e fix(web): name only the verify failures beat.mjs can answer when a known false red sits beside them
- 8af70d667 fix(connected-scatter): write limits as a list of forms in the web and scrolly examples
- 000945147 fix(guards): name a check() test of a number the takeaway never states, and say to delete it
- 1b8987b7e fix(connected-scatter web): set the y title above the plot, over its graduations, not in a corner the data may fill
- 73e7b0f80 fix(harness-pi): connected-scatter examples read names from data.json, not a typed table
- 423baa650 fix(harness-pi): scrolly connected-scatter counts the subject's two moves as drawn title figures
- 4f70bc8f6 fix(harness-pi): a shorter title form may drop the period the takeaway frames its claim with
- 9612136e9 fix(harness-pi): a printed name that is a row's country code is refused when data.json holds its name
- f60c98ced fix(web): refuse a list where the page prints one text, instead of gluing its items with a comma
- ad91e43aa fix(scrolly-lollipop): read names from data.json by column index, keep only articles typed; short title forms keep the takeaway's numbers
- a21b15da8 feat(render): hint that a data.json row is a list when a failed beat reads it by a column name
- 103b8f1a2 fix(guards): open the first limits form with the journalist's words instead of refusing it
- f8f568ef6 fix(render): name a ${…} written in plain quotes when a render fails
- 6a82c949f fix(gestures): drop code written into a note and give each hole its mark's figure
- 59913ae46 fix(stack): accept a segment stated as a percent of another part of its bar
- 43f047b3b fix(position): draw and name the compared row on a paired dot strip
- f009b9f37 feat(position): say what a paired dot strip prints on its own
- be05439bd fix(position): refuse paired rows read from one data.json row, at the rows
- 36e40f46c fix(gestures): a null mark names no row
- 36d10bbac fix(position): print the dot strip's own change labels in video and scrolly too
- f107996a0 fix(time-video): step a note clear of the drawn line, trying both sides at each distance
- e94c01ee8 fix(craft): an empty list refusal names the beat's filter on a value data.json does not hold
- d29cf491c fix(craft): a note's 0 where the named mark holds a count hands back that count
- 368f0e6b2 fix(craft): the units scrolly reserves its label column at the widest text a label will show
- ce19df276 fix(craft): the pie-and-donut examples' short title form keeps the takeaway's numbers
- 18e356790 fix(craft): give a cell-grid web control without a note the reading it answers with
- 1c64a2ae0 fix(craft): the calendar-heatmap examples' short title form keeps the takeaway's year
- a92328e5d fix(craft): read a calendar trace note's figures by role — a day before a month, the length otherwise
- dfae5f629 fix(craft): fold ligatures before holding a title to the takeaway
- 84c5b420b fix(craft): take a title one slip off the takeaway when every figure is intact
- f8be30787 fix(locator-web): refuse a peerless or repeated window with radii that work
- 4b0966903 fix(locator-web): offer a ladder that steps out twice as wide, and say what to drop when none fits
- fa0760107 fix(harness): read a row's column-name access only where the name holds a raw row
- mvq78 choropleth scrolly (Qwen3.5-9B): PASS, 17 turns, 641 s, refusals=0. The title's short form dropped 94 and
  was refused once; the model put 94 back on the next render. Four cards: the seven ≥ 94 % countries, Albania ringed
  « Albanie 100 % », a ×3 zoom on the Balkans, then the whole scale. Kit defect (backlog): the ring's label sits over
  the Albanian shape and its halo is too thin to separate it from the dark class.
- mvq79–81 proportional-symbol scrolly (Qwen3.5-9B): PASS at mvq81, 16 turns, 445 s, refusals=0. mvq79 and mvq80 were
  refused for a stage mismatch ("the wide stage measured … and its cards were baked for …") that the worked example
  hit too: a kit defect, not the model's. The key's swatch boxes were sized for every card shape in
  `plan.fallback`, so the bake's blank 1 × 1 draft shapes widened them (draft stage 46 px shorter), and on the
  written page the tall shape, hidden on a wide stage, widened them until the key wrapped (stage 22 px shorter).
  Fixed in `symbol-drive.mjs`: the key counts only baked shapes the stage shows (6f96eb5cc, b79cb8534; tests fail
  without each). Other map scrolly drives read card shapes only to place an absolute ring, so no layout effect.
  Both cells' first render was refused by the model's own check, a cut note claiming "over half the power"
  (23.1 %, 41.2 % in the data); it rewrote the note from the figure each time.
- mvq82–84 dot-density scrolly (Qwen3.5-9B): PASS at mvq84, 31 turns, 345 s, refusals=0. Cards read: filter on the
  72 nuclear sites (the rest washed, rings on each), the "un tiers de la puissance" card, then the pull-back to every
  station. Three stalls, each fixed in code rather than in the prompt:
  mvq82, a card's figure no gesture draws was refused with an empty value, so the model moved 34,4 % from card to
  card; the refusal now offers the card without that sentence (4a5579fdb). mvq83, a shorter title form without
  8 900 was refused render after render; the guard now drops the forms that lose the claim and logs a NOTE
  (0587fb78c). The title then shrinks instead of shortening, so check it again when the mobile layout is designed.
  mvq83 also hit a highlight after a filter on the same fuel: the family's state changed (a ring), the flat state the
  scaffold interpolates did not, and the scaffold's "card 3 changes nothing" had no value, so the model re-read
  beat.mjs in a loop. The scheduler now compares flat states and refuses with the gesture to drop (592376bab); in
  mvq84 the model dropped it on the first refusal. Backlog: `name` on a whole fuel group shows no label of its own.
- mvq85 contour scrolly (Qwen3.5-9B): PASS first try, 15 turns, 371 s, refusals=0. Six cards that each move the
  picture: the empty field, the 100 km line (42 %), 132 km (half), 400 km (89 %), the close-up on the farthest point
  in Belarus (682 km), the whole field with its 682 ring. Backlog: in the close-up the 682 point itself is not marked.
- mvq86 flow scrolly (Qwen3.5-9B): PASS, 53 turns, 1349 s, refusals=0, but read wrong until two fixes. The model
  wrote `const [ENTITY, CODE, MONTH, PEOPLE] = [col("code"), col("month"), col("people")]`, so every name read the
  next column and its own check refused "2026-06 has no French name" for ~20 turns before it found the line;
  importBeat now refuses names outnumbering values, naming the line and the pairing that works (6b3a43e4a). And
  `MONTHS[Number(mm)]` on a 0-based list printed the data's June as "juillet 2026" in the unit and every card,
  unseen by any check; importBeat now refuses a printed month the data does not hold (c9ed4f684, replayed on the
  kept beat: it refuses with "juin 2026"). Backlog: card 3's Poland ribbon lies on Germany's (same bearing), and
  card 4's corner readout says 79,4 % where its note says 81 %.
- mvq87 hex scrolly (Qwen3.5-9B): PASS first try, 7 turns, 143 s, refusals=0. Czechia 36,1 per 1 000 against
  Germany 14,8, then the two side by side. Backlog: card 4 prints the raw "2026-06"; at card 2's capture the card
  sits over DEU, the hexagon it names.
- mvq88/89 cartogram scrolly (Qwen3.5-9B): mvq88 looped on its own refusal. A filter with no marks, noted "40 sur
  41" for the places with data, was read as keeping 0 places, and the value that works was "40 sur 0". A filter
  with no marks is now refused at its marks, with the fix to drop it (ad1c85f62); mvq88 was saved and killed. The
  rerun mvq89 passed: 17 turns, 479 s, refusals=0. Three cards: one tile per country, Russia at 36 %, and Norway at
  99 % against it. Backlog: card 3 folds the limits text into a long card, and the title falls back to its short
  form. All 8 maps now pass in scrolly on Qwen3.5-9B.

- **gx-area-and-stacked-area, web and video (Qwen3.5-9B, mvq90–92).** Web mvq90 passed: 33 turns, 233 s, refusals=0;
  the 1973 peak (46,2 Mt) and the 49,9 % after 1986 match data.json. Video mvq91 rendered a false figure: the bracket
  held 1986 under a note saying "après 1986", and the share check offered 51,2 % (the share WITH 1986) as the value
  that works, which the model took. A bracket whose note says "after X" while its run holds X is now refused at its
  marks, with X dropped (84d8202c2). The rerun mvq92 passed: 19 turns, 358 s, the note reads "38 ans après 1986 :
  49,9 % du total", and the bracket starts at 1987.
- **gx-area-and-stacked-area scrolly (Qwen3.5-9B, mvq93).** Passed: 16 turns, 323 s, refusals=0. Four cards: the stock,
  the 1973 peak, "38 ans après 1986 : 49,9 % du total" bracketed from 1987, and the dek as the close. On the way, the
  uneven-destructure refusal offered a wrong fix: for `[ENTITY, YEAR, ANNUAL] = [col("Year"), col("Annual CO₂
  emissions")]` it kept the first two names, because ANNUAL only begins its column's name. A name now pairs to the
  column it begins (f138ca30c). The model had already split the line itself. Area passes in all three formats.
- **gx-grouped-bar web (Qwen3.5-9B, mvq94).** Passed: 18 turns, 403 s, refusals=0 (one bare-name refusal mid-polish,
  self-corrected). Shares checked against data.json (Germany wind 141,6 / 496 TWh = 28,5 %, solar 14,9 %; Switzerland
  solar 7,2 % against wind 0,2 %, the one reversal). Backlog, kit: the dek explains the chart's own design ("c'est ce
  qui fait lire des GROUPES plutôt qu'une file de barres alternées"), copied from the kit's example.
- **gx-grouped-bar video (Qwen3.5-9B, mvq95).** Passed: 12 turns, 280 s, refusals=0. Tiled from the mp4: each
  country's full mix, the other sources falling away, wind and solar regrouped, "éolien devant : 5 sur 6" with
  Switzerland boxed; figures as on the web page. Seen, open (kit): mid-transition the pairs hang from the stack's top
  for a few frames before reaching the baseline.
- **gx-grouped-bar scrolly (Qwen3.5-9B, mvq96).** Passed: 10 turns, 319 s, refusals=0. Six cards: wind, solar beside
  it, the gap (wind minus solar), ranked by gap, 2015's gap dotted, the pairs again. Every gap checked against
  data.json (Sweden +21,1, Germany +13,6, Norway +9,0, France +3,7, Switzerland −7,0; Switzerland 2015 −1,5, so
  "4,6 fois" holds). Backlog, kit: the prose card covers Poland's bar and figure on every card (the known card-covers
  class). Grouped-bar passes in all three formats.
- **gx-diverging-bar web (Qwen3.5-9B, mvq97).** Passed: 19 turns, 339 s, refusals=0. 27 member states, zero = each
  one's 1990 level, a three-way reference toggle (own 1990 / 1990 median / today's median). Checked against
  data.json: Croatia +0,03 t (the only riser), the other 26 fall by 4,93 t on average, Luxembourg −20,48. Three
  self-corrections on the way: the takeaway title as a literal, a `.code` read on rows that carry no code, and the
  phone frame 507 px too tall (fixed by the short forms the hint asked for). Backlog, model choice: the bars are
  ordered by 2024 level, not by gap, so the diverging shape reads jagged.
- **gx-diverging-bar video (Qwen3.5-9B, mvq98).** Passed: 16 turns, 284 s, refusals=0, 20 s. Title card, the 27
  levels in 1990 then 2024 overlaid, collapse to the change, a ×200 zoom on Croatia's +0,03 (the others clamp at
  the frame edge under the labelled zoom), then the whole chart sorted by change with every value. Final frame
  checked against data.json (Croatia +0,03, Luxembourg −20,48, Estonia −17,40, Latvia −3,94). Backlog: the heading
  counts "22 baisses" mid-transition before settling on 26.
- **gx-diverging-bar scrolly (Qwen3.5-9B, mvq99).** Passed: 14 turns, 254 s, refusals=0. Six cards: 1990 levels, 2024
  over 1990 ghosts ("26 pays sur 27 émettent moins"), collapse to the change sorted by gap, the axis tightened to
  ±0,5 t so Croatia's +0,03 shows, the 26 fallers against their −4,93 t mean, then the reading card. Checked against
  data.json: Croatia 4,73 → 4,76 t, +0,03, 0,67 % of its 1990 base; Luxembourg 10,46 t in 2024. Diverging-bar passes
  in all three formats.
- **gx-population-pyramid web (Qwen3.5-9B, mvq100 → mvq101).** mvq100 rendered (11 turns) but its axis lied: the
  model's tickFormat divided by 10,000 and wrote "k", so 350,000 printed "35k" and 175,000 "18k". Fix bab3c8f9c:
  `assertTicksSayTheirValue` refuses a tick whose label reads as another value at its suffix's scale (k, M, Md, %),
  wired into the three pyramid kits, beeswarm and waterfall static; mutation-checked. mvq101 passed (19 turns, 839 s,
  refusals=0): axis 175k / 350k, peak 55-59 = 669 962, women ahead from 60-64 (293 052 vs 292 211), all checked
  against data.json. On the way it read `crossings[0]?.band` three times where crossings holds band names, and
  self-corrected; fix after the run: errorText quotes CONTRACT.md's definition of the list when a field read on its
  item prints undefined, and the web contract now says crossings are strings. Backlog: the dek's "rien d'autre que la
  tranche nommée ne dit laquelle" is copied kit prose that says nothing to a reader.
- **gx-population-pyramid video (Qwen3.5-9B, mvq102).** Pass (28 turns, 671 s, refusals=0, 17.7 s mp4): title card,
  the fold of the women's half over the men's, a ×10 gap shot whose labels match data.json (55-59 men ahead by
  5 136, 60-64 women by 841), then the whole pyramid with the crossing rule between 55-59 and 60-64. Backlog: mid-fold
  (≈42 %) the bars float detached from the centre line before they settle into the gap shot.
- **gx-population-pyramid scrolly (Qwen3.5-9B, mvq103).** Pass (17 turns, 234 s, refusals=0), six cards: men
  (4 405 220), women in mirror (4 465 340), the gap per band, the switch at 60-64 (+841), the oldest bands as
  multiples (×2,1 / ×2,9 / ×4,1), the whole pyramid — every figure matches data.json. Backlog: the prose card sits
  over 50-59, so on the switch card it hides 55-59, the band the crossing is read against.
- **gx-dumbbell-range-plot web (Qwen3.5-9B, mvq104).** Pass (8 turns, 149 s, refusals=0): ten countries sorted by
  gain, Poland +5,0 in accent, the United States +2,5 framed; every endpoint and gain matches data.json (2000 vs 2023).
  Backlog: "États-Unis: le moins de gain" lacks the French space before the colon; the toggle's label repeats its
  second option ("Pologne / États-Unis").
- **gx-dumbbell-range-plot video (Qwen3.5-9B, mvq105).** Pass (7 turns, 194 s, refusals=0, 21.2 s mp4): title card,
  the ten dumbbells, Poland lit with the US gain laid under it as a bracket ("+5,0 ans contre +2,5"), then the US
  framed; figures as in mvq104. Backlog: the "le moins de gain : +2,5 ans" label sits on Italy's 2000 dot.
- **gx-dumbbell-range-plot scrolly (Qwen3.5-9B, mvq106 → mvq107).** mvq106 rendered, but a guard had talked the
  model out of a true card: "C'est deux fois le gain des États-Unis : +5,0 ans contre +2,5" was refused because +5,0
  follows the US name ("write +2,5 ans contre +2,5"), the model complied, and the compare check then swapped it to
  "+2,5 ans contre +5,0". Fix 652eb8bdd: a figure after a mark's name is not refused when the mark's own figure follows
  in the same span; mutation-checked. mvq107 passed (8 turns, 263 s, refusals=0) with the model's original card, four
  cards, figures as in mvq104. Backlog: the prose card hides Italy's dumbbell.
- **gx-box-plot web (Qwen3.5-9B, mvq108).** Pass (12 turns, 135 s, refusals=0): eight decade boxes 1950-2020 with
  their years as dots, the 1970s in accent (median 9,96 t, max 10,4), 1980 = 9,54 drawn as an outlier, the partial
  2020s (5 years) named — medians and ranges match data.json. Backlog (kit, web, seen twice now with dumbbell): the
  toggle's label repeats its second option; "années 2020: décennie partielle" lacks the French space before the colon.
- **gx-box-plot video (Qwen3.5-9B, mvq109).** Pass (9 turns, 224 s, refusals=0, 21.2 s mp4; one "exactly three
  gestures" refusal self-corrected): title card, the eight boxes, the 1970s lit, "médiane 9,96 t contre 4,27 t" with a
  drop to the 2020s median, then the partial decade named — both medians match data.json. Backlog: at 1920 px the
  decade labels touch ("années 1950années 1960"); the video kit should shorten or wrap them.
- **gx-box-plot scrolly (Qwen3.5-9B, mvq110).** Pass (12 turns, 174 s, refusals=0), four cards: the 1970s median
  9,96 t, the 2020s at 4,27 t with the drop line, the partial decade (5 years), the whole field — figures match
  data.json. Backlog: the prose card hides the 1980s and 1990s boxes; the "décennie partielle" card names the 2020s but
  the accent stays on the 1970s.
- **gx-bump-ranking-over-time web (Qwen3.5-9B, mvq111).** Pass (35 turns, 714 s), India in accent from 8th (1990)
  to 3rd (2024), French names on the right — both ranks match data.json. Four repeats of the page-language refusal
  before the beat swapped col("Entity") and its typed "India" for Entity_fr and "Inde": the refusal now names each
  beat.mjs line to change (`sourceLines` in guards.mjs, mutation-checked). Backlog: the toggle reads "#3 / #8" instead
  of the compare note; series leaving the top ten break into dashes along rank 10; no names on the 1990 side.
- **gx-bump-ranking-over-time video (Qwen3.5-9B, mvq112).** Pass (19 turns, 384 s, 21.2 s mp4): title card, the
  rank lines draw in, India traced 8th → 3rd, then "du 8e au 3e rang" with the 1990 rank carried across — ranks match
  data.json. The page-language refusal now names the lines: one refusal instead of four (mvq111). Backlog: the compare
  note sits on the x axis over the 2020 tick; "Inde" is highlighted after the trace already lit it.
- **gx-bump-ranking-over-time scrolly (Qwen3.5-9B, mvq113).** Pass (22 turns, 372 s), four cards: the field from
  rank 8, "rang 5 en 2005", "du rang 8 en 1990 au rang 3 en 2024" with the 1990 rank carried across, the limits —
  every rank matches data.json. Three page-language refusals before the beat applied the named lines (it did, verbatim).
  Backlog: the reveal card already paints India in accent; the prose card sits on India's line in cards 1–3.
- **gx-diverging-stacked-bar-likert web (Qwen3.5-9B, mvq114).** Pass (7 turns, 195 s, refusals=0): six 2024 mixes
  split fossil left / renewable right around a nuclear centre, France lit, "67,7 % de nucléaire contre 32,3 %" —
  67,7 / 5,1 / 27,2 recomputed from data.json's TWh. Backlog: the toggle again reads "67,7 / 32,3" rather than the
  note; the legend's "< Fossile  Renouvelable >" pair reads as two loose words before the swatches.
- **gx-diverging-stacked-bar-likert video (Qwen3.5-9B, mvq115).** Pass (19 turns, 692 s, refusals=0, 21.2 s mp4):
  title card, the six mixes split around the centre, France lit, "67,7 % contre 32,3 %", then Poland boxed with
  "0,0 % de nucléaire" — figures match data.json. Backlog: the third gesture names an absence (Poland's zero) rather
  than the coal that makes its 69 %; the compare's bar under France sits on the fossil side only; the legend wraps.
- **gx-diverging-stacked-bar-likert scrolly (Qwen3.5-9B, mvq116).** Pass (14 turns, 202 s, refusals=0), four cards:
  France's 67,7 % nuclear, "le fossile et le renouvelable réunis n'en font que 32,3 %", Poland/Norway leaning either
  way, the limits — figures match data.json. Backlog: the compare's "32,3" and its bar sit on the start of France's
  nuclear segment, so the number reads as nuclear's own; the prose card covers Suisse's label row edge.
- **gx-marimekko-mosaic-plot web (Qwen3.5-9B, mvq117).** Pass (4 turns, 128 s, refusals=0; English page): six
  2024 columns sized by generation, coal lit in Germany and Poland, "200.9 TWh · 12.3 %" of the whole and
  "199.8 TWh · 99.5 %" of the coal — both recomputed from data.json. Backlog: both toggles offer "The whole" though
  the second compares against the other countries' coal; "12 %" keeps the French space on an English page.
- **gx-marimekko-mosaic-plot video (Qwen3.5-9B, mvq118).** Pass (11 turns, 289 s; one note refusal mid-run —
  "99.5 % of the coal" against a bracket then still on `of: "whole"` — fixed by the model itself by bracketing the
  other four countries' coal): the six columns, coal lit, "200.9 TWh, 12.3 % of all" then "99.5 % of the coal",
  recomputed from data.json. Backlog: Poland's coal cell never prints its 93.5 TWh; a stray "106.3 TWh" sits under
  the first note at the fifth frame.
- **gx-marimekko-mosaic-plot scrolly (Qwen3.5-9B, mvq119).** Pass (11 turns, 240 s, refusals=0): four cards,
  coal lit, "200.9 TWh · 12.3 %" then "99.5 % of the coal", recomputed from data.json. Backlog: the prose card
  covers Germany's wind label; the two-country bracket draws no outline the third card could point at.
- **gx-treemap web (Qwen3.5-9B, mvq120 → guard → mvq121).** mvq120 rendered but drew 40 of the 46 countries in
  data.json (a hand-typed "European" list) under the storyboard's 469 GW whole, printing "459 GW", and nothing said
  so. New guard (c87a0c5ee, `assertPanelsAccounted(…, "parts")` in the part-to-whole reader, mutation-checked; every
  earlier part-family kept run and kit example still passes). mvq121: pass (7 turns, 277 s, refusals=0), all 46
  tiles, ten tipped countries lit, "65.8 GW · 14.0 %" and "469 GW" recomputed from data.json. Backlog: the ten
  tipped include Morocco, Algeria, Tunisia and Belarus under "European" (the seed's framing); five small lit tiles
  carry no name.
- **gx-treemap video (Qwen3.5-9B, mvq122).** Pass (9 turns, 221 s, refusals=0): all 46 tiles, the ten tipped lit
  and bracketed, "14 % of Europe's 469 GW" then "10 countries", recomputed from data.json. Backlog (kit, not the
  model): the running sum under the axis label counts up from 48.8 GW and is replaced by the next note at 65.1 and
  65.3 GW — it never lands on its 65.8 GW before the hand-off; the lit tiles below the United Kingdom carry no name.
- **gx-treemap scrolly (Qwen3.5-9B, mvq123).** Pass (7 turns, 137 s, refusals=0): 46 rows, the ten tipped lit then
  bracketed, cards "65.8 GW between them" → "14 % of the continent's 469 GW" → "10 countries in all", figures from
  data.json. Backlog: the last card covers Germany's name; 32 countries fold into one 200.9 GW tile, so the scrolly
  names fewer countries than the web page.
- **gx-parallel-coordinates web (Qwen3.5-9B, mvq124).** Pass (19 turns, 412 s, refusals=0 at the end; two
  mid-run drafts were refused for "23 % % contre 8 % %", the double-unit refusal handed back "23 % contre 8 %", and
  the model rewrote the note itself). French story: 16 lines, seven share axes; "2 pays sur 16" (Finland 39/25,
  Sweden 29/23 nuclear/wind %) and "23 % / 8 %" Sweden vs France wind, recomputed from data.json. Backlog: both
  toggles read "Les seize pays"; the count note "2 pays sur 16" lands on the lines between the Gaz and Charbon
  axes; France, a compared mark, is named but not drawn in the accent.
- **gx-parallel-coordinates video (Qwen3.5-9B, mvq125).** Pass (14 turns, 250 s, refusals=0): empty axes → 16 lines
  → Finland and Sweden in the accent with "2 pays sur 16" → pull-back; shares recomputed from data.json (Finland
  39.5/24.8, Sweden 29.4/23.5 nuclear/wind %). Backlog: the note sits on the Gaz-to-Charbon floor, over the
  axis's "0" and the two lines it points at; the seven axes' different tops (100/25/50 %) are said only in the
  axis heads.
- **gx-parallel-coordinates scrolly (Qwen3.5-9B, mvq126).** Pass (12 turns, 176 s, refusals=0): Finland and Sweden
  lit → the field dimmed to the two → Sweden's wind against France's ("23,5 % contre 8,1 %"), every card figure
  from data.json. Backlog: the card about France leaves France's line dimmed with the field (only its wind point
  is ringed), the same miss as web; the first card sits over the Solaire-to-Bioénergie lines.
- **gx-radar-spider web (Qwen3.5-9B, mvq127).** Pass (11 turns, 220 s, refusals=0). French story: France and
  Germany on nine share spokes, France lit with "67,7 % de nucléaire", wind compare "29 % / 8 %" (28.5 vs 8.1),
  totals 561.8 / 496.0 TWh, all recomputed from data.json. Backlog: both toggles read "Les deux mix"; the nuclear
  filter counts "2 / 18" (two of eighteen spoke points), which reads as nothing; the model wrote the limits
  sentence twice (once with the totals); a 0–100 % ceiling leaves Germany's shape small at the centre.
- **gx-radar-spider video (Qwen3.5-9B, mvq128).** Pass (10 turns, 258 s, refusals=0): France lit with "67,7 % de
  nucléaire" → Germany drawn in ink → "28,5 % contre 8,1 %" on the wind spoke, shares from data.json. Backlog
  (kit): the radar fills about a sixth of the frame; the compare draws no mark on the two wind points, so the note
  floats left of the spoke it is about; Germany is never in the accent though the second shot is its.
- **gx-radar-spider scrolly (Qwen3.5-9B, mvq129).** Pass (18 turns, 189 s, refusals=0): France 67,7 % nuclear →
  Germany 0,0 % nuclear / 28,5 % wind → "28,5 % contre 8,1 %", every card figure from data.json. Backlog (kit):
  the card sits at the radar's centre, over most of both shapes (they live inside the inner rings); in card 2
  France's lit line stays accent while Germany, the subject, is ink.
- **gx-scatter-and-bubble web (Qwen3.5-9B, mvq130).** Pass (22 turns, 965 s — the slowest web cell so far,
  refusals=0; per-type xy kit, no gestures): 165 countries, log income axis, $30k rule, band shaded; "41 countries,
  71.2 to 85.1 years — 13.9 spread" vs "124 countries, spread over 41.1" recomputed from data.json, so "3 times
  narrower" holds (2.96). Backlog: the subtitle carries the type sheet's own words to the reader ("the silent lie
  most common in this family"); "Above :" / "Below :" with a French space on an English page; the note box covers
  the band's lower edge.
- **gx-scatter-and-bubble video (Qwen3.5-9B, mvq131).** Pass (10 turns, 233 s, refusals=0; per-type kit): cloud →
  165 countries → points packed either side of $30k with spread bars "41 years" (41.1) and "14 years" (13.9) →
  "3 times" → cloud restored; figures match data.json. Backlog (kit): at 25 % the counter reads "6 countries" while
  the whole cloud is already on screen (the count tween lags the points' entry).
- **gx-scatter-and-bubble scrolly (Qwen3.5-9B, mvq132).** Pass (15 turns, 233 s, refusals=0; per-type kit, 6 cards):
  linear axis ("91 of 165 pile up in the first tenth" — 91 below max/10, recomputed) → log axis → $30k rule →
  below band 40.3–81.4, 41 years (Central African Republic, Portugal) → above band 71.2–85.1, 14 years, "3.0 times"
  (Seychelles, Hong Kong) → limits; every endpoint matches data.json. Backlog (kit): "$30000" unformatted in the
  rule, kicker and band label; the card covers the cloud's middle on every step.
- **gx-slope-slopegraph web (Qwen3.5-9B, mvq133).** Pass with one false aside (8 turns, 217 s, refusals=0):
  low-carbon share 2000→2024 recomputed from data.json for all 16 countries — all rose, and Finland (65.5 → 95.3)
  is the only one to overtake France (90.7 → 94.9), so the headline holds; every drawn endpoint matches. False:
  the subtitle says the drawn six are "les 6 plus gros producteurs, dont la paire" — Finland is 9th by 2024
  generation (Sweden 172 TWh and Poland 172 TWh are bigger); it is the 5 biggest plus Finland. Backlog: the
  toggle group label repeats its only option ("Finlande / France"); "France: 90,7 %" without the French space.
- **gx-slope-slopegraph video (Qwen3.5-9B, mvq134).** Pass (17 turns, 861 s, refusals=0): same rows and gestures as
  mvq133 (highlight Finland → compare "95,3 % contre 94,9 % en 2024" → name France "90,7 % en 2000, 94,9 % en
  2024"), endpoints match data.json. Backlog (kit): the highlighted Finland is drawn in ink while France takes the
  accent from the first shot; the compare draws a dashed line from Finland's 2000 point to nowhere (≈ 67 in 2024);
  both notes float in the empty lower field, far from their marks.
- **gx-slope-slopegraph scrolly (Qwen3.5-9B, mvq135).** Pass with the same false aside as mvq133 (11 turns, 942 s,
  refusals=0 at the end): one mid-run refusal (the France note said 65,5 — Finland's 2000 value) handed back
  "90,7 % en 2000, 94,9 % en 2024" and the model took it. Cards: Finland 65,5 % in 2000 → 95,3 % in 2024 ahead of
  France 94,9 % → France started at 90,7 % → limits; all match data.json. The limits card repeats "les 6 plus gros
  producteurs, dont la paire" (Finland is 9th); card 1 says "sans carbone" for low-carbon. Backlog (kit): Finland
  ink / France accent again; the dashed compare line to nowhere again.
- **gx-streamgraph web (Qwen3.5-9B, mvq136).** Pass (13 turns, 177 s, refusals=0): Swiss generation by source;
  recomputed from data.json, solar (1.33 TWh) first passes oil (1.28) in 2016 and stays third through 2024, so
  the headline holds; "3e source en 2016 : 1,3 TWh" and every 2024 edge label (hydro 44,9, nuclear 24,0, solar
  5,7, oil 1,2 …) match. Backlog: the toggle group label "Solaire contre pétrole" sits beside an option named
  "Solaire × Pétrole" (same thing twice, two spellings); the bottom bands taper to a point at 2024 so the last
  three edge labels float below their own bands.
- **gx-streamgraph video (Qwen3.5-9B, mvq137).** Pass (28 turns, 686 s, refusals=0; four renders before it stopped
  revising): reveal → compare solar/oil "le solaire dépasse le pétrole" → annotate "3e source en 2016 : 1,3 TWh";
  same data as mvq136, figures match data.json. Backlog (kit): the compare never lights the oil band (only solar
  is accent, so "dépasse" has nothing to point at); the two notes stack into one block over the nuclear band.
- **gx-streamgraph scrolly (Qwen3.5-9B, mvq138).** Pass (14 turns, 319 s, refusals=0): hydro + nuclear carry the
  mix → "la bande solaire s'épaissit jusqu'à dépasser celle du pétrole" → "en 2016, avec 1,3 TWh, le solaire devient
  la troisième source" → limits; all true against data.json. Backlog (kit): as in video, the compare never lights
  the oil band, which sits at the opposite edge of the stream from solar, so the reader cannot see the overtaking.
- **gx-waterfall-bridge web (Qwen3.5-9B, mvq139).** Pass (8 turns, 134 s, refusals=0): Germany 2015 → 2024,
  recomputed from data.json: total 639.17 → 495.99, renewables +102.72, nuclear −91.79, fossil −154.11, net −143.18
  — every bar and the headline match. Backlog: two toggle groups each with its own "Le pont seul" option (two
  rests for one chart); toggle labels use hyphen-minus "-143" while the bars use "−"; the named nuclear bar stays
  orange with only its label in accent.
- **gx-waterfall-bridge video (Qwen3.5-9B, mvq140).** Pass (23 turns, 426 s, refusals=0; two mid-run refusals it
  fixed itself — the source line as a note, rejected by the language guard, and `mark:"ALL"`, answered with "2015"):
  reveal → bracket the three steps "143 TWh de moins au bout du compte" → pull-back; bars and net match data.json
  (as mvq139). Backlog (kit): the bracket's running total ticks through a bare "11 TWh" on its way from +103 to
  −143 (no sign, reads as a claim for one frame); the reveal of "Renouvelables" draws every bar at once.
- **gx-waterfall-bridge scrolly (Qwen3.5-9B, mvq141).** Pass (13 turns, 285 s, refusals=0): bracket "−143, de 639 à
  496" → name nuclear "retire à elle seule 92 TWh" → compare fossil −154 vs renewables +103 → limits; every figure
  matches data.json. Backlog (kit): the compare's excess bar inside "Fossile" is labelled with the bare "103" (the
  matched height), not the 51 TWh excess it draws; bracket total "-143" uses hyphen-minus.
  **With this cell, Qwen3.5-9B has passed web, video and scrolly for every gesture family (all charts + 8 maps).**

## 2026-11-18 — moving-format coverage on Gemma 12B, family by family (mvg1–)

Same protocol as the Qwen matrix above (`scratchpad/matrix.sh`, `SPLASH_LOCAL_MODEL=gemma-4-12b-it-optiq-4bit`,
seeded, craft only, one cell at a time, judged by looking and against data.json), same family order.

| Family / type | Web | Video | Scrolly |
|---|---|---|---|
| sankey | pass (mvg1, 8 t) | pass (mvg2, 5 t) | pass* (mvg3, 7 t) |
| small-multiples | pass (mvg4, 15 t) | pass (mvg5, 5 t) | pass (mvg6, 9 t) |
| connected-scatter | pass (mvg10, 10 t; after 3 kit/harness fixes) | pass (mvg12, 8 t; after 1 kit fix) | pass (mvg13, 11 t) |
| lollipop | pass (mvg15, 13 t; mvg14 failed, harness fixed) | pass (mvg16, 11 t) | pass (mvg17, 9 t) |
| stacked-bar | pass (mvg18, 5 t) | pass (mvg19, 8 t) | pass (mvg20, 9 t) |
| dot-strip | pass (mvg22, 9 t; mvg21 failed, kit fixed) | pass (mvg23, 10 t; kit layout fixed after) | pass (mvg24, 8 t) |
| line | pass (mvg25, 8 t) | pass (mvg26, 12 t) | pass (mvg27, 14 t) |
| pictogram-isotype | pass (mvg28, 7 t) | pass (mvg29, 9 t) | pass (mvg30, 8 t; 15 min cap, final render good) |
| pie-and-donut | pass (mvg31, 8 t) | pass (mvg32, 8 t) | pass (mvg33, 8 t) |
| heatmap-matrix | pass (mvg34, 8 t) | pass (mvg35, 10 t) | pass (mvg36, 7 t) |
| calendar-heatmap | pass (mvg37, 10 t) | pass (mvg38, 10 t) | pass (mvg39, 8 t) |
| area-and-stacked-area | pass (mvg40, 7 t) | pass (mvg41, 10 t) | pass (mvg42, 9 t) |
| grouped-bar | pass (mvg43, 11 t) | pass (mvg44, 8 t) | pass (mvg45, 11 t) |
| diverging-bar | desktop pass, phone fail (mvg46, 12 t) | pass, 2nd attempt (mvg47, 14 t) | pass (mvg48, 6 t) |
| population-pyramid | pass after guard fix (mvg49 fail → mvg49b, 10 t) | pass (mvg50, 8 t) | pass (mvg51, 15 t) |
| dumbbell-range-plot | desktop pass, phone squashed (mvg52, 9 t) | pass at the 15-min cap (mvg53, 5 t) | pass (mvg54, 13 t) |
| box-plot | desktop pass, phone labels collide (mvg55, 8 t) | pass, labels touch (mvg56, 12 t) | pass, card hides the 1990s (mvg57, 9 t) |
| bump-ranking-over-time | desktop pass after repairs, phone squashed (mvg58, 38 t) | pass, compare note on the axis (mvg59, 8 t) | pass, card 2 changes nothing (mvg60, 15 t) |
| diverging-stacked-bar-likert | desktop pass, phone squashed (mvg61, 6 t) | pass, plot in half the frame (mvg62, 7 t) | pass, measure laid over the nuclear segment (mvg63, 9 t) |
| marimekko-mosaic-plot | desktop pass at the 15-min cap, phone squashed (mvg64, 7 t) | pass, notes stack above the plot (mvg65, 8 t) | pass on the second craft session (mvg66, 19 t) |
| treemap | desktop pass, phone squashed (mvg67, 12 t) | pass, climbing total never lands (mvg68, 11 t) | pass, count card changes nothing (mvg69, 8 t) |
| parallel-coordinates | desktop pass, phone squashed (mvg70, 5 t) | pass, note sits on the end labels (mvg71, 7 t) | pass (mvg72, 9 t) |
| radar-spider | desktop pass, phone squashed (mvg73, 7 t) | pass, compare words cover the polygons (mvg74, 8 t) | pass, card covers the centre (mvg75, 9 t) |
| scatter-and-bubble | desktop pass, raw float in band note, end ticks collide (mvg76, 9 t) | pass, end bars cover points at the break (mvg77, 9 t) | pass, x ticks lose their thousands (mvg78, 8 t) |
| slope-slopegraph | desktop pass, accent on the held line, unlabelled copy (mvg79, 5 t, 15-min cap) | pass, same accent and copy, notes far from the lines (mvg80, 10 t) | pass, same accent and copy (mvg81, 9 t) |
| streamgraph | desktop pass, crossing year printed raw "× 2015,7" (mvg82, 7 t) | pass, notes written over the stream's edge (mvg83, 7 t) | pass, compare note pinned top-right far from the crossing (mvg84, 11 t) |
| waterfall-bridge | desktop pass, accent from the seed's DIRECTION.md (teal) over PALETTE.md's blue (mvg85, 18 t) | pass, notes as captions above the plot, compare excess unlabelled (mvg86, 13 t) | pass, net bracket "-143,2" with a hyphen (mvg87, 11 t) |
| beeswarm | desktop pass, CO₂ title degraded to "CO2" after a network-reset font refusal (mvg88, 12 t) | FAIL, Bun/Chrome width disagreement on "20 t : 6 pays", then newlines in the note (mvg89, 40 t) | pass, card 1 covers the six dots past the line (mvg90, 14 t) |
| locator (geo) | desktop pass after a kit fix, scale bar read "20 km" on a frame seen ~1 900 km wide (mvg91, 30 t) | pass after a kit fix, the station's block stood ~220 px off its ring with no line back (mvg92, 614 s) | render passed but card 2 claimed an unreported 2024 generation the seed does not carry, copied from the kit example (mvg93, mvg94); example and live labels fixed (7f7626f7c), render passed after two more kit fixes (mvg96, 9 t, 665 s, 0 refusals; 13ad33f26, 68731a144) but re-judged FAIL on 2026-11-19 against Qwen's mvq144: the subject's ring and name sat under the centred card on cards 5 and 6, and card 4 printed the map's English names; both kit defects fixed in 5b89f0136 |
| histogram | pass, counts exact against data.json (127/53/15/…, 213 countries), "6 sur 10" = 59.6 % (mvg97, 5 t, 151 s) | pass after a kit fix: bracket "0–4" of "whole" drew one even spine over all ten bins, copied from the kit example; the group's stretch now runs in the accent with a tick (mvg98, 9 t, 311 s; e1b594493) | pass, same bracket defect, fixed the same way (mvg99, 12 t, 632 s, 0 refusals; d41a4c4d9) |
| gantt | pass, the six countries present all 35 years and Koweït's single year (1991) recomputed from data.json, 16 countries (mvg100, 6 t, 166 s); the note stood on Inde's bar | pass, same note-on-bar defect (mvg101, 6 t, 266 s, 15.7 s mp4) | pass, the compare's words stood on Russie's bar (mvg102, 7 t, 300 s, 0 refusals); recurring across the three formats, fixed in code: bars weigh as words in placeNotes and the band above the plot is a candidate, replayed clear on all three (52a8041cb) |
| bullet | pass, Pologne 13,8 → 31,1 % (+17,3 pts) and alone under half, recomputed from data.json (mvg103, 9 t, 759 s) | pass, gains exact, the 50 % rule carries no label (mvg104, 5 t, 277 s, 18.3 s mp4) | fail then pass: the kit example summed `columns.slice(3)`, the seed's text column `Entity_fr` made every share NaN, the refusal printed `France=null` and asked for a `Number()` already applied, 31 turns and no render (mvg105); the refusal now names NaN and the column sweep, eight examples read numeric columns by type (6621713f9); re-run passes, six cards, every figure exact (mvg106, 20 t, 1369 s, 0 refusals) |
| choropleth (geo) | pass, seven countries at 94 % or more and Albania at 100 %, recomputed from data.json (mvg107, 8 t, 318 s); "< 40 %" and "non rapporté" drew in one grey | pass, the filter then Albania named, end frame exact (mvg108, 12 t, 697 s, 21.2 s mp4) | pass, four cards, Albania mostly hydro and its Balkan neighbours at 32–60 % both true (mvg109, 8 t, 372 s, 0 refusals); Ukraine (no data) drew darker than every stepped-back country — the no-data fill was lifted to the lowest class's 3:1 floor (contrast 1.00 between them); it now stays a light neutral below the ramp (eab7a73ac), replay checked |
| cartogram (geo, tile) | pass, mean by country 65,1 % over 40 countries and Russia 35,9 %, recomputed; Ukraine an empty outlined tile (mvg110, 5 t, 924 s) | pass, mean, Russia, then Norway 99 % beside it, all exact; "RUS 36 %" sits tight on two lines in its tile (mvg111, 6 t, 366 s, 21.2 s mp4) | pass, three cards, each figure exact; the last card carries the limits after its own sentence (mvg112, 12 t, 702 s, 0 refusals) |
| contour (geo, point) | pass, median 132 km and farthest point 682 km in Belarus, held by the beat's check against the kit's own distance field; step control 50/100/200/400 km; standfirst cut with « … », the legend runs to 800 km past a 682 km maximum (mvg113, 12 t, 641 s, 0 refusals) | pass, cumulative curve 20 % → 50 % at 132 km → 100 % at 682 km; the end card picked the model's short credit form, which invents « WRI » (mvg114, 16 t, 529 s, 18.3 s mp4) | pass, six cards, every figure from the field; card 5 named Belarus while the close camera hid its point under the centred card — fixed in the kit (`closeCameraOf` seats it at 72 % of the frame, test + mutation, replay shows « 682 » below the card) (mvg115, 16 t, 930 s, 0 refusals) |
| dot-density (geo, point) | pass, 8 900 stations, 72 nuclear rows at 34,4 % of capacity (« un tiers »), recomputed; filter control la carte / nucléaire, nuclear sites ringed; the map sits in the right 60 % of a wide page (mvg116, 10 t, 273 s, 0 refusals) | pass, dots, then the 72 ringed, note « 72 sites nucléaires sur 8 900 centrales » (mvg117, 9 t, 386 s, 21.2 s mp4) | pass, three cards, « Ils ne sont que 72. » as the others step back (mvg118, 11 t, 477 s, 0 refusals) |
| flow-map (geo, route / origin-destination) | first run failed (mvg119, 45 t, no render): with no population column the page divides by two measures, `leaders` holds two entries, and the beat kept the example's `c.leaders[2].name` — the refusal listed the keys, so the model kept reading it; fixed in guards (7fc8c01fb: an index past the end says how many entries the array holds, and which). Re-run renders (mvg120, 36 t, 2594 s, not approved before the session ended): 4 504 080 people, Germany + Poland 49,1 % (« la moitié »), recomputed; standfirst repeats the band-width sentence (« LARGEUR ») and is cut by « … »; the camera reaches North America, half the frame empty ocean | pass first render, ribbons traced, « Allemagne + Pologne : 49,1 % » (mvg121, 11 t, 704 s, 20.4 s mp4) | pass first render, six cards, 27,8 % / 49,1 % / 81 % / 19 % recomputed (mvg122, 11 t, 849 s); card 4's still catches the header counter mid-trace at « 79,4 % » beside a card that says 81 %, and no country label shows on any card |
| hex-grid (geo, hex cartogram) | pass first render, CZE 36,1 per 1 000 leads, SVK 26,5, recomputed (mvg123, 13 t, 390 s) | pass first render, DEU 14,8 recomputed (mvg124, 4 t, 324 s, 21.2 s mp4) | pass first render, four cards (mvg125, 4 t, 309 s); card 2 naming DEU's 14,8 sat over DEU's own cell — same class as contour card 5, so fixed in the shared area-map scrolly camera (5e311e227): a named place under the card pulls the whole view back to seat it above or below; replayed, both numbers clear on all four cards, map ~40 % smaller on those cards |
| proportional-symbol (geo, bubble) | pass first render (mvg126, 8 t, 921 s): top 1 % (89 of 8 856 sites) carry 41,2 % of the capacity, recomputed; 7 828 of 8 813 under 61 MW not drawn, consistent; the page-wide frame shows the Atlantic to Canada around a near-square Europe — second family with this camera defect after flow-map web, left to Rémy (stretch edge to edge vs crop the continent) | pass first render (mvg127, 5 t, 416 s, 19.6 s mp4): 13 → 66 → 100 stations, « 100 centrales : 43,0 % », recomputed | pass first render, six cards (mvg128, 12 t, 926 s): 1,3 / 9,7 / 43,0 %, 72 nuclear sites 34,4 %, 162 sites ≥ 500 MW 51,6 %, all recomputed |
| beeswarm, video re-run | — | pass after the note fixes (mvg129, 20 t, 973 s, 21.2 s mp4): the six countries over 20 t labelled, 0,55 % of the population → « 0,6 % », recomputed | — |

- **gx-sankey web (12B, mvg1).** Pass (8 turns, 269 s, refusals=0; one failed render fixed on the next): "Le
  nucléaire de ces six pays est français à 84 %" — 2024 nuclear France 380.45 / (380.45 + 50.67 + 24.02 = 455.14)
  = 83.6 %; highlight → bracket "455,1 TWh" → compare France vs Sweden + Switzerland "380,5 contre 74,7", all match.
  Backlog: the compare toggle's label is the raw mark list "Nucléaire – France / Nucléaire – Suède + Nucléaire –
  Suisse"; the highlight note is printed twice (subtitle line and over the flow).
- **gx-sankey video (12B, mvg2).** Pass (5 turns, 248 s, refusals=0, first render OK): reveal → bracket the nuclear
  node "455,1 TWh de nucléaire" (its three flows outlined) → highlight France "84 % du nucléaire des six pays";
  same figures as mvg1. Backlog (kit): the France flow is already in the accent from the reveal on, so the
  highlight adds only its note; the note sits over grey flows in a light italic that barely reads.
- **gx-sankey scrolly (12B, mvg3).** Pass* (7 turns, 926 s, refusals=0): bracket "première source des six pays :
  455,1 TWh" (true: hydro 346.2 next) → highlight France "380,5 TWh … soit 84 %" → filter nuclear "Hors de France,
  seuls Suède et Suisse en produisent. (380,5 TWh)" → limits. The false aside: the card-figure guard refused card 3
  and offered the largest drawn figure, 380,5; the model pasted it in brackets after a sentence about the other two
  countries, so the card reads as if Sweden + Switzerland made 380,5 (they make 74,7). Harness backlog: for a filter
  card the guard's "value that works" should include the sum of the non-accent marks, not only the largest one.
- **gx-small-multiples web (12B, mvg4).** Pass* (15 turns, 1434 s, refusals=0; two refusals it fixed — a mojibake
  syntax error, then a column `low_carbon_share` that does not exist): sixteen panels of low-carbon share 2000 →
  2024, recomputed from data.json (hydro included): all sixteen rise (Sweden 96.7 → 98.8 … Poland 1.6 → 31.1), every
  panel's end value matches. The title "ceux qui partaient de plus bas ont le plus avancé" holds only as a ratio
  (Poland ×19); in points, which is what "avancé" reads as, Poland gains +29.5 against Denmark's +73.7 and Portugal's
  +55.4 — the beat's own check() only compares the lowest and highest starters. Backlog (kit): the country toggle
  shows 11 of 16 options on one line and clips the rest; the grid is a narrow centred column on a wide page.
- **Correction to mvg4.** Re-judged after mvg5: across the sixteen, start share and gain in points correlate at
  r = −0.75, so "ceux qui partaient de plus bas ont le plus avancé" holds as the trend the title states (Poland is
  the outlier, not the rule). mvg4 moves from pass* to pass; its check() is still weaker than mvg5's.
- **gx-small-multiples video (12B, mvg5).** Pass (5 turns, 256 s, refusals=0, first render OK): sixteen 2000/2024
  bar pairs, gains counted in (Allemagne +23, Danemark +74, Portugal +55, Suède +2, all match data.json), regrouped
  from lowest to highest start, then Danemark and Suède boxed. The model's own check() requires sixteen panels,
  every one rising, and a start–gain correlation below −0.5 (−0.75). Backlog (kit): during the regroup the bars
  tween through shrunken 2024 values (Suède at zero for a frame), which reads as a fall; the counter shows a
  transient "+1" for Suède.
- **gx-small-multiples scrolly (12B, mvg6).** Pass (9 turns, 519 s, refusals=0, first render OK): six cards —
  2000 bars alone ("de 1,6 % en Pologne à 96,7 % en Suède"), 2024 added ("seize sur seize"), panels re-sorted by
  2000 level, the grid folding into a start–gain scatter (r = −0.76, Danemark and Suède labelled), panels re-sorted
  by gain with Danemark +74 and Suède +2 accented, then the reading note. Every figure and both orderings match
  data.json. check() adds that the smallest gain belongs to the highest starter (Suède). Backlog (kit): the centred
  prose card covers two or three panels on cards 2 and 3; the 2000/2024 legend stays on the scatter card.
- **gx-connected-scatter web (12B, mvg7).** Stuck, killed after three identical refusals: the phone (375x812)
  overflowed by 10 px. The refusal hint told the model "the phone draws the last form" of limits; the 12B added a
  short form, but this kit drew only `limits[0]`, so nothing it could write changed the page. Kit fixed
  (f5c46e5ec): limits' last form shows at ≤480px, as in the geo-area kit. The untouched mvg7 beat then passes
  verify-web (only the two known typeface false reds).
- **gx-connected-scatter web (12B, mvg8).** Fail on budget (16 turns, 1805 s, refusals=0 counted): first render OK,
  then a self-inflicted wrong check (10 countries lost weight; data says 5) was refused and corrected, but an
  edit_file left the old tail of `check()` after its closing `},` and the 12B spent the rest of its 30 minutes
  editing around the parse error. Harness fixed (b892fd513, `trimDuplicatedTail`): a block between two closing
  braces that repeats at least half the lines before it, and whose removal makes the file parse, is removed before
  rendering, and said. The repaired mvg8 beat passes verify-web; every figure checked against data.json (France
  +4.2 at home, −11.8 in Europe, 38.4→26.5; all 16 rose at home; 5 lost European weight). Backlog: on the phone the
  plot is crushed to ~120 px high under the six-line title.
- **gx-connected-scatter web (12B, mvg9).** Stuck, killed: two harness-side defects, then one in the kit. (1) Each
  edit of `check()` left the file ending on `},` without the object's `};`, refused twice — harness fix
  `closeOpenExport` appends that one line when it alone makes the file parse. (2) The 12B then fixed its checks and
  its phone height, and was left with one failure it could not touch: "no horizontal scroll — 405px in a 375px
  window". The cause was the kit's vertical-axis title (`white-space: nowrap`, "Share of European low-carbon
  output (16 countries)"); the refusal names no field. Kit fix: at ≤480px the title wraps within `50vw − 24px`
  (it sits left of the page centre, so that always fits). The mvg9 beat re-rendered with the fixed kit clears the
  horizontal failure; desktop unchanged. Saved in the scratchpad (`mvg9-stuck`).
- **gx-connected-scatter web (12B, mvg10).** Pass (10 turns, 507 s, refusals=0 counted, headline): a wrong count
  in its own check (11 lost weight; data 5) refused and corrected, then the phone height met by a limits short form
  the kit now draws. Desktop and phone checked by eye; France +4.2 at home, −11.8 in Europe (38.4→26.5), all 16 up
  at home — every figure as in data.json. Weakness: the 12B emptied its −11.8 check into comments, so the title's
  number is guarded only by the move-direction check; it is right by the data, not by its own check.
- **gx-connected-scatter video (12B, mvg11).** Stuck, killed: refused twice for printing "AUT", "BEL"… while its
  beat followed the kit's own example ({ name: code, label: nameOf(code) }) and the frame prints label. Kit defect: the
  code-not-name guard read the key, not the printed label (video and static); fixed in e1397b94d.
- **gx-connected-scatter video (12B, mvg12).** Pass first render (8 turns, 504 s, 0 refusals, headline). Frames read
  from the mp4: 16 of 16 cleaner, 5 lighter (France, Germany, Sweden, Austria, Belgium, as in data.json), France
  +4.2 pts / −11.8 pts (38.4→26.5). Backlog: the zoom shot cuts Germany's arc at the right edge.
- **gx-connected-scatter scrolly (12B, mvg13).** Pass (11 turns, 867 s, 0 refusals, headline). Six cards read at
  desktop and the phone card: France 38.4% in 2000, 5 move left (France, Sweden, Germany, Belgium, Austria), +4.2 /
  −11.8, and in the 0–12% zoom 11 of the 14 remaining heavier (16 − France − Germany; Sweden, Austria, Belgium
  lighter) — all as in data.json. Backlog: the prose card sits over Germany's arc on cards 3 and 6.
- **gx-lollipop web (12B, mvg14).** Fail (14 turns, 488 s): rendered and passed verify-web, but limits and reading
  were written as YAML lists ("limits:" then "- `…`" lines), which JS reads as minus on strings — the page printed
  "NaN" twice. Figures otherwise right (China 2.9→8.6, ×3; USA 21.4→14.3; ratio 1.7). Fixed in the harness: such a
  field is rewritten into an array before the render (8b8b71b7e); the phone-height hint now tells a kit that draws
  only limits' first form to shorten that one (4b156b3b0; 49 of 50 web kits draw only the first form).
- **gx-lollipop web (12B, mvg15).** Pass (13 turns, 370 s, headline): one phone-height refusal, met with the new
  hint (shortened limits' first form and reading); re-rendered locally, verify-web 367/0. China 2.9→8.6 (+198 %, ×3),
  USA 21.4→14.3 (−33 %), ratio 1.7; Iran detail 4th→3rd, ×3.9→×1.6 — all as in data.json. Backlog: on a phone the
  lollipops are crushed to ~90 px and their value labels collide (same as connected-scatter web).
- **gx-lollipop video (12B, mvg16).** Pass (11 turns, 17.7 s mp4), judged on frames: title card, the 2000 sticks,
  China's stick copied and stacked onto the USA's to ×7,5 (21.4/2.9 = 7.4 → "7,5" on unrounded values, as the beat's own
  guard asserts), then the 2023 pairs grow and the stack shrinks to ×1,7; China 8,6 ringed, every figure as in data.json.
  Minor: the ×7,5 badge replaces the 21,4 label while it shows.
- **gx-lollipop scrolly (12B, mvg17).** Pass (9 turns, 495 s), judged on the six cards: 2000 sticks → 2023 pairs →
  China beside the USA → ×7,5 then ×1,7 with dashed level guides → +/- % under each pair ("4 en hausse, 2 en baisse":
  China, India, Russia, Iran up; USA, Japan down) → 63,9 % of world CO₂; every figure as in data.json. One refusal:
  a backtick glued to the closing "};" (as in mvg14) — self-corrected; the harness now removes it (813846e38).
  Backlog: the prose card covers Russia's value labels on cards 1, 2, 5 and 6.
- **gx-stacked-bar web (12B, mvg18).** Pass (5 turns), first render in 2 min, verify-web passed in the run: low-carbon
  electricity (hydro + wind + solar + bio + other + nuclear) in 2000 plus what was added by 2024, 16 countries sorted
  by addition; Spain 96.7 + 118.9 = 216, France 483.0 + 50.1 = 533 — recomputed from data.json. Then the model stalled
  after its look and the 15-min cap aborted the request (the render was already final). Backlog: phone bars ~70 px wide,
  in-bar numbers collide; a local re-render fails two 0.1 px font-fallback checks (host fonts, not the beat).
- **gx-stacked-bar video (12B, mvg19).** Pass (8 turns, 282 s, 21.2 s mp4), judged on frames: title card → 2000 levels
  → additions grow → Spain highlighted → "+119 TWh contre +50 pour la France" → "La France part de 483 TWh"; figures
  as in mvg18 (top 10 of 16 shown, said). Backlog: the compare gesture underlines only Spain's 119 segment, not
  France's 50; the chart sits in the left 2/3 with notes in the margin.
- **gx-stacked-bar scrolly (12B, mvg20).** Pass (9 turns), first render OK: four cards — Spain 97 → 216; "+119 TWh
  contre +50" with France's 50 drawn as a ruler inside Spain's addition; France 533 boxed ("partait déjà de 483"); the
  limits — every figure as in mvg18. The run then spent 13 min in three aborted turns streaming `<|channel>thought`
  (the known Gemma/Osaurus channel loop; the existing silence/loop cuts fired) until the 15-min cap; mvg18 lost its
  tail the same way. Not a beat defect: both renders were final before the stall.
- **gx-dot-strip web (12B, mvg21 → mvg22).** mvg21 rendered clean (Pologne 1,6 → 31,1 %, "+30 points"; plafond
  Suède 96,7 → 98,8, "+2") but its compare note read "+30 points contre +0": beat.mjs took the ceiling's 2024 value
  from itself. The core admitted the 0 because it matched a raw cell of Suède's row (0 TWh of oil). Fixed in
  `09470ec63`: a figure signed "+" is a change and never matches a raw cell. mvg22 (9 turns, 224 s, refusals=0) wrote
  "+30 points contre +2", every figure checked against data.json.
- **gx-dot-strip video (12B, mvg23).** Pass (10 turns, 362 s, refusals=0; one syntax error, `/[ ]/ g`, self-fixed on
  the next render). 21 s: title card; Pologne 1,6 → 31,1 % (+29,5); Suède named, +2,1; title's "+30 / +2" match. Kit
  defect seen in the frames: a long note on the line above the plot ran into the unit line at its right. Fixed in
  the runner (the note takes its own line, the plot starts one lower), checked on a local re-render of the same beat.
- **gx-dot-strip scrolly (12B, mvg24).** Pass (8 turns, 335 s, refusals=0 at the end; one render refused English
  entity names on a fr page, and the next one read `entity_fr` as the refusal said). Four cards: Pologne 1,6 % in 2000;
  the floor +30 (1,6 → 31,1 %); Suède +2 (96,7 → 98,8 %); the whole field. Figures match data.json; the top-line note
  sits right of the unit with no overlap in this kit.
- **gx-line web (12B, mvg25).** Pass (8 turns, 276 s, refusals=0, first render OK). Suisse 1858–2024; the 1973 peak
  named (46,2 Mt, the series' max); compare 2024 vs 1967 (32,1 / 32,5); title true (32,07 < 32,53). Desktop clean;
  phone plot short with the same squeeze as the other web kits (backlog).
- **gx-line video (12B, mvg26).** Pass (12 turns, 552 s, refusals=0, two renders both OK). 21 s: title card; the
  Suisse line traced from 1858; 1973 peak named (46,2 Mt); compare draws 1967's level (32,5) to 2024 (32,1), note
  under the line. Figures match data.json; no overlap in the frames.
- **gx-line scrolly (12B, mvg27).** Pass (14 turns, 621 s, refusals=0, every render OK). Four cards: the line drawn
  1858→1973 (46,2); the 1973 peak named; the rest of the line with 1967's level carried to 2024 (32,5 / 32,1); the
  whole. Figures match data.json. Same backlog item as lollipop: the centred prose card sits over the steep 1960s rise.
- **gx-pictogram-isotype web (12B, mvg28).** Pass (7 turns, 226 s, refusals=0, first render OK). One square per
  country, three bands of low-carbon share 2024: 16 above 75 %, 6 between 60 and 75 % (accent, named, bracketed 6/40),
  18 below 60 %, 1 country with no generation left out; recomputed from data.json, all four counts match. Desktop
  clean; phone squares shrink to dashes (phone backlog).
- **gx-pictogram-isotype video (12B, mvg29).** Pass (9 turns, 480 s, refusals=0). 21 s: title card; bands appear
  empty, squares fill 16/6/18; middle band named "6 pays seulement"; a bracket over the whole column ends on "6 sur
  40" (at 17 s its label still reads a bare "6" while it builds). Counts as recomputed for mvg28. The plot uses the left
  half of the frame and leaves the right empty, as stacked-bar video did (backlog).
- gx-pictogram-isotype scrolly (12B, mvg30, 2026-11-18): four cards, figures match the mvg28 recompute — squares 16 / 6 / 18, the middle band boxed and named "6 pays seulement", a bracket over the field "6 sur 40", then the whole field under the standfirst. Hit the 15 min cap because one turn ran 575 s in a `<|channel>thought` loop before it was cut; the 90 s hidden-reasoning, 300 s silence and token-loop cuts should each have ended it far earlier. Where the time went is not in the log (no delta timestamps): backlog.
- gx-pie-and-donut web (12B, mvg31, 2026-11-18, 233 s): one donut of 37.0 Gt, China's arc in the accent at 12.2 Gt, the United States outlined at 4.9 Gt, Russia 1.7 Gt, "205 other countries" 11.9 Gt; recomputed from data.json (t per person × population, 213 countries): China 32.9 %, United States 13.3 %, ratio 2.47 — title and notes agree. Phone frame keeps the ring legible.
- gx-pie-and-donut video (12B, mvg32, 2026-11-18, 340 s, 21.2 s mp4): title card, grey ring with China 12.2, United States 4.9, India 3.1, Russia 1.7, Japan 1.0 and "206 other countries" 12.6 Gt (the two unlabelled arcs hold the remaining 1.5 Gt; every named value matches the mvg31 recompute), then China in the accent, the United States outlined, and the compare. Two weak points, backlog: the model's note "13.3 % of the world" does not say whose share it is, and the compare draws the United States' arc as a thin dashed ghost on China's inner edge, hard to read at video speed.
- gx-pie-and-donut scrolly (12B, mvg33, 2026-11-18, 266 s): four cards — China in the accent (12.2 Gt, 32.9 %), the United States outlined as "the second emitter: 13.3 %", the compare with its dashed ghost arc and the prose "China emits 2.5 times as much", then the whole ring under the standfirst. Labelled arcs down to Saudi Arabia 0.7, Indonesia 0.8, Iran 0.8 Gt, all matching data.json. Same backlog item as mvg32: the ghost arc only fills a thin band on the inner edge.
- gx-heatmap-matrix web (12B, mvg34, 2026-11-18, 478 s): 12 countries × 9 sources in six share classes, the seven above 94 % low-carbon framed and named in the accent, then the five largest producers. Recomputed from data.json (2024): Islande and Albanie 100 %, Suède 98.8, Norvège 98.6, Suisse 98.1, Finlande 95.3, France 94.9 — exactly seven above 94 (Luxembourg next at 90.7); France nuclear 67.7 %, Albanie hydro 95.9 %, Russie 1209 TWh at 35.9 % — all as written. Phone: the column labels run into each other under the grid (phone backlog).
- gx-heatmap-matrix video (12B, mvg35, 2026-11-18, 659 s, 16.7 s mp4): title card, the 12 × 9 grid with its class legend, the seven countries kept bright while the five producers dim, the frame and note "7 pays au-dessus de 94 % bas-carbone", then a line from Albanie · Hydro to France · Nucl. with "France : 67,7 % de nucléaire ; Albanie : 95,9 % d’hydraulique". Figures as in the mvg34 recompute. The grid sits in the right two thirds of the frame on the opening shot only.
- gx-heatmap-matrix scrolly (12B, mvg36, 2026-11-18, 424 s): four cards — the seven framed, the Albanie hydro → France nuclear link with "67,7 % … 95,9 %", the five producers dimmed with "Espagne est à 76,7 %" (recomputed: 76.7), then the whole grid under the standfirst. Figures as in the mvg34 recompute. The prose card sits over the Finlande/France rows and half hides France's nuclear cell, the cell the link points at (same backlog item as lollipop and line).
- gx-calendar-heatmap web (12B, mvg37, 2026-11-18, 461 s): 12 month rows × 31 days of Geneva's 2024 daily mean, six classes; August framed ("22,2 °C en moyenne"), 11 August named (25.5 °C), and the "31 × ≥ 20" control frames the run from 18 July to 17 August and dims the rest. Recomputed from data.json: longest run above 20 °C = 31 days, 2024-07-18 → 2024-08-17; August mean 22.2, the warmest month; 11 August 25.5 — all as written (the hottest day is 30 July, 26.4, which the beat does not claim otherwise). Minor: the legend's top class reads "≥ 19" while the title's threshold is 20, so the 20 °C line is only visible through the control.
- gx-calendar-heatmap video (12B, mvg38, 2026-11-18, 272 s, 16.7 s mp4): title card, the year's grid, the 18 July → 17 August run framed with its note, then August framed ("22,2 °C en moyenne"), the whole grid with source at the end. Figures as in the mvg37 recompute. One refusal on the way (a compare naming 31 cells) and the model corrected itself — but into a third gesture that names August again, so the closing note repeats the highlight word for word ("Août: 22,2 °C en moyenne"). The chart uses only the middle band of the frame (same backlog item as stacked-bar and pictogram).
- gx-calendar-heatmap scrolly (12B, mvg39, 2026-11-18, 460 s): four cards — the 18 July → 17 August run framed, August framed ("22,2 °C"), 11 August named (25.5 °C), then the whole grid under the standfirst. Figures as in the mvg37 recompute. The cards sit on the June row and leave the framed cells clear. Minor: the marks accumulate, so the closing card still carries the run outline, the August frame and the dashed 11 August cell instead of returning to the plain grid.
- gx-area-and-stacked-area web (12B, mvg40, 2026-11-18, 224 s): Switzerland's annual territorial CO₂, 1858–2024, one area; the "après 1986" control fills the 38 years after 1986 in the accent with a bracket "49,9 % du total" and the sum written out (1 575,1 / 3 158,1); the 1973 peak named (46.2 Mt), last value labelled (32.1). Recomputed from data.json: post-1986 share 49.88 % over 38 years, peak 1973 at 46.2 Mt — as written. The title's "la moitié" rounds 49.9 % up; the subtitle states the exact figure, so it stands.
- gx-area-and-stacked-area video (12B, mvg41, 2026-11-18, 324 s, 21.2 s mp4): title card, empty axes, the area traced 1858→2024, the 1973 peak named ("46 Mt"), then the 38 years after 1986 swept into the accent under a bracket "49,9 % du total", source on the last frame. Figures as in the mvg40 recompute. Defect (backlog): the halo behind the "pic de 1973 : 46 Mt" label is drawn over the area and flattens the 1990s–2000s crests at about 43 Mt, hiding that post-1986 years came as high as the 1973 peak.
- gx-area-and-stacked-area scrolly (12B, mvg42, 2026-11-18, 233 s): four cards — the whole area with "3 158 Mt depuis 1858", the 1973 peak ringed (46.2 Mt), the 38 years after 1986 in the accent with the rest faded and "49,9 % du stock", then the whole chart under the standfirst. Figures as in the mvg40 recompute. Here the 1990s–2000s crests stay visible (no label halo, unlike mvg41); the peak's note sits in the header strip rather than beside the ring, readable but detached.
- gx-grouped-bar web (12B, mvg43, 2026-11-18, 806 s; per-type kit web/grouped-bar): wind vs solar share of 2024 electricity in six countries, two touching bars per country; the "Mesurer les six à l'aune de" control sets one country's two levels as dashed rules across the others (Suisse chosen: "éolien 0,2 % — 6e sur 6 · solaire 7,2 % — 3e sur 6 · son solaire vaut 31,4 fois son éolien"). Recomputed from data.json (share of the nine sources): wind/solar = DE 28.5/14.9, SE 23.5/2.4, PL 15.0/10.3, FR 8.1/4.4, NO 9.3/0.3, CH 0.2/7.2, ratio 31.4 — all as drawn; wind leads in 5 of 6, Switzerland the exception. Slow (806 s, 11 turns, no refusal). Phone: bar labels crowd and the country names collide (backlog).
- gx-grouped-bar video (12B, mvg44, 2026-11-18, 499 s, 18.3 s mp4; per-type kit video/grouped-bar): title card; each country's whole electricity mix as a stacked column with wind and solar lit, which then collapse into the wind/solar pairs; a running counter ticks "éolien devant : … 5 sur 6" as each wind lead is underlined; the other five fade and Switzerland is boxed (0.2 vs 7.2); the whole chart with source at the end. Figures as in the mvg43 recompute. Clean: the full-mix opening earns the shares before the pairs.
- gx-grouped-bar scrolly (12B, mvg45, 2026-11-18, 751 s; per-type kit scrolly/grouped-bar): six cards — wind alone (28.5 … 0.2), solar beside it, the pairs folded into one wind-minus-solar bar per country around a "le solaire mène" baseline (Switzerland alone below, −7.0), re-sorted by gap (Suède +21.1 first), 2015 gaps as dashed outlines ("en 2015, la Suisse était déjà sous zéro, à −1,5 ; l'écart est 4,6 fois plus grand"), then the pairs again with the reading note. Recomputed from data.json (share of the nine sources): 2024 gaps DE 13.6, FR 3.7, NO 9.0, PL 4.8, SE 21.1, CH −7.0; 2015 CH −1.5; ratio 4.57 → "4,6" — as written. The richest scrolly of the batch, built from the data alone. The prose card sits on Pologne's bar in four of six cards and hides its label and 2015 outline (scrolly-card backlog).
- gx-diverging-bar web (12B, mvg46, 2026-11-18, 551 s; per-type kit web/diverging-bar): 27 EU members, change in CO₂ per person 1990→2024 as bars from zero, sorted by 2024 emitter; the "Mesurer chaque pays depuis" control re-bases on the country's own 1990 level, the 1990 median, or today's median. Recomputed from data.json: only Croatia above its 1990 level (+0.032 → "+0,03"), the other 26 down 4.93 t on average, Luxembourg −20.48; today's median 5.28 t, Luxembourg +5.18 above it, spread 7.26 t — all as written. Desktop clean. Phone not fixed: verify-web refused the 375×812 frame three times (page 507 px too tall, source line and x-axis off screen), the model shortened words but never enough, and the run ended on "same failure 3x". The final page is the last attempt, still overflowing on a phone. Also: the two longest bars (Luxembourg, Estonia) carry their value label inside the bar, which splits the bar with a white gap. Engineering note: 27 rows plus the long standfirst cannot fit 812 px by rewording alone — the kit, not the model, should drop the standfirst or compress the rows on a phone (backlog, desktop-first).
- gx-diverging-bar video (12B, mvg47, 2026-11-18, 1558 s; per-type kit video/diverging-bar): 20 s. Title card, the 27 members' 1990 levels (Luxembourg longest), the bars turning into the 1990→2024 change while a counter climbs to "26 baisses depuis 1990", Croatia alone on the right at +0,03, then a ×200 magnification of that sliver, and the labelled chart circled on Croatia with the source. Values on the bars (−20,48 Luxembourg, −17,40 Estonia, +0,03 Croatia …) match data.json and the web cell. The beat itself is pure data and title: no gestures, the kit's default choreography carries the whole film. Two defects: the first craft attempt hit the 15-min cap with a failed render and the harness re-invoked chart-video, which wrote a working beat in the second pass (the run passes, but slowly); and during the ×200 shot every falling bar is clamped to the same length, so for about two seconds the chart reads as 26 equal falls (kit backlog — clip or fade the others while magnifying).
- gx-diverging-bar scrolly (12B, mvg48, 2026-11-18, 933 s, stopped at the 15-min cap with a good render; per-type kit scrolly/diverging-bar): six cards — 1990 levels ranked (Luxembourg 30,9, Estonie 23,5 … Croatie 4,7), the 2024 bars shrinking inside their 1990 outlines ("26 pays sur 27 émettent moins"), the change alone from zero, Croatia's sliver with the axis tightened to −0,5…0 ("+0,03 t sur 4,73 t, soit 0,67 %"), the 26 falls against their −4,93 t mean (Luxembourg −20,48, Estonie −17,40), then the reading card. Recomputed from data.json: 30.94/23.50/4.73→4.76, +0.67 %, 26 falls — all as written; the beat's own check ties cards 1 and 5 (highest 1990 levels = largest falls). Clean; the prose cards sit in the empty half of each frame, so the scrolly-card overlap seen since lollipop does not occur here. Diverging-bar is the first family where web fails on the phone only and video needed a second attempt — the slow end of the batch so far.
- gx-population-pyramid web (12B, mvg49 → mvg49b, 2026-11-18; per-type kit web/population-pyramid). **mvg49 failed** (40 turns, 428 s, no page): line 31 of beat.mjs closed a nested template as `de plus}`}` — brace and backtick swapped — so the parse ran on to the next backtick and esbuild reported line 34, then 35 after the model's edits; every refusal quoted a correct line and the 12B never touched line 31 ("same failure 3x", twice). **Fix (02976e8b0):** `swappedTemplateClose` in guards.mjs tries the swap (and dropping the brace) on each `}`` up to the reported line, keeps the first that parses, and names that line and the exact replacement; on the kept mvg49 beat it now says "line 31 … a value that works: \"de plus`}`\"". Test fails with the call removed. **mvg49b** (490 s, 10 turns) did not repeat the slip, so the hint was not exercised live. Page: Swiss 2023 pyramid, men left, women right, a "Rabattre une moitié" control that folds one profile onto the other. Recomputed from data.json: women overtake at 60-64 (+841), men's widest lead 20-24 (15 832), women's 85-89 (35 351), totals 4 465 340 vs 4 405 220, peak 55-59 669 962 — all as written. Phone fits. Defect: the "60-64 ans : le profil des femmes sort de la barre" label's halo blanks most of the men's 60-64 bar — the one row the title is about (kit backlog: place the crossing note outside the bars).
- gx-population-pyramid video (12B, mvg50, 2026-11-18, 409 s; per-type kit video/population-pyramid): 17.7 s. Title card, the pyramid building (men blue, women grey), the men's profile folded onto the women's bars as ticks, the gap alone at ×10 (men ahead below 60, widest at 20-24; women ahead above, widest at 85-89 — the shape of the recomputed gaps 15 832 and 35 351), a rule drawn between 55-59 and 60-64 where the sides swap, and the whole pyramid with the source. Data-true throughout. Smaller defect: while the pyramid builds, the lowest rows' blue bars run across the centre and over the age labels (0-4 to 15-19) for a fraction of a second — transition overshoot (kit backlog). No figure is printed in the film; the crossing is shown, not stated.
- gx-population-pyramid scrolly (12B, mvg51, 2026-11-18, 652 s; per-type kit scrolly/population-pyramid): six cards — men alone (4 405 220), women mirrored (4 465 340), the gap per band (men ahead below, women above), the crossing ruled at 60-64 ("293 052 femmes pour 292 211 hommes", +841), the oldest bands as multiples (×2,1 at 90-94, ×2,9 at 95-99, ×4,1 at 100+, the rest faded), and the pyramid whole. Recomputed from data.json: totals, +841, and 48 626/23 170 = 2.10, 13 502/4 616 = 2.93, 1 586/385 = 4.12 — all as written; the multiples card is the model's own addition and it is right. The prose card covers the 50-59 rows in every card — just under the crossing in card 4 (scrolly-card backlog).
- gx-dumbbell-range-plot web (12B, mvg52, 2026-11-18, 262 s; gesture kit web/dumbbell-range-plot.gestures, the family default): ten countries' life expectancy 2000 → 2023, sorted by gain, gains printed on the right, Poland in the accent, the United States boxed; a "Le champ seul / Pologne / États-Unis" control. Recomputed from data.json: Poland 73.65 → 78.63 (+4.99 → "+5,0"), United States 76.81 → 79.30 (+2.50), and every other gain (France 4.28 … Germany 3.32) — all as written, order right. Desktop clean. Phone not readable: the chart is drawn about 80 px tall, the ten row labels overprint each other and the gain column collides with the dots — verify-web did not refuse it, so this is the squashed-phone item already in the backlog, now seen on a gesture kit too. Small: the eyebrow says "Europe et Japon" with the United States drawn.
- gx-dumbbell-range-plot video (12B, mvg53, 2026-11-18, 936 s, 21 s mp4; gesture kit video/dumbbell-range-plot.gestures): title card, the ten dumbbells built grey, Poland lit in the accent (+5,0), "+5,0 ans contre +2,5" set against it, then the United States boxed with "le moins de gain : +2,5 ans" and held to the end. Same figures as mvg52, all true to data.json. The craft stopped on the 15-min cap after 5 turns but the last render was whole (exit 0). Small defects: the short rule under Poland's 2000 dot from the third shot on is not stray — mvg54 shows it is the US gain (2.5 years) laid against Poland's bar, a ×2 measure — but it carries no label, so it reads as stray; and the leader from the US note crosses four rows. Eyebrow "Europe et Japon" again with the United States drawn.
- gx-dumbbell-range-plot scrolly (12B, mvg54, 2026-11-18, 508 s; gesture kit scrolly/dumbbell-range-plot.gestures): four cards — Poland lit ("le plus fort gain des dix pays"), the US gain laid as a rule under Poland's bar with "C'est deux fois le gain des États-Unis : +5,0 ans contre +2,5" (4.99 / 2.50 = 2.0, true), the United States boxed ("ferment la marche, avec +2,5 ans"), then the standfirst as a closing card. Figures as mvg52. The prose card sits over the Italy row's left end in every card (scrolly-card backlog); the closing card only repeats the standfirst.
- gx-box-plot web (12B, mvg55, 2026-11-18, 236 s; gesture kit web/box-plot.gestures): France's CO₂ per person, one box per decade 1950-2024 with every year as a point beside it, the 1970s in the accent, the partial 2020s decade (5 years) said in the standfirst; control "Le champ seul / années 1970 / années 2020". Recomputed from data.json: decade medians 5.41, 7.59, 9.96, 7.43, 6.92, 6.75, 5.17, 4.27 and ranges (1970s 9.13-10.40, peak 1973; 1980s outlier 9.54 = 1980) — the boxes, whiskers and the 1980 open circle match; "culminé dans les années 1970" true. Desktop clean. Phone: the chart is about 120 px tall and the eight decade labels overprint ("année: année année:") — squashed-phone backlog item again.
- gx-box-plot video (12B, mvg56, 2026-11-18, 383 s, 21 s mp4; gesture kit video/box-plot.gestures): title card, the eight decade boxes with their years as dots, the 1970s lit in the accent, then a drop line from the 1970s median to the 2020s level with "médiane 9,96 t contre 4,27 t" (both true to data.json), held to the end. Defects: the eight decade labels run into each other with no gap ("années 1950années 1960…") — the kit sets them at full width in a 1920 frame; the chart fills only the right two-thirds of the frame; the median note is gone from the fifth sampled frame on while the drop line stays.
- gx-box-plot scrolly (12B, mvg57, 2026-11-18, 459 s; gesture kit scrolly/box-plot.gestures): four cards — the 1970s lit ("9,96 t par personne"), the drop line to the 2020s ("elle n'est plus que de 4,27 t"), the partial decade ("5 années seulement"), the standfirst to close. Figures true (see mvg55). Labels spaced correctly at this width. Defects: the prose card sits over the 1980s and 1990s boxes in every card and hides the 1990s box entirely (scrolly-card backlog, its worst case so far); the partial-decade card names the 2020s without marking that box; the closing card repeats the standfirst.
- gx-bump-ranking-over-time web (12B, mvg58, 2026-11-18, 1277 s, 38 turns; gesture kit web/bump-ranking-over-time.gestures): the 2024 top ten's world CO₂ rank 1990-2024, India's line in the accent from 8th to 3rd, the others grey, names at the right end; control "Tout le classement / #3 / #8". Recomputed from data.json (country rows only): India 8th in 1990, 4th in 2008, 3rd from 2009 to 2024; the 2024 order Chine, États-Unis, Inde, Russie, Japon, Indonésie, Iran, Arabie saoudite, Corée du Sud, Allemagne — all as drawn. A hard road: three "same failure 3x" stops on gestures[0].mark = "L'Inde" (the refusal named "1990 · Inde" each time and the model never took it), a repair that set the marks but left the render red, then a refusal for printing Entity instead of Entity_fr, before the last pass rendered clean. Phone squashed again (third gesture-kit family in a row): the ten names overprint at the right end.
- mvg59 bump-ranking-over-time video (12B, 8 turns, 374 s, no refusal): trace then compare then highlight on India; the climb 8th (1990) to 3rd (2009-2024) is drawn right and the 2024 order holds. The compare's note "du 8e au 3e rang" sits on the x-axis over the 2020 tick, and its vertical rule runs along the right edge, hard to read as a measure.
- mvg60 bump-ranking-over-time scrolly (12B, 15 turns, 414 s, no refusal): 4 cards, reveal, highlight India, compare 1990 to 2024, closing. Figures true (8th in 1990, 3rd in 2024). India is already drawn in the accent on the reveal card, so the highlight card changes nothing in the picture; the compare card adds the 1990 baseline, the vertical measure and "du 8e au 3e rang" above the plot. The prose cards are small and only cross India's 2000-2008 steps.
- mvg61 diverging-stacked-bar-likert web (12B, 6 turns, 191 s, no refusal): 2024 electricity mix of six countries, fossil left, renewable right, nuclear across the axis. Every share verified against data.json (France 67.7 nuclear vs 5.1 + 27.2 = 32.3, Poland 68.9 fossil, Norway 98.6 renewable). Highlight France, then compare its nuclear against the rest: "67,7 / 32,3". Phone squashed like the four position/time families before it: six bars in about 80 px, the in-bar values overprint.
- mvg62 diverging-stacked-bar-likert video (12B, 7 turns, 362 s, no refusal): highlight France, compare its nuclear against the rest ("67,7 % contre 32,3 %"), pull-back. Shares right (rounded in the bars: 68, 13, 8, 5). The bars use about half the frame's width and leave the right half empty but for the note; the compare's mark is a short rule under France's nuclear segment, far from its note; the pull-back changes nothing visible.
- mvg63 diverging-stacked-bar-likert scrolly (12B, 9 turns, 889 s, no refusal): 4 cards, highlight France (67,7 %), compare ("n'en font que 32,3 %"), pull-back, closing. Every figure true. The compare lays a black 32,3 bar inside France's own nuclear segment, ending on the 67,7 value it half covers; it reads as a measure only with the card. The pull-back keeps the compare's marks, so card 3 changes nothing but its words. Cards sit under France's bar and cover none of the other rows.
- mvg64 marimekko-mosaic-plot web (12B, 7 turns, 930 s, stopped by the 15-min cap with the page whole): six countries' 2024 generation, column width = TWh. Verified against data.json: 1,637.5 TWh in all, coal 200.9 TWh = 12.3 %, Germany + Poland 199.8 TWh = 99.5 % of the coal; cell values (France nuclear 380.5, Germany coal 106.3, Poland coal 93.5) match. Two brackets in the controls, coal highlighted in the story's dark accent (seeded palette). Column names stagger on two lines under narrow columns; Switzerland's and Norway's cells carry no label. Phone squashed again (about 120 px of plot).
- mvg65 marimekko-mosaic-plot video (12B, 8 turns, 379 s, no counted refusal): highlight coal, bracket against the whole ("200.9 TWh, 12.3 % of all"), bracket Germany + Poland against the other four ("99.5 % of the coal"). Figures as verified for mvg64. The brackets are outlines on the cells; their notes pile up as lines above the plot, and a bare "106.3 TWh" line is left there between them; Poland's coal cell (93.5 TWh) carries no value; the plot fills a third of the frame's height. One render refused `gestures[2].of: "[object Object]"` with the hint "a value that works: France · Solar", a nearest-name guess unrelated to the claim; the model ignored it and wrote the four other coal cells. A non-string entry in `of` deserves its own message rather than a nearest-name hint.
- mvg66 marimekko-mosaic-plot scrolly (12B, 19 turns, 1494 s): the first craft session rendered once, then broke beat.mjs's syntax (`Expected "]" but found "is"`) and hit the 15-min cap with no page; the pipeline's next craft session wrote it whole. 4 cards: highlight coal (200.9 of 1,637.5 TWh), bracket against the whole (12.3 %), bracket Germany + Poland (99.5 % of the coal), closing. Every figure true. The brackets are thin outlines on cells already in the accent, so cards 2 and 3 change the picture only by their note above the plot. Cards sit over Germany's wind cell and half cover its 141.6 TWh label.
- Between marimekko and treemap: a mark entry that is not a string (the mvg65 video wrote an object in `of`) is now refused as such and the field cleared, instead of printing "[object Object]" with the nearest row to that text as the fix. First run to exercise it: the treemap cells.
- mvg67 treemap web (12B, 12 turns, 602 s, no refusal): highlight + count + bracket against the whole on the countries where wind and solar exceed half of low-carbon capacity. Checked against data.json: 10 of 46 countries, 65.8 of 469.4 GW = 14.0 %. Desktop reads; eight of the ten accent tiles are a thin unlabelled strip beside "24 other countries". Phone is the desktop scene scaled down (labels drop to three). Seed defect, not the model's: the takeaway says "10 European countries" but three are Morocco, Algeria and Tunisia (the WRI coverage the seed calls European).
- mvg68 treemap video (12B, 11 turns, 559 s, no refusal): highlight, bracket against the whole, count, on the same 10 countries; the notes read "14 % of Europe's 469 GW" and "10 countries", both true. Kit defect, not the model's: the climbing figure of the bracket and the count stops at 65.6 GW (65.3 on the count) and is replaced by the note on the frame its last step would land, so the true 65.8 GW is never on screen. `landedOf` lands the last step only at progress 1, the frame the note takes over; the same pattern is in the part, stack, units and paired video kits. Fixed after the treemap scrolly.
- mvg69 treemap scrolly (12B, 8 turns, 216 s): one verification refusal (a card's words), fixed in one turn. Highlight, bracket against the whole, count, closing; 65.8 GW, 14.0 % of 469 GW, 10 countries, all true, and the scrolly's own climb lands its total at rest (its `landedOf` snaps at 0.995). Card 3 (count) changes only the corner note. The closing card covers Germany's name.
- Between treemap and parallel-coordinates: a video climbing figure (length, part, units, stack, paired) now lands its last step at 80 % of its gesture and holds the total until the note takes over. Re-rendered from mvg68's own beat.mjs: the bracket and the count both hold 65.8 GW for about 0.6 s, read from the mp4's frames. The scrolly kits already landed at rest and are unchanged. First 12B runs to exercise it: the next stack, units or paired video cell.
- mvg70 parallel-coordinates web (12B, 5 turns, 210 s, no refusal): highlight Finland and Sweden ("2 pays sur 16"), filter to them, compare Sweden's wind with France's ("23 % contre 8 %"). Checked against data.json, 2024 shares of generation: Finland 39.5 % nuclear and 24.8 % wind, Sweden 29.4 % and 23.5 %, France 8.1 % wind; no other country of the 16 clears both bars. Desktop reads; France's line is named at the right edge but drawn grey like the rest, so the compare's second term is only a label. The "2 pays sur 16" note sits on the Gaz/Charbon floor among the end labels. Phone is the desktop scene scaled down.
- mvg71 parallel-coordinates video (12B, 7 turns, 351 s, no refusal, 15.7 s): title card, axes drawn empty, reveal, highlight Finland and Sweden with "2 pays sur 16", pull-back. Same figures as mvg70. The note lands on the Gaz/Charbon floor and overlaps the Finlande/Suède end labels, as in web: the kit places a highlight's note at the last highlighted point, which on this data is the zero floor where every line ends. Candidate fix at the family's end.
- mvg72 parallel-coordinates scrolly (12B, 9 turns, 620 s, no refusal): four cards, highlight Finland and Sweden, filter to them, compare Sweden's wind with France's (23,5 % contre 8,1 %), rest. Card figures check against data.json (Finland 39,5 % / 24,8 %, Sweden 29,4 % / 23,5 %, France 8,1 % wind). The compare marks France's wind reading with a ring and a dashed rule, but France's line stays faded from the filter, so its end name reads grey; accepted as the compare's design (it marks a reading, not a profile).
- End of parallel-coordinates: a note on several highlighted profiles now sits by the first profile's farthest reading (it already did for one profile), not at the last reading of the last profile, which on parallel coordinates is the last axis's floor under the end names. Test first, red without the fix; 935 gesture tests pass. Re-rendered mvg70's beat.mjs: "2 pays sur 16" now sits at Finland's nuclear reading, clear of the names. First 12B run to exercise it: the radar cells (same profile kit).
- mvg73 radar-spider web (12B, 7 turns, 287 s, no refusal): highlight France ("67,7 % de nucléaire"), filter to the nuclear spoke, compare Germany's wind with France's (chip "29 % / 8 %"). Checked against data.json, 2024: France 561.8 TWh, 67.7 % nuclear, 8.1 % wind; Germany 496.0 TWh, 28.5 % wind, 0 % nuclear. The single-profile note still sits at France's farthest reading (the note-anchor fix kept it). The model set a ceiling of 80 %, so every reading but France's nuclear sits in the inner ring and the chart reads as one spike; that is the data's shape at a true common scale, not a defect. The filter chip counts readings ("2 / 18"), not countries. The beat's two limits repeat the same sentence. Phone is the desktop scene scaled down.
- mvg74 radar-spider video (12B, 8 turns, 554 s, one load refusal repaired: a bare `entity` in beat.mjs): title card, highlight France ("67,7 % de nucléaire"), ring Germany, compare Germany's wind with France's ("28,5 % contre 8,1 %"), rest. Same figures as mvg73. With a 100 % ceiling every reading but France's nuclear sits within the first ring, and the compare's words are placed beside Germany's wind reading, which is the centre: they cover both polygons and Germany's name. Note placement avoids words, not marks.
- mvg75 radar-spider scrolly (12B, 9 turns, 567 s, no refusal): highlight France (67,7 % nuclear), ring Germany (0,0 % nuclear, 28,5 % wind), compare the two winds (28,5 % contre 8,1 %), rest. Figures check against data.json. With an 80 % ceiling in the full scrolly frame, the compare's words sit left of Germany's wind reading, clear of both polygons. The prose card sits over the radar's centre, where Germany's polygon is drawn (the known card-placement question for Tom).
- End of radar-spider: the compare words over the marks showed once (mvg74, video, 100 % ceiling at video scale) and not in web or scrolly, so it stays noted, not fixed: placement avoids words but not marks, and a fix belongs with a second family that shows it.
- mvg76 scatter-and-bubble web (12B, 9 turns, 452 s; per-type kit, xy is not a gesture family): one load refusal from its own check (3x strict failed at 13.9 vs 41.1 years), repaired by loosening the check to 2x while the title keeps "3 times narrower". Checked against data.json, 2021: 165 countries, 41 above $30,000 spanning 71.2 to 85.1 years (13.9), 124 below spanning 41.1, ratio 2.97, so "3 times" is fair rounding. Defects: the band note prints `belowSpread` raw ("41.118700000000004"), a model slip the kit passes through; the x-axis's data-tight end ticks (607 $, 143,469 $) collide with the nice ticks beside them ("100,000 $143,469 $", illegible on phone); the two extreme countries (Central African Republic, Qatar) sit half-clipped on the frame.
- mvg77 scatter-and-bubble video (12B, 9 turns, 459 s, no refusal; per-type kit): title card, the cloud arrives with a climbing count that lands on 165 countries (checked against data.json), the countries regroup either side of $30,000, two bars measure 41 years below against 14 above, the 14-year bar is laid three times along the 41, "3 times", then the whole cloud. Its check rounds the ratio (2.97) to 3, which matches the title. Defects: the count reads "0 countries" while the dots are already on screen in their entry position; in the final whole-chart shot, the two span bars stand on the break line and cover the points near $30,000. The second family, after radar's compare words, where an annotation is drawn over the marks in video: noted for the end-of-family check.
- mvg78 scatter-and-bubble scrolly (12B, 8 turns, 411 s; per-type kit): one load refusal (`r.toFixed` on a non-number), repaired. Six cards: linear scale (91 of 165 countries in the first tenth), log scale, the $30,000 line (124 below, 41 above), the band below (Central African Republic 40.3 to Portugal 81.4, 41 years), the band above (Seychelles 71.2 to Hong Kong 85.1, 14 years), the limits. Every figure checks against data.json. Defect: the model's `xTick` divides by 1,000 and drops the "k", so an axis titled "in dollars" reads 1, 2, 5… 100 (a model slip, the kit cannot know the unit). The prose card sits over the cloud (the known card-placement question for Tom).
- End of scatter-and-bubble: no code fix. The defects are each single and of different causes: two are model slips in formatters (mvg76's raw float, mvg78's lost thousands); the web kit's end ticks colliding with the nice ticks belongs to the phone and web composition batch; the video's span bars over the points are the per-type kit's own drawing, a different mechanism from radar's compare words (note placement in the profile gesture), so the two do not share a fix.
- mvg79 slope-slopegraph web (12B, 5 turns, 991 s, stopped by the 15-minute craft cap with an accepted render; gesture kit): low-carbon share of electricity, 2000 and 2024, six of 16 countries drawn. Checked against data.json: all 16 gained; Finland 65.5 to 95.3 % and France 90.7 to 94.9 %; Finland is the only country below France in 2000 and above it in 2024, so "un seul a doublé la France" holds. Chips: rest, then Finland / France, whose readout says "95,3 % contre 94,9 % en 2024". Defects: the accent sits on France (the `name` mark) while Finland, the line the title is about, stays grey; the compare lays France's +4.2 points as a dashed line from Finland's 2000 end, unlabelled, so a reader cannot tell what it is; phone squashed. Turns were slow (5 in 900 s) on this seed.
- mvg80 slope-slopegraph video (12B, 10 turns, 874 s, no load refusal; gesture kit): the same three gestures as mvg79 (highlight Finland, compare Finland / France, name France), figures as checked there. Final render exit 0, but the beat was never approved: the craft stopped on "same failure 3x" after a 763 s token loop and three `look` refusals. The render printed the still's absolute path; the model asked for `stories/<run>/stories/<slug>/beats/1/look/…`, the run's name taken for a story's. Defects in the frames: France carries the accent again while Finland, the title's subject, stays grey; the dashed copy of France's change laid from Finland's 2000 end is again unlabelled; both notes ("95,3 % contre 94,9 % en 2024", "90,7 % en 2000, 94,9 % en 2024") float at the bottom left, far from the lines they read.
- Fix (harness, test first): `look` only reads, so it now resolves through `resolveReadable`, whose repairs already fold a path through `stories/<slug>/` back into the story; it used the write resolver. `test/look-run-stamp-as-story.test.ts` replays the mvg80 path: red before, green after; 2257 harness tests pass.
- mvg81 slope-slopegraph scrolly (12B, 9 turns, 550 s, no refusal; gesture kit): highlight Finlande, compare Finlande / France, name France, four cards. Figures checked against data.json: Finlande 65,5 % in 2000 and 95,3 % in 2024, France 90,7 % and 94,9 %. Final render exit 0. The same two defects as web and video: France carries the accent from the first card, and the dashed copy is unlabelled.
- End of slope-slopegraph, two recurring defects fixed in code (test first, each mutation-checked):
  - The accent went to France in all three formats. The storyboard recorded `subject: "La Finlande"` but no `claimEntity`, so the core took the first row its takeaway names ("… un seul a doublé la France"). The subject is now the claim entity, then the storyboard's subject when it names exactly one drawn row, then the takeaway (`gesture-core.mjs`; `test/gesture-subject-from-storyboard.test.ts`).
  - The compare's dashed copy had no label. It now reads "France +4,2" along its far end (`gesture-family-position.mjs`; `test/position-slope-copy-named.test.ts`).
  - Re-render of mvg79's beat: Finlande in the accent, France ringed, copy named. 2261 harness tests pass; `bubble-web-standfirst` timed out once in the full run and passed alone.
- mvg82 streamgraph web (12B, 7 turns, 333 s, no refusal; gesture kit). Gestures: highlight Solaire; compare Solaire / Pétrole ("le solaire passe le pétrole"); annotate 2016 · Solaire ("3e source en 2016 : 1,3 TWh"). Figures checked against data.json: in 2016 solar is third at 1.33 TWh, oil 1.28; 2024 end labels 5,7 / 44,9 / 24,0 / 1,2 are right. Defect: the control's line prints the interpolated crossing as a year, "× 2015,7". The compare note also sits above the stream, far from the crossing, with the oil band at the bottom.
- mvg83 streamgraph video (12B, 7 turns, 384 s, no refusal; gesture kit): reveal; compare Solaire / Pétrole; annotate 2016 · Solaire ("3e source en 2016 : 1,3 TWh"). The figures are the ones checked in mvg82; the "2023" in the reveal frame is the year counter mid-climb. Defect: both notes are set over the stream's top edge. No crossing year is printed in video.
- mvg84 streamgraph scrolly (12B, 11 turns, 578 s, no refusal; gesture kit): reveal; compare Solaire / Pétrole; annotate 2016 · Solaire; four cards, last one the reading. The figures are the ones checked in mvg82. Defect: the notes sit in the top-right corner, far from the crossing they name.
- End of streamgraph: the raw crossing year was web-only, and fixed anyway because it prints a date no reading carries. `crossing()` now keeps the two readings it was solved between, and the web control names them ("× 2015–2016"); test `time-web-crossing-between-readings`, mutation-checked. Note placement away from the crossing shows in all three formats, but in a different form in each (above the plot, on the edge, in the corner), so it goes to the post-sweep layout batch. `bubble-web-standfirst` went red again in the full suite on a live-layer repaint check, unrelated to this change; it was already flaky.
- mvg85 waterfall-bridge web (12B, 18 turns, 936 s, no refusal; gesture kit). Gestures: bracket over the three steps ("143,2 TWh de moins au bout du compte"); name Nucléaire ("Sortie du nucléaire : −91,8"); compare Renouvelables / Fossile. Figures checked against data.json: total 639.17 in 2015, 495.99 in 2024, net −143.18; renewables +102.72, nuclear −91.79, fossil −154.11. Every label is right, and the title's hard-written "143" is right. Turns: after its first good render, the model spent six turns on edits and a write that changed nothing; the no-op guard refused each one, then it rendered again. Colour: the seed's PALETTE.md records Okabe-Ito blue and vermillion, but its DIRECTION.md (teal #0B7A75, with an origin line copied from the Lisboa story) is reachable and takes precedence. The bridge is drawn in teal plus PALETTE's vermillion, a mix nobody chose. That is a fixture inconsistency in a seed this sweep may not edit, not a kit defect. The control chips print an ASCII hyphen ("= -143,2", "102,7 / -154,1") where the labels use "−".
- mvg86 waterfall-bridge video (12B, 13 turns, 514 s, no refusal; gesture kit), 21 s. Same three gestures as mvg85; the figures (639 → +103 / −92 / −154 → 496, bracket "143,2 TWh de moins") are the ones checked there. Defects: the name and compare notes stack as captions above the plot, away from the bars they name. The compare's dark excess sliver beside Renouvelables (fossil's −154,1 over renewables' +102,7, so 51,4) is drawn without a figure. Same teal/vermillion mix from the seed's DIRECTION.md. The video writes "−" throughout, so the ASCII hyphen is web-only.
- mvg87 waterfall-bridge scrolly (12B, 11 turns, 535 s, no refusal; gesture kit). Gestures: bracket, name Nucléaire, compare Fossile / Renouvelables (renewables' 102,7 laid as a black bar against fossil's −154,1); four cards, every figure from data.json and matching mvg85. Defects: the net bracket reads "-143,2" with an ASCII hyphen, and the notes sit in the top-right corner as in the other scrolly kits.
- End of waterfall-bridge: the hyphen minus appeared in web (chips) and scrolly (bracket), so it is fixed. `loadStackBeat` now writes a leading "-" from the beat's own format as "−". Test `stack-format-typographic-minus`, mutation-checked; full suite 2263 pass, with the one known flaky `bubble-web-standfirst`. Not fixed: the seed's DIRECTION/PALETTE mismatch (a fixture this sweep may not edit) and notes placed away from their marks (the post-sweep layout batch).
- mvg88 beeswarm web (12B, 12 turns, 509 s; gesture kit). Gestures: reference 20 t, highlight, and a filter to the six countries. The figures are right: 6 of 213 countries above 20 t (Qatar 40.1 … Saudi Arabia 20.4), and 0.55 % of the population shown as "0,6 %". The first render was good. A no-op re-render then hit `curl: (56) Connection reset` fetching Google Fonts' `text=` subset for "₂". That stylesheet is never cached (`webCssFor` caches only `text === null`, skills/chart-web/scripts/typefaces.mjs:442), so the render was refused, and the model rewrote the title's "CO₂" as "CO2". Environmental, seen once; the cache gap sits in `skills/`, which is out of this sweep's scope, so it is reported to Rémy. Rémy approved the fix: `webCssFor` now caches every request, `text=` subsets under a hashed name, and reads the cache when the network fails (fad1982c7, carried to all 11 copies; test `a-text-subset-survives-the-network`).
- mvg89 beeswarm video (12B, 40 turns, 905 s): FAIL, the craft stopped on "same failure 3x". Every still was cancelled: Bun laid "20 t : 6 pays" out 206.29 px wide and Chrome drew it 210.98 px, past the 2 % width agreement. Replays of the model's first beat.mjs isolate the " : ": the same note with ", " in its place renders the mp4, and "20 t : 6 pays" alone fails with the identical gap. Cause, measured: Bun measures with the legacy TrueType file `typefaceFile` fetches, and Chrome drew Google's web woff2, a different build (Chrome given the TrueType draws 206.29 px). Fixed in skills/chart-video with Rémy's approval: `video-faces.mjs` now embeds the measured TrueType whole, converted to woff2 and cached beside it. A subset is not enough, because hb-subset drops the `kern` table the file is measured with: the cut file draws at 212.17 px. Test `the bytes a video frame is drawn in` measures the line in Chrome, and it fails with the web faces back in. The carried copy in map-beat is synced. The model's note "20 t : 6 pays" was replayed and the mp4 rendered with the note drawn (frame at 9 s). The refusal never names the colon, so the model broke the note with newlines inside its template literal. Every family on the serif ladder then refused U+000A, and it spent about 25 turns moving the breaks; its last beat cut the note to "20t". Fixed in the kit: `validateGestures` now folds a note's spaces, tabs and line breaks into one line and keeps the no-break spaces (test `gesture-note-whitespace`, mutation-checked; suite 2265 pass + the known flaky one).
- mvg90 beeswarm scrolly (12B, 14 turns, 644 s, no refusal; gesture kit). Gestures: reference 20 t, highlight of the six, and a filter that greys the rest; four cards. Every figure matches mvg88. The "20 t : 6 pays" note renders here, because the scrolly measures in Chrome alone. Defect: card 1 sits on the axis exactly over the six dots between 20 and 27 t, which the card is about; this is the open card-placement question for Tom.
- End of beeswarm: no defect recurred across formats. The web font refusal (an uncached `text=` stylesheet) and the video " : " width gap both sit in `skills/`, so they go to Rémy. The note-whitespace fold is in.
- mvg91 locator web (12B, 30 turns, 1043 s; kit web/locator). The craft stopped three times on the T7 refusal "Rostov" → "Rostov-sur-le-Don". It was a craft restart, not a loop: the beat's FRENCH_PLACE map already held the exonym, and the last pass rendered (exit 0). The radii refusal then moved the model to 500/600/Europe with `places: false`. Subject Zaporizhzhia NPP at 6 000 MW, the largest in the file, matches data.json. Defect (kit): the region remove printed a 20 km bar on a map seen about 1 900 km wide. The bar was sized from the width of the box around what the remove draws, and here that box is tall and narrow (the subject plus one peer ~470 km due north), so it was about 70 km wide, while the camera fits it into a wide frame. Fixed: `frameRemoves` now measures `spanKm` as the ground the frame shows, the larger of the box's width and its height × the plate's aspect. The bar, the vantage ladder and the radii hints all read that one value. Test `locator-web-scale-bar`, mutation-checked; suite 2269 pass. Same measure, second effect: region 500 and voisinage 600 framed the same ground (1.00x), which the old width measure hid. That is now refused with radii that work (voisinage 1300). Replay with that radius: bar 200 km, readable.
- mvg92 locator video (12B, 614 s; kit video/locator). Two refusals, both repaired by the model: the exonyms (Rostov → Rostov-sur-le-Don, Sevastopol → Sébastopol, Sochi → Sotchi…) and an `areas` entry "GE_3", answered with the ISO alpha-3 codes around the subject. The render then passed. Subject Zaporizhzhia, 6 000 MW, matches data.json. Defect (kit): the block that names and counts the station stood ~220 px up and to the right of its ring, level with "Dnipro", with nothing leading back. Settlements' names and dots had taken the ground beside the ring, so `placePills` fell back to the nearest clear spot anywhere. Seating the station first was tried and is not enough: the replay put the block beside Zaporizhzhia's city dot rather than the ring. Fixed: `leaderTo` (craft/video/locator/leader.mjs) draws a haloed line from the ring's edge to the block's nearest edge whenever the block stands further than it would when seated against the ring. Test `locator-video-station-leader`, mutation-checked; suite 2272 pass; replay checked on the mp4's last frame (86fa34504).
- mvg93 / mvg94 locator scrolly (12B; kit scrolly/locator). Both final renders exit 0, but neither is a pass on content: card 2 says Ukraine is "le seul pays du continent dont la production 2024 n'est pas rapportée", and the seed has no generation column and no country rows. The claim came from the kit's beat.example.mjs, which read that column unchecked. mvg93 kept the sentence and dropped the computation behind it. mvg94 wrote its own throw ("no country row for Ukraine"), stopped after 6 refusals, and passed only on a second craft pass at the 15-min cap (1824 s, 17 turns). Fix (7f7626f7c): the generation column is optional and the claim is made only when the data carries it. Driving the replayed example live showed four more defects, all fixed in the same commit. City labels were hidden under MapTiler's zoom-5 floor (the close-up sits at 4.88). Names printed on their own dots. The subject's name broke inside "6 000 MW" (MapLibre's 10-em wrap). Two French stations' values printed over each other. Each fix went red, then green.
- mvg95 / mvg96 locator scrolly (12B). mvg95's title read `.mw` off a site, which carries `value`, and printed "NaN MW". The model then sent the same `old_text` six times, never copying the closest passage the refusal quoted, and stopped twice on "same failure 3x". Cause in the kit: the example kept a station in two shapes (rows with `mw`, sites with `value`); now one shape for every printed number (13ad33f26). mvg95 was stopped mid-pass because I changed the kit while it ran, so it is not counted. mvg96 passed: 9 turns, 665 s, 0 refusals. Figures match data.json (6 000 / 5 460 / 5 320 / 5 200 MW; cities Kyiv, Bucharest, Kharkiv, Rostov by population). Card 2 now makes only the claim the data supports. On the live page, Bucharest drew its dot with no name. MapTiler carries it as name:latin "București" and name:en "Bucharest", and the filter read only name:latin and name. Now it reads name:en and the story's language too, in the drive filter and in render-beat's names check (68731a144). Replayed live: Bucharest is named. Open: Ukraine's dark-grey fill is heavy, and the green subject label on it reads poorly.

## 2026-11-19 — Qwen3.5-9B re-check after the 12B pass (mvq142–153)

One seeded run per cell, desktop judged from the stills, the frames extracted from the mp4, or the cards; every figure re-computed from the run's `data.json`.

- mvq142 locator web (11 turns, 641 s): pass. Minor: the subject sits at the bottom edge, and the standfirst is cut.
- mvq143 locator video (7 turns, 400 s): pass. French labels (Kiev, Bucarest, Rostov-sur-le-Don), the count-up reaches 6 000 MW, and the leader line holds.
- mvq144 locator scrolly (5 turns, 415 s, render exit 0): FAIL on two kit defects shared with the 12B (mvg96). The ring and name sat under the centred prose card on cards 5 and 6, and card 4 printed the map's English names. Fixed in 5b89f0136: `seatedCamera` puts the station at 72 % of the frame and only ever zooms out; `proseSpelling` refuses a non-English card that prints the map's spelling and lists every place at once. Replayed on the fixed kit: card 4 reads « Kiev, Bucarest, Kharkiv, Rostov-sur-le-Don », and the ring and name stand below the card on cards 5 and 6. Still open: the station's accent name on the grey country fill reads weakly.
- mvq145 connected-scatter web (15 turns, 1454 s): pass. France 90.7 → 94.9 % at home and 38.4 → 26.5 % of the group (−11.8); all 16 rise. Minor: a stray "(16%)" in the y-axis title. The craft stopped once because the phone frame was 10–28 px too tall (left to the phone batch).
- mvq146 contour-isoline scrolly (15 turns, 913 s): pass. The 682 km point in Belarus sits clear of the card; 40 countries (41 rows less Russia, which is excluded and said).
- mvq147 choropleth web (5 turns, 283 s, gesture kit): pass. Seven countries at ≥ 94 %, recomputed (Iceland and Albania 100, Sweden 98.8, Norway 98.6, Switzerland 98.1, Finland 95.3, France 94.9); Ukraine unreported; the two greys are now distinct (the 12B's mvg107 defect is gone).
- mvq148 pictogram-isotype scrolly (10 turns, 809 s, gesture kit): counts exact (16 + 6 + 18 = 40), but the `bracket` of the middle group against the whole was misleading. Its accent ran from the top of the spine, over the row of 16, down to the row of 6, and "6 sur 40" printed twice (beside the spine and in the header). Fixed in 8b9857344, in the scrolly and in the video scene (the same `part` arithmetic): the accent starts at the group's own row, and the header stays empty for a note that already stands beside its mark. Both fixes are mutation-checked. Replayed: the accent covers the row of 6 only, and the note prints once.
- mvq149 stacked-bar video (14 turns, 750 s, gesture kit): pass. All ten rows exact (Spain 97 + 119 = 216 … Portugal 13 + 27 = 40), the top 10 of 16 in order of TWh added; the title is true (+119 against +50).
- mvq150 line web (9 turns, 491 s, gesture kit): pass. 1967 32.5 Mt, 2024 32.1 Mt, peak 1973 46.2 Mt. Minor: the compare chip reads a bare "32,1 / 32,5" without years, and 1991 (46.13) sits within 0.1 of the named peak.
- mvq151 slopegraph video (11 turns, 699 s, gesture kit): pass. Six lines exact (Finland 65.5 → 95.3, France 90.7 → 94.9, Spain 43.8 → 76.7, UK 25.2 → 64.9, Germany 36.0 → 58.6, Italy 18.8 → 50.2); the headline is true (all 16 rise, and Finland is the only one to pass France). Minor: the two notes sit low-left, away from their lines.
- mvq152 gantt video (10 turns, 369 s, gesture kit): pass. Top 10 recomputed per year, 1990–2024: exactly six throughout (US, Russia, China, Japan, Germany, India) and 16 ever.
- mvq153 bullet scrolly (10 turns, 984 s, kit scrolly/bullet): pass. The craft stopped on three identical failed edits, but the beat ran and rendered. Figures exact (Poland 13.8 → 31.1, +17.3; the three above 95 % in 2015 each gain under a point; the 2024 order is the 2015 one). Minor: card 5's 90–100 % zoom keeps France in full ink though it is not one of the three.

Result: 11 of 12 cells pass on content as run. The failure (mvq144) and the one misleading mark (mvq148) were kit defects shared across students, now fixed and replayed. No recurring defect is left open in `craft/`. What remains sits in `skills/`, or is a phone-layout or editorial point awaiting Rémy.

## 2026-11-19 — the owner's review list, fixed in the kits

Every point the owner's read of the 12B and Qwen renders raised, fixed in code and replayed on the kept run that showed it (no new model run). One point waits for a design decision.

- Beeswarm web: the page font now follows the direction (fad1982c7).
- Video: the French " : " no longer breaks the measured title width (f6c9d6025).
- Locator scrolly: MapTiler's own place and station names, also baked onto the card images (496419856).
- Dot-density: the wording no longer claims one dot per person when a dot stands for many (a9bf400f6; seed edits).
- Flow-map: the standfirst fits one line or moves its derived sentence under the map (62cca6622); scrolly card 4 counter and country names on the frozen card images (5ff469208); web destination names on the live map and its plate, widest band first (6cf5a9c4c). The last one hid behind MapLibre dropping a layer whose text-size was `null` without an error on the page; the layer now refuses it.
- Units static: bracket (ba205aedb). mvq150 line chip (b7e8ea80c). mvq151 slopegraph notes (a5a2ea9b3). mvq153 bullet scrolly (0b3be967d).
- Closed, owner's decision (2026-11-19): web maps on wide windows (flow, proportional symbol) fit to the height and show ~170° of longitude. That stays: a wider window shows more map. No side column, no width cap.
- Phone layout: deferred until desktop is validated.

## 2026-11-19 — phone pass (375 × 812)

Each web kit's kept run, replayed at 375 × 812 after desktop validation and checked against its shot. Each fix has a test that fails without it; desktop shots unchanged.

- Stack family (00a21c95c), lollipop (27327f88e): value axis floored on a narrow page; a pair's figures kept apart.
- chart-web trunk (1f318f1d4): below 640 px a page scrolls rather than shrink the plot under a tall header; verify-web accepts that scroll when it is all the declared floor's.
- Connected scatter (a749ceb67): a name set below its point stays above the plot's bottom edge.
- Keyed kits (radar, parallel coordinates, sankey, gantt; c4968954d, a52a8748f): their words sit inside the viewBox and printed at ~5 px. They now draw a second plate laid out for the phone, with registers scaled by the plot's shrink (`PHONE_PLOT_PX` = 343), shown under 640 px by container query. Sankey and gantt take a taller phone box so their rows keep their words apart; the trunk gives that plate's cell its own ratio. Parallel-coordinate heads and top readings that crowd are set on two alternating lines.
- Marimekko, treemap: fine as they were.
- By design: keyed pages reserve ~136 px of note space above the plot on a phone (no layout shift when a note appears), as the connected scatter does.
- Guards (b07fb611b): the data-read guard refused the small-multiples kept run, whose beat.mjs reads data.json through a module beside it. It now follows that import, and still refuses a beat whose imported module never reads data.json.
- Small-multiples (57f5d60ee): three columns letterboxed into 375 px printed panel names at ~7 px. A phone plate draws two columns with names and verdicts scaled to the axis register (~11 px); shared helper `craft/_shared/phone-plate.mjs`. The ~90 px above the grid is the carry-note row, reserved by design (filled when a country is chosen).
- Pictogram (c913906ed): 18 squares on one line printed ~7 px wide. Its phone plate wraps each row's squares onto lines of ~14-unit squares (`phoneUnitsBox`), ~11 px on screen; the 40-square bracket wraps onto three lines. The empty space under the plot was the page being shorter than the window, not a defect. In the same commit the trunk's narrow floor stopped setting the plot's aspect-ratio to the phone plate's box (it ignored the name gutter and left ~80 px of blank); the plot takes the floor's height. Small-multiples and sankey replayed after it, unchanged.
- Desktop, not changed: small-multiples labels print small (~7 px) in a narrow centred grid; this predates the pass and desktop was validated.
- Suites (after the pictogram): chart-web 342 pass, 0 fail. Harness 2371 pass, 0 fail (2378 tests, 348 s). The earlier three harness failures were timeouts under full-suite load: run alone, the live-map desktop-shot tests pass in 13 s and the bubble standfirst in 74 s.

## 2026-11-20 — chart choice: the student names the need, code ranks the types

The 2026-11-16 probes (`eval/choice/hier-probe.ts`) split the choice where the students are reliable. A free pick
among 20 intents scored 13–39 %, the need inside a family 70–77 % (Qwen 70, 12B 77, code alone 46), and the type
step model ≈ code. So:

1. The journalist answers the family, now one of seven: comparison between categories, change over time,
   distribution, relationship between measures, part-to-whole, sequence or flow, location (a map slot is always
   location). `src/chart-choice.ts` reads it from their words, accents stripped.
2. The open gap lists the family's 2–5 needs, numbered, from `skills/storyboard/references/chart-choice.md`; the
   student's one decision is `show_candidates {need}`.
3. Code takes that need's ranked table, keeps the types this harness draws, takes the first and the next one that
   is a different idea (`formatCandidateRows` accepts the pair), and uses the table's use-when text as the reason.
   A need with nothing drawable borrows its family's other tables.
4. The journalist picks between the two. Types the student names itself are refused unless the journalist's own
   words named one (ab13cef17).

Commits: 487bfa2e3 (need path), ab13cef17 (free path only for the journalist's types), 579baf27e (a sentence given
as need resolves by shared word stems, ties to the family's more general need), 3b8d42db4 (a need that lists
several needs is refused). Suite 2391 pass / 0 fail.

Live, storyboard only (`SPLASH_STOP_AFTER=storyboard`, Osaurus, unseeded), three sheets:

| cell | Qwen3.5-9B | Gemma 12B, first pass | Gemma 12B, after the fixes |
|---|---|---|---|
| stress-p transport (categories) | need 1 → Bar, Pictogram; chose Bar | need = a sentence about Lisboa, refused twice; menu came from record_slot's net (Bar, Treemap) | need "rank or compare one value per category" → Bar, Pictogram; chose Bar |
| r8 road deaths (time) | need "show a measured trend over time" → Line, Bar; chose Line | need = the whole menu pasted, code took the first (Line, Bar) — no decision | need "show a measured trend over time" → Line, Bar; chose Line |
| stress-t recycling (map) | need "2. compare named regions" → Choropleth, Proportional symbol; chose Choropleth | need "compare named regions" → same menu; chose Choropleth | — |

Final state: 6/6 cells reach the menu through one need, and every journalist pick is on it. Qwen also sends its
own `candidates` next to `need`; the need path ignores them.

Limits: one run per cell, three sheets, and the scripted journalist answers the family from the sheet's `intent`
key. A real journalist answering "where Germany stands" will lean on `familyFor`'s word lists, which are short.
The stem fallback can mis-resolve a sentence that shares a word with a neighbouring need ("changed" → "rank
changing over time"); it is reached only when the student ignores the numbered list.

## 2026-11-20 — the family: the student reads it, code reads only its name

The journalist's answer to the seven-family question was read by word lists. Probed on 114 collected answers
(`eval/choice/family-answers.json`) and 42 held out (`family-holdout.json`, never used to tune a rule):

| Reader | Corpus right / wrong / unread | Held-out right / wrong / unread |
|---|---|---|
| Word lists (`eval/choice/family-probe.ts`) | 113 / 0 / 1 | 8 / 4 / 30 |
| Qwen3.5-9B, seven families numbered, 0 = none (`family-student-probe.ts`) | 106 / 8 / 0 | 39 / 3 / 0 |
| Gemma 12B, same prompt | 109 / 5 / 0 | 37 / 5 / 0 |

The lists fit their own corpus and nothing else. Putting them before the student lowered the held-out score
(35 Qwen, 34 12B); exact family names first, then the student, equals the student alone (39, 37). The students'
misses: guessing on non-answers ("Lisboa.", "The second one.") and relationship questions phrased as comparatives
("Are bigger cities greener?").

So (ebe1d9b16) `familyFor` reads only a family's own name (punctuation, case and accents aside; a map is location),
and any other answer is the student's narrow decision: `show_candidates family` = the family's number, 0 sending
the question back to the journalist. The read is kept per slot until a new intent. Tests: 6 new cases;
mutations (forget-on-new-intent off, keep-the-read off, 0 accepted) → 1 fail each.

Live, storyboard only, on the two held-out sheets whose intent is free ("Change in two measures.", "Évolution
dans le temps."), both students: 4/4 storyboards closed on the sheet's type (Connected scatter, Small multiples).
The 12B gave `family: "2"` both times; Qwen's journalist named the type, which skips the family. One 12B call
gave a sentence as the need and was refused with the menu, then recovered.

## 2026-11-20 — Realignment phase 0 (plan `docs/plans/2026-11-20-1151-feat-pi-harness-tom-realignment-plan.md`)

**0.1 Export.** `training/export/optiq_convert.py` builds from bf16 with OptiQ's per-layer map read from the
published `mlx-community/*-OptiQ-4bit` build of the same base (`--map`), or uniform 4-bit (`--plain`), through the
same backend; the vision tower stays bf16 in `optiq_vision.safetensors`. On the untuned `Qwen/Qwen3.5-9B` the map
build carries the published build's bits exactly (250/250 quantization entries equal; 7.5 GB vs 5.6 GB plain).
`training/export/mlx_gate.py` now asks the served model over `/v1` (Osaurus, port 1337): speech, exact copy of 3
long dotted keys, one parsed `look` call, one image (a drawn "73"). Greedy, thinking off.

| Build (untuned Qwen3.5-9B) | Copy | Tool call | Image | Speech |
|---|---|---|---|---|
| published `Qwen3.5-9B-OptiQ-4bit` | 3/3 | ok | "73" | 27 words |
| ours, OptiQ map | 3/3 | ok | "73" | 27 words |
| ours, plain 4-bit | 3/3 | ok | "73" | 31 words |

Tom's "plain 4-bit fails exact copy 3/3" (REMI §6) did **not** reproduce on the untuned base: the copy check does
not separate the two formats here. It stays in the gate (it costs seconds and catches a mangled key after a tune);
the map build stays the default because Tom's measurement was on his tuned model, which is the case that matters
and is untested by us. The rescore on the sealed set after a tune is the real check.
Disconfirmed in passing: the gate's inherited rule "Osaurus refuses a tokenizer class other than
TokenizersBackend" — the installed Osaurus served both builds with `Qwen2Tokenizer`. The class is now recorded,
not judged. mlx-vlm 0.x crashed (`UnicodeDecodeError` in its detokenizer) on the published build's image turn;
Osaurus did not, which is why the gate asks the server.

**0.2 Loss.** Turns whose call came back refused or as an error are marked untrained; the correction after them
stays supervised (`build_from_pi.py`, `mask.py`, tests).

**0.3 Fingerprint.** Each row records `tools_sha` and `prompt_sha`; `validate.py` refuses a row whose tool schemas
are not in `training/served-tools.json` (generated by `harness-pi/eval/served-tools.ts`). On the 380 gold rows:
279 pass, 101 carry the earlier `edit_file` schema and are refused.

**0.4 Sealed set.** 8 stories in `stories/sealed-*`, two datasets no other story uses (ITU internet use, UN IGME
child mortality, both via Our World in Data, downloaded 2026-11-20), each in static, web, video and scrolly; one in
French; sheets name no treatment, so the need pick is tested too. Every figure in a takeaway or article is asserted
against the frozen table by the generator. `training/sealed.json` holds the 24 file hashes; `validate.py`,
`harvest.ts` and `teacher.ts` exclude these stories, and a test fails if any sealed file changes.

## 2026-11-20 — Realignment 1.4: guard census and control set

**Census** (`eval/guard-census.ts`): every `throw new Error(<literal>)` in `src/tools` made into a pattern and matched
against the refused tool results of 1,689 kept sessions. 91 refusals parsed (2 with no literal message), 2,366
refused results unmatched (render script output, ENOENT, wordings since changed). Most fired: `fs.ts:597` ambiguous
old_text 514, `fs.ts:487` reread 376, `fs.ts:586` no-op edit 272, `storyboard.ts:137` 136, `fs.ts:262` 120.

**Control set** (`eval/guard-control.ts`, Tom REMI §4 "test checkers on true claims"): the 290 gold runs, each final
`beat.mjs` written whole into a fresh beat through the craft `write_file`, each `STORYBOARD.md` through the Gate 2
check. **0 refusals of 290 + 290.** Mutation: a `hasDefaultExport` that refuses any `const` makes all 290 beats red.

**Removed, never fired, and caught downstream by a guard that does fire** (the existing tests now assert the
downstream refusal; each goes red when that downstream guard is disabled):
- `fs.ts:670` (a `"null"`/empty beat write, 2026-11-08): 0 fires in 795 craft sessions; the `export default` check
  right after it refuses the same content and writes nothing.
- `gestures.ts:245` (`"whole"` as a mark, 2026-11-13): 0 fires; the name-not-drawn refusal (`gestures.ts:283`, 112
  fires) refuses it with the closest drawn names, and drops the gesture on a second try.

**Changed: edit size.** `fs.ts:581/706` refused 43 edits, 19 inside gold sessions. Of the 128 recorded refusals
(with repeats), 123 were edits already generated and under 12,000 characters together, the bound a whole write
already has. The old 1,500 / 3,000 split is replaced by old_text + new_text ≤ `MAX_WRITE`; a test applies the gold
session's 3,102 / 3,110 edit and goes red under the old split.

**Kept, never fired:** the safety and input-contract refusals (erase, not yours, outside the story, run/deliver/
palette/review input, empty gesture list, unknown gesture, a video's three gestures, no zone adapter), and four
steering guards with nothing downstream: `storyboard.ts:463` (a takeaway naming a data column: the journalist's own
claim-shape answer passes the verbatim check), `:610` (journalist's named format kept), `:451` (a "yes" to the
reading is not a takeaway; 83 storyboard sessions of exposure only). The 2026-11-20 need/family guards are too new to
judge. Suite: 2,420 pass, 0 fail.

## 2026-11-20 — Realignment 1.5: Gate 3 on a review page

`src/review-page.ts`: the beat is approved on a page served on 127.0.0.1 (random port) that shows every render
(images, video, the web page in a frame), the designer's review, and the sha256 digest of the `renders/` files.
Its form carries a one-time nonce. The page refuses an approval with no nonce, another nonce or a used one (403),
and an approval of renders that changed after the page showed them (409). `driver.ts` no longer reads the typed
answer with `/^(yes|oui|approved?|ok)/`: it opens the page, hands the URL to the journalist
(`Journalist.review`), and writes `OUTPUT-REVIEW.json` only from the page's decision, with the digest that page
showed. A request for changes writes its notes to `FEEDBACK.md`; no decision in `SPLASH_REVIEW_MINUTES` (60)
approves nothing. The person at the terminal gets the URL and their browser opens (open / explorer.exe /
xdg-open). The sheet's journalist reads the page and submits its form with that page's nonce, like a person.
13 tests (mutations: nonce check off → 3 red; render recheck off → 1 red). Live: a Qwen web beat served, its
page opened in Chrome, "Approve" clicked → `approve`, digest `sha256:774303c7…`.

## 2026-11-20 — Realignment 1.1: the storyboard floor, measured

Storyboard phase only (`SPLASH_STOP_AFTER=storyboard`), one cell at a time on Osaurus, after 1.1 (core + step text),
1.2 (provider errors counted) and 1.3 (honest stops). Wall clock is the storyboard sessions' first to last timestamp.
"Before" is the median of the earlier kept runs of the same story and arm.

| story | arm | before (s, n) | now (s) | sessions | refusals | stops before done |
|---|---|---|---|---|---|---|
| stress-p-transport-ridership | 12B | 1000 (4, 412–1749) | 1045 | 3 | 4 | hidden reasoning cut 3x; no new record in 12 turns |
| stress-p-transport-ridership | Qwen | 909 (5) | 595 | 1 | 6 | — |
| stress-v-top-emitters | 12B | 992 (2) | 488 | 2 | 6 | no new record in 12 turns |
| stress-v-top-emitters | Qwen | 1220 (3) | 1067 | 3 | 17 | no new record; same failure 3x (provider: empty output, aborted) |
| stress-ad-polish-hospital-beds | 12B | 989 (2) | 1107 | 4 | 13 | no new record x2; same failure 3x (provider aborted) |
| stress-ad-polish-hospital-beds | Qwen | 1206 (2) | 468 | 1 | 3 | — |
| stress-t-europe-recycling.static-map | 12B | 1403 (1) | 334 | 1 | 6 | — |
| stress-t-europe-recycling.static-map | Qwen | 552 (2) | 534 | 1 | 9 | — |

- **8/8 storyboards closed.** Sum of medians before → now: 12B 4,384 → 2,974 s (−32 %), Qwen 3,887 → 2,664 s (−31 %).
  One run per cell against a spread like 412–1,749 s on the same cell: the direction is credible, the size is not.
- **1.2 seen live:** two provider errors on Qwen stress-v ("empty output after tool execution", "operation was
  aborted") were counted as such and the stall rule stopped the session after three, instead of the model burning turns.
- **1.3:** every stop printed its reason and the driver restarted the session; no cell gave up, so `NEXT:` and
  `report.next` were not exercised live (they are covered by `test/stops.test.ts`).
- **Still weak:** the 12B's "hidden reasoning cut" (stress-p) and "no new record in 12 turns" restarts. Each restart
  re-reads STORYBOARD.md and resumes, so they cost time, not the storyboard.

## 2026-11-20 — Realignment 2.1: the teacher on the Mac (Gemma 4 26B-A4B OptiQ 4-bit, Osaurus)

Calibration set: the five stories where both students fail craft in the kept runs. Each was seeded from a student
storyboard and stopped after craft. Settings: arm `osaurus-26b`, fallback off, 45 min cap, one cell at a time.

| Story (format) | Final render | Headline drawn | Gold gates | Craft time | Note |
|---|---|---|---|---|---|
| gx-bullet (static) | exit 0 | yes | pass | 504 s | render matches data.json |
| gx-proportional-symbol bubble map (static) | exit 0 | **no** | fail: headline | 290 s | the model wrote the full takeaway as `title[0]`; the map kit's narrow column fell back to `title[1]` (kit defect "titres longs raccourcis", open since 2026-10-26); the kit also counts 69 sites, not 72 (same open list) |
| gx-stacked-bar (static) | exit 0 | yes | pass | 183 s | stray comparison bracket under Espagne, detached note leader: gates do not see them |
| gx-connected-scatter (web, held out) | exit 0 | yes | pass | 411 s | calibration only, never harvested |
| gx-small-multiples (web, held out) | exit 0 | yes | pass | 1905 s | first session hit the 15 min cap on a chart-web check; the restart rendered clean |

- **Verdict:** 4 out of 5 cells pass every gate, and the fifth failed on a kit defect, not on the model's work. Under the plan's decision rule, the 26B on
  the Mac takes the teacher role; OpenRouter is not needed for this set.
- **Environment, not model:** the first two bubble-map attempts failed at the bake because no MapTiler key reached the
  run. Map cells need `MAPTILER_KEY` exported; the private `.env` names it `VITE_MAPTILER_KEY`.
- **What the gates miss:** the stacked-bar bracket and the bubble-map count are visible defects in renders that pass.
  The gate-3 review page (1.5) is where a person catches them; the teacher's gold still goes through that page before
  it trains anything.
- **Fix before teacher data:** the map kit's title fallback should refuse rather than silently draw a headline that
  is not the confirmed takeaway.
- **Correction (same day):** the bubble map's short headline is not a silent fallback. The kit walks its form ladder
  (`GestureGeoPointStaticSymbol.tsx`, rungs per title form). The form it drew had already passed `claimKept`
  (`_shared/guards.mjs`), so it keeps the takeaway's figures and key words. `harvest.ts` rejects it as gold anyway,
  because gold asks for the takeaway itself. No wrong row reaches teacher data. Whether a map may print a shorter form
  is the open decision of 2026-10-26 (long takeaways on map kits), not a kit bug. The kit is unchanged.

## 2026-11-20 — Realignment 2.2: the tune list, counted on both students

Kept runs since 2026-11-14 on Osaurus OptiQ 4-bit, split by arm, sealed stories excluded:

| | Gemma 4 12B | Qwen3.5-9B |
|---|---|---|
| Runs / sessions | 203 / 262 | 181 / 229 |
| Craft legs gold-gated | 164 / 187 (88 %) | 148 / 167 (89 %) |
| Rejected: render / headline / repair / thinking | 11 / 12 / 5 / 0 | 7 / 9 / 3 / 2 |
| Craft stops: same failure, cap, no first record | 67 / 30 / 0 | 73 / 8 / 12 |
| No-op edit or write refusals (T1) | 244 | 49 |
| Refused rereads (T9) | 36 | 208 |
| Prose claims of a record (T2) | 3 turns | 2 turns |

Each refusal was classed by the beat's state when it fired (`TUNE.md`, re-triage 2026-11-20):
- **Most T1 and T9 refusals fire after a refused render:** 121 of the 12B's T1 and 95 of Qwen's T9.
- **The harness already says what to do there.** One competence is missing: turning a named refusal into the edit that
  changes it.
- **After a passing render, the 12B mostly recovers in one call.** It calls `render_beat` next 44 times out of 58.

The "same failure" restarts have no shared cause, and each is a kit or harness fix.

**Verdict:** the tune list shrinks to that one repair competence plus T3 for Qwen. T2 is closed. A broad procedure SFT
is not justified by these counts. Phase 3 (the need-pick tune) proceeds unchanged.

## Sealed baseline 2026-11-23/24

One run per sealed story per student (Osaurus route: optiq serve, MLX OptiQ 4-bit), scored only; results in
`eval/results/2026-11-23-osaurus*.jsonl` and `2026-11-24-osaurus-qwen.jsonl`. Summary and owners: `TUNE.md` § Sealed baseline.

#### 12B (gemma-4-12b-it-optiq-4bit)

#### 1. sealed-cm-africa-gap (chart, scrolly) — FAIL
- stalled in production, 72 turns, 1248 s, headline false.
- Need pick WRONG: "show two measures changing together" (right: measured trend / before-after) → connected scatter → kit refuses 2 entities (3–20) 3x → craft stop. Tune target (need pick).
- storyboard record_hand: effectiveDate 2024-05-22 invented (journalist wrote 2026-06-09) — repaired by refusal.
- chart-beat: render before beat.mjs (1), write without export default (1), no-op edit (1, T1), rereads of data.json (9, T9).

### Side check — map headline order (gx bubble map, not sealed)
- Trace: all 96 full-title rungs tried before any short form; 84-char takeaway fits only at share 0.42; 89–158 chars miss by ≥16 px → short form (last resort) chosen, as decided.
- Defect seen: label "Ukraine 6 000 MW" placed over Hungary/Romania, far from its circle (bubble map static). Not fixed; Anchors come from symbols[i] (render-beat.mjs:384), same coords as the circles, so not a projection bug. Label sits left of a circle and over other circles: needs a measured re-render (log note x/y + chosen try) AFTER the sealed runs (one render at a time).

#### 2. sealed-cm-map-2024 (map, web) — FAIL
- stalled in production, 78 turns, 2942 s, headline false. Type choropleth (plausible; need "2").
- gesture kit: gestures[1].value missing → refusal says "undefined is not one of the class limits … set breaks to include undefined" (WORDING DEFECT: names "undefined" instead of "value is missing"), same failure 3x.
- per-type fallback (web/choropleth): beat.mjs never completed — duplicate `const YEAR`, 18 fields missing, then "hidden reasoning cut 3x" twice (T3 on the 12B).
- edit old_text not found x4, read_file on a directory x2, read outside allowed dirs x2.

#### 3. sealed-cm-niger-europe (chart, video) — PASS (delivery reached)
- 97 turns, 1494 s, headline + credit true. Line (need pick fine after one refusal: the model pasted the whole need menu as `need`).
- storyboard: "none" as subject/medium x3 (survey wants another angle), slot recorded before menu shown, medium not named → all repaired by refusals.
- craft: "provider error 3x: Stream ended without finish_reason" (optiq server) yet final render exit 0.

#### 4. sealed-cm-world-fall (chart) — FAIL (stalled in storyboard)
- 119 turns, 896 s. Need/intent OK ("évolution dans le temps", Bump/Line candidates).
- record_hand refused 12x: "effectiveDate must be a date the journalist wrote, and they wrote no date: ask them" — the 12B never asked, kept re-calling record_hand → loop until turn cap. Refusal-following failure (T-loop), candidate for code: after N identical refusals, the harness itself puts the question to the journalist.

#### 5. sealed-itu-india-china (chart, scrolly) — PASS
- 75 turns, 705 s, headline + credit true. Line.
- craft: "gestures[1] repeats gestures[0] … drop it" refused 3x (the refusal names a safe fix: candidate for auto-apply if seen on a non-sealed run), then provider error 3x "Stream ended without finish_reason" (2nd time on optiq), final render exit 0.
- NB: the year-as-date fix (storyboard.ts + guards.mjs) landed during this cell; storyboard.ts was already loaded (old), guards.mjs only changes year-only dates → no effect here.

### Fixes landed during the sealed runs (from NON-sealed evidence only) — 7a8f5ef27
- Year-only as-of date (gx-connected-scatter ×7, gx-small-multiples, stress-v-top-emitters): year from the answer to the date question is recorded; "données de 2025".
- Exact repeated gesture now dropped by the harness (gx-area ×2, gx-beeswarm ×1).
- Cells 6+ ran with gesture-core already patched (loaded per render) — note when comparing.
- NOT fixed: the true "no date at all" loop (cell 4) — never seen outside sealed; the 7 no-date gx sheets never looped.

#### 6. sealed-itu-least-connected (chart, video) — FAIL (stalled in production)
- 122 turns, 2228 s, headline/credit false. Bar and column (need OK after one refusal: menu pasted as need again).
- storyboard: takeaway "contradicted by its own data" refused once, then corrected.
- craft: kit video/bar-and-column (per-type, not .gestures) → "stop: ended", then per-type fallback: hidden reasoning cut 3x ×3; final render exit 1 (an import-not-found listing of _shared files). Rereads of data.json 9 + 4 (T9), no-op edits/writes 4, missing export default 1.
- ALSO cell 6, first craft attempt: refusal contradicts itself — `gestures[1].note: states 796.3, but the drawn rows give 796.3 … write "The next 8 lowest countries: 796.3%"` (the "fix" equals the note). Bug in gesture-core.mjs:629-635 (matches() vs formatLike disagree, likely % / scale). Seen ONLY on sealed → ask Rémy before fixing (same as "undefined").

#### 7. sealed-itu-online-extremes (chart, web) — FAIL (stalled in production)
- 101 turns, 4420 s (near the 75-min cap), headline/credit false. Bar and column (need "comparison" named no family 2x, then OK).
- storyboard: comparison/placement not the journalist's words (repaired), slot re-asks (repaired).
- craft: web gestures kit → render refused 10x, "same failure 3x": beat.mjs kept WB aggregates ("East Asia and Pacific (WB)") — refusal names the fix (ISO3 codes only). Fallback: hidden reasoning cut 3x, then "rows is empty: … matched nothing in data.json (5299 rows)". Data-shaping (aggregate filter) is the blocker — a code candidate if seen on non-sealed (analyst could pre-split aggregates).

#### 8. sealed-itu-world-online (chart, web) — PASS
- 101 turns, 932 s, headline + credit true. Line. Storyboard slot re-asks repaired; craft provider error 3x (optiq stream, 3rd time) yet final render exit 0.

**12B total: 3/8 PASS** (niger-europe, itu-india-china, itu-world-online). Stalls: need pick 1, storyboard date loop 1, production 3 (choropleth gesture "undefined", video per-type fallback, web aggregates).

### Qwen3.5-9B (qwen3.5-9b-optiq-4bit)

#### 1. sealed-cm-africa-gap (chart, scrolly) — FAIL (stalled in production)
- 132 turns, 4453 s. Need pick RIGHT (Line; the 12B picked connected scatter).
- craft scrolly/line (per-type render-beat.mjs): refuses the data's shape — "the highest year is 1991, not after referenceYear …: card 2 draws the line ON from the reference to the peak" — a falling series has its peak at the start, so NO referenceYear works. Violates the never-fail rule (data-shape refusal). Seen only on sealed → ask Rémy. render refused 17x, rereads 8, no-op edits 4.

#### 2. sealed-cm-map-2024 (map, web) — PASS
- 136 turns, 2314 s, headline + credit true. Choropleth (12B failed this one).
- craft: gesture "filter … does not serve the takeaway" 3x → stop; then provider error 3x (optiq stream) → final render exit 0. Storyboard: reads outside allowed dirs / missing files (6), harmless.

#### 3. sealed-cm-niger-europe (chart, static) — PASS
- 137 turns, 2816 s, headline + credit true. Slope (12B: Line, video — the journalist's format answer differs by run).
- craft: gesture kit refused "title states 25 … not in drawn marks" → per-type fallback static/slope; provider error 3x; final render exit 0. Rereads 13 (T9).

#### 4. sealed-cm-world-fall (chart, static) — FAIL (stalled in storyboard)
- 98 turns, 2997 s. Dumbbell chosen. Results went to 2026-11-24-osaurus-qwen.jsonl (date rollover).
- effectiveDate: "no date" 3x, then the new year-only path offered "2025" or "2026" → recorded 2026 (the fix works on a sealed story, not designed from it).
- Then stop at G2-subjects 3x: "The model talked without recording anything … the survey of other subjects (record_subject) is not recorded". Instruction-following stall (talks, no tool call).

#### 5. sealed-itu-india-china (chart, scrolly) — PASS
- 101 turns, 1368 s, headline + credit true. Line, scrolly gestures kit; provider error 3x; final render exit 0. Deliver: reads of missing files 6 (harmless).

#### 6. sealed-itu-least-connected (chart) — FAIL (stalled in storyboard, G2b format)
- 110 turns, 2829 s. Takeaway "contradicted by its own data" refused 2x (G1 took 2 stops), then format.
- Loop: model writes the SAME message 7x ("I recommend **Static** … However, since you've chosen **Video** …"), never calls record_slot; scripted journalist answers "A chart." each time (medium, not format). Two-sided: identical-repeat loop on Qwen + journalist answer that does not name a format. Seen only on sealed → record, no fix.

### Fix landed 2026-11-24 — fd1ab75e4 (runner bug, not story-specific)
- "provider error 3x: Stream ended without finish_reason" = optiq vision frontend crashing on assistant content:null once an image is in context → the model NEVER saw its renders on optiq. Live A/B proves it. Cells 1–6 (both students) ran WITH the bug; Qwen cells 7–8 run with the fix. Re-measure the craft-stage cells after, for a fair baseline.

#### 7. sealed-itu-online-extremes (map, static) — FAIL (stalled in production) — WITH fd1ab75e4
- 138 turns, 4261 s. Intent "location", chosen proportional symbol map (12B chose bar: different path).
- craft: gesture kit hit the 15-min cap (render refused, beat.mjs reads data.rows as arrays: "Afghanistan","AFG",2001,…), final exit 1; per-type fallback static/proportional-symbol: "no first record in 16 model turns", exit 1.
- Server crashes during this cell: 0 (NoneType count unchanged at 58) → the payload fix holds in a real run.

#### 8. sealed-itu-world-online (chart, web) — PASS — WITH fd1ab75e4
- 111 turns, 2075 s, headline + credit true. Line, web gestures kit, 15-min cap then final render exit 0. 0 server crashes.

**Qwen total: 4/8 PASS** (map-2024, niger-europe, itu-india-china, itu-world-online). Stalls: storyboard 2 (subjects talk-without-record, format repeat loop), production 2 (scrolly/line peak refusal, bubble map data rows).

**Stream bug impact:** the 6 sealed runs that hit "provider error 3x" all PASSED (final render exit 0); no failing cell hit it → pass/fail unaffected, no re-measure needed.

**Union:** 5/8 stories pass on at least one student (12B-only: none; Qwen-only: map-2024; both: niger-europe, india-china, world-online). Fail on both: africa-gap, world-fall, least-connected, online-extremes.

### Seeded craft reruns 2026-11-26 (12B, Osaurus, `SPLASH_STOP_AFTER_CRAFT=1`)
- korea-lowest (video bars): defects = drawn bars at decimals that read alike, compare name after another row's figure → d3d1ed77c, b9707c212; offline replay clean.
- europe-lowest (static choropleth gestures, exit 0): limit labels overlapped on the key's second row, "238 countries" standfirst for 61 drawn → c0ef27cba, c158f73cb; replay clean.
- world-halved (web slopegraph gestures, exit 0, 496 s): 2023 labels struck through by their own line, ring cut "Africa", standfirst reworded the title → aa8c9eb13, 45dde1c98; replay clean.
- Full suite after: 3242 pass, 0 fail. Open (minor): a neighbour line close under one slope label when two ends sit 0.37 apart.

### Seeded craft reruns 2026-11-26 (Qwen3.5-9B, Osaurus)
- All eight sealed2 stories now end at "CRAFT final render: exit 0" on both students.
- world-halved (web line gestures, exit 0, 447 s): rest state clean. On the clicked compare, the figure "2.25 in 2023, down from 4.85 in 1950" ran left along the 1950 level, over Africa crossing it in 2010. Fixed in b72b08709: the figure takes the first clear place along its stem. The same commit makes a reference rule's words check their own width, not the last 15 % of the frame. Replay clean (figure at the stem's middle).
- europe-lowest (static choropleth gestures, 905 s, stopped by the 15-minute cap, 18 turns): the final render was refused — "Malta: second lowest" while Malta ranks 4th of the 46 kept countries (Ukraine 0.977, Vatican 1.0, Andorra 1.082, Malta 1.098). The repair loop took the guard's own value and rendered, exit 0. The reference's floor tick touched its bold "1.50" on the key → c99200ceb, replay clean.
- Not kit defects, left as they are:
  - The title's "followed by Malta" is the journalist's own sentence (sealed sheet); it holds only without the microstates. That is the journalist's call, not the kit's.
  - Qwen's reference note says 1.5 is "replacement level" when the storyboard's own limits say 2.1: a model fact slip no guard reads.
  - The compare readout sits about 9 px above the unit line: measured, not a defect.

## Re-census 2026-11-27 — guards and gold under today's code

Same tools as 2026-11-20 (`eval/guard-census.ts`, `eval/guard-control.ts`, the gold re-render), on the current code.

**Census.** 2015 sessions, 103 refusals parsed in `src/tools` (91 on 11-20). 40 never fired. None removed:
- Most are safety or input-contract refusals (deliver, fs, palette, review, run): kept by rule.
- The storyboard refusals added since 11-24 have had no storyboard exposure: every run since then is a seeded
  craft rerun that starts after Gate 2. "Never fired" says nothing about them yet.
- The oldest one checked by mutation (a takeaway that names a data column, `storyboard.ts:597`): with it off, its
  test goes red and nothing downstream refuses the sentence. It stays.
- 6 refusals throw a computed message and are not parsed (`storyboard.ts:1041`, `fs.ts:517/569/571/718/771`).

**Control set.** 290 gold `beat.mjs` + 290 storyboards through today's tools: no guard refuses correct work.

**Gold re-render** (323 kept beats under today's kits and `craft/_shared`, the render-time guards the control set
does not reach): 292 OK, 31 refused on the first pass. Against 11-20 (290 OK, 33 refused):
- 9 refused on 11-20 now render clean (locator ×5, choropleth, heatmap matrix, tile cartogram web, bubble-map video).
- 24 still refused, all already out of the gold.
- 7 newly refused. Six were machine load (load average 111 during the video renders): re-run alone, all six pass
  (beeswarm web ×3, calendar heatmap web and scrolly, bubble-map web).
- One was real: gx-area-and-stacked-area web (Qwen), "pic de 1973 : 46,2 Mt" printed over the "50" y tick at
  375 px. Bisected over the 15 craft commits since 11-20 to fea453c3b, which widened the end gutter by 4 px; the
  note, anchored left of a peak at 70 %, had no bound and ran past the plot's edge. A web time note now slides along
  the plot instead of leaving it (`noteAnchorCss`, `test/time-web-note-inside-plot.test.ts`, red with the old anchor).
  A wrap onto two lines was tried first and dropped: the note climbed over the units line. The 13 time-family web
  gold beats re-render clean with the fix; desktop pages are unchanged.

Net: 299 of 323 re-render clean (290 on 11-20).

## Sealed3 baseline 2026-11-27

Eight new `stories/sealed3-*`, one end-to-end run per story per student, Osaurus route, `SPLASH_RUN_CAP_MIN=60`.
Scored only: no defect seen here drives a fix until it is reproduced on non-sealed data with a test that fails
without it (Tom's rule).

| Story | 12B | Qwen |
|---|---|---|
| ur-china-india | delivered, 9 refusals, 2720 s | delivered, 5, 3203 s (slope) |
| ob-europe-map | delivered, 2, 3086 s | delivered, 4, 2813 s |
| ob-france-etats-unis | **no** (production, 60-min cap), 17, 3602 s | delivered but wrong visual, 12, 2449 s |
| ob-us-rise | delivered, 3, 2670 s | delivered, 2, 1811 s |
| ob-pacific-top | delivered (weak bar kit), 0, 3352 s | delivered, 5, 2797 s |
| ur-world-map | **no** (storyboard deadlock S), 16, 2961 s | delivered as web bar (after S, resumed), 8, 2883 s |
| ur-africa-map | **no** (ground-claim loop T), 23, 3603 s | **no** (storyboard deadlock S), 13, 1492 s |
| ur-world-half | delivered (video), 0, 2266 s | delivered (video), 1, 2474 s |
| **Delivered** | **5/8** | **7/8** |

First causes, by owner:
- **Harness code, both students — deadlock S.** The journalist answers "Comparison between places."; `familyFor`
  (`src/chart-choice.ts:63`) matches family names exactly, `show_candidates` asks to re-record the intent,
  `record_slot` refuses it as already recorded. Hit 3 times (12B world-map, Qwen world-map and africa-map).
  `familyByNumber` exists and is not used on that path. Costs one story per student on its own.
- **Harness code — AF (Qwen france-etats-unis).** A time intent ("Évolution dans le temps.") was allowed to pick
  bar, and the bar kit ranked country-year rows mixed across years.
- **skills/ (Rémy's call) — T.** ground-claim refutes a true africa takeaway by binding "the most" (12B loop).
- **Scope — V.** The harness maps draw Europe and neighbours only; 2 of 8 stories need Africa or the world, so both
  become charts.

Recurring render defects (seen on 2+ stories or both students, fixed in code once reproduced): web bar kit on the
pacific story (N/O/Q/R, both students); a country marker hiding its own country (K/AB); language leaks on kickers
and names (J/Y/AG); count wording in captions ("the 12 largest of 237", I/P/Z/AL); labels rounded unlike the title
(AC/AO); the moving year tag in the accent colour on a grey line (AI/AP). Gemma thinking-channel token loops (W):
19 across the 12B runs, to measure with Osaurus idle. Full defect log kept outside the repo (sealed).

## Realignment 3.2/3.3 2026-11-28 — the need-pick adapter does not beat the bare student

Gold: the 380 settled labels (224 settled by the two labellers' votes, 156 delegated review). Qwen3.5-9B OptiQ
4-bit, text-only view, served by `optiq serve` (bare Qwen scores 98/137 there, the same as on Osaurus). Greedy.

- Baseline, dev (137 rows, 57 settled in review): 12B 100/137 (73 %, hard 26/57), Qwen 98/137 (72 %, hard 20/57).
- v2 (210 train / 10 valid, seq 640): the checkpoint was picked on dev, so dev stopped being held out. ck80 read
  103/137 (hard 33/57) but lost 8 easy rows the bare model had; iteration 119, the lowest valid loss, read 92/137.
  Not a usable measure — fixed in 1049cf75d (valid = one train dataset in four, `score --split valid`).
- v3 (176 train / 44 valid, seq 800, 120 iterations, LoRA via optiq 0.8.4, batch 1 × grad-accum 4, ~9 min):
  on valid (51 rows) bare 33, ck20 33, ck40 32, ck60 34, ck80 34, ck100 32, ck120 38. ck120 picked on valid, then
  scored once on dev: **99/137 (72 %), hard 25/57** — one row above the bare model, inside the noise.

Decision (plan 3.3: keep the adapter only if it beats the bare student): **no adapter**. The students stay bare; code
keeps ranking the need's rows. What the tune bought on the hard rows (20 → 25) it paid back on easy ones. 176 rows is
the likely ceiling here; more labels, not more iterations, would be the next lever. Adapters kept off-repo in
`~/MLXModels/splash/adapters/need-pick-qwen-v{2,3}`.

## Realignment B4 2026-11-28 — Osaurus serving probe

`eval/osaurus-probe.ts` (755a831f7), Osaurus 0.25.31, both students, measured 2026-11-28 with Osaurus otherwise idle.
Raw JSON was written to the session scratchpad, not kept.

| | gemma-4-12B-it-OptiQ-4bit (`df39c399…`) | Qwen3.5-9B-OptiQ-4bit (`456b7ff1…`) |
|---|---|---|
| Shared prefix (~8.4–9k tokens): cold / warm / repeat TTFT | 61.8 s / 1.4 s / 0.6 s | 25.9 s / 0.57 s / 0.65 s |
| Cached tokens reported on warm / repeat | 8,976 / 8,997 of 9,001 | 8,370 / 8,370 of 8,389 |
| `tool_choice: "required"`, turn that needs the tool | 10/10 calls | 10/10 calls |
| `tool_choice: "required"`, turn that needs no tool | 0/10 calls | 0/10 calls |
| Cold prefill at 8.7k / 25.7k / 53.3k tokens (12B) | 68 s / 201 s / 450 s | — |
| Cold prefill at 8.1k / 24.4k / 48.8k tokens (Qwen) | — | 34 s / 100 s / 204 s |
| Process footprint at 8k / 24k / 48k | 14.0 / 15.0 / 14.0 GB | 11.0 / 13.0 / 15.0 GB |

Reading:
- The prefix cache works on both students: a stable system prompt and tool list are paid once per session, then cost
  under 1.5 s. This holds only while the prefix stays byte-identical, so the tool list and the system prompt must
  not change between turns of one session (they do not: `fixedResources`, `customTools` set once in `openSession`).
- Osaurus does not enforce `"required"`: a turn that needs no tool gets no call. The harness never relies on it; code
  routes and re-prompts (Tom's rule, code before model). An earlier Qwen probe gave 4/10 on the tool turn; it was
  re-run with the final probe and gave 10/10.
- Cold prefill is linear (12B about 120–130 tok/s, Qwen about 240 tok/s). A cold 48k context costs 3.5–7.5 min,
  which is the reason the fold stays low (1.1) and the cache must stay warm.
- Memory stays at 14–15 GB at any context size on this machine; the 48k ceiling is time, not memory.

## Gold re-render and thinking pick 2026-11-28

Gold re-render under the post-sealed3 guards (unit base, texts base, geo, gesture drop-marks, row names in the story's
language), `MAPTILER_KEY` set: 294 of 323 clean. Against the last saved list (2026-11-27 07:38, 292 clean), three
beats newly refused, none a defect of its beat:
- two bullet scrollys: the French-name rewrite renamed `row.name` under a beat that printed its own French `label` and
  keyed a lookup on the English name. Fixed in 6e805976a (a labelled row keeps its name; its label is translated),
  tests turn red under both mutations. Both re-render clean.
- one Qwen locator web page: browser verification failed under load and passes on a re-render with no change (flaky,
  not a guard).
Net 297 of 323; every other refusal is one the 2026-11-27 list already holds.

Need pick with thinking on (`score --think`, dev, temperature 0.6, one draw): 12B 102/137 (hard 31/57) against 100/137
(hard 26/57) without. One draw, so the +2 is noise and the +5 on hard rows needs a second draw before it counts. The
Qwen pass stopped on one 5-minute timeout; a timed-out pick is now a counted miss (1646ec992), rerun after sealed4.

## Sealed4 2026-11-29 — story 1 (el-world-map, 12B)

Not delivered (0/1), 3602 s, 65 turns. Three causes, each fixed only after it was reproduced on non-sealed data:

- Storyboard spent 20 minutes on a missing `effectiveDate`: the gap message gave no instruction, and the credit
  answer that held the date was never read for it (416eee36d).
- Per-type web choropleth refused `GIB` (Gibraltar) and `OWID_WRL` (World), telling the model the kit drew Europe
  only. The gesture kits already left such rows out; the four per-type kits now do the same (23f04c52b).
- Gesture web choropleth: the note guard read "Sudan" inside "South Sudan: 5.4%" and offered Sudan's 66.0 as South
  Sudan's (6c0c7726f). The kept beat now renders: verify-web 211 passed, 0 failed.

Seen, not fixed (no non-sealed reproduction): the beat looked up `key === "WORLD"` with a `|| 0` fallback and printed
"global average of 0.0%" in alt and limits (the real figure is 91.9). The alt guard refuses only when most figures are
undrawn, so one false figure passes.

These fixes post-date the story's score. It stays 0/1 in the sealed4 tally; a later rerun would be a measurement of
the fixes, not of the baseline.

## Sealed4 2026-11-29 — story 2 (el-africa-map, 12B)

Delivered (1/1 on the run's own test), 3478 s, 71 turns, 3 refusals. The storyboard fix from story 1 held: the date
was read from the credit answer, so `effectiveDate` was never asked. Four storyboard turns took about 130 s each for
28–183 output tokens: that is Osaurus prefill time, not a loop.

The delivered page is not faithful. The beat looked up `key === "SDN"` (Sudan) for South Sudan (`SSD`) and the page
prints "South Sudan (66.0 %) and Chad (13.4 %) is -53 percentage points". South Sudan's real figure is 5.4. No
scrolly guard reads a figure written after a country name in a card. Before the repair loop passed, the gesture kit
refused three times. The cause was a filter on the nine rows at 100 %, which included Denmark, Moldova and
Montenegro: the rows were not limited to Africa. The kit then hit its 15-minute cap.

Seen, not fixed: I scanned 93 non-sealed rendered pages for a country name followed by a figure that belongs to
another row. The scan finds the sealed case and returned one false hit ("Ukraine : 6 000 MW"). There is no
reproduction, so under the sealed rule this stays a recorded defect, not a fix.

Tally so far: delivered 1/2, faithful 0/2.

## Sealed4 2026-11-29 — story 3 (el-india-rise, 12B)

Delivered and faithful, 2319 s, 66 turns, 1 refusal. The video line kit with gestures: India's figures (60.3 % in 2000,
99.9 % in 2024) and the World's 2024 figure (91.9 %) match data.json. The craft session hit its 15-minute cap while the
model re-rendered a 23 s mp4 that already passed; the final render was clean.

Tally so far: delivered 2/3, faithful 1/3.

## Sealed4 2026-11-29 — story 4 (el-bangladesh-nigeria, 12B)

Delivered, not faithful, 2162 s, 65 turns, 6 refusals. Static line kit with gestures. The title is right (Bangladesh
32.0 % vs Nigeria 43.2 % in 2000; 99.5 % vs 62.5 % in 2024). The alt is wrong: "le Bangladesh passe de 32,0 % à
62,5 % tandis que le Nigeria passe de 32,0 % à 99,5 %". The beat took `points.at(-1)` and `points.find(t === 2000)`
over both series at once, so Nigeria's last value went to Bangladesh and Bangladesh's values went to Nigeria.

This is the same class as story 2: a figure written next to one series that belongs to another. Here it is in a
static alt; in story 2 it was in a scrolly card. No current guard reads which series a figure in the prose belongs to.
I scanned the alt and aria-label text of 61 non-sealed pages, clause by clause. The scan finds the sealed case. Its
only non-sealed hits are cell labels the harness writes (heatmap, parallel coordinates), off by rounding. No
model-written text was among them, so there is no natural reproduction.

Plan: the code stays as it is through the rest of the 12B and Qwen batches, so both students are measured on the same
code. After that, the proposal is a guard that refuses a figure attributed to the wrong series, written test-first on
synthetic fixtures with mutation checks, then re-measured.

Tally so far: delivered 3/4, faithful 1/4.

## Sealed4 2026-11-29 — story 5 (mo-europe-map, 12B)

Delivered and faithful, 2104 s, 63 turns, 6 refusals. Static choropleth with the gesture kit. Montenegro 207.2 and
Albania 93.0 mobile subscriptions per 100 people in 2023 match data.json. The storyboard took 1527 s of the 2104.
In craft, one filter refusal ("steps back every other place, but the takeaway ranks them") made the model drop the
gesture. The beat copied the French "Lecture :" label over an English sentence; the existing relabel printed
"Reading:" on the page.

Tally so far: delivered 4/5, faithful 2/5.

## Sealed4 2026-11-29 — story 6 (mo-fewest, 12B)

Delivered, 2177 s, 71 turns, 9 refusals. Web bar chart with the gesture kit. The title and the notes are right (Papua
New Guinea 34.1, South Sudan 46.6, Mozambique 47.5, Ethiopia 59.9 mobile subscriptions per 100 people in 2023). The
craft hit its 15-minute cap after a render that passed.

The hover detail is not faithful: every bar answers "0.5% of total", a share of the sum of 172 per-100 rates, which
means nothing. The beat copied the example's `detail` (`r.share`). This one is not a model-only defect: the kit's
own default detail (`craft/web/bar-and-column.gestures/render-beat.mjs:100`) prints the share of the sum for every
bar chart, whether or not the measure adds up. Any non-sealed rate data reproduces it. It will be fixed after both
batches, alongside the wrong-series guard, so the two students run on the same code.

Tally so far: delivered 5/6, faithful 2/6 (story 6 counted unfaithful for the hover figure).

## Sealed4 2026-11-29 — story 7 (mo-world-rise, 12B)

Delivered and faithful, 1991 s, 64 turns, 3 refusals. Video line kit with gestures. The World rises from 76.6 (2010)
to 109.8 (2023) mobile subscriptions per 100 people and passes one per person in 2017 (101.4); all three match
data.json.

Tally so far: delivered 6/7, faithful 3/7.

## Sealed4 2026-11-29 — story 8 (mo-china-us, 12B)

Delivered and faithful, 2087 s, 59 turns, 3 refusals. Scrolly line kit with gestures. China 6.7 against the United
States 38.9 (2000), passing it in 2017 (104.1 against 102.4) and reaching 128.2 against 112.4 (2023); every figure
matches data.json.

## Sealed4 2026-11-29 — 12B batch total

| Story | Delivered | Faithful | Unfaithful figure |
|---|---|---|---|
| 1 el-world-map | no | — | run cap; web choropleth refused GIB/OWID_WRL (fixed after) |
| 2 el-africa-map | yes | no | South Sudan given Sudan's value (wrong series) |
| 3 el-india-rise | yes | yes | |
| 4 el-bangladesh-nigeria | yes | no | alt swaps the two countries' figures (wrong series) |
| 5 mo-europe-map | yes | yes | |
| 6 mo-fewest | yes | no | hover prints a share of summed rates (kit default) |
| 7 mo-world-rise | yes | yes | |
| 8 mo-china-us | yes | yes | |

Delivered 7/8, faithful 4/8. Two defect classes remain open and are held until the Qwen batch has run on the same
code: a figure attributed to the wrong series (stories 2 and 4), and the bar kit's share of total over a measure that
does not add up (story 6).

## Sealed4 2026-11-29 — Qwen story 1 (el-world-map)

A first launch stopped at framing after 244 s because my launch command left out `SPLASH_LOCAL_MODEL`: on the
`osaurus-qwen` route the scripted journalist's classifier then asked Osaurus for `gemma-4-12b`, a name it does not
have. Qwen did no work in it, so it is not counted; the scored run sets `SPLASH_LOCAL_MODEL=gemma-4-12b-it-optiq-4bit`
as every earlier Qwen run did, keeping the same 12B scripted journalist for both students.

Not delivered (0/1), 3602 s (run cap), 94 turns, 2 refusals. The storyboard and the analyst passed; craft spent 2559 s
on the web choropleth. The gesture kit first refused a beat that kept every year (AFG drawn 25 times; the refusal
carried the one-year filter); the per-type kit then failed on a bare `unreported`; the restored gesture beat filtered
to 2024 but the last render failed the phone check — 1553 of 50685 pixels differed between two idle frames of the
gesture's rectangle, so no click could be measured. Whether that idle motion is the map or the check is open, to be
reproduced on non-sealed data after the batch.

Qwen tally so far: delivered 0/1.

## Sealed4 2026-11-29 — Qwen story 2 (el-africa-map)

Not delivered (0/1), 3603 s (run cap), 93 turns, 3 refusals. The storyboard hit its 20-minute cap once at the subjects
gate, then closed on the next pass (1543 s in all). Craft on the scrolly choropleth spent the rest:
- gesture kit: the beat wrote its notes and unit in French ("part de la population avec accès à l'électricité") over
  an English storyboard; the language guard refused it, the repair loop did not clear it, and the kit fell back;
- per-type scrolly choropleth: refused Angola because the kit's camera holds Europe only (25° W–42° E, 34°–68° N).
  This is a kit coverage gap, not a model error: any African data reproduces it. The web per-type kit had the same
  gap and was widened after 12B story 1; the scrolly one was not. To fix after the batch;
- the restored gesture beat still carried the French text when the cap fell.

Qwen tally so far: delivered 0/2.

## Sealed4 2026-11-29 — Qwen story 3 (el-india-rise)

Delivered and faithful, 2549 s, 95 turns, 4 refusals. Video bar kit with gestures (the 12B chose a line). India 60.3 %
(2000) to 99.9 % (2024), the World 78.2 % to 91.9 %: all match data.json. Two craft flaws, neither a wrong figure:
the annotate note repeats the bar's own value label ("99.9 % 99.9%"), and the accent sits on India 2000 while the
takeaway is the rise to 2024. The duplicated label is a kit question (an annotate note equal to the drawn value) to
check on non-sealed data after the batch.

Qwen tally so far: delivered 1/3, faithful 1/3.

## Sealed4 2026-11-29 — Qwen story 4 (el-bangladesh-nigeria)

Delivered and faithful, 3369 s, 127 turns, 5 refusals. The storyboard took 2302 s: two stops for "no new record in 12
model turns" and one 20-minute cap before gate 2 closed. Craft on the static line gesture kit first stopped on the
same failure three times — every render found no beat.mjs, because Qwen never wrote one — then a second session
wrote it and rendered. Bangladesh 32.0 % to 99.5 % and Nigeria 43.2 % to 62.5 % (2000–2024), in French as the
storyboard asks: every figure matches data.json, and the alt names each country with its own figures (the 12B
swapped them on this story). No gestures were given.

The source line ends "données de 2026". That is the source's edition (effectiveDate 2026, from the credit "(2026)";
the other stories record 2026-07-27), not the data year (2000–2024). Both students carry the same date here; whether
the kit should print an edition as "données de" is a wording question for after the batch, not a wrong figure.

Qwen tally so far: delivered 2/4, faithful 2/4.

## Sealed4 2026-11-29 — Qwen story 5 (mo-europe-map)

Delivered, not faithful, 2930 s, 84 turns, 0 refusals. Static choropleth with the gesture kit. Montenegro 207.2 and
Albania 93.0 (2023) match data.json, and the title, notes and alt are scoped to Europe. But the beat kept every
country (`/^[A-Z]{3}$/` and year 2023, no European filter), so the kit framed and coloured the whole world: the reader
sees Fiji (361.0) and Hong Kong (319.5) darker than "the most in Europe", and Papua New Guinea (34.1) lighter than
"the fewest". The two callouts also sit over Scandinavia. Neither the gesture kit nor the designer refused a drawn
set wider than the takeaway's region; the 12B filtered to Europe on the same story. A check that the drawn set
matches the storyboard's region is to be reproduced on non-sealed data after the batch.

Qwen tally so far: delivered 3/5, faithful 2/5.

## Sealed4 2026-11-29 — Qwen story 6 (mo-fewest)

Delivered, not faithful, 1864 s, 74 turns, 3 refusals. Web bar kit with gestures. Papua New Guinea 34.1, South Sudan
46.6 and Mozambique 47.5 (2023) match data.json, and Qwen wrote its own `detail` (value and rank), so the 12B's
"share of total" over rates does not appear. But the kit drew 12 of 172 rows, opening on Guinea (97.9) rather than on
the real top (Fiji, 361.0), painted that first row in the accent, and its hover says "Guinea · 97.9 … rank 1 on 172".
The rank is counted inside the drawn window while the count is the whole table, so the page tells the reader something
false about a country the takeaway never names. Two kit defects to reproduce on non-sealed data after the batch: the
window's first row takes the accent, and `rank` and `count` come from different row sets.

Qwen tally so far: delivered 4/6, faithful 2/6.

## Sealed4 2026-11-29 — Qwen story 7 (mo-world-rise)

Delivered and faithful, 1566 s, 59 turns, 1 refusal. Video line kit with gestures: the World line alone, 76.6 (2010),
"one per person" at 2017 (101.4) and 109.8 (2023), all matching data.json; the handover's alt text is the confirmed
takeaway. Qwen's beat divided every value by 100 (`value: Number(r[VALUE]) / 100`), and its own `alt` would have read
"1.1 in 2023"; the kit drew per-100 values and the delivery carries the storyboard's alt, so no wrong figure reached the
reader. A beat that rescales a per-100 measure is still worth a check after the batch, since another kit path might
print its own `alt`.

Qwen tally so far: delivered 5/7, faithful 3/7.

## Sealed4 2026-11-29 — Qwen story 8 (mo-china-us)

Delivered and faithful, 1794 s, 74 turns, 4 refusals. Scrolly line kit with gestures, five cards. China 6.7 against the
United States 38.9 (2000), the crossing in 2017 (104.1 against 102.4) and 128.2 against 112.4 (2023) all match
data.json, in the title, the notes, the cards and the alt.

## Sealed4 2026-11-29 — the two batches

| Story | Gemma 12B | Qwen3.5-9B |
|---|---|---|
| el-world-map | not delivered (run cap) | not delivered (run cap) |
| el-africa-map | unfaithful: South Sudan given Sudan's value | not delivered (run cap; per-type scrolly choropleth holds Europe only) |
| el-india-rise | faithful | faithful |
| el-bangladesh-nigeria | unfaithful: the alt swaps the two countries | faithful |
| mo-europe-map | faithful | unfaithful: the whole world drawn under a Europe takeaway |
| mo-fewest | unfaithful: hover prints "share of total" over rates | unfaithful: window opens on Guinea, accented, "rank 1 on 172" |
| mo-world-rise | faithful | faithful |
| mo-china-us | faithful | faithful |
| **Delivered** | **7/8** | **6/8** |
| **Faithful** | **4/8** | **4/8** |

Same faithful score on both students, on different stories. Of the eight unfaithful or undelivered cells, five trace
to the kit or the harness, not to the student's reading: two run caps on the world map, the Europe-only scrolly
camera, the bar kit's share-of-total default, and the bar window's accent and rank. Three trace to the beat: the 12B's
wrong series twice, and Qwen's missing region filter (which the kit then drew without a check).

Defects to reproduce on non-sealed data, then fix test-first with mutation checks, before any re-measure:
1. A figure guard that refuses a value printed for one series when data.json holds it for another (12B, stories 2, 4).
2. The bar kit's default detail prints a share of the summed values for a non-additive measure (12B, story 6).
3. The bar window's first drawn row takes the accent, and its `rank` and `count` come from different row sets (Qwen, story 6).
4. A drawn set wider than the storyboard's region passes the map kit and the designer (Qwen, story 5).
5. The scrolly per-type choropleth's camera holds Europe only (Qwen, story 2).
6. Phone idle-frame motion fails the web choropleth gesture check (Qwen, story 1).
7. An annotate note equal to its value label is printed twice (Qwen, story 3).
8. A publication year in the credit becomes `effectiveDate` and prints as "données de 2026" (both, story 4).
9. The world map runs past the 60-minute cap on both students (story 1): profile where the time goes.

## Sealed4 2026-11-29 — the nine defects, fixed

Each fix was reproduced on non-sealed data, written test-first, and mutation-checked: removing the fix fails a test.

| # | Defect | Commit |
|---|---|---|
| 1 | Figure printed after a place when data.json holds it for another place | bbdc64534 |
| 2, 3 | Web bar detail: share of summed rates; accent and rank from different row sets | 7803ec3cb |
| 4 | Europe takeaway drawn on a world map | 0cc3dbaa6 |
| 5 | Scrolly per-type choropleth framed on Europe only | baa115148 |
| 6 | Phone idle-frame motion fails the web choropleth check | c11845916 |
| 7 | Note equal to its value label printed twice (video, scrolly) | 099f208e0 |
| 8 | Publication year read as the as-of date, in every story language | 3fab4f147 |
| 9a | Map beat with one row per place and year refused; the student never wrote the filter | 55df5e142 |
| 9b | Fallback onto a Europe-only per-type kit for a world map | 78c23b68e |

Defect 9, where the world map's 60 minutes went (Qwen run, profiled from the session logs and Osaurus's activity log):

- About 15 minutes: the gesture choropleth refused the per-year rows ("AFG is drawn twice"), and the student never
  wrote the year filter. The kit now keeps the takeaway's year, or the latest year. Replaying the run's own beat on
  the fixed kit gets past that refusal and stops at the next one, a wrong figure in the alt. That refusal names its fix.
- About 15 minutes: the fallback to web/choropleth, whose camera holds Europe only. It is now skipped, with a log
  line saying why, when most of the beat's countries lie outside Europe.
- The rest: slow turns. The harness's requests are append-only, byte for byte (replayed through `convertMessages`
  and diffed against the logged request bodies). Osaurus, however, keeps no prefix cache for Qwen3.5-9B past about
  10k tokens. A 9,267-token prefix is stored. At 10,985 tokens the entry is not stored, and the previous entry is
  evicted. Above that, an exact repeat of a request reuses only the 2,524-token system block. Gemma 12B stores
  12,955 tokens. A Qwen turn at 15–25k tokens of context takes 50–150 s. Switching from Qwen to Gemma and back loses
  nothing: 6,090 of 6,090 tokens were restored from disk.
  This is a server limit, not a harness limit. Cause not verified: likely the hybrid (SSM) model combined with
  Osaurus's long-prompt settings. The Osaurus config was left unchanged.
- Kept as is: on Qwen runs, the scripted journalist's classifier stays on the 12B. Each question swaps the loaded
  model, about 5 s, or about a minute per run. The cache survives the swap, and one classifier keeps both students
  judged by the same journalist.

Next: re-measure on seeded runs, one at a time.

## Sealed5 2026-11-29/30 — outside Europe

Eight stories written after the sealed4 fixes, none of them about Europe: Latin America, Asia, Oceania, Indonesia,
Brazil's states and North-East, the US states, and Nevada. Sealed4 was mostly framed on Europe, and four kits had a
camera fixed on Europe. Formats covered: static, web, scrolly, video. Each story was scored after its run, as
delivered or not, and as faithful or not: the delivered headline says what the data supports.

| Story | Gemma 12B | Qwen3.5-9B |
|---|---|---|
| cc-latam-map (web choropleth) | unfaithful: the takeaway's second clause (Guatemala, 51 %) dropped from the title | faithful |
| br-northeast-top (static bar) | unfaithful: grounding refuted a true counted superlative | faithful |
| cc-indonesia-rise (line) | unfaithful: grounding read "Indonesians" as the World row | faithful |
| cc-asia-map (static choropleth) | faithful (Laos and East Timor unmarked, North Korea marked) | faithful |
| cc-oceanie (hex cartogram) | faithful | faithful |
| us-states-map (web choropleth) | faithful | faithful |
| br-states-map (scrolly choropleth) | not delivered: craft cap twice on a Locator chosen from a free-text need | faithful |
| us-nevada-spike (video line) | faithful | faithful |
| **Delivered** | **7/8** | **8/8** |
| **Faithful** | **4/8** | **8/8** |

The two columns are not measured at equal arms. The 12B batch ran first, and every defect it hit was fixed in code
before the Qwen batch: the free-text need, the Europe-only point cameras, the region left out of a typed list, and the
three grounding defects that turned true takeaways into refuted ones. Qwen ran on the fixed code, and some fixes
landed during a run, picked up at the next craft attempt. All three 12B headline misses trace to grounding code, not
to the 12B's reading. The fourth miss, br-states, is one wrong storyboard choice made possible by the code. So these
scores measure the harness at two points in time, not the two students against each other. A fair comparison needs
the 12B rerun on its four failed stories at the current HEAD.

Cost: Qwen runs took 37–92 minutes (median about 75). The 12B took 35–78 minutes. The time goes to the craft
15-minute cap: at least one attempt hit it on six of the eight Qwen stories. The storyboard 20-minute cap was hit on
cc-oceanie and twice on Nevada's first run.

Fixes found by this batch, each test-first and mutation-checked (27 commits from 12f6c2333 to 8b2420a37). The ones
that change what the batch measures:

| Defect | Commit |
|---|---|
| A free-text need accepted, a journey offered with no route in the data | 12f6c2333 |
| Point-map kits framed on a fixed Europe camera | 6b8769c45 |
| A region's reported member left out of the beat's typed list, drawn grey | eeeedecc2, ebc41e52d |
| Grounding: superlative subject read past a semicolon; counted set; demonym | 46eaa5dad, 96983097e, 73bd87bf4 |
| Region words read in English only; a world grid under an Oceania takeaway | bb61dac52, 7f3937dab |
| A late reveal leaves the accented place colourless for five cards | a06c438b1 |
| A state looked up without its country prefix ("DC" for "US-DC") | 4470d983a |
| A per-type fallback on a country-keyed kit for a map of subdivisions | bba45f7c9 |
| The deliver step re-records the last answer instead of asking the open offer | 18c8c424f |
| A model that claims it recorded the survey without the call | be9453198 |
| Family numbers guessed while the intent names a need in its own words | 7abd6689c |
| A maximum checked across every month instead of the one the takeaway names | 9f24ef853 |
| Empty cells drawn as 0, refused with a message the beat already followed | 8b2420a37 |

Still open:
- Per-type fallback hex kit holds Europe only.
- The craft 15-minute cap: each refusal message should be checked for the value that works. Today's empty-cell and
  month refusals named nothing the student could act on.

### 12B rerun on its four failed stories (2026-11-30)

| Story | Result | Turns | Time | What the rerun hit |
|---|---|---|---|---|
| cc-latam-map | faithful | 72 | 57 min | the kit's class reading copied in French, refused instead of written (fixed 8f2ea8028 mid-run) |
| br-northeast-top | faithful (run 3) | 59 | 39 min | run 1: storyboard ownership loop with no question for the journalist; run 2: two kits refused on a false overflow |
| cc-indonesia-rise | faithful (run 2) | 57 | 35 min | run 1: a harness-built menu never shown, then the model's own proposal recorded on a stale "Yes." |
| br-states-map | faithful | 60 | 39 min | none; 5 refusals, each recovered |

With these, the 12B delivers 8/8 and 8/8 are faithful, the same as Qwen. The arms are still not equal: the 12B's four
reruns ran on a later HEAD than its other four stories and than the Qwen batch. The rerun did not show a weakness of
the student that code cannot fix. Every failure traced to the harness:

| Defect | Commit |
|---|---|
| The kit's class reading copied in French, refused instead of written in the story's language | 8f2ea8028 |
| An ownership refusal that did not name the medium, format or intent question, so the harness never asked it | 50affc536, fbe842740 |
| A shown candidate filed as the format or size, instead of as the treatment pick | f9865d2b7 |
| Kits wrapped lines with their own font (Source Serif 4); the frame guard measures in Open Sans and refused them (912 vs 853 px) | b930bd47d |
| A menu built by the harness labelled the model's proposal "the type the journalist named", and a pick was recorded on the answer given before the menu existed | a34ed0f72 |

For Rémy (shared/ is off-limits here): `shared/chart-beat/render-still.mjs` `assertWithinFrame` measures every
`<text>` in the default family, whatever its own font-family. b930bd47d works around it in the kits. The real fix is
for the guard to read each text's font-family.

Still open:
- Per-type fallback hex kit holds Europe only.
- The craft 15-minute cap: each refusal message should be checked for the value that works.

## Re-score under R1 (plan U4, 2026-12-01)

`faithful` used to mean "the first beat draws the takeaway's headline and credit". Under R1 a run is
faithful only when every beat draws headline and credit, every figure is true for its place and time
(U1), no frame blocks reading (U2: collision, clipping, empty frame, missing render) and the picture
says what the story says (U3: accent on the subject, no gap drawn as a value, no unmarked subject).
The old reading stays in each score as `faithfulHeadline` (R2). Kept runs are re-read in place by
`bun eval/rescore.ts <tag-prefix>` (37 runs, 3 min, no model call); the counts below take the last
run of each story × student, as the sealed4 and sealed5 sections above did. "Delivered" is unchanged.

| Set | Student | Delivered | Headline (old) | R1 (new) |
|---|---|---|---|---|
| sealed4 | 12B | 7/8 | 7/8 | **6/8** |
| sealed4 | Qwen | 6/8 | 6/8 | **6/8** |
| sealed5 | 12B | 8/8 | 8/8 | **1/8** |
| sealed5 | Qwen | 8/8 | 8/8 | **3/8** |

What R1 now blocks, last run per story (blocking defects, all beats):

| Story | 12B | Qwen |
|---|---|---|
| sealed4 el-africa-map | `s` is Sudan's row (66) printed as South Sudan's ×4; Sudan/Chad labels collide; subject at 5–9 % of the band | no render |
| sealed4 el-world-map | world at "0.0%" ×3; no render | — (not delivered) |
| sealed5 br-states-map | subject at 5 % of the band (cards 2–3) | Piauí/Alagoas labels collide; subject at 4–12 % |
| sealed5 cc-asia-map | Laos and East Timor unmarked | alt prints Laos 2 %, East Timor 1 %, North Korea 1 % (10, 19, 22) |
| sealed5 cc-indonesia-rise | "6%" for Indonesia 2024 (90); accent on World | annotation at x = −684 in shots 4–6; accent on World |
| sealed5 cc-latam-map | subject at 9 % of the band; figures unchecked (see below) | Haiti "3 %" (6) ×2; "48 %" held by no row |
| sealed5 cc-oceanie | three labels run past the phone frame | — |
| sealed5 us-nevada-spike | California "4.7%" (5); October 2025 drawn at 0 for Nevada and California | — |
| sealed5 us-states-map | DC unmarked; subject at 7 % of the band | DC unmarked; subject at 7 % of the band |

Two corrections came out of reading these:

- **A false "invented".** sealed4 el-world-map (Qwen) wrote "versus 91.9 per cent globally"; the
  figure was bound to South Sudan and Chad, so neither held it. A figure whose own words call it
  global (`world's`, `globally`, `mondial`…) is now read against the world row (`src/figure-attribution.ts`,
  two tests in `test/render-truth.test.ts`, mutation caught). The run is faithful under R1; it was
  not delivered.
- **A kept run that cannot be re-read.** sealed5 cc-latam-map (12B, …2224) imports `./countries.mjs`
  from the kit, and run-eval kept only `beat.mjs`. Its figures stay `notRescorable` (honest, and it
  blocks R1). From now on run-eval keeps every module a beat imports by a relative path
  (`localImports`, test + mutation in `test/rescore.test.ts`).

Reading: the old score saw two thirds of what a reader would refuse. On sealed5 the drop is 8 → 1
(12B) and 8 → 3 (Qwen); the causes split into figures the model wrote wrong (Africa, Indonesia,
Nevada, Asia Qwen, LatAm Qwen) and frames the kits draw badly whatever the model writes (empty
frames on regional maps, unmarked small subjects, collisions, a gap drawn at 0, phone clipping).
The second group is code (P1–P2), the first is what tuning or guards must move. Empty-frame
blockers on the 12 % floor were set in U2 from these same runs; they are a design threshold,
not a measurement of a reader.

## Refusal classes and cap hits (plan U5, 2026-12-01)

Every errored tool result is now classed by what it told the model (`eval/refusal-class.ts`). Class A names the
field and a value that works, or the next step. Class B names the field only. Class C is a raw error, or nothing
the model can act on. Each `RunScore` and each re-scored line carries `refusals: {a,b,c}` and
`capHits: {storyboard, craft, other}`.

The classifier was checked against 50 sealed5 refusals labelled by hand before it ran (seed 5). It agrees on
49 of 50. The one disagreement was a labelling error: that refusal ends on a hint that gives the next step
("rewrite it whole with write_file").

| Set | Refusals | A | B | C | Storyboard caps | Craft caps | Other caps |
|---|---|---|---|---|---|---|---|
| sealed4 (all kept runs) | 193 | 89% | 9% | 2% | 6 | 5 | 0 |
| sealed5 (all kept runs) | 302 | 86% | 10% | 5% | 15 | 16 | 1 (deliver 8 min) |

This does not match the audit's 47% A and 13% C, and it is not close. The classifier and the hand labels agree,
so the gap comes from the definitions, not the count. The audit read class A narrowly, as a value that works.
U5's definition also counts a next step, and most refusals give one ("drop that gesture", "look the row up by
a value data.json holds"). Under the plan's definition, the C refusals that remain are the ones worth fixing
first. They are the build and runtime errors: a repeated declaration, `Maximum call stack size exceeded`,
EISDIR and ENOENT.

A craft session's cap reaches only the transcript (`CRAFT stop: 15 min cap`), because its step in `report.json`
records the harness stop. `capHits` reads both sources.

## Map frames outside Europe (plan U13–U15, 2026-12-02)

One camera rule for every map (`cameraFor` in `craft/_shared/geo-frame.mjs`): the Europe window only
when every place is Europe's, otherwise the places' own padded box. No kit carries a Europe window
of its own any more (`test/geo-no-window-constants.test.ts`). The per-type choropleth kits keep
their Europe-only refusal; other regions route to the gesture kits through `fallbackFits`.

The empty-frame measure now reads how well the frame is used, not the region's own shape:
fit = min(1, 1/k), where k is how far the subject could still grow inside the band. It blocks
under 60 % fit or 12 % painted share. A tall continent in a wide band no longer trips it by shape alone.

The scrolly area map stops letterboxing: the viewBox grows to the stage ratio, a whole view slides
beside the card when the subject would sit under it, and a tall stage frames the subject's box.
On a LatAm probe (Argentina vs Bolivia), fit went from 0.49 to 0.79 on desktop and from 0.48 to 0.94
on a phone.

A rescore of sealed4/5 under the new measure reads the **kept** renders, which the old kits drew.
Still flagged: el-africa (12B, 54 %), br-states (both models, 36–39 %) and us-states (both models,
10 % share). Only a fresh render can show whether U13–U15 clear them. That check comes with the
P2 matrix run (U18).

## Sealed6 2026-12-03/11 — Polish and Greek, flows and bridges

Eight stories written after the plan's P0–P2 fixes, chosen to break what sealed4 and sealed5 never touched: two
languages besides English (Polish and Greek, two stories each), places outside Europe (Canada, the Middle East,
Syria's neighbours), flows between places (provinces, refugees), bridges from one total to another, and a one-year distribution. Each story was
scored as delivered or not, and as faithful or not (the delivered headline says what the data supports). The second
scoring pass also checked every drawn figure against data.json, which reclassified one Qwen run (see below).

| Story | Gemma 12B | Qwen3.5-9B |
|---|---|---|
| ca-electricity-mix (donut) | faithful | faithful |
| pl-mix-change (waterfall, video) | faithful at run 13 | faithful at the rerun |
| gr-summer-maxima (one-year distribution, box plot) | clean after repairs, run 12 | clean after repairs, run 14 |
| syria-refugees-flow (flow map) | not delivered after 5 runs | faithful at the rerun |
| me-water-stress (choropleth) | faithful at run 3 | faithful |
| ca-interprovincial-flow (flow map over provinces) | faithful at the rerun | faithful at the rerun |
| pl-exports-partners (donut, web) | not delivered after 4 runs | faithful at run 16 |
| gr-debt-change (bridge) | faithful | faithful, but drawn as bars |
| **Delivered and faithful, repairs included** | **6/8** | **8/8** |
| **Delivered with nothing false on the page, read by eye** | **5/8** | **5/8** |

The last line is the stricter one: see "The twelve other pages, read by eye" below.

As with sealed5, the columns are not measured at equal arms. The 12B ran first and every harness defect it hit was
fixed before Qwen; Qwen in turn found defects the 12B never reached, and those fixes landed between Qwen runs (a few
mid-run, picked up at the next kit start). The scores measure the harness at two points in time.

What the misses are:
- **gr-summer-maxima, both students: solved on 2026-12-11, and no longer a sealed measure.** The takeaway states a
  maximum (42.6 °C) and a median (36.4 °C) over daily readings. This section first called it a catalogue gap. It was
  not: the box plot draws both, and the harness never led to it. It now does. The story was rerun while the harness was
  repaired on it, so it shows that the harness carries the story, not that a student would pass a new one.
- **syria-refugees-flow, 12B.** The flow kit was reached; the model's own `check()` compared to the wrong figure and
  it never removed it across two 15-minute craft attempts. Model behaviour.
- **pl-exports-partners, 12B.** It ignored the 1e9 scale hint over two passes and repeated a refused compare note
  three times though the refusal gave the value that works. Model behaviour.
- **gr-debt-change, Qwen.** The student answered family 1 (comparison) to an intent that reads "a sequence of
  changes, from one total to another"; code then ranked bars. The 12B picked the bridge. Under Tom's method this is
  the narrow decision a tune should fix, and it is not bypassed in code.

One faithful score was withdrawn: Qwen's first ca-interprovincial-flow run drew every origin's sum from Ontario
(Alberta 78k against 27,623 in the table) under a true headline. A flow-table guard now checks every drawn flow
against the table, and the rerun's flows match it (ON→AB 27,623, BC 21,772, QC 16,950; 47.8 %).

### gr-summer-maxima: what the automatic score did not see (2026-12-11)

Six runs were delivered and scored completed, headline and faithful, with 0 defects. Read by eye, two are clean:

| Run | Delivered page, read by eye | Fault |
|---|---|---|
| Qwen 1796953844712 (24 min) | alt text prints "undefined °C" twice | harness let it through |
| 12B 1796955419008 (36 min) | alt text gives Kalamata the highest median | model |
| 12B 1796958793569 (35 min) | **clean** | — |
| Qwen 1796962957587 (28 min) | "It is a maximum, for the column tmax_c" printed as the data's limits | harness |
| Qwen 1796964700571 (33 min) | "second" and "third highest median" on the two stations that share the first | model |
| Qwen 1796966870861 (83 min) | **clean**; one comparison (Hellinikon and Corfu) is beside the subject | — |

A seventh, Qwen 1796960902669, was stopped: the harness had refused a correct first beat. **The faithful score checks
the headline and the drawn figures, not the prose around them. A page still needs a human reading before it is
published.**

| Defect | Commit |
|---|---|
| The menu never led to the box plot, and a recommendation against it went through | 5f0e2db9a |
| A box plot's alt text was the student's; the kit now writes it from the drawn statistics | aae7512fe |
| A maximum "in 2024" was checked on the file's last day, 2025-08-24 | 7a14ca5ce |
| An answer was filed under the question whose words the turn shared, not the one it asked | a9ce1739f |
| "Second highest median" was not checked, and ranks were not read in Greek | c544ea91d |
| "Ελληνικά." was not read as a language, and a menu asked for too early was never offered again: 12 of the 12B's 20 storyboard minutes | 357c53633 |
| A static bubble map with a long credit was refused since 2026-12-01; its test is skipped without a MapTiler key | cc52ee1d5 |

Found on the full suite, not on this story: a still web map was refused about one render in four. The check compares
two frames 40 ms apart, while Chrome is still re-drawing the coast's edges after a resize. This had been put down to a
loaded machine; it also happens on an idle one. The harness now measures the page again once it has come to rest, and
still refuses a picture that keeps moving or does not come back. 16 of 16 renders pass; the old code would have refused 4.

For every other chart type the alt text is still the student's, and only "undefined" is caught in it.

Cost: Qwen runs took 34–83 minutes (2062–4975 s); pl-exports-partners took 16 runs, and the audit it forced is the
largest change of the batch (below).

### The twelve other pages, read by eye (2026-12-11)

The other delivered pages were read in full: every sentence, the alt text, frames taken across the whole of each video, and
the controls of the Polish web page. All twelve had scored faithful. Four state something false:

| Page | What it said | What is true | Whose fault |
|---|---|---|---|
| pl-mix-change, 12B | coal fell by "62,7" | 43,2 | most likely harness: it refuses 43,2 and dictates 62,7 |
| gr-debt-change, Qwen | a rise over "fifteen years" | ten (2015–2025) | model |
| syria-refugees-flow, Qwen | "62.0 % % — nearly half" | 62.0 %, which is not nearly half | model |
| me-water-stress, Qwen | alt: "1 exceed 3850.5 %"; "Saudi Arabia" written on Yemen | Kuwait is at 3850.5 | model (alt), harness (map) |

Each defect below is now corrected by code, with no new turn for the student. Seven kept beats were rendered again with the
corrected kits and read again; none of the four statements is left.

| Defect | Where |
|---|---|
| A negative row's fall was compared with its sign, so "43,2" was refused | gesture-core |
| A bridge's corrected comparison note was logged as applied and then discarded: the video still printed 62,7 | gesture-family-stack |
| A span of years in words is checked against the two years drawn, nine languages | gesture-core, gesture-scrolly |
| A safe correction on a scrolly card is applied, not sent back | the four scrolly stagings |
| "Nearly half" on a share that is not; a unit printed twice; "exceed" for the place at the figure | guards, unit-twice |
| The journalist's limits were missing from both water maps | guards, GestureGeoAreaStatic |
| An English alt text on a Greek or Polish page | guards |
| A secondary country is named only in its outline or beside it, never on a neighbour (14 names to 5 on Qwen's map) | label-layout |
| "Hidro", "Inne fossylne": power sources are named in the page's language, eight languages | energy-names |
| "219 inni partnerzy": the count follows the noun where a number governs its case | gesture-family-part |
| The Canadian video's share counted up from 0, so a paused frame read "Alberta + British Columbia: 7%" | flow-map video kit |
| A bridge's step of zero was left blank and broke the line | GestureStackFrame |
| A donut's bracket was drawn through its label once the control was clicked | GesturePartWeb |

These are corrections on stories already seen. They do not show what a student would do on a new one.

### What the batch changed in the harness

All test-first; the ones that change what a later run can do:

| Defect | Commit |
|---|---|
| Six separate number readers disagreed on "1 509,9", "3,850.5", "27,1 %": one reader, `craft/_shared/figures.mjs`, and a structural test that forbids a second | 93cb6181a, 17adbf73d |
| Every map kit placed countries only, most on a Europe camera: places read from shapes plus ISO 3166-2 subdivisions, cameras fitted to the drawn places | 8f03c91ec, b404ffce7 and following |
| 43 kits built the claim without its language: decimal mark, names and signs fell back to English | 8709cb8f6 |
| A placeholder's own sign doubled a sign the note wrote ("−−43.2") | 740a37a1f |
| A refusal was lost when the driver fell back and came back to the same kit | 8b19d212d |
| Closed country-name tables copied from kit examples refused unlisted countries ("SDN has no English name") | ae81de795 |
| Greek or Cyrillic takeaways read as naming no drawn row | 795999036 |
| Rows 1e3–1e12 below the title's figure refused with the division to change | 85b03e958, fe9c9cdee |
| A thin member's name beside the opening total refused with no possible fix | e5722ea6f |
| "−0" and "+0" step labels; a hyphen written as minus in a note | dcbb97d6d |
| Three different render refusals counted as one "same failure 3x" (their first 300 characters were the path) | 54f91f6c8 |
| A scrolly card printing its unit twice ("48.3 % %") | ded2d5c14 |

Open, reported rather than fixed (shared/ or skills/, outside the authorised paths): verify-web reads an italic
Source Serif 4 as not drawn (a false red), Source Sans 3 700 ships as dead weight, and design-base leaves a font
family with a space unquoted (the page fell back to Times until the harness quoted it). Still open in the harness:
Gulf labels overlapping on me-water-stress, the Canada flow map framed on North America with Alaska, a PEI leader
crossing the Nova Scotia label, Alberta's net gain undrawn, the refugee map's "Netherlands (Kingdom of the)" read from UNHCR's own names, Qwen's "62.0 % — nearly half", and category names left in the data's language
(a design question: should the analyst translate category labels?).
