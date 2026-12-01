# Bump chart (ranking over time), composed — what you write

> **Staging and check.** Declare `gestures` with the `record_gestures` tool, not in beat.mjs: name marks only from the names it offers (a set of rows is one gesture: `mark: [its rows]`); recording renders the beat and returns the result. Do not write `check()`: the kit computes it from the recorded claim and data.json.

The marks, the type, the colours and the layout are already done: each series' RANK at every time (1 at the top), computed by the kit from `points`' values among every series at that time; only the top `slots` ranks are drawn, and a series that leaves them stops where it left, every series labelled at its end, in
the story's PALETTE.md and DIRECTION.md. YOU decide the staging: an ordered list `gestures`, in the order the story
tells it. You write ONE file, `beat.mjs`, in the beat folder. It reads `data.json` beside it and exports what THIS
story's plate says. `render-beat.mjs` (already in the folder) draws it. `beat.example.mjs` is a worked example:
read it first, then write this story's from scratch with `write_file`.

## The fields of the default export

| Field | What it is |
|---|---|
| `eyebrow` | The rubric above the title, two to four words, in the story's language. |
| `points` | Every reading: `{ series, t, value }` — one per series per time, from `data.json`. `t` is a year (or an ISO date). A value that is missing (`null`) is a GAP: it is drawn as one, never refused. Give the readings of EVERY series (every country), not only the top: the kit ranks them all. |
| `slots` | How many ranks are drawn (e.g. 10). |
| `entity` | The series the takeaway is about, written exactly as `points` names it (e.g. `"India"` when the takeaway says "l’Inde"). Name your series in the takeaway's own words where you can; `entity` says which one it is when the data's names differ. |
| `unit` | What the values are, written once (e.g. "Mt of CO₂ per year"). |
| `format(v)` | How a value is printed (decimals, decimal comma or point for the language). |
| `gestures` | The staging, in story order (below). |
| `title` | The headline in forms, longest first: the FIRST form is the journalist's takeaway from STORYBOARD.md, copied word for word as a literal string; shorter forms may follow. |
| `limits` | The standfirst, in forms, longest first: unit, scope, the limits the journalist named. |
| `source` | The credit line, exactly as the storyboard records it. |
| `alt` | The alt text: what the plate shows, in one or two sentences. |

## The gestures you may use

| `do` | what the reader sees |
|---|---|
{{GESTURES}}

A mark is ONE reading, written `"<time> · <series>"` (`"2016 · Solar"`); a time alone (`"2016"`) names every
series' reading at that time; a series alone (`"Solar"`) names its whole line. On this type:

- `highlight` a series: it takes the accent; a second highlighted series is ringed, never a second hue.
- `name` / `annotate` ONE reading: ringed and labelled / a note written beside it.
- `compare`: two readings of one series: its rank level carried back from the second reading's time, the places climbed ticked in the accent; two whole series: every pass is solved and ringed.
- `filter` a series: the others step back, nothing moves.
- `reference` a value: a rule across the plot, named in its note.
- `trace` a series (or a reading: up to its time), `reveal`, `pull-back`: on this still they are drawn as they end — the whole chart.
- A mark's value here is its rank: a note states a rank ("3rd", "rank 3", "5 places") or the reading the rank is computed from; both are checked.
- `bracket` is refused: ranks do not add up.

On this still plate every gesture is drawn at once: one reading carries one note.

```js
gestures: [
  { do: "highlight", mark: "Lisboa" },
  { do: "name", mark: "2019 · Lisboa", note: "peak: 241 million" },
  { do: "compare", marks: ["2024 · Lisboa", "2015 · Lisboa"], note: "12 % above 2015" },
]
```

| key | meaning |
|---|---|
| `do` | one gesture from the table |
| `mark` | one reading, time or series, written as above |
| `marks` | several: for `compare`, the subject first, then what it is compared with (a reading, or a whole series to find crossings) |
| `of` | not used on this type |
| `value` | a reference line's level |
| `note` | the words drawn with the gesture, in the story's language |

## Reading the data

Rows are arrays; find columns by name. A long table (one row per series per time):

```js
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (name) => data.columns.findIndex((c) => c.name === name);
const [NAME, YEAR, VALUE] = [col("country"), col("year"), col("amount")];
const points = data.rows.map((r) => ({ series: r[NAME], t: readingOf(r[YEAR]), value: r[VALUE] === null ? null : readingOf(r[VALUE]) }));
```

A wide table (one column per series): `["Solar", "Wind"].flatMap((k) => data.rows.map((r) => ({ series: k, t: readingOf(r[col("year")]), value: readingOf(r[col(k)]) })))`.
Leave out aggregate rows (a "World" or region row is not a series). Large raw values may be rescaled (tonnes →
millions of tonnes) when the unit says so. Never type the readings: `beat.mjs` must read `data.json`.

## Rules

- Every gesture must serve the confirmed takeaway: it acts on the series the takeaway names (or its comparison),
  or it states one of the takeaway's figures. A gesture about anything else is refused.
- Every number in a `note` is computed from the readings (a value, a difference, a ratio, a rank), at the precision you
  choose. A number the readings do not give is refused. "twice", "highest", "third"… are checked against the readings.
- Write every `note` in the storyboard's `language`, the same language as the title.
- Two notes on one reading, a gesture that changes nothing, are refused.
- After `write_file`, call `render_beat` with format `static`, then `look` at the PNG. A refusal on `gestures[i]`
  names the key to change and a value that works. If the picture is wrong, fix `beat.mjs` with a small `edit_file`.
