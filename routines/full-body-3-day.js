/* Full Body 3-Day: three whole-body sessions a week. A good first routine. */
registerRoutine({
  id: 'full_body_3_day',
  name: 'Full Body 3-Day',
  description: 'Three whole-body workouts a week. Simple and effective.',
  restPresetsSec: [60, 90, 120, 180],
  days: [
    {
      id: 'full_a', name: 'Full Body A', shortName: 'A', weekday: 1,
      codename: 'Operation First Light',
      focus: 'Squat, bench, row',
      blocks: [
        { items: [{ exerciseId: 'back_squat', sets: 3, target: { reps: [5, 8], rir: [1, 3] }, restSec: 150 }] },
        { items: [{ exerciseId: 'bench_press', sets: 3, target: { reps: [6, 8], rir: [1, 3] }, restSec: 150 }] },
        { items: [{ exerciseId: 'barbell_row', sets: 3, target: { reps: [8, 10], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'plank', sets: 3, target: { durationSec: 45 } }] }
      ]
    },
    {
      id: 'full_b', name: 'Full Body B', shortName: 'B', weekday: 3,
      codename: 'Operation Heavy Metal',
      focus: 'Deadlift, press, pulldown',
      blocks: [
        { items: [{ exerciseId: 'deadlift', sets: 3, target: { reps: [5, 5], rir: [1, 3] }, restSec: 180 }] },
        { items: [{ exerciseId: 'overhead_press', sets: 3, target: { reps: [6, 8], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'lat_pulldown', sets: 3, target: { reps: [10, 12], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'walking_lunge', sets: 2, target: { reps: [10, 12], rir: [1, 3] }, note: 'Reps are per leg.' }] }
      ]
    },
    {
      id: 'full_c', name: 'Full Body C', shortName: 'C', weekday: 5,
      codename: 'Operation Night Shift',
      focus: 'Lighter, higher reps',
      blocks: [
        { items: [{ exerciseId: 'goblet_squat', sets: 3, target: { reps: [10, 12], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'flat_db_press', sets: 3, target: { reps: [8, 12], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'seated_cable_row', sets: 3, target: { reps: [10, 12], rir: [1, 3] } }] },
        { items: [{ exerciseId: 'hanging_knee_raise', sets: 3, target: { reps: [10, 15], rir: [1, 3] } }] }
      ]
    }
  ]
});
