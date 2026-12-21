# Data model v1

Status: **approved by the owner on 2026-12-20.** Implemented in `js/store.js`, `js/migrations.js`, `js/routines.js` and `js/exercises.js`.

This is the format for everything the app saves and exports. It is designed once, as v1, so that later features add to it without breaking it.

## What was looked at

- **wger** (open-source tracker). A routine is a shell holding days, slots and slot entries. Each logged set stores the actual values *and* the targets it was prescribed, so history still makes sense after a routine is edited. v1 copies this idea.
- **openweight** (open JSON standard for strength logs and programs). Separate documents for workout logs, templates and programs, and every weight carries its unit. v1 copies the weight-plus-unit idea.
- **PWF (Portable Workout Format)**. Plans and history in one export file, with targets per exercise. v1 uses one export file in the same spirit.
- **WODIS**. Uses the single rep as the smallest unit. That is more detail than one-tap logging needs, so v1 keeps the set as the smallest unit.
- **Strong and Hevy CSV exports**. One row per set, with a set type (normal, warm-up, drop, failure). v1 keeps the set type, and the CSV export stays one row per set.

Sources are listed at the end.

## Design rules

1. **Plans are data.** A routine is a plain record. No routine is written into the app's logic.
2. **History stands alone.** A session copies the exercise names and targets it was done with. Editing or deleting a routine never changes past sessions.
3. **Exercises are shared.** One exercise library, referenced by id from routines and sessions. Progress for "Barbell Back Squat" is the same exercise in every routine.
4. **Values are stored as entered.** A weight is stored with its unit (`135` + `lb`). Nothing is converted on save, so nothing is ever rounded. Totals convert at read time.
5. **Game progress is calculated, not stored.** Cash, rank, heat stars, packages, chapters and turf are worked out from sessions. Only things that can't be recalculated are stored: purchases and settings.
6. **Unknown fields are kept.** Code must ignore fields it doesn't know and write them back unchanged. This is what lets a newer backup pass through an older copy of the app.

## Where it lives

A new IndexedDB database named `workout-tracker`. The pre-v1 database (`HybridAthleteDB`) is not read. The first time v1 launches, a one-time cleanup deletes it, along with the old `hat_draft_*` entries in `localStorage`, and records in `meta` that the cleanup ran.

| Store | Key | Holds |
| --- | --- | --- |
| `meta` | name | `schemaVersion`, and the date the database was created |
| `exercises` | `id` | Custom exercises and edits. Built-in ones ship in the app code |
| `routines` | `id` | Custom routines. Built-in ones ship in the app code |
| `sessions` | `id` | Finished workouts and challenges. Indexed by `startedAt` and `localDate` |
| `settings` | name | Units, sound, active routine, equipped cosmetics |
| `purchases` | `id` | Shop purchases |

An unfinished workout is autosaved to `localStorage` under `wt:draft:<routineId>:<dayId>:<variant or ->`, in the same shape as a session plus `updatedAt`. Drafts keep empty sets too, so values go back into the right rows. A draft set may carry `autofill: true`: its numbers were only copied from the set before (not ticked, not changed). Such a set is never saved into a session.

## Ids and times

- Built-in records use readable ids: `back_squat`, `hybrid_athlete`. User-created records use `crypto.randomUUID()`.
- An id is never renamed and never reused. To retire something, set `archived: true`.
- Times are milliseconds since 1970 (`startedAt`, `endedAt`). A session also stores `localDate` (`"2026-12-20"`), the calendar day on the phone when it started. Streaks, heat stars and the calendar use `localDate`, so travel and daylight saving can't shift a workout to another day.

## Exercise

```js
{
  id: 'back_squat',
  name: 'Barbell Back Squat',
  tracking: 'weight_reps',        // what a set records, see below
  muscles: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'core'] },
  equipment: 'barbell',           // optional
  archived: false                 // optional
}
```

`tracking` decides which inputs a set shows:

| `tracking` | A set records | Example |
| --- | --- | --- |
| `weight_reps` | weight, reps | Back squat |
| `bodyweight_reps` | reps, optional added weight | Pull-ups |
| `duration` | seconds | Plank |
| `distance_duration` | distance, seconds, optional heart rate | 5 km run |

