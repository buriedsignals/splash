// The bounds the plate is baked at and the camera holds. They follow the subject
// (Rémy, 2026-11-28: the maps follow the subject, not Europe).
import { cameraOverPoints } from "./geo-frame.mjs";

/** The worked example's bounds (bake.mjs's default): Europe, Iceland to the Urals' foot. */
export const EXAMPLE_BOUNDS = [[-24.6, 35.1], [46.8, 71.2]];

/**
 * The worked example's bounds when every place sits in them; otherwise the places' own padded box.
 * @param places  [{ lon, lat }]
 * @returns [[west, south], [east, north]]
 */
export const studyBoundsOf = (places) => cameraOverPoints([], places, [], EXAMPLE_BOUNDS);
