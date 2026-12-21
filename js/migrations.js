/* Upgrades for future breaking changes to the saved data (docs/DATA_MODEL.md, "Future changes").

   SCHEMA_VERSION is the version this copy of the app writes. To make a breaking change:
   1. Bump SCHEMA_VERSION.
   2. Add a step to MIGRATIONS under the new number. A step takes a whole backup-shaped
      object at the previous version and returns it at the new one. Steps must be pure:
      no storage access, no reliance on the current date.
   3. Add a test with a backup at the old version.
   The same steps run on launch (stored data) and on import (backup files). */

const SCHEMA_VERSION = 1;

const MIGRATIONS = {
  // 2: (backup) => { ...; return backup; },
};

const BACKUP_APP_ID = 'workout-tracker';

/** Run upgrade steps on a copy of a backup, from its version up to `to`. Throws if a step is missing or fails. */
function upgradeBackup(backup, { to = SCHEMA_VERSION, steps = MIGRATIONS } = {}) {
  let current = structuredClone(backup);
  for (let v = current.schemaVersion + 1; v <= to; v++) {
    const step = steps[v];
    if (typeof step !== 'function') throw new Error(`No upgrade step to data version ${v}.`);
    current = step(current) || current;
    current.schemaVersion = v;
  }
  return current;
}