Muscle groups are a fixed list: `chest`, `back`, `shoulders`, `biceps`, `triceps`, `forearms`, `core`, `quads`, `hamstrings`, `glutes`, `calves`, `cardio`. The turf map has one district per group.

## Routine

```js
{
  id: 'hybrid_athlete',
  name: 'Hybrid Athlete',
  description: 'Lifting four days, running two.',
  variants: [{ id: 'gym', name: 'Gym' }, { id: 'home', name: 'Home' }],   // optional
  restPresetsSec: [60, 90, 120, 180],
  days: [{
    id: 'lower_a',
    name: 'Lower Body A',
    shortName: 'Mon',                  // optional label for the day picker; defaults to name
    codename: 'Operation Iron Legs',   // optional mission name
    focus: 'Heavy quads and glutes',   // optional
    weekday: 1,                        // optional, 0 = Sunday. Used to preselect today's day
    blocks: [{
      id: 'b1',
      type: 'straight',                // 'straight' | 'superset' | 'circuit'
      items: [{
        id: 'i1',
        exerciseId: 'back_squat',
        swaps: { home: 'bulgarian_split_squat' },   // optional: exercise to use in another variant
        sets: 3,
        target: { reps: [6, 8], rir: [1, 2] },      // ranges are [low, high]
        restSec: 150,                               // optional
        note: 'Neutral neck.'                       // optional
      }]
    }]
  }]
}
```

- Block and item `id`s may be left out of a routine file; they are filled in as `b1`, `b1i1` and so on, by position. Once a routine has sessions, don't reorder blocks or items without giving them explicit ids.
- A **block** groups items done together. A superset is a block with two or more items. This replaces today's `superset: 'Superset 1'` label.
- A **swap** points to a different exercise. Before v1, the gym and home versions of a slot shared one id, so squats and split squats landed on one progress chart. In v1 they are separate exercises with separate charts.
- **Any variant counts as doing the day.** A session records its `dayId` and its `variant`. Whether today's workout is done, and everything built on that (missions, heat stars, streaks, cash), looks only at `dayId`. A home session of Lower Body A is Lower Body A.
- A run is an ordinary item whose exercise has `tracking: 'distance_duration'` and a target such as `{ distance: 5, distanceUnit: 'km' }`.
- Possible target fields: `reps`, `rir`, `durationSec`, `distance` + `distanceUnit`. All optional.

## Session

```js
{
  id: '3f6c…',
  kind: 'workout',                 // 'workout' | 'challenge'
  startedAt: 1797800000000,
  endedAt: 1797803300000,
  localDate: '2026-12-20',
  routineId: 'hybrid_athlete',     // optional: a free-form workout has none
  routineName: 'Hybrid Athlete',   // copied at save time
  dayId: 'lower_a',
  dayName: 'Lower Body A',
  variant: 'gym',                  // optional
  notes: '',
  entries: [{
    exerciseId: 'back_squat',
    exerciseName: 'Barbell Back Squat',     // copied at save time
    tracking: 'weight_reps',                // copied at save time
    itemId: 'b1i1',                         // optional: the routine item this came from
    blockId: 'b1',                          // optional
    target: { reps: [6, 8], rir: [1, 2] },  // copied at save time
    sets: [{
      type: 'normal',              // 'normal' | 'warmup' | 'drop' | 'failure'
      weight: 135, weightUnit: 'lb',
      reps: 8,
      rir: 2,                      // optional
      done: true,
      prefilled: true,             // optional: logged with one tap from last time
      hitTarget: true              // optional: mission mode's swipe, true = hit the target RIR, false = missed
    }]
  }]
}
```

- A run's set looks like `{ type: 'normal', distance: 5, distanceUnit: 'km', durationSec: 1710, avgHr: 142, done: true }`.
- A challenge ("rampage") is a session with `kind: 'challenge'`, a `challengeId` (from `CHALLENGES` in `js/packages.js`), `challengeName` (its name when played), a whole-number `score` (reps, or seconds for a hold), `startedAt`, `endedAt`, `localDate`, `notes: ''` and `entries: []`. It has no routine or day fields. Anything that reads sessions as workouts must skip `kind === 'challenge'`.
- `prefilled` is what the "same as last time" cash bonus is calculated from.
- `hitTarget` is only set on sets logged with a swipe in mission mode. Sets logged from the list leave it out.

