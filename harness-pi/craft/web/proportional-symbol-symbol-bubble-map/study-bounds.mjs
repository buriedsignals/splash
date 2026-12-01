// The study bounds the plate is baked at and the review camera is fitted to. They follow the subject
// (Rémy, 2026-11-28: the maps follow the subject, not Europe).
import { cameraOverPoints } from "./geo-frame.mjs";
import { EUROPE_WINDOW } from "./geo-frame.mjs";

/** The camera the radii are stated at: the box the frozen photograph is taken in (live scale 1). */
export const REVIEW_BOX = { width: 1464, height: 520 };
/** The worked example's study bounds (bake.mjs's default). */
export const EXAMPLE_BOUNDS = EUROPE_WINDOW;

const RAD = Math.PI / 180;
const yOf = (lat) => (1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2;
const latOf = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;

/** What the review camera really shows of some bounds: fitted by height, it runs wider in longitude. */
export function shownOf([[w, s], [e, n]]) {
  const world = Math.min(REVIEW_BOX.width / ((e - w) / 360), REVIEW_BOX.height / (yOf(s) - yOf(n)));
  const lon = (REVIEW_BOX.width / world) * 360;
  return [[(w + e) / 2 - lon / 2, s], [(w + e) / 2 + lon / 2, n]];
}

/** True when the review camera fitted to these bounds is bound by its height (what the size legend assumes). */
export const heightBound = ([[w, s], [e, n]]) => REVIEW_BOX.height / (yOf(s) - yOf(n)) < REVIEW_BOX.width / ((e - w) / 360);

/**
 * The worked example's bounds when every place sits in what its camera shows; otherwise the places' own box
 * (cameraOverPoints), heightened until the review camera is bound by its height.
 * @param places  [{ lon, lat }]
 * @returns [[west, south], [east, north]]
 */
export function studyBoundsOf(places) {
  const exampleShown = shownOf(EXAMPLE_BOUNDS);
  const asked = cameraOverPoints([], places, [], exampleShown);
  if (asked === exampleShown) return EXAMPLE_BOUNDS;
  const [[w, s], [e, n]] = asked;
  const [y0, y1] = [yOf(n), yOf(s)];
  const need = (e - w) / 360 / ((REVIEW_BOX.width / REVIEW_BOX.height) * 0.9);
  if (y1 - y0 >= need) return asked;
  const grow = (need - (y1 - y0)) / 2;
  return [[w, Math.max(-84, latOf(y1 + grow))], [e, Math.min(84, latOf(y0 - grow))]];
}
