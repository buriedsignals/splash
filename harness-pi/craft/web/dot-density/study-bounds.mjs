// The bounds the plate is baked at and the camera holds. They follow the subject
// (Rémy, 2026-11-28: the maps follow the subject, not Europe).
import { cameraOverPoints, EUROPE_SITES_WINDOW } from "./geo-frame.mjs";

/** The worked example's bounds (bake.mjs's default): Europe, Iceland to the Urals' foot. */
export const EXAMPLE_BOUNDS = EUROPE_SITES_WINDOW;

/**
 * The worked example's bounds when every place sits in them; otherwise the places' own padded box.
 * @param places  [{ lon, lat }]
 * @returns [[west, south], [east, north]]
 */
export const studyBoundsOf = (places) => cameraOverPoints([], places, [], EXAMPLE_BOUNDS);
