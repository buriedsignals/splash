# Flow map (origin-destination) (gestures, web) — what you write

> **Staging and check.** Declare `gestures` with the `record_gestures` tool, not in beat.mjs: name marks only from the names it offers (a set of rows is one gesture: `mark: [its rows]`); recording renders the beat and returns the result. Do not write `check()`: the kit computes it from the recorded claim and data.json.

The basemap plate, the camera fitted to the largest flows, the node, the bands (width = the
quantity, on one scale drawn in the key), the dots for the bands too thin to draw, the names at
each band's end, the type, the colours and the layout are already done: they come from the worked
example `proof/static-flow-map-ukraine-protection` and the story's PALETTE.md and DIRECTION.md. You
write ONE file, `beat.mjs`, in the beat folder. `render-beat.mjs` (already in the folder) reads
`data.json` itself, by the column names you give, and draws it.

`beat.example.mjs` (in the folder) is the worked example's `beat.mjs`, written for this gesture kit. Read it first, then
write this story's from scratch with `write_file`.

This kit draws ONE origin and MANY destinations — a fan, not an itinerary. It is not a route map:
a single path whose order of crossings is the claim has no kit.

## What data.json must hold

One row per destination: a column with its code — an ISO 3166 alpha-3 country code (`DEU`, `POL`, `FRA`…) or an ISO 3166-2 subdivision code (`CA-ON`, `US-NV`, `BR-SP`…)
and a column with the quantity (a positive number). The origin is not a row. Several rows per
destination (months, categories) must be narrowed to one with `where`.

**Geographic scope:** the world — every country (Natural Earth admin-0, ISO alpha-3) and every country's provinces,
states or regions (Natural Earth admin-1, ISO 3166-2): codes that name a country's subdivisions draw that country as them. Kosovo and Northern Cyprus carry no code there and cannot be joined. The camera follows the
origin and its destinations; when they all fit in the worked example's Europe camera (25°W–48°E,
34°N–68°N), it is that one. A code the
geometry does not hold is refused by name; a destination outside the camera is counted under the
key, not drawn.

## The fields of the default export

| Field | What it is |
|---|---|
| `gestures` | The staging, in story order: the list described under "The gestures" below. |
| `eyebrow` | The rubric above the title, two to four words, in the story's language. |
| `key` | The NAME of the data.json column holding each destination's ISO3 code. |
| `value` | The NAME of the column holding the quantity a band's WIDTH draws. |
| `where` | Optional: `{ column: value }` — keep only the rows matching every pair. `{}` keeps all. |
| `bounds` | Optional: `[[west, south], [east, north]]` in degrees. Leave it out to frame the origin and its destinations. |
| `origin` | The ISO3 code every band leaves from (not a row of data.json). |
| `originLabel` | The origin's name, printed inside the node. |
| `subject` | Optional: the ISO3 code of the destination the takeaway is about, when no gesture puts a band in the accent. |
| `names` | `{ CODE: "Name" }` for EVERY destination, in the story's language. |
| `unit` | The unit printed in the key ("people", "tonnes"). |
| `format(v)` | How a quantity is printed (key, key note), in the story's language. |
| `bandLabel(name, v)` | Optional: the label at a band's end. Default `Name 959k`. |
| `dottedNote(count, share, long)` | The line under the key for the `count` destinations not drawn (too thin, or outside the frame), holding `share` % of the total; `long` is true at landscape, where a second sentence fits. |
| `keyNote(drawn, share, total)` | The key's count line: how many bands are drawn and the share (%) of the total they carry. |
| `title` | The headline in forms, longest first: the FIRST form is the journalist's takeaway from STORYBOARD.md, copied word for word as a literal string (the render checks it); shorter forms may follow. |
| `limits` | The standfirst, in forms, longest first: what a band is, scope, the limits the journalist named. |
| `reading` | The reading line, in forms, longest first. It must say the line is not an itinerary. |
| `source` | The credit line, exactly as the storyboard records it. |
| `alt` | The alt text describing the fan. |

