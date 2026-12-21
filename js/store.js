/* Local storage (docs/DATA_MODEL.md, "Where it lives" and "Backup file").
   One IndexedDB database. Everything the app keeps goes through Store. */

const DB_NAME = 'workout-tracker';
const IDB_VERSION = 1; // bump only to add stores or indexes
const KEY_PATHS = { meta: 'name', exercises: 'id', routines: 'id', sessions: 'id', settings: 'name', purchases: 'id' };
const RECORD_STORES = ['exercises', 'routines', 'sessions', 'purchases']; // keyed by id, merged on import

const DEFAULT_SETTINGS = {
  weightUnit: 'lb',
  distanceUnit: 'km',
  sound: true,
  reducedMotion: null, // null follows the phone
  activeRoutineId: 'hybrid_athlete',
  weeklyGoal: 3, // workouts a week that keep the streak going
  supersetMode: 'alternate', // mission cards: 'alternate' between superset exercises or 'sequential'
  autoRest: true, // mission cards: start the rest timer after each set
  equipped: {} // { theme, timerSound, bannerStyle } shop item ids; unowned or missing falls back to the free item
};

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted.'));
  });
}

const Store = {
  db: null,

  /** Open the database and bring stored data up to `schemaVersion`. */
  async open({ schemaVersion = SCHEMA_VERSION, migrations = MIGRATIONS } = {}) {
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        Object.entries(KEY_PATHS).forEach(([name, keyPath]) => {
          if (db.objectStoreNames.contains(name)) return;
          const store = db.createObjectStore(name, { keyPath });
          if (name === 'sessions') {
            store.createIndex('startedAt', 'startedAt');
            store.createIndex('localDate', 'localDate');
          }
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Close the app in other tabs, then reopen it.'));
    });

    const stored = await this.getMeta('schemaVersion');
    if (stored === undefined) {
      await this.setMeta('schemaVersion', schemaVersion);
      await this.setMeta('createdAt', Date.now());
    } else if (stored > schemaVersion) {
      throw new Error('Your data was saved by a newer version of the app. Reload to update it.');
    } else if (stored < schemaVersion) {
      const upgraded = upgradeBackup({ ...(await this.snapshot()), schemaVersion: stored }, { to: schemaVersion, steps: migrations });
      await this.replaceAll(upgraded);
    }
  },

  close() {
    if (this.db) this.db.close();
    this.db = null;
  },

  async getAll(storeName) {
    return promisify(this.db.transaction(storeName, 'readonly').objectStore(storeName).getAll());
  },

  async put(storeName, record) {
    const tx = this.db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    await txDone(tx);
    return record;
  },

  async putMany(storeName, records) {
    const tx = this.db.transaction(storeName, 'readwrite');
    records.forEach(r => tx.objectStore(storeName).put(r));
    await txDone(tx);
  },

  async delete(storeName, key) {
    const tx = this.db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    await txDone(tx);
  },

  async getMeta(name) {
    const rec = await promisify(this.db.transaction('meta', 'readonly').objectStore('meta').get(name));
    return rec ? rec.value : undefined;
  },

  setMeta(name, value) {
    return this.put('meta', { name, value });
  },

  /** Newest first. */
  async getSessions() {
    return (await this.getAll('sessions')).sort((a, b) => b.startedAt - a.startedAt);
  },

  async getSettings() {
    const settings = { ...DEFAULT_SETTINGS };
    (await this.getAll('settings')).forEach(({ name, value }) => { settings[name] = value; });
    return settings;
  },

  setSetting(name, value) {
    return this.put('settings', { name, value });
  },

  /** Everything, in backup-file shape. */
  async snapshot() {
    const data = {};
    for (const name of RECORD_STORES) data[name] = await this.getAll(name);
    data.settings = {};
    (await this.getAll('settings')).forEach(({ name, value }) => { data.settings[name] = value; });
    return { app: BACKUP_APP_ID, schemaVersion: await this.getMeta('schemaVersion'), exportedAt: Date.now(), data };
  },

  /** Replace all data with a backup-shaped object, in one transaction. Records the backup's version. */
  async replaceAll(backup) {
    const names = [...RECORD_STORES, 'settings', 'meta'];
    const tx = this.db.transaction(names, 'readwrite');
    [...RECORD_STORES, 'settings'].forEach(name => tx.objectStore(name).clear());
    RECORD_STORES.forEach(name => (backup.data[name] || []).forEach(r => tx.objectStore(name).put(r)));
    Object.entries(backup.data.settings || {}).forEach(([name, value]) => tx.objectStore('settings').put({ name, value }));
    tx.objectStore('meta').put({ name: 'schemaVersion', value: backup.schemaVersion });
    await txDone(tx);
  },

  /** Delete every workout, routine, purchase and setting. Keeps the schema version. */
  async clearData() {
    const names = [...RECORD_STORES, 'settings'];
    const tx = this.db.transaction(names, 'readwrite');
    names.forEach(name => tx.objectStore(name).clear());
    await txDone(tx);
  }
};

