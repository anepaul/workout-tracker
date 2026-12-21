/* =========================================================================
   1. HYBRID ATHLETE WORKOUT PROTOCOL (7-DAY DUP + OPTIONAL POSTURAL C)
   ========================================================================= */
const WORKOUT_PLAN = [
  {
    id: 'mon',
    shortLabel: 'Mon',
    dayName: 'Monday',
    title: 'Lower Body A',
    focus: 'Heavy Quad/Glute & Hypertrophy Hamstring',
    type: 'lifting',
    exercises: [
      { id: 'back_squat', gym: 'Barbell Back Squat', home: 'Bulgarian Split Squats', sets: 3, reps: '6-8', rir: '1-2', note: 'Traditional straight sets, 2-3m rest. Neutral cervical spine.' },
      { id: 'hamstring_curl', gym: 'Seated Hamstring Curl', home: 'Slider Hamstring Curls', sets: 3, reps: '10-12', rir: '1-2', note: '' },
      { id: 'leg_extension', gym: 'Leg Extension Machine', home: 'Reverse Nordic Curls', sets: 2, reps: '10-12', rir: '1-2', note: '' },
      { id: 'standing_calf', gym: 'Standing Calf Raises', home: 'Single-Leg Deficit Calf Raises', sets: 3, reps: '10-12', rir: '1-2', note: '' }
    ]
  },
  {
    id: 'tue',
    shortLabel: 'Tue',
    dayName: 'Tuesday',
    title: 'Upper Body A',
    focus: 'Heavy Push / Hypertrophy Pull',
    type: 'lifting',
    exercises: [
      { id: 'incline_db_press', gym: 'Incline Dumbbell Press', home: 'Incline Dumbbell Press', superset: 'Superset 1', sets: 3, reps: '6-8', rir: '1-2', note: '' },
      { id: 'seated_cable_row', gym: 'Seated Cable Row', home: 'Resistance Band Row', superset: 'Superset 1', sets: 3, reps: '10-12', rir: '1-2', note: 'Hold squeeze 2s.' },
      { id: 'seated_db_ohp', gym: 'Seated Dumbbell Overhead Press', home: 'Seated Dumbbell Overhead Press', sets: 2, reps: '6-8', rir: '1-2', note: '' },
      { id: 'face_pulls', gym: 'Cable Face Pulls', home: 'Band Pull-Aparts', sets: 3, reps: '12-15', rir: '1-2', note: 'Pull hands apart to ears.' },
      { id: 'bicep_curls', gym: 'Dumbbell Bicep Curls', home: 'Resistance Band Bicep Curls', sets: 2, reps: '10-12', rir: '1-2', note: '' }
    ]
  },
  {
    id: 'wed',
    shortLabel: 'Wed',
    dayName: 'Wednesday',
    title: '5km Run (Zone 2)',
    focus: 'Aerobic Base • Separated 24h from Heavy Lifting',
    type: 'run',
    runId: 'run_5k'
  },
  {
    id: 'thu',
    shortLabel: 'Thu',
    dayName: 'Thursday',
    title: 'Lower Body B',
    focus: 'Heavy Posterior / Hypertrophy Quad',
    type: 'lifting',
    exercises: [
      { id: 'rdl', gym: 'Romanian Deadlift (RDL)', home: 'Backpack Single-Leg RDL', sets: 3, reps: '6-8', rir: '1-2', note: 'Traditional straight sets, 2-3m rest.' },
      { id: 'bss', gym: 'Bulgarian Split Squats', home: 'Bulgarian Split Squats', sets: 2, reps: '8-10 /leg', rir: '1-2', note: '' },
      { id: 'leg_press', gym: 'Leg Press Machine', home: 'Sissy Squats', sets: 3, reps: '10-12', rir: '1-2', note: '' },
      { id: 'seated_calf', gym: 'Seated Calf Raises', home: 'Bent-Knee Single-Leg Calf Raises', sets: 3, reps: '12-15', rir: '1-2', note: '' }
    ]
  },
  {
    id: 'fri',
    shortLabel: 'Fri',
    dayName: 'Friday',
    title: 'Upper Body B',
    focus: 'Heavy Pull / Hypertrophy Push',
    type: 'lifting',
    exercises: [
      { id: 'pull_ups', gym: 'Weighted Pull-Ups', home: 'Pull-Ups', superset: 'Superset 1', sets: 3, reps: '6-8', rir: '1-2', note: '' },
      { id: 'flat_db_bench', gym: 'Flat Dumbbell Bench Press', home: 'Push-Ups', superset: 'Superset 1', sets: 3, reps: '8-10', rir: '1-2', note: '' },
      { id: 'barbell_row', gym: 'Barbell Row', home: 'Backpack Bent-Over Row', sets: 3, reps: '6-8', rir: '1-2', note: '' },
      { id: 'lateral_raises', gym: 'Dumbbell Lateral Raises', home: 'Resistance Band Lateral Raises', sets: 2, reps: '12-15', rir: '1-2', note: '' },
      { id: 'triceps_pushdown', gym: 'Triceps Cable Pushdowns', home: 'Overhead Triceps Extension', sets: 2, reps: '10-12', rir: '1-2', note: '' },
      { id: 'prone_y_raise', gym: 'Incline Prone Y-Raise', home: 'Prone Y-Raise', sets: 2, reps: '12-15', rir: '1-2', note: '5-10 lbs, 2s hold.' }
    ]
  },
  {
    id: 'sat',
    shortLabel: 'Sat',
    dayName: 'Saturday',
    title: '5km Run (Zone 2)',
    focus: 'Aerobic Base • Conversational Pace',
    type: 'run',
    runId: 'run_5k'
  },
  {
    id: 'opt',
    shortLabel: 'Opt C',
    dayName: 'Optional',
    title: 'Upper Body C',
    focus: 'Postural Restoration • 3-4 RIR (Active Recovery)',
    type: 'lifting',
    exercises: [
      { id: 'wall_angels', gym: 'Wall Angels', home: 'Wall Angels', sets: 3, reps: '12-15', rir: '3-4', note: 'Keep wrists & elbows flat against wall.' },
      { id: 'band_pull_aparts', gym: 'Band Pull-Aparts', home: 'Band Pull-Aparts', sets: 3, reps: '15-20', rir: '3-4', note: 'Shoulders down away from ears.' },
      { id: 'scapular_pullups', gym: 'Scapular Pull-Ups', home: 'Scapular Pull-Ups', sets: 3, reps: '10-12', rir: '3-4', note: '2s isometric hold at top.' },
      { id: 'opt_y_raise', gym: 'Incline Prone Y-Raises', home: 'Incline Prone Y-Raises', sets: 3, reps: '12-15', rir: '3-4', note: 'Light weight, isolate lower traps.' },
      { id: 'pallof_press', gym: 'Pallof Press', home: 'Pallof Press', sets: 3, reps: '10 /side', rir: '3-4', note: 'Anti-rotational core stability.' }
    ]
  }
];
