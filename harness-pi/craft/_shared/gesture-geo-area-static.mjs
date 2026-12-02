// The static scheduler for the AREA maps (choropleth, tile cartogram, hex cartogram, dot density): every gesture's
// state composed onto ONE plate. The gestures are validated by the core with the geo family's hooks, folded into geo
// states in story order (gesture-family-geo.mjs `apply`), held to the family's locks, and returned as the plate's
// DECLARATION — who carries the accent, who is ringed, named, kept or stepped back, which class floor is outlined,
// and every note with the places it is written on. The per-type executor (a baked plan, an SVG grid) realises it.
// A temporal gesture (reveal, pull-back) draws its end state; a still has no zoom (the registry refuses it).
// Browser-safe: no Node module.
import { applyFix, figuresIn, GestureRefusal, implicitAccent, isStrict, ranksAgainstAll, rowsNamedIn, validateGestures } from "./gesture-core.mjs";

/**
 * Validates a list for a geo beat, applying each refusal's fix when `repair` is on (SPLASH_GESTURE_REPAIR=1), and
 * returns the accepted list with every repair named. `stage(valid)` may throw a GestureRefusal of its own (a
 * format's conflict); it is repaired the same way.
 */
export function stageGeo({ gestures, geo, format, claim, repair = false, steps = 12, stage = (v) => v }) {
  claim = withEntity(claim, geo);
  let list = structuredClone(gestures ?? []);
  const repairs = [];
  for (let step = 0; ; step++) {
    try {
      const checked = validateGestures({ gestures: list, rows: geo.marks, family: "geo", format, claim, hooks: geo.hooks });
      const valid = checked.gestures;
      const entities = checked.entities;
      if (format === "static") rankedFilter(valid, claim);
      else lateReveal(valid);
      return { gestures: list, valid, entities, staged: stage(valid), repairs };
    } catch (error) {
      // A safe fix (the staging's own, nothing lost) is applied outside repair mode too, as validateGestures does.
      if (!(error instanceof GestureRefusal) || !(repair || (error.safe && !isStrict())) || step >= steps) throw error;
      if (!repair) console.log(`NOTE — ${error.message} — the harness applied it`);
      repairs.push(`${error.message} → ${JSON.stringify(error.fix)}`);
      list = applyFix(list, error.fix);
    }
  }
}

/**
 * A still is its own conclusion. Under a takeaway that ranks its place first or last among all the others ("the lowest
 * fertility rate in Europe"), the others' classes are the evidence: a filter steps them back to one tone and the reader
 * can no longer check the ranking (sealed2-fr-europe-lowest run 14, Qwen3.5-9B, 2026-11-25).
 */
function rankedFilter(valid, claim) {
  if (!ranksAgainstAll(claim?.takeaway)) return;
  const i = valid.findIndex((g) => g.do === "filter");
  if (i < 0) return;
  throw new GestureRefusal(
    `gestures[${i}]`,
    `filter on ${valid[i].marks.join(", ")} steps back every other place, but the takeaway ranks them against all the others: a reader must see the others' classes to check it. Drop the filter; highlight and name keep the subject apart`,
    { remove: i },
  );
}

/**
 * A reveal brings the classes in, and until it plays the map stands without them. In a sequence, a reveal after a
 * gesture that reads a place's class (its value named, ringed, compared, a floor outlined) leaves those cards on a
 * colourless map: sealed5-cc-oceanie (Qwen3.5-9B, 2026-11-30) revealed last, and Australia's 100 % was a blank cell
 * under the accent ring for five cards. The reveal moves in before the first such gesture; nothing else changes.
 */
const READS_CLASS = new Set(["highlight", "name", "annotate", "compare", "reference"]);
function lateReveal(valid) {
  const r = valid.findIndex((g) => g.do === "reveal");
  const j = valid.findIndex((g) => READS_CLASS.has(g.do));
  if (r < 0 || j < 0 || j > r) return;
  throw new GestureRefusal(
    `gestures[${r}]`,
    `the reveal brings the classes in, and gestures[${j}] (${valid[j].do}) already reads a place's class on a map that has none yet: move the reveal before it`,
    [{ remove: r }, { add: { at: j, gesture: valid[r] } }],
    { safe: true },
  );
}

/**
 * The subject the journalist named in their subject answer ("la Tchéquie") wins over the first place the takeaway
 * names: "ce n'est pas l'Allemagne : la Tchéquie…" names Germany first, and the accent belongs to Czechia. With no
 * subject answer naming a place, the core's own choice (the first place the takeaway names, by whole word) stands.
 */
