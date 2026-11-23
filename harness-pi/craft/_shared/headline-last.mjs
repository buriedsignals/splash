// A map prints the journalist's whole takeaway before any shorter form (Rémy, 2026-11-23): the copy ladder is walked
// title form by title form, every other cut (column share, standfirst, reading, note, eyebrow) tried under the whole
// title first. A stable sort keeps each kit's own order inside one form. Browser-safe.
export const headlineLast = (rungs) => [...rungs].sort((a, b) => (a.title ?? a.t ?? 0) - (b.title ?? b.t ?? 0));
