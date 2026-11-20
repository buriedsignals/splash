# Pi harness: audit against Tom's method, and the realignment plan

Date: 2026-11-20. Branch `feat-pi-harness` at `d13bcd92f`.
Sources: Tom's `REMI.md` (2026-11-05, 201 lines) and the public page
<https://spotlight.buriedsignals.com/going-sovereign/>. Each claim below was read in code or in
`harness-pi/eval/RESULTS.md`. Where a figure comes from Tom's docs it is marked (Tom).

## 1. Verdict

The harness follows Tom's structure and goes further on routing. The training path does not:
it is the whole-agent tune Tom calls "partial", fed by the students' own successes, exported
in the 4-bit format Tom measured as unreliable, with no rescore. Measurement rigor is the
second gap: no teacher stage, no sealed test, no control set for guards.

## 2. What matches Tom (keep)

| Prescription | Evidence |
|---|---|
| Built-ins off, typed tools only, explicit short tool lists (0–11 per owner) | `harness-pi/src/pi.ts:77`, `src/sessions.ts:101`, `src/driver.ts` |
| Routing and resolving in code; no orchestrator model at all | `src/driver.ts:129` (`whereIs` every step) |
| One session per story, owner, slot and attempt | `src/sessions.ts:1-4` |
| Window 65,536, fold 32,012 by Tom's formula | `src/budget.ts:21-37` |
| Worker caps 16 / 12 / 6, as Tom measured | `src/conversation.ts:57-59,244` |
| Paperwork in code (`record_*`, receipts, BRIEF written by the driver) | `src/tools/`, `src/driver.ts` |
| Triage lens, replay first, `TUNE.md` / `HELPER.md` with owners | `harness-pi/TUNE.md`, `eval/replay-scan.ts` |
| Thinking measured before training (12B 7/7 → 0/7 on; Qwen off wins 2/2) | `RESULTS.md:425`, `:1275-1292` |
| Helper and decision model left out until a measured miss (REMI §9) | `HELPER.md` |
| Chart choice split into small decisions: code family and type, student picks the need (70–77 % vs 13–39 % free pick) | `RESULTS.md:1561`, `src/chart-choice.ts` |
| Runs labelled by route; `node_modules` ignored without slash; real paths compared | `RESULTS.md:632`, `.gitignore:9`, `src/tools/fs.ts` |
| Vision kept in training rows, vision tower frozen and checked (Tom never tested vision after a tune) | `training/train/train.py:261-278`, `merge_qwen.py` |
| Loss masks tool responses and think blocks | `training/dataset/mask.py` |

## 3. Gaps

### A. Training (the direction problem)

| # | Tom | Ours | Evidence |
|---|---|---|---|
| A1 | Narrow decision first: D1 was "clear success", whole-agent r3 "partial" (REMI §8) | Only whole-agent craft rows are built; the need pick has no training data | `training/dataset/build_from_pi.py:131-148` |
| A2 | Rows = teacher gold runs + targeted synthesis (REMI §8) | 323 candidates: 171 Gemma 12B, 149 Qwen, 3 local 26B, 0 synthesis | `~/.splash-harness/gold/2026-11-20/harvest.json` |
| A3 | Real trajectories + targeted correction continuations, masked loss (page, recipe 4) | No correction builder; turns the harness refused stay supervised | `mask.py:51-65`, `build_from_pi.py:106-122`, `TOM-ALIGNMENT.md:149,208` |
| A4 | Tune only misses the harness can't fix (REMI §3) | Gold set harvested before `TUNE.md` justified a tune; T2/T3 are the only Tune rows | `TUNE.md:5` |
| A5 | bf16 LoRA (REMI §8) | Gemma loads `load_in_4bit` (QLoRA) | `train.py:58` |
| A6 | Prove the adapter active before scoring | Tensor count and merge inventory only, no base-vs-adapter output check | `train.py:346-350` |
| A7 | Rescore after quantizing; OptiQ passed exact copy 3/3, plain 4-bit failed 3/3 (REMI §6) | Plain uniform 4-bit, no rescore, no exact-copy test, no image fed after conversion | `training/export/mlx_convert.sh`, `mlx_gate.py` |
| A8 | Rows match the served prompt and tools | No fingerprint check | `validate.py` |

