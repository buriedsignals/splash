// A step's label, signed: "+13", "−43". A step the chart's format rounds to nothing printed "−0" and "+0" over hydro's
// −0.3 TWh and nuclear's 0 (sealed6-pl-mix-change rerun, Qwen3.5-9B, 2026-12-10): it prints one decimal in the format's
// own decimal mark, and a step of nothing (under 0.05) prints "0", unsigned.

/** The decimal mark a format writes: given, else read off a half, else off how it groups a million. */
const markOf = (format, decimal) => {
  if (decimal) return decimal;
  const half = String(format(1.5));
  if (/\d,\d/.test(half)) return ",";
  if (/\d\.\d/.test(half)) return ".";
  const million = String(format(1234567));
  return /\d,\d{3}/.test(million) ? "." : /\d[.\s  ]\d{3}/.test(million) ? "," : ".";
};

export function signedStep(v, format, decimal) {
  const text = String(format(Math.abs(v)));
  if (/[1-9]/.test(text)) return `${v < 0 ? "−" : "+"}${text}`;
  if (Math.abs(v) < 0.05) return "0";
  return `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1).replace(".", markOf(format, decimal))}`;
}
