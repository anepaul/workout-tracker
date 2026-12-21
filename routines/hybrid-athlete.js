/* Hybrid Athlete: lifting four days, running two, plus an optional postural day.
   A routine file is plain data (docs/DATA_MODEL.md, "Routine"). Block and item ids
   are filled in by normalizeRoutine() when left out. */
registerRoutine({
  id: 'hybrid_athlete',
  name: 'Hybrid Athlete',
  description: 'Lifting four days, running two. 1-2 reps in reserve.',
  variants: [{ id: 'gym', name: 'Gym' }, { id: 'home', name: 'Home' }],
  restPresetsSec: [60, 90, 120, 180],
  days: [
    {
      id: 'lower_a', name: 'Lower Body A', shortName: 'Mon', weekday: 1,
      codename: 'Operation Iron Legs',
      focus: 'Heavy quads and glutes, hamstring volume',
      blocks: [
        { items: [{ exerciseId: 'back_squat', swaps: { home: 'bulgarian_split_squat' }, sets: 3, target: { reps: [6, 8], rir: [1, 2] }, restSec: 150, note: 'Straight sets, 2-3 min rest. Neutral neck.' }] },
        { items: [{ exerciseId: 'seated_hamstring_curl', swaps: { home: 'slider_hamstring_curl' }, sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'leg_extension', swaps: { home: 'reverse_nordic_curl' }, sets: 2, target: { reps: [10, 12], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'standing_calf_raise', swaps: { home: 'single_leg_deficit_calf_raise' }, sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] }
      ]
    },
    {
      id: 'upper_a', name: 'Upper Body A', shortName: 'Tue', weekday: 2,
      codename: 'Operation Chrome Chest',
      focus: 'Heavy push, pull volume',
      blocks: [
        { type: 'superset', items: [
          { exerciseId: 'incline_db_press', sets: 3, target: { reps: [6, 8], rir: [1, 2] } },
          { exerciseId: 'seated_cable_row', swaps: { home: 'band_row' }, sets: 3, target: { reps: [10, 12], rir: [1, 2] }, note: 'Hold the squeeze for 2 seconds.' }
        ] },
        { items: [{ exerciseId: 'seated_db_shoulder_press', sets: 2, target: { reps: [6, 8], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'face_pull', swaps: { home: 'band_pull_apart' }, sets: 3, target: { reps: [12, 15], rir: [1, 2] }, note: 'Pull hands apart to your ears.' }] },
        { items: [{ exerciseId: 'db_bicep_curl', swaps: { home: 'band_bicep_curl' }, sets: 2, target: { reps: [10, 12], rir: [1, 2] } }] }
      ]
    },
    {
      id: 'run_wed', name: '5km Run (Zone 2)', shortName: 'Wed', weekday: 3,
      codename: 'Night Drive',
      focus: 'Aerobic base, 24 hours from heavy lifting',
      blocks: [{ items: [{ exerciseId: 'run', sets: 1, target: { distance: 5, distanceUnit: 'km' } }] }]
    },
    {
      id: 'lower_b', name: 'Lower Body B', shortName: 'Thu', weekday: 4,
      codename: 'Operation Steel Chain',
      focus: 'Heavy posterior chain, quad volume',
      blocks: [
        { items: [{ exerciseId: 'romanian_deadlift', swaps: { home: 'single_leg_rdl' }, sets: 3, target: { reps: [6, 8], rir: [1, 2] }, restSec: 150, note: 'Straight sets, 2-3 min rest.' }] },
        { items: [{ exerciseId: 'bulgarian_split_squat', sets: 2, target: { reps: [8, 10], rir: [1, 2] }, note: 'Reps are per leg.' }] },
        { items: [{ exerciseId: 'leg_press', swaps: { home: 'sissy_squat' }, sets: 3, target: { reps: [10, 12], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'seated_calf_raise', swaps: { home: 'bent_knee_calf_raise' }, sets: 3, target: { reps: [12, 15], rir: [1, 2] } }] }
      ]
    },
    {
      id: 'upper_b', name: 'Upper Body B', shortName: 'Fri', weekday: 5,
      codename: 'Operation Skyline',
      focus: 'Heavy pull, push volume',
      blocks: [
        { type: 'superset', items: [
          { exerciseId: 'weighted_pull_up', swaps: { home: 'pull_up' }, sets: 3, target: { reps: [6, 8], rir: [1, 2] } },
          { exerciseId: 'flat_db_press', swaps: { home: 'push_up' }, sets: 3, target: { reps: [8, 10], rir: [1, 2] } }
        ] },
        { items: [{ exerciseId: 'barbell_row', swaps: { home: 'backpack_row' }, sets: 3, target: { reps: [6, 8], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'db_lateral_raise', swaps: { home: 'band_lateral_raise' }, sets: 2, target: { reps: [12, 15], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'triceps_pushdown', swaps: { home: 'overhead_triceps_extension' }, sets: 2, target: { reps: [10, 12], rir: [1, 2] } }] },
        { items: [{ exerciseId: 'incline_prone_y_raise', swaps: { home: 'prone_y_raise' }, sets: 2, target: { reps: [12, 15], rir: [1, 2] }, note: '5-10 lb, 2 second hold.' }] }
      ]
    },
    {
      id: 'run_sat', name: '5km Run (Zone 2)', shortName: 'Sat', weekday: 6,
      codename: 'Sunset Cruise',
      focus: 'Aerobic base, conversational pace',
      blocks: [{ items: [{ exerciseId: 'run', sets: 1, target: { distance: 5, distanceUnit: 'km' } }] }]
    },
    {
      id: 'upper_c', name: 'Upper Body C', shortName: 'Opt C',
      codename: 'Back Alley Tune-Up',
      focus: 'Postural restoration, 3-4 reps in reserve (active recovery)',
      blocks: [
        { items: [{ exerciseId: 'wall_angel', sets: 3, target: { reps: [12, 15], rir: [3, 4] }, note: 'Keep wrists and elbows flat against the wall.' }] },
        { items: [{ exerciseId: 'band_pull_apart', sets: 3, target: { reps: [15, 20], rir: [3, 4] }, note: 'Shoulders down, away from your ears.' }] },
        { items: [{ exerciseId: 'scapular_pull_up', sets: 3, target: { reps: [10, 12], rir: [3, 4] }, note: '2 second hold at the top.' }] },
        { items: [{ exerciseId: 'incline_prone_y_raise', sets: 3, target: { reps: [12, 15], rir: [3, 4] }, note: 'Light weight, isolate the lower traps.' }] },
        { items: [{ exerciseId: 'pallof_press', sets: 3, target: { reps: [10, 10], rir: [3, 4] }, note: 'Reps are per side. Resist the rotation.' }] }
      ]
    }
  ]
});
