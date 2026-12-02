// The scrolly scheduler for the AREA maps (GRAMMAR.md §5): one card per gesture, the map interpolating between their
// states as the reader scrolls, then a closing card carrying the limits on the whole map (camera back, nothing washed,
// what was shown still ringed). States are the flat numeric records the video uses (gesture-geo-area-video.mjs
// flatGeoState), plus the camera as a view box `vx, vy, vw, vh` the page's renderer measures from the layout, so
// the scaffold's linear interpolation moves the camera too.
//
// Every card's prose is checked like a note: a number in it must be one its gesture draws (the core's figures), one
// of the takeaway's, or a fact of the gesture's own places — else the card is refused with its gesture's own note as
// the fix (or dropped). Browser-safe; the drive below is ONE self-contained function (inlined by toString()).
import { figuresIn, GestureRefusal, rowsNamedIn } from "./gesture-core.mjs";
import { accentKey } from "./gesture-geo-area-static.mjs";
import { flatGeoState } from "./gesture-geo-area-video.mjs";

export const GEO_APPLY = "applyGeoAreaState";

const formsOf = (card) => [card ?? []].flat().map(String).filter((t) => t.trim());

/**
 * @param valid  validateGestures' gestures (format "scrolly")
 * @param geo    createGeo(...)
 * @param claim  the claim the core checked against (takeaway, facts)
 * @param viewOf (state) → { vx, vy, vw, vh }: the camera box for a state (its close-up, else the whole map)
 * @returns      { cards: [{ id, gesture, prose, state }], states }
 */
/**
 * The fix for a card whose map does not change: its words join the card before, then its gesture goes. Dropping it alone
 * lost the takeaway's second figure with its card (gx-cartogram scrolly, Qwen3.5-9B, 2026-11-23).
 */
function foldInto(valid, at) {
  const words = formsOf(valid[at].card);
  if (at < 1 || !words.length) return { remove: at };
  const before = formsOf(valid[at - 1].card).length ? formsOf(valid[at - 1].card) : valid[at - 1].note ? [String(valid[at - 1].note)] : [];
  if (!before.length) return { remove: at };
  // Sentences the card before already says are not said twice (gx-cartogram scrolly, Gemma 12B, 2026-11-23).
  const join = (a, b) => {
    const said = new Set(a.split(/(?<=[.!?…])\s+/).map((t) => t.trim()));
    const fresh = b.split(/(?<=[.!?…])\s+/).filter((t) => !said.has(t.trim())).join(" ").trim();
    return fresh ? `${a} ${fresh}` : a;
  };
  const card = [...new Set([join(before[0], words[0]), join(before.at(-1), words.at(-1))])];
  if (card.length === before.length && card.every((t, k) => t === before[k])) return { remove: at };
  return [{ set: { index: at - 1, field: "card", value: card } }, { remove: at }];
}

/** A card whose map does not change, and whose words the card before already says: dropping it loses nothing. */
const sameMap = (valid, at) => {
  const fix = foldInto(valid, at);
  const lossless = !Array.isArray(fix) && formsOf(valid[at].card).length > 0 && at > 0;
  return new GestureRefusal(`gestures[${at}]`, `${valid[at].do} leaves the map as the card before left it: drop it, or fold its words into that card`, fix, { safe: lossless });
};

