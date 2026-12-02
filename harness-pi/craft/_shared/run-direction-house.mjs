// The run's direction as a kit reads it. shared/design-base/run-direction.mjs reads DIRECTION.md's
// register table back without familySource, so a face the newsroom declared came back looking like
// a ladder role and resolveDirectionFamilies refused it. Only a newsroom face sits in that column
// under a name that is not a role, so that is the mark it gets back.
import { LADDERS } from "#shared/design-base/resolve-families.mjs";
import { directionReachable, readRunDirection as readFromFile } from "#shared/design-base/run-direction.mjs";

export { directionReachable };

/** readRunDirection, with each house face marked as the newsroom's. */
export function readRunDirection(dir, options) {
  const run = readFromFile(dir, options);
  const registers = Object.fromEntries(
    Object.entries(run.registers).map(([name, spec]) => [name, LADDERS[spec.family] ? spec : { ...spec, familySource: "newsroom" }]),
  );
  return { ...run, registers };
}