### B. Measurement

| # | Tom | Ours | Evidence |
|---|---|---|---|
| B1 | Teacher on OpenRouter proves the harness and yields data, $0.10–0.15 per gold run (Tom) | Never run; $0 of $75 spent; local 26B instead, 2/5 stories | `eval/SPEND.md`, `RESULTS.md:508,562` |
| B2 | Sealed holdout scored once (D1: 89 leads, other orgs) | 5 held-out stories that drove harness fixes, so contaminated | `training/heldout.json`, `RESULTS.md:550-575` |
| B3 | Test checkers on true claims; a passed gate says nothing about truth | No standing control set of correct beats for guards; truth checks by the agent, not a named human | `RESULTS.md:331,595` |
| B4 | Osaurus prefix-cache accuracy, stable tool lists | Not measured | — |

### C. Harness

| # | Tom | Ours | Evidence |
|---|---|---|---|
| C1 | Cut skills to the task (REMI §9) | Storyboard injects `SKILL.md` + `exchange.md` whole: 72.7 KB, ~22.7k tokens, a third of the window; the fold point is raised to compensate | `src/driver.ts:307`, `src/budget.ts:44` |
| C2 | Count every failure form (REMI §7) | Provider `stopReason: "error"` is checked only in `runTurn`, which nothing calls; the error shows up as "hidden reasoning" | `src/sessions.ts:120` |
| C3 | Every cap ends with a next action the member can take (REMI §4) | Converse stops are only logged | `src/driver.ts:380` |
| C4 | Prefer removal; deleting code is a normal fix | ~90 refusals in `src/tools` (3,066 lines), ~9 steering branches, no removal pass | `src/tools/`, `src/conversation.ts` |
| C5 | Approval only on a review page with digest and nonce | Gate 3 approved by a regex on the typed answer | `src/driver.ts:568` |
| C6 | One process per role, Pi 1.4.0 | In-process sessions under Bun, Pi 1.3.0 | `src/sessions.ts:73`, `package.json:7` |

C6 is a deliberate choice and is not planned for change.

### D. Hand-off (REMI §9)

Not done: a thin real launch from Osaurus, the Windows question (in the plan since 11-07, no
answer), native deps under signed Bun, memory by phase, the T7 hand-off package.

## 4. Plan

Ordered so nothing is spent and nothing trained before the cheap fixes and the measures exist.
RunPod whole-agent SFT is frozen until phase 4.

### Phase 0: make the outputs trustworthy (free, ~1 day)