## Settings

Stored one value per name. All have defaults, so a missing value is never an error.

| Name | Default | Meaning |
| --- | --- | --- |
| `weightUnit` | `'lb'` | Unit for new sets and for display |
| `distanceUnit` | `'km'` | Same, for distance |
| `sound` | `true` | Sounds on |
| `reducedMotion` | follows the phone | Turn off big animations |
| `activeRoutineId` | `'hybrid_athlete'` | The routine shown on the workout screen |
| `weeklyGoal` | `3` | Workouts a week that keep the weekly streak going |
| `autoRest` | `true` | Mission mode starts the rest timer after each set |
| `supersetMode` | `'alternate'` | Mission cards for supersets and circuits: `'alternate'` between the exercises, or `'sequential'` |
| `equipped` | `{}` | Worn shop items: `{ theme, timerSound, bannerStyle }`, each a shop item id (`docs/GAME.md`, "Shop"). Missing or unowned falls back to the free item |

## Purchases

```js
{ id: '9a1e…', itemId: 'theme_midnight', price: 5000, at: 1797803300000 }
```

Bank balance = cash earned from all sessions − the sum of purchase prices. Neither number is stored.

## Backup file

```js
{
  app: 'workout-tracker',
  schemaVersion: 1,
  exportedAt: 1797803300000,
  data: { exercises: [], routines: [], sessions: [], settings: {}, purchases: [] }
}
```

Import rules:

- A file with a **newer** `schemaVersion` than the app understands is refused with a message to update the app. Nothing is changed.
- A file with an **older** version is upgraded in memory (see below), then imported.
- Import merges by id. If a record with the same id already exists, the user chooses to keep theirs or take the file's. Nothing is overwritten silently.
- A file that isn't in this shape is refused with a clear message. Backups from the pre-v1 app are refused this way.

The CSV export stays as it is in spirit: one row per set, for spreadsheets. It is export-only.

## Future changes

**Allowed without a version bump** (old data and old backups keep working):

- Adding an optional field.
- Adding a new value to a list such as `tracking`, set `type` or block `type`, as long as code treats unknown values safely (show the set as plain text, skip it in calculations).
- Adding a new store or a new setting with a default.

**Needs a version bump and an upgrade step:**

- Renaming or removing a field.
- Changing what a field means or its unit.
- Changing how records are keyed.

How an upgrade works:

- One list of upgrade steps lives in `js/migrations.js`. Step *n* is a plain function that takes a whole backup-shaped object at version *n − 1* and returns it at version *n*.
- **On launch:** if the database's `schemaVersion` is lower than the app's, the app reads everything out, runs the missing steps in order, writes it back in one transaction, and saves the new version number. If any step throws, nothing is written and the app shows an error with an export button.
- **On import:** the same steps run on the file before it is merged.
- Because both paths use the same functions on the same shape, one test per step covers both.
- Step 1 does not exist (v1 is the starting point). The mechanism ships with a test that registers a pretend step 2 and proves it runs on launch and on import.

## Decisions

1. **Units.** Weights default to pounds. Distance defaults to kilometres.
2. **Gym and home versions are separate exercises** with separate progress charts, and a workout done in any variant counts as that day's workout.
3. **v1 starts fresh.** Old workouts are not brought over, and the old database is deleted by a one-time cleanup on first launch.

## Sources

- [wger routine API](https://wger.readthedocs.io/en/latest/api/routines.html)
- [openweight](https://awesome.ecosyste.ms/projects/github.com%2Fradupana%2Fopenweight)
- [PWF: Portable Workout Format](https://github.com/bcarlson/pwf)
- [WODIS: workout open data spec](https://gh.r-mj.com/aassoiants/workout-open-data-spec)
- [OpenSet](https://github.com/getdiby/openset)
