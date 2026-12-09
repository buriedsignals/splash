# Proportional symbol (gestures, web) — what you write

> **Staging and check.** Declare `gestures` with the `record_gestures` tool, not in beat.mjs: name marks only from the names it offers (a set of rows is one gesture: `mark: [its rows]`); recording renders the beat and returns the result. Do not write `check()`: the kit computes it from the recorded claim and data.json.

The basemap plate, the camera, the circles (hollow, AREA proportional to the value), the key, the
threshold that keeps the field legible, the type, the colours and the layout are already done: they
come from the worked example `proof/static-proportional-symbol-europe-capacity` and the story's
PALETTE.md and DIRECTION.md. You write ONE file, `beat.mjs`, in the beat folder. `render-beat.mjs`
(already in the folder) reads `data.json` itself, by the column names you give, and draws it.

`beat.example.mjs` (in the folder) is the worked example's `beat.mjs`, written for this gesture kit. Read it first, then
write this story's from scratch with `write_file`.

## What data.json must hold

One row per place, with a longitude column and a latitude column (decimal degrees) — or a column of ISO alpha-3 country codes or ISO 3166-2 subdivision codes (`CA-ON`, `US-NV`), each circle then seated on its place's outline — and a numeric value
column (zero or more). A column that marks the subject rows (a category, a flag, a name).

## The fields of the default export

