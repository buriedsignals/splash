# Contour / isoline (gestures, web) — what you write

> **Staging and check.** Declare `gestures` with the `record_gestures` tool, not in beat.mjs: name marks only from the names it offers (a set of rows is one gesture: `mark: [its rows]`); recording renders the beat and returns the result. Do not write `check()`: the kit computes it from the recorded claim and data.json.

The field, the isolines, their labels, the summit mark, the basemap plate, the type, the colours and
the layout are already done: they come from the worked example `proof/static-contour-europe-distance`
and the story's PALETTE.md and DIRECTION.md. You write ONE file, `beat.mjs`, in the beat folder. It
reads `data.json` beside it and exports what THIS story's plate says. `render-beat.mjs` (already in
the folder) bakes the plate and draws it.

`beat.example.mjs` (in the folder) is the worked example's `beat.mjs`, written for this gesture kit. Read it first, then write
this story's from scratch with `write_file`.

## What this kit can draw — and what it cannot

It draws ONE field: **distance to the sea, over the study countries, anywhere in the world**: the frame follows
them, wide enough that no coast beyond its edge could be nearer (a study the worked example's Europe frame,
25°W–45°E, 34°N–72°N, already measures keeps it).
The field is computed from the coastline in `shapes.geojson`, which is complete by construction; the
story chooses the STUDY AREA — which countries, or which of one country's provinces, states or regions, the field is measured over — by ISO-3 code (`FRA`) or ISO 3166-2 code (`CA-ON`) from
`data.json`.

It cannot draw elevation, temperature, rainfall, travel time, or a distance to the nearest record
(station, hospital, school): no such field arrives in a story folder, and a field built from records
lies wherever a record is missing (the type sheet's `no-build-field-records`). If the takeaway is
about such a field, this is not the kit for it: say so instead of writing a beat.

## The field

```js
import { measureSeaDistance } from "./field.mjs";
const field = measureSeaDistance(import.meta.dirname, { study }); // study = ISO-3 or ISO 3166-2 codes from data.json
```

`field` gives every number a sentence may state: `field.median` (km; half the study land is nearer the
sea), `field.deepest` (km; the farthest point), `field.deepestIso` (the code of the place it is in),
`field.within(km)` (percent of the study land within `km`), `field.quantile(p)`, `field.levels` (the
lines drawn, km), `field.cellKm` (grid, 6), `field.study` (codes measured), `field.offFrame` (study
countries with islands outside the frame — Svalbard, Azores, Canaries — not measured).

It refuses, by name: a code the shapes do not carry (the join fails loud — use ISO-3 or ISO 3166-2, `FRA` or `CA-ON`, not `FR`
or `France`), a code twice, a country the frame CUTS (Russia: leave it out of `study` and say so in
`limitNote`), a country wholly outside the frame, and a study area too shallow for two isolines.

## The fields of the default export

| Field | What it is |
|---|---|
| `gestures` | The staging, in story order: the list described under "The gestures" below. |
| `eyebrow` | The rubric above the title, two to four words, in the story's language. |
| `field` | `measureSeaDistance(import.meta.dirname, { study })`, as above. |
| `unit` | The caption over the map: what the lines measure ("distance to the sea, in kilometres"). |
| `limitNote` | One short sentence under the caption: what is not measured (a country left out, islands off the frame). |
| `levelLabel(level)` | The label printed ON each line, with its unit, in the story's language: `(l) => \`${l} km\``. |
| `summitLabel` | The label on the farthest point: `field.deepest` rounded, with its unit — computed, never typed. |
| `title` | The headline in two or three forms, longest first: the FIRST form is the journalist's takeaway from STORYBOARD.md, copied word for word as a literal string (the render checks it); shorter forms may follow. |
| `limits` | The standfirst, in forms, longest first: what a line joins, the grid, the study area, the limits the journalist named. |
| `reading` | One or two "how to read" sentences, longest first (dropped first when space runs out). |
| `source` | The credit line, exactly as the storyboard records it (the basemap is MapTiler). |
| `alt` | The alt text describing the field (a string, or a function of `field`). |
| `evidenceLevels` | 3. |

## The gestures

You stage the map with `gestures`: an ordered list, in the order the story tells it. The kit checks every mark,
every number in every note (computed from data.json), and that each gesture serves the confirmed takeaway; a gesture
it cannot draw truthfully is refused with the field to change and a value that works.

{{GESTURES}}

Of these, this map draws `highlight`, `name`, `annotate`, `reference`, `reveal`, `pull-back`, and `zoom`.

A **mark** is one isoline, named by its label (`levelLabel(level)`, e.g. `"200 km"`), or the summit, named by
`summitLabel` (e.g. `"682 km"`).

```js
gestures: [
  { do: "reference", value: 132, note: "En deçà de 132 km : la moitié des terres" }, // one more true isoline
  { do: "name", mark: "682 km" },                                                    // the summit, named
]
```

| key | meaning |
|---|---|
| `do` | one gesture from the list above |
| `mark` / `marks` | the mark(s) it acts on, as named above |
| `value` | a reference line's level (contour) |
| `note` | the words drawn with the gesture, in the story's language; every number in it is checked |

- `reference` draws one more TRUE isoline of the same field at `value` (km), in the accent, unnumbered; its note is
  written under the caption and may state the value and the share of land within it (`field.within(value)`).
  A value outside the field (0 to `field.deepest`) is refused (the fix offers the median).
- `highlight` puts one numbered isoline in the accent.
- A `name` on the summit replaces its label with the note (or keeps `summitLabel`).

## On the web page

The page lands on the RESTING map: every gesture that rests (`highlight`, `name`, `annotate`, `reference`, `reveal`,
`pull-back`) is drawn on it at once. Every other gesture — `filter`, `compare`, `zoom` — becomes ONE reader control
(two pills: the map as it lands, and the map with that gesture applied); a page needs at least one. Every mark answers
a pointer, a tap or a key with its name and value.

| Field | What it is |
|---|---|
| `restLabel` | The words of the pill that shows the map as it lands, e.g. "Toutes les centrales". |

- A control's `note` is the sentence the reader gets when they choose it: it must say something the page does not
  already print (a zoom's note says what the close-up shows, e.g. `"×3 : le point le plus continental"`, not only
  the factor). A zoom's factor is computed from the two cameras and checked; the refusal gives the right one.
- The basemap is the static kit's baked plate (no live map): the marks are drawn over it, and a zoom enlarges it.

## Reading the data

`data.json` is `{ columns: [{ name, type }], rows: [[…]] }`; rows are arrays. Find the ISO-3 column by
name and take its cells as `study`. If the data has country NAMES only, map them to ISO-3 codes
explicitly; a name that maps to nothing must throw, never be skipped.

## Rules

- In `check()`, compare a computed value with the takeaway's figure at the takeaway's precision (`Math.round(field.median) === 132`), never with strict equality on the raw value.
- The title's figures must be the field's own (its median, its farthest point, a drawn level or a quantile): the render refuses a headline whose numbers the field does not hold.

- Every number in a sentence is computed from `field`, never typed — except the title's first form, which is the journalist's own sentence, copied as written.
- The title says the confirmed takeaway; do not invent a different claim.
- Write in the storyboard's `language`. Never put a data column's name in a sentence. Write thousands with an ordinary space, not `toLocaleString(LOCALE)` (its narrow space is in no face).
- After `write_file`, call `render_beat` with format `web`, then `look` at the PNG. The first render bakes the basemap (MapTiler, a few seconds). If the render refuses, read its message and fix `beat.mjs`. If the picture is wrong, fix `beat.mjs` with a small `edit_file`, render and look again.