- **0.1 Export.** Build with the OptiQ per-layer map instead of plain 4-bit; add to `mlx_gate.py`
  an exact-copy check (Tom's test shape: retype a long dotted key) and one image turn. Prove it on
  the untuned base first: plain vs OptiQ, 3 runs each. Closes A7 (format part).
- **0.2 Loss.** Drop refused and erroneous assistant turns from the loss, keep the correction
  that followed (Tom's `BAD_RESULT` exclusion). Test: a row with a refused call supervises only
  the accepted retry. Closes part of A3.
- **0.3 Fingerprint.** Each row records the hash of the system prompt and tool schemas it was
  built under; `validate.py` refuses rows that don't match the served harness. Closes A8.
- **0.4 Sealed set.** Write 6–8 new stories, two datasets nobody has seen, all four formats;
  commit their hashes now, score them once per decision point, never fix against them. Closes B2.

### Phase 1: lighten and harden the harness (free, ~2 days)

- **1.1 Storyboard floor.** Cut the storyboard text to the step in progress, so it loads like the
  craft kits (~2–5k tokens), then return the fold point to 32,012. Measure on 4 stories, both
  students. Closes C1.
- **1.2 Failure forms.** Count provider errors as their own form with their own label. Closes C2.
- **1.3 Honest stops.** Every converse stop ends in a stop with a next action. Closes C3.
- **1.4 Guard control set and removal pass.** Build a set of correct beats (the gold beats are
  already there); run every guard on it; a guard that refuses correct work is fixed or removed;
  a guard that never fires on 323 gold runs nor on recorded failures is a removal candidate.
  Log removals in RESULTS. Closes B3 (guards) and C4.

- **1.5 Gate 3 review page (ours, Rémy 2026-11-20).** The journalist approves on a loopback page
  that shows the renders, with a digest of what is approved and a one-time nonce; the harness
  ignores an approval no nonce backs (REMI §1). Replaces the regex at `src/driver.ts:568`. Closes C5.

### Phase 2: measure what tuning is for

- **2.1 Teacher stage, local first (Rémy, 2026-11-20).** The teacher runs on the Mac:
  `mlx-community/gemma-4-26B-A4B-it-OptiQ-4bit` on Osaurus, same route as the students, 45 min cap
  (the 2026-11-07 local run used llama.cpp Q4_0 and a 15 min cap: 2/5 stories, `RESULTS.md:506`).
  - Calibration: run it on the stories where both students fail. It earns the teacher role only if it
    passes most of them; otherwise it is not stronger than the students and its rows teach nothing new.
  - Fallback if it doesn't: OpenRouter for those stories only, inside the $75 (about $0.15 per gold
    run, Tom), with the existing guard (`eval/teacher.ts`).
  - Cost of local: Mac time, one run at a time, ~10–45 min per run.
  Closes B1 and the source part of A2.
- **2.2 Re-triage `TUNE.md`** after phase 1, with counts on both students. Each remaining entry
  states what a tuned model must do differently, and on which sealed stories. Closes A4.

### Phase 3: the narrow tune first (free, on the Mac)

- **3.1 Need-pick labels.** Story takeaway → need inside the family. Two labellers (the teacher
  and a second model), agreement = label, disagreement reviewed by Rémy; hard negatives from the
  attractor intents (composition, before/after, rank); held out by dataset. Target a few hundred
  rows (D1 used hundreds of leads). Tom's D1 data is not available to us: the labels are built here.
- **3.2 Train it locally** with OptiQ LoRA (text only, which fits this decision), on the student
  first; a separate 2B model only if the student adapter doesn't move it, because the 2B costs
  memory (REMI §9: about 10.7 GiB for helper plus D1).
- **3.3 Score on the sealed holdout** against today's 70–77 %. Keep only if it beats it.

### Phase 4: the procedure tune, only if 2.2 justifies it (RunPod, Rémy's go)

- Rows: teacher gold + correction continuations for the `TUNE.md` entries, masked as in 0.2.
  Judgment errors with clean pairs (refused → accepted on the same state) can go to DPO, per
  Tom's verbal note.
- Gemma in bf16 (A5). Adapter-active check comparing base and adapter outputs on fixed prompts
  (A6). OptiQ export (0.1), rescore on the Mac on the sealed set (A7).

### Phase 5: Windows (required at the end, Rémy 2026-11-20)

Osaurus and MLX are Mac-only, so Windows needs its own runtime and model format.
- **5.1 Runtime.** Pick and measure a Windows server that speaks `/v1` (llama.cpp `llama-server` is
  already wired as a route: `serve/llama-server.sh`), on a real Windows machine.
- **5.2 Model format.** Every model we ship gets an MLX build (Mac) and a GGUF build (Windows), and
  each build passes the same gate: exact copy, tool call, one image, rescore on the sealed set.
- **5.3 Harness portability.** Remove Unix-only calls (`pgrep` at `src/tools/run.ts:38`), check
  paths, Chromium/Remotion and `@resvg/resvg-js` on Windows.

### Phase 6: hand-off to Tom (REMI §9)

- Thin real launch from Osaurus, native deps under signed Bun, memory by phase, the hand-off
  package (full SHA, keys, model repo and hashes, one reproducing command).

## 5. Decisions

Settled by Rémy, 2026-11-20:
1. Teacher local first, on the Mac (2.1); OpenRouter only as fallback.
2. RunPod whole-agent SFT frozen until phase 4. The re-render harvest in progress is kept as data,
   not trained.
3. Gate 3 review page: ours to build (1.5).
4. Mac and Windows both required at the end (phase 5).
5. Tom's D1 data won't be available: the need-pick labels are built by us (3.1).