## The gestures

You stage the map with `gestures`: an ordered list, in the order the story tells it. The kit checks every mark,
every number in every note (computed from data.json), and that each gesture serves the confirmed takeaway; a gesture
it cannot draw truthfully is refused with the field to change and a value that works.

{{GESTURES}}

Of these, this map draws `highlight`, `name`, `annotate`, `compare`, `filter`, `reveal`, `pull-back` (a fan never moves its camera: no `zoom`).

A **mark** is one band, named by its destination's name as `names` prints it (`"Allemagne"`) or by its ISO3
code (`"DEU"`). The band in the accent is the claim's subject (a highlight, else the first band a gesture acts on);
it need not be the widest.

```js
gestures: [
  { do: "highlight", mark: "Allemagne" },
  { do: "compare", marks: ["Allemagne", "Pologne"], note: "1,3 fois la Pologne" }, // the ratio of the two bands
  { do: "filter", marks: ["Allemagne", "Pologne"], note: "À elles deux : 2 209 710 personnes" },
]
```

| key | meaning |
|---|---|
| `do` | one gesture from the list above |
| `mark` / `marks` | the mark(s) it acts on, as named above |
| `value` | a reference line's level (contour) |
| `note` | the words drawn with the gesture, in the story's language; every number in it is checked |

- `compare` sets exactly two bands side by side, the subject first: both named, the second ringed; the note states
  their gap or ratio, computed. Three bands are refused (the fix keeps the first two).
- `filter` keeps its bands in ink, the others step back; its note may state the kept bands' sum and count. It is
  written under the key.
- A band's own note replaces its end label.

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

You do not filter rows for the bands: name the columns and the render reads them. For the numbers
in your sentences, read data.json by column name:

```js
import { readFileSync } from "node:fs";
import { join } from "node:path";
const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (name) => table.columns.findIndex((c) => c.name === name);
const [CODE, AMOUNT] = [col("country_code"), col("amount")];
const flows = table.rows.map((r) => ({ code: r[CODE], amount: readingOf(r[AMOUNT]) }));
const total = flows.reduce((s, f) => s + f.amount, 0);
```

The render refuses, by name: a column that is not in data.json, a quantity that is not a positive
number, two rows for one destination, the origin as a destination row, a destination with no name
in `names`, a code the geometry does not carry, and
an origin or subject outside the camera.

## Country names without codes

When `data.json` names countries (or one country's provinces, states or regions) instead of giving codes, resolve them with `countries.mjs` (in the
folder, from craft/_shared) rather than typing codes by hand:

```js
import { iso3Of } from "./countries.mjs";
const codes = iso3Of(table.rows.map((r) => r[NAME]), import.meta.dirname, { /* "Belgiumm": "Belgium" */ });
```

It knows the map's own country names and usual aliases (Holland, Macedonia, Czech Republic, UK…) and refuses,
all at once, every name it cannot place, with the closest name. A misspelling is fixed in `rename` only as a
visible decision — say so in the standfirst.

## Rules

- The bands are drawn over the sea as much as over the land, so the story's accent must stand 40°
  of hue away from the water's blue. If the render refuses on that, it is PALETTE.md, not beat.mjs:
  say so instead of changing beat.mjs.
- In `check()`, compare a computed value with the takeaway's figure at the takeaway's precision
  (`Math.round(v) === 233`, or to one decimal), never with strict equality on the raw division.
- Every number in a sentence is computed from `data.json`, never typed — except the title's first
  form, which is the journalist's own sentence, copied as written.
- The title says the confirmed takeaway; do not invent a different claim.
- Write in the storyboard's `language`. Never put a data column's name in a sentence.
- After `write_file`, call `render_beat` with format `web`, then `look` at the PNG. If the render
  refuses, read its message and fix `beat.mjs`. If the picture is wrong, fix `beat.mjs` with a small
  `edit_file`, render and look again.