| Field | What it is |
|---|---|
| `gestures` | The staging, in story order: the list described under "The gestures" below. |
| `eyebrow` | The rubric above the title, two to four words, in the story's language. |
| `lon` | The NAME of the data.json column holding each place's longitude. |
| `lat` | The NAME of the column holding its latitude. |
| `key` | When data.json has no coordinates: the NAME of its column of ISO alpha-3 or ISO 3166-2 codes (e.g. `"code"`). Without lon, lat or key the runner takes the column whose values are codes on the map; rows whose code has no outline (aggregates, empty cells) are left out and counted. |
| `value` | The NAME of the column holding the quantity the circle's AREA draws. |
| `subject` | `{ column, equals }`: the rows the takeaway is about (`String(row[column]) === String(equals)`). They are drawn in the accent. |
| `name` | Optional: the column naming each place (used in refusals). |
| `where` | Optional: `{ column: value }` — keep only the rows matching every pair. `{}` keeps all. |
| `bounds` | Optional: `[[west, south], [east, north]]`. Leave it out: the camera is computed from the points. |
| `atSea` | Optional: `true` only when the places really are at sea (shipwrecks, offshore quakes). |
| `unit` | The unit of the value ("MW", "people"). |
| `format(v)` | How a value is printed (the key's circles, the threshold), in the story's language. |
| `dotIs` | The key's line: the unit and what one circle is ("MW · one circle = one station"). |
| `subjectNote(cut)` | The line in the accent under the key when no gesture writes a group note, e.g. `${cut.totalSubject} nuclear sites`. When the cut leaves some undrawn, `cut.drawnSubject` alone is refused: it is not the group's count. |
| `limitNote(cut)` | Forms, longest first, saying what is NOT drawn. When `cut.threshold > 0`, EVERY form must print `format(cut.threshold)` (the render checks it). |
| `title` | The headline in forms, longest first: the FIRST form is the journalist's takeaway from STORYBOARD.md, copied word for word as a literal string (the render checks it); shorter forms may follow. |
| `limits` | The standfirst, in forms, longest first: what a circle is, scope, the limits the journalist named. |
| `reading` | The reading line, in forms, longest first ("Reading: the circle's area is the value"). |
| `source` | The credit line, exactly as the storyboard records it. |
| `alt` | The alt text — a string, or `(cut) => string` to say how many circles are drawn. |

`cut` is what the render decided to draw so the busiest part of the map stays legible:
`{ threshold, drawn, total, drawnSubject, totalSubject, drawnShare, drawnValueShare }` — the
threshold (0 when every place is drawn), how many circles are drawn of how many rows, how many of
them are subject rows, and the drawn share of the rows and of the total value, in %.

## The gestures

You stage the map with `gestures`: an ordered list, in the order the story tells it. The kit checks every mark,
every number in every note (computed from data.json), and that each gesture serves the confirmed takeaway; a gesture
it cannot draw truthfully is refused with the field to change and a value that works.

{{GESTURES}}

Of these, this map draws `highlight`, `name`, `annotate`, `filter`, `reveal`, `pull-back`, and `zoom`.

A **mark** is one circle, named by its rank by value: `"site 1"` is the largest, `"site 2"` the next. A mark may
also name **every circle of a group** by its value of the `subject` column (`"Nuclear"`), or **every circle of a
place** by its value of the `name` column (`"France"`). A named circle is printed with its place and its value.

```js
gestures: [
  { do: "highlight", mark: "Nuclear", note: "72 sites nucléaires" }, // the group in the accent, its count stated
  { do: "name", mark: "site 1" },                                    // the largest circle named with its value
]
```

| key | meaning |
|---|---|
| `do` | one gesture from the list above |
| `mark` / `marks` | the mark(s) it acts on, as named above |
| `value` | a reference line's level (contour) |
| `note` | the words drawn with the gesture, in the story's language; every number in it is checked |

- `highlight` on a group puts every circle of that group in the accent; one accent carries one group (two groups
  in the accent are refused: `no-spend-accent-country`). A highlight's or filter's note may state the set's count
  and its sum; a share in % goes in `limits`, not in a note.
- `filter` keeps the set's circles in ink; every other circle steps back. A filter that keeps every circle is refused.
- A note on one circle is written beside it; a group's note is the accent line under the key.

## On the web page

The page lands on the RESTING map: every gesture that rests (`highlight`, `name`, `annotate`, `reference`, `reveal`,
`pull-back`) is drawn on it at once. Every other gesture — `filter`, `compare`, `zoom` — becomes ONE reader control
(two pills: the map as it lands, and the map with that gesture applied); a page needs at least one. Every mark answers
a pointer, a tap or a key with its name and value.

| Field | What it is |
|---|---|
| `restLabel` | The words of the pill that shows the map as it lands, e.g. "Toutes les centrales". |
| `label` (on a control gesture) | The control's legend in the story's language: a group is named by its word in the data ("Nuclear"), so its control says it in the story's, e.g. `label: "Nucléaire"`. |

- A control's `note` is the sentence the reader gets when they choose it: it must say something the page does not
  already print (a zoom's note says what the close-up shows, e.g. `"×3 : le point le plus continental"`, not only
  the factor). A zoom's factor is computed from the two cameras and checked; the refusal gives the right one.
- The basemap is the static kit's baked plate (no live map): the marks are drawn over it, and a zoom enlarges it.

## Reading the data

You do not filter rows for the circles: name the columns and the render reads them. For the
numbers in your sentences, read data.json by column name:

```js
import { readFileSync } from "node:fs";
import { join } from "node:path";
const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (name) => table.columns.findIndex((c) => c.name === name);
const [KIND, AMOUNT] = [col("kind"), col("amount")];
const rows = table.rows.map((r) => ({ kind: r[KIND], amount: readingOf(r[AMOUNT]) }));
```

The render refuses, by name: a column that is not in data.json, a value or coordinate that is not a
number, a negative value, a latitude past ±85°, a subject that matches no row, points spanning more
than 180° of longitude, and points of which most sit on water (lon and lat swapped).

## Rules

- `value` is the quantity the takeaway is about. A circle's area cannot be negative, and a rate per
  resident is not a symbol map's quantity (that is a choropleth): draw counts or amounts.
- In `check()`, compare a computed value with the takeaway's figure at the takeaway's precision
  (`Math.round(v) === 233`, or to one decimal), never with strict equality on the raw division.
- Every number in a sentence is computed from `data.json`, never typed — except the title's first
  form, which is the journalist's own sentence, copied as written.
- The title says the confirmed takeaway; do not invent a different claim.
- Write in the storyboard's `language`. Never put a data column's name in a sentence.
- After `write_file`, call `render_beat` with format `web`, then `look` at the PNG. If the render
  refuses, read its message and fix `beat.mjs`. If the picture is wrong, fix `beat.mjs` with a small
  `edit_file`, render and look again.