export function scheduleGeoScrolly({ valid, geo, claim = {}, viewOf = () => ({ vx: 0, vy: 0, vw: 1, vh: 1 }) }) {
  const accent = accentKey(geo, valid);
  // A reveal brings the classes in, lowest first: before it the map stands without them.
  let s = { ...geo.rest(), accent, ...(valid.some((g) => g.do === "reveal") ? { classesShown: 0 } : {}) };
  const cards = [];
  const takeaway = figuresIn(claim.takeaway).map((n) => n.value);
  valid.forEach((g, i) => {
    const before = s;
    s = geo.apply(s, g);
    // A card whose map is the card before's gives the reader nothing to see change (the scaffold refuses it too).
    if (i > 0 && geo.equal(before, s))
      throw sameMap(valid, i);
    const prose = formsOf(g.card).length ? formsOf(g.card) : g.note ? [String(g.note)] : [];
    if (!prose.length)
      throw new GestureRefusal(`gestures[${i}].card`, `every scrolly gesture carries the words of its card: give card (forms, longest first)`, {
        set: { index: i, field: "card", value: [g.note ?? geo.nameOf(g.marks?.[0] ?? geo.marks[0].key)] },
      });
    // The same words as an earlier card: the reader scrolls on and reads the paragraph again (gx-cartogram, 2026-11-23).
    const said = cards.find((c) => c.prose[0].trim() === prose[0].trim());
    if (said)
      throw new GestureRefusal(`gestures[${i}].card`, `repeats the card of gestures[${said.gesture}]: say what this ${g.do} shows that the earlier card did not`, {
        set: { index: i, field: "card", value: [g.note && String(g.note).trim() !== prose[0].trim() ? String(g.note) : geo.nameOf(g.marks?.[0] ?? g.mark ?? geo.marks[0].key)] },
      });
    const known = [...(g.figures ?? []), ...takeaway, ...(g.marks ?? []).flatMap((m) => claim.facts?.[m] ?? []), ...figuresIn(g.note).map((n) => n.value)];
    for (const form of prose)
      for (const n of figuresIn(form)) {
        const ok = known.some((f) => [0, -3, -6, 3, 6, -2, 2].some((k) => Math.abs(n.value - f * 10 ** k) <= 0.5 * 10 ** -n.decimals + 1e-9));
        if (!ok) {
          // With no note to fall back on, the value that works is the card without the sentences stating it.
          const kept = prose.map((f) => f.split(/(?<=[.!?…])\s+/).filter((s) => !s.includes(n.raw)).join(" ").trim()).filter(Boolean);
          const value = g.note ? [String(g.note)] : kept.length ? kept : [geo.nameOf(g.marks?.[0] ?? geo.marks[0].key)];
          throw new GestureRefusal(`gestures[${i}].card`, `the card states ${n.raw}, which this ${g.do} does not draw: ${g.note ? "write the card from its own note" : "drop the sentence that states it"}`, {
            set: { index: i, field: "card", value },
          });
        }
      }
    cards.push({ id: `g${i}-${g.do}`, gesture: i, prose, state: s });
  });
  const closing = { ...s, camera: "whole", focus: null, factor: null, kept: null };
  // The closing card pulls back to the whole map; when the last card already stands there, the limits are folded
  // into that last card instead of a card that would change nothing.
  if (geo.equal(closing, s)) cards[cards.length - 1].limits = true;
  else cards.push({ id: "limits", gesture: null, prose: null, state: closing });
  // The scaffold needs the map to evolve through at least three cards (two leave the scroll still at both ends).
  if (cards.length < 3) {
    // The place the subject names first: a highlight on every place made the first row the accent (gx-cartogram).
    const subject = rowsNamedIn(claim.subject ?? "", geo.marks)[0] ?? (accent ? geo.nameOf(accent) : geo.marks[0].name);
    throw new GestureRefusal("gestures", `this staging gives ${cards.length} cards and a scrolly needs at least 3: add a gesture the map shows changing, e.g. a filter on the places the claim is about`, {
      add: { at: valid.length, gesture: { do: "filter", marks: [subject], card: [subject] } },
    });
  }
  const states = cards.map((c) => ({ ...flatGeoState(geo, c.state), ...viewOf(c.state) }));
  // The scaffold compares what the scroll moves, the flat states, not the family's state: a highlight after a filter on
  // the same fuel changed the state (a note, a ring under the accent) but not the picture, and the scaffold's refusal
  // carried no value that works (gx-dot-density scrolly, Qwen3.5-9B, mvq83). Refuse it here, with the gesture to drop.
  const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);
  for (let k = 1; k < states.length; k++) {
    if (!same(states[k], states[k - 1])) continue;
    const at = cards[k].gesture;
    if (at === null) {
      cards.pop();
      states.pop();
      cards[cards.length - 1].limits = true;
      break;
    }
    throw sameMap(valid, at);
  }
  return { cards, states };
}

/**
 * Paints one interpolated state onto the map SVG: SELF-CONTAINED (inlined alone). Cells and dots carry
 * data-geo-key / data-geo-dot with their class fill and washed fill in data-fill / data-back; rings, names and floor
 * outlines carry data-geo-ring / data-geo-name / data-geo-floor (+ data-kind="accent|ink" on rings); the camera is the
 * SVG's viewBox.
 */
