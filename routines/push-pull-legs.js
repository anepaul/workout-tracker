/* Push Pull Legs: one day each for pushing, pulling and legs. Run it once or twice a week. */
registerRoutine({
  id: 'push_pull_legs',
  name: 'Push Pull Legs',
  description: 'Push, pull and leg days. Run the cycle once or twice a week.',
  restPresetsSec: [60, 90, 120, 180],
  days: [
    {
      id: 'push', name: 'Push', shortName: 'Push', weekday: 1,
      codename: 'Operation Neon Press',
      focus: 'Chest, shoulders, triceps',
      blocks: [
        { items: [{ exerciseId: 'bench_press', sets: 4, target: { reps: [6, 8], rir: [1, 2] }, restSec: 150 }] },
        { items: [{ exerciseId: 'overhead_press', sets: 3, target: { reps: [8, 10], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'incline_db_press', sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] },
        { type: 'superset', items: [
          { exerciseId: 'db_lateral_raise', sets: 3, target: { reps: [12, 15], rir: [1, 2] } },
          { exerciseId: 'triceps_pushdown', sets: 3, target: { reps: [10, 12], rir: [1, 2] } }
        ] }
      ]
    },
    {
      id: 'pull', name: 'Pull', shortName: 'Pull', weekday: 3,
      codename: 'Operation Undertow',
      focus: 'Back and biceps',
      blocks: [
        { items: [{ exerciseId: 'pull_up', sets: 4, target: { reps: [6, 8], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'barbell_row', sets: 3, target: { reps: [8, 10], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'face_pull', sets: 3, target: { reps: [12, 15], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'db_bicep_curl', sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] }
      ]
    },
    {
      id: 'legs', name: 'Legs', shortName: 'Legs', weekday: 5,
      codename: 'Operation Boardwalk',
      focus: 'Quads, hamstrings, calves',
      blocks: [
        { items: [{ exerciseId: 'back_squat', sets: 4, target: { reps: [6, 8], rir: [1, 2] }, restSec: 180 }] },
        { items: [{ exerciseId: 'romanian_deadlift', sets: 3, target: { reps: [8, 10], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'leg_press', sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'standing_calf_raise', sets: 4, target: { reps: [10, 15], rir: [1, 2] } }] }
      ]
    }
  ]
});
