/**
 * Every country's seat on the flow map: the mean of its vertices inside the window, in the projection mercatorOf gives.
 * A country with no vertex in the window (Jordan, Egypt under a Europe window: sealed6-syria-refugees-flow run 4, 12B,
 * 2026-12-06) takes the mean of all its own; the window only keeps far territories from pulling a seat away.
 */
export function seatsOf(geo, window, mercatorOf, lonLatOf) {
  const inside = {};
  const all = {};
  for (const f of geo.features)
    for (const [lon, lat] of (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).flat(2)) {
      // Web Mercator ends at ±85.05°: Antarctica's pole cannot be projected, and refused the whole render.
      if (Math.abs(lat) > 85) continue;
      const [x, y] = mercatorOf([lon, lat]);
      const add = (sums) => {
        const s = (sums[f.properties.iso] ??= { x: 0, y: 0, n: 0 });
        s.x += x;
        s.y += y;
        s.n++;
      };
      add(all);
      if (lon >= window.west && lon <= window.east && lat >= window.south && lat <= window.north) add(inside);
    }
  return Object.fromEntries(Object.entries(all).map(([iso, s]) => [iso, lonLatOf(inside[iso] ? [inside[iso].x / inside[iso].n, inside[iso].y / inside[iso].n] : [s.x / s.n, s.y / s.n])]));
}
