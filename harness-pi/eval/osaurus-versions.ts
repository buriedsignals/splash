// The versions a measurement on Osaurus depends on (audit 2026-11-27, point 5): the app and each student's weights.
// Results on another Osaurus or a re-quantised model are not comparable, so every run records both and says when
// they left serve/osaurus.pin.json. Re-pin deliberately, after a re-measure, never to silence the warning.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const PIN_FILE = join(
  import.meta.dirname,
  "..",
  "serve",
  "osaurus.pin.json",
);

export type Pin = { osaurus: string; weights: Record<string, string> };
export type Versions = { osaurus: string; model: string; weights?: string };

/** The directory Osaurus serves `id` from: `<root>/<org>/<name>`, the name matched case-insensitively. */
export function modelDir(
  id: string,
  root = join(homedir(), "MLXModels"),
): string | undefined {
  if (!existsSync(root)) return undefined;
  for (const org of readdirSync(root, { withFileTypes: true })) {
    if (!org.isDirectory()) continue;
    for (const name of readdirSync(join(root, org.name)))
      if (name.toLowerCase() === id.toLowerCase())
        return join(root, org.name, name);
  }
  return undefined;
}

/** A pin for the weights: the files that change with any re-quantisation or template edit, hashed. */
export function weightsPin(dir: string): string {
  const h = createHash("sha256");
  for (const f of [
    "config.json",
    "model.safetensors.index.json",
    "optiq_metadata.json",
    "chat_template.jinja",
  ])
    if (existsSync(join(dir, f)))
      h.update(f).update(readFileSync(join(dir, f)));
  return h.digest("hex").slice(0, 16);
}

export function osaurusAppVersion(
  app = "/Applications/Osaurus.app/Contents/Info.plist",
): string {
  const r = Bun.spawnSync([
    "/usr/libexec/PlistBuddy",
    "-c",
    "Print :CFBundleShortVersionString",
    app,
  ]);
  return r.stdout.toString().trim() || "unknown";
}

export function osaurusVersions(model: string): Versions {
  const dir = modelDir(model);
  return {
    osaurus: osaurusAppVersion(),
    model,
    weights: dir ? weightsPin(dir) : undefined,
  };
}

export function readPin(file = PIN_FILE): Pin | undefined {
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as Pin)
    : undefined;
}

/** What moved since the pin, one sentence each; empty when the run measures what the pin names. */
export function pinDrift(v: Versions, pin: Pin): string[] {
  const out: string[] = [];
  if (v.osaurus !== pin.osaurus)
    out.push(`Osaurus is ${v.osaurus}, the pin is ${pin.osaurus}`);
  const want = pin.weights[v.model];
  if (!want)
    out.push(`${v.model} has no weights pin in serve/osaurus.pin.json`);
  else if (v.weights !== want)
    out.push(
      `${v.model} weights are ${v.weights ?? "not found"}, the pin is ${want}`,
    );
  return out;
}

/** What a run on `route` records: the versions it measured and what moved since the pin; nothing off Osaurus. */
export function runVersions(
  model: string | undefined,
  route: string,
  pin = readPin(),
): { versions: Versions; drift: string[] } | undefined {
  if (route !== "osaurus" || !model) return undefined;
  const versions = osaurusVersions(model);
  return {
    versions,
    drift: pin
      ? pinDrift(versions, pin)
      : ["serve/osaurus.pin.json is missing"],
  };
}