export function applyGeoAreaState(root, state, context) {
  const svg = root.querySelector("svg[data-geo-map]");
  if (!svg) return;
  const mixHex = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  };
  const num = (k) => (typeof state[k] === "number" ? state[k] : 0);
  if (context.resized || !root.__geo) {
    root.__geo = {
      cells: [...svg.querySelectorAll("[data-geo-key]")],
      dots: [...svg.querySelectorAll("[data-geo-dot]")],
      rings: [...svg.querySelectorAll("[data-geo-ring]")],
      names: [...svg.querySelectorAll("[data-geo-name]")],
      smalls: [...svg.querySelectorAll("[data-geo-small]")],
      floors: [...svg.querySelectorAll("[data-geo-floor]")],
    };
  }
  const g = root.__geo;
  const classes = num("classes");
  for (const el of g.cells) {
    const key = el.getAttribute("data-geo-key");
    const k = Number(el.getAttribute("data-geo-class"));
    const path = el.querySelector("path") || el;
    const fill = el.getAttribute("data-fill");
    const back = el.getAttribute("data-back");
    const land = el.getAttribute("data-land");
    if (!fill) continue;
    let colour = mixHex(fill, back, Math.max(0, Math.min(1, num(`b:${key}`))));
    // Classes arrive lowest first: class k is in at classes ≥ k + 1.
    if (Number.isFinite(k) && land) colour = mixHex(land, colour, Math.max(0, Math.min(1, classes - k)));
    path.setAttribute("fill", colour);
    // A code printed in its cell takes the ink that reads on the fill it now shows.
    const code = el.querySelector("text[data-ink-back]");
    if (code) code.setAttribute("fill", num(`b:${key}`) > 0.5 ? code.getAttribute("data-ink-back") : code.getAttribute("data-ink-fill"));
  }
  for (const el of g.dots) {
    const key = el.getAttribute("data-geo-dot");
    el.setAttribute("opacity", String(1 - 0.7 * Math.max(0, Math.min(1, num(`b:${key}`)))));
  }
  for (const el of g.rings) {
    const key = el.getAttribute("data-geo-ring");
    const kind = el.getAttribute("data-kind") === "accent" ? "a" : "r";
    el.setAttribute("opacity", String(Math.max(0, Math.min(1, num(`${kind}:${key}`)))));
  }
  for (const el of g.names) el.setAttribute("opacity", String(Math.max(0, Math.min(1, num(`n:${el.getAttribute("data-geo-name")}`)))));
  for (const el of g.smalls) el.setAttribute("opacity", String(Math.max(0, Math.min(1, num(`n:${el.getAttribute("data-geo-small")}`)))));
  for (const el of g.floors) el.setAttribute("opacity", String(Math.max(0, Math.min(1, num(`f:${el.getAttribute("data-geo-floor")}`)))));
  // The camera at the stage's own ratio: the state's view grown on its short side, centred, so a 3:2 frame never
  // letterboxes in a wide window or on a phone (plan U15). The land is drawn a whole frame beyond each edge.
  let cam = null;
  if (typeof state.vw === "number" && state.vw > 0) {
    const rect = typeof svg.getBoundingClientRect === "function" ? svg.getBoundingClientRect() : null;
    const ratio = rect && rect.width > 0 && rect.height > 0 ? rect.width / rect.height : state.vw / state.vh;
    // On a stage taller than the frame (a phone) the whole map is framed on its subject, not on the 3:2 frame: a tall
    // continent grown north-south still filled under half the phone's width (LatAm probe, plan U15). A close-up keeps
    // its own view.
    const subject = (svg.getAttribute("data-subject") || "").split(" ").map(Number);
    const whole = state.vw >= Number(svg.getAttribute("data-frame-w") || state.vw) - 0.5;
    let base = state;
    if (ratio < state.vw / state.vh && whole && subject.length === 4 && subject.every(Number.isFinite) && subject[2] > 0) {
      const pad = 0.03 * Math.max(subject[2], subject[3]);
      base = { vx: subject[0] - pad, vy: subject[1] - pad, vw: subject[2] + 2 * pad, vh: subject[3] + 2 * pad };
    }
    const vw = Math.max(base.vw, base.vh * ratio);
    const vh = Math.max(base.vh, base.vw / ratio);
    cam = { vx: base.vx - (vw - base.vw) / 2, vy: base.vy - (vh - base.vh) / 2, vw, vh };
  }
  if (cam) {
    svg.setAttribute("viewBox", `${cam.vx} ${cam.vy} ${cam.vw} ${cam.vh}`);
    // Words and rings keep their size on screen while the camera closes in: they are scaled by the view's width.
    const s = state.vw / Number(svg.getAttribute("data-frame-w") || state.vw);
    for (const el of g.names) {
      const fs = Number(el.getAttribute("data-fs"));
      if (!fs) continue;
      el.setAttribute("font-size", String(fs * s));
      el.setAttribute("y", String(Number(el.getAttribute("data-sy")) + Number(el.getAttribute("data-reach")) + Number(el.getAttribute("data-dy")) * s));
      el.setAttribute("stroke-width", String(3 * s));
    }
    for (const el of svg.querySelectorAll("[data-r0]")) el.setAttribute("r", String(Number(el.getAttribute("data-r0")) * s));
  }
  // Plan U8 (sealed5 br-states, 2026-11-29): every name sat below its ring, so Piauí's and Alagoas's were printed on
  // each other. Each name shown takes the first seat — below, above, right, left — clear of its ring, of the names
  // already seated and of the view; else that seat nudged within two font sizes; else it is hidden for this state.
  const scale = typeof state.vw === "number" && state.vw > 0 ? state.vw / Number(svg.getAttribute("data-frame-w") || state.vw) : 1;
  const view = cam ? { x0: cam.vx, y0: cam.vy, x1: cam.vx + cam.vw, y1: cam.vy + cam.vh } : null;
  const hit = (a, b) => !(a.x1 <= b.x0 || a.x0 >= b.x1 || a.y1 <= b.y0 || a.y0 >= b.y1);
  const taken = [];
  for (const el of g.names) {
    if (!el.hasAttribute("data-sx") || Number(el.getAttribute("opacity")) <= 0.01) continue;
    const sx = Number(el.getAttribute("data-sx"));
    const sy = Number(el.getAttribute("data-sy"));
    const reach = Number(el.getAttribute("data-reach") || 0);
    const dy = Number(el.getAttribute("data-dy")) * scale;
    const fs = Number(el.getAttribute("data-fs")) * scale;
    const ringR = reach + Math.max(0, Number(el.getAttribute("data-dy")) - 14) * scale;
    // data-reach is the shape's reach below its seat; data-reach-sides its left, right and upward reach (extentOf).
    const [left, right, upward] = (el.getAttribute("data-reach-sides") ?? "").split(" ").map(Number);
    const ext = Number.isFinite(upward) ? { l: left, r: right, u: upward } : { l: reach, r: reach, u: reach };
    const pad = ringR - reach;
    el.setAttribute("text-anchor", "middle");
    el.setAttribute("x", String(sx));
    el.setAttribute("y", String(sy + reach + dy));
    const { width: w, height: h } = el.getBBox();
    const seats = [
      [sx, sy + reach + dy, "middle"],
      [sx, sy - ext.u - dy, "middle"],
      [sx + ext.r + pad + 6 * scale, sy, "start"],
      [sx - ext.l - pad - 6 * scale, sy, "end"],
    ];
    const boxAt = (x, y, anchor) => {
      const x0 = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
      return { x0, x1: x0 + w, y0: y - h / 2, y1: y + h / 2 };
    };
    const ring = { x0: sx - ext.l - pad, x1: sx + ext.r + pad, y0: sy - ext.u - pad, y1: sy + ringR };
    const free = (b) => (!view || (b.x0 >= view.x0 && b.x1 <= view.x1 && b.y0 >= view.y0 && b.y1 <= view.y1)) && !hit(b, ring) && taken.every((t) => !hit(b, t));
    let chosen = seats.find(([x, y, a]) => free(boxAt(x, y, a)));
    if (!chosen) {
      const shifts = [];
      for (let dx = -2 * fs; dx <= 2 * fs; dx += 2 * scale)
        for (let dy2 = -2 * fs; dy2 <= 2 * fs; dy2 += 2 * scale) if (Math.hypot(dx, dy2) <= 2 * fs) shifts.push([dx, dy2]);
      shifts.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      outer: for (const [dx, dy2] of shifts)
        for (const [x, y, a] of seats)
          if (free(boxAt(x + dx, y + dy2, a))) {
            chosen = [x + dx, y + dy2, a];
            break outer;
          }
    }
    if (!chosen) {
      el.setAttribute("opacity", "0");
      el.setAttribute("data-dropped", "1");
      continue;
    }
    el.removeAttribute("data-dropped");
    const [x, y, anchor] = chosen;
    el.setAttribute("x", String(x));
    el.setAttribute("y", String(y));
    el.setAttribute("text-anchor", anchor);
    taken.push(boxAt(x, y, anchor));
  }
}

export const geoDriveSource = () => applyGeoAreaState.toString();