function withEntity(claim, geo) {
  if (claim.entity) return claim;
  // By name only, and only when it names one place: the code AND read as the word "and" in "Ukraine and Malta" and
  // gave Andorra the accent (sealed2-fr-europe-lowest, 2026-11-24). Two places named leave the takeaway's first.
  const named = rowsNamedIn(claim.subject ?? "", geo.marks);
  return named.length === 1 ? { ...claim, entity: named[0] } : claim;
}

/** The accent a list leaves (the takeaway's subject), as a key. */
export function accentKey(geo, valid) {
  // A highlight on every drawn place sets none apart: its first row is not an accent (gx-cartogram scrolly, 2026-11-23).
  const drawn = geo.marks.filter((m) => m.value !== null).length;
  const name = implicitAccent(valid) ?? valid.find((g) => g.do === "highlight" && (g.marks?.length ?? 0) < drawn)?.marks?.[0];
  if (name === undefined) return null;
  try {
    return geo.resolve(name);
  } catch {
    return null;
  }
}

/**
 * @param valid  validateGestures' gestures
 * @param geo    createGeo(...)
 * @returns      the plate: { state, accent, rings, named, kept, stepBack, floor, notes, keep } — keys throughout
 */
/** The places a takeaway names, as keys: each is a subject a reader must find on the map, gestured or not. */
export function takeawayPlaces(claim, geo) {
  return rowsNamedIn(claim?.takeaway ?? "", geo.marks).flatMap((name) => {
    try {
      return [geo.resolve(name)];
    } catch {
      return [];
    }
  });
}

export function composeGeoStatic({ valid, geo, format = String, subjects = [] }) {
  const states = [];
  let state = geo.rest();
  const accent = accentKey(geo, valid);
  if (accent) state = { ...state, accent };
  const noted = new Set();
  valid.forEach((g, i) => {
    const next = geo.apply(state, g);
    // A gesture that leaves the plate as it was changes nothing (a highlight on the already-accented place) — unless
    // it is what gave that place the accent: dropped, the accent moves to another gesture's place (run 14, 2026-11-25).
    const accentSource = g.do === "highlight" && accentKey(geo, valid.filter((_, j) => j !== i)) !== accent;
    if (geo.equal(state, next) && !["reveal", "pull-back"].includes(g.do) && !accentSource)
      throw new GestureRefusal(`gestures[${i}]`, `${g.do} on ${g.marks.join(", ") || "the map"} leaves the plate as it was: drop it`, { remove: i });
    // Every note is drawn at once on a still: one note per place.
    for (const n of next.notes.slice(state.notes.length)) {
      const keys = n.keys ?? (n.key ? [n.key] : ["__map"]);
      const own = n.kind === "filter" ? ["__filter"] : n.kind === "reference" ? ["__reference"] : n.kind === "whole" ? ["__whole"] : n.kind === "compare" ? [`__compare${i}`] : keys;
      if (own.some((k) => noted.has(k)))
        throw new GestureRefusal(`gestures[${i}].note`, `${own[0].startsWith("__") ? `another ${g.do}` : geo.nameOf(own[0])} already carries a note, and every note is drawn at once on a still plate: drop this note (the gesture stays)`, {
          set: { index: i, field: "note", value: undefined },
        });
      own.forEach((k) => noted.add(k));
    }
    state = next;
    states.push(state);
  });
  geo.invariants(states);
  // A note that only repeats the value printed for the place is not a second note.
  const notes = state.notes.filter((n) => !(n.key && String(n.text).trim() === format(geo.valueOf(n.key))));
  const all = geo.marks.map((m) => m.key);
  return {
    state,
    states,
    accent: state.accent,
    rings: state.rings.filter((k) => k !== state.accent),
    named: [...new Set([...state.named, ...(state.accent ? [state.accent] : [])])],
    kept: state.kept,
    stepBack: state.kept ? all.filter((k) => !state.kept.includes(k)) : [],
    floor: state.floor,
    floorValue: state.floor === null ? null : geo.breaks[state.floor - 1] ?? null,
    notes,
    subjects,
    // Every place a gesture acts on stays drawn and named whatever the ladder drops.
    keep: [...new Set([state.accent, ...state.rings, ...state.named, ...(state.kept ?? [])].filter(Boolean))],
  };
}

/** The sentence forms a plate's callout box prints: every note in story order, then shorter forms. */
export function calloutForms(plate) {
  const texts = plate.notes.map((n) => String(n.text).trim()).filter(Boolean);
  if (!texts.length) return [];
  const end = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);
  const forms = [texts.map(end).join(" ")];
  for (let k = texts.length - 1; k >= 1; k--) forms.push(texts.slice(0, k).map(end).join(" "));
  return [...new Set(forms)];
}