/* -------------------------------------------------------------------------
   One-time cleanup of the pre-v1 app's storage (docs/DATA_MODEL.md, "Decisions").
   ------------------------------------------------------------------------- */
const LEGACY_DB_NAME = 'HybridAthleteDB';
const LEGACY_DRAFT_PREFIX = 'hat_draft_';

async function cleanUpLegacyData() {
  if (await Store.getMeta('legacyCleanupAt')) return;
  try {
    Object.keys(localStorage).filter(k => k.startsWith(LEGACY_DRAFT_PREFIX)).forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  const deleted = await new Promise(resolve => {
    const req = indexedDB.deleteDatabase(LEGACY_DB_NAME);
    req.onsuccess = () => resolve(true);
    req.onerror = () => resolve(false);
    req.onblocked = () => resolve(false); // open in another tab: try again next launch
  });
  if (deleted) await Store.setMeta('legacyCleanupAt', Date.now());
}

/* -------------------------------------------------------------------------
   Backup files
   ------------------------------------------------------------------------- */

/** Check a parsed backup file and bring it up to this app's version. Throws a user-facing message. */
function readBackup(file) {
  if (!file || typeof file !== 'object' || file.app !== BACKUP_APP_ID || typeof file.schemaVersion !== 'number' || !file.data || typeof file.data !== 'object') {
    throw new Error("This file isn't a backup from this app.");
  }
  if (file.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This backup is from a newer version of the app. Reload the app to update it, then try again.');
  }
  const backup = upgradeBackup(file);
  RECORD_STORES.forEach(name => {
    const list = backup.data[name] ?? [];
    if (!Array.isArray(list) || list.some(r => !r || typeof r.id !== 'string')) {
      throw new Error(`This backup is damaged (${name}).`);
    }
    backup.data[name] = list;
  });
  if (backup.data.sessions.some(s => typeof s.startedAt !== 'number' || !Array.isArray(s.entries))) {
    throw new Error('This backup is damaged (sessions).');
  }
  return backup;
}

/** Work out what an import would change. Identical records are skipped. */
async function planImport(backup) {
  const plan = { fresh: {}, conflicts: {}, settings: {} };
  for (const name of RECORD_STORES) {
    const existing = new Map((await Store.getAll(name)).map(r => [r.id, JSON.stringify(r)]));
    plan.fresh[name] = backup.data[name].filter(r => !existing.has(r.id));
    plan.conflicts[name] = backup.data[name].filter(r => existing.has(r.id) && existing.get(r.id) !== JSON.stringify(r));
  }
  // Settings from the file fill gaps only; they never override this phone's choices.
  const current = new Set((await Store.getAll('settings')).map(s => s.name));
  Object.entries(backup.data.settings || {}).forEach(([name, value]) => { if (!current.has(name)) plan.settings[name] = value; });
  return plan;
}

/** Write an import plan. With `useFileCopies`, conflicting records take the file's version. Returns sessions written. */
async function applyImport(plan, { useFileCopies }) {
  let sessionsWritten = 0;
  for (const name of RECORD_STORES) {
    const records = [...plan.fresh[name], ...(useFileCopies ? plan.conflicts[name] : [])];
    if (records.length) await Store.putMany(name, records);
    if (name === 'sessions') sessionsWritten = records.length;
  }
  for (const [name, value] of Object.entries(plan.settings)) await Store.setSetting(name, value);
  return sessionsWritten;
}
