/**
 * Whether a settlement's dot, ring included, lands on or touches one of a label's boxes ({x0,y0,x1,y1}).
 * gx-locator static (the 12B, 2026-11-15): Dnipro's ring sat on the « Z » of the subject's « Zaporizhzhia », and a
 * reader gives the station the dot nearest its name. Such a settlement is left off the plate.
 */
export function dotUnderLabel(boxes, cx, cy, r, gap = 2) {
  const m = r + gap;
  return boxes.some((b) => cx > b.x0 - m && cx < b.x1 + m && cy > b.y0 - m && cy < b.y1 + m);
}

/**
 * Where a named place's « name value » sits around its ring: the first of below, above, right, left whose box stays
 * inside the map band and clear of the boxes already placed; inside the band if none is clear; below if nothing fits.
 * Below only, the band's clip cut « Malta 1.10 » in half and, set above, it ran into « Andorra 1.08 »
 * (sealed2-fr-europe-lowest, 2026-11-24). `placed` grows with the chosen box.
 */
export function seatName({ x, y, r, w, fontSize, box, placed }) {
  const up = fontSize * 0.8;
  const down = fontSize * 0.25;
  const seats = [
    { x, y: y + r + fontSize, anchor: "middle", x0: x - w / 2 },
    { x, y: y - r - fontSize * 0.4, anchor: "middle", x0: x - w / 2 },
    { x: x + r + 4, y: y + fontSize * 0.3, anchor: "start", x0: x + r + 4 },
    { x: x - r - 4, y: y + fontSize * 0.3, anchor: "end", x0: x - r - 4 - w },
  ].map((p) => ({ x: p.x, y: p.y, anchor: p.anchor, b: { x0: p.x0 - 2, x1: p.x0 + w + 2, y0: p.y - up, y1: p.y + down } }));
  const inside = (b) => !box || (b.x0 >= box.x && b.x1 <= box.x + box.width && b.y0 >= box.y && b.y1 <= box.y + box.height);
  const clear = (b) => placed.every((p) => b.x1 <= p.x0 || b.x0 >= p.x1 || b.y1 <= p.y0 || b.y0 >= p.y1);
  const seat = seats.find((p) => inside(p.b) && clear(p.b)) ?? seats.find((p) => inside(p.b)) ?? seats[0];
  placed.push(seat.b);
  return seat;
}
