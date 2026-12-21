/* The built-in exercise library (docs/DATA_MODEL.md, "Exercise").
   Routines and sessions refer to these by id. Never rename or reuse an id. */

const MUSCLE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'quads', 'hamstrings', 'glutes', 'calves', 'cardio'];

// [id, name, tracking, primary muscles, secondary muscles, equipment]
const BUILT_IN_EXERCISES = [
  // Legs
  ['back_squat', 'Barbell Back Squat', 'weight_reps', ['quads', 'glutes'], ['hamstrings', 'core'], 'barbell'],
  ['bulgarian_split_squat', 'Bulgarian Split Squat', 'weight_reps', ['quads', 'glutes'], ['hamstrings'], 'dumbbell'],
  ['seated_hamstring_curl', 'Seated Hamstring Curl', 'weight_reps', ['hamstrings'], [], 'machine'],
  ['slider_hamstring_curl', 'Slider Hamstring Curl', 'bodyweight_reps', ['hamstrings'], ['glutes'], 'bodyweight'],
  ['leg_extension', 'Leg Extension', 'weight_reps', ['quads'], [], 'machine'],
  ['reverse_nordic_curl', 'Reverse Nordic Curl', 'bodyweight_reps', ['quads'], [], 'bodyweight'],
  ['standing_calf_raise', 'Standing Calf Raise', 'weight_reps', ['calves'], [], 'machine'],
  ['single_leg_deficit_calf_raise', 'Single-Leg Deficit Calf Raise', 'bodyweight_reps', ['calves'], [], 'bodyweight'],
  ['romanian_deadlift', 'Romanian Deadlift', 'weight_reps', ['hamstrings', 'glutes'], ['back'], 'barbell'],
  ['single_leg_rdl', 'Single-Leg Romanian Deadlift', 'weight_reps', ['hamstrings', 'glutes'], ['core'], 'other'],
  ['leg_press', 'Leg Press', 'weight_reps', ['quads', 'glutes'], [], 'machine'],
  ['sissy_squat', 'Sissy Squat', 'bodyweight_reps', ['quads'], [], 'bodyweight'],
  ['seated_calf_raise', 'Seated Calf Raise', 'weight_reps', ['calves'], [], 'machine'],
  ['bent_knee_calf_raise', 'Bent-Knee Single-Leg Calf Raise', 'bodyweight_reps', ['calves'], [], 'bodyweight'],
  ['goblet_squat', 'Goblet Squat', 'weight_reps', ['quads', 'glutes'], ['core'], 'dumbbell'],
  ['hip_thrust', 'Barbell Hip Thrust', 'weight_reps', ['glutes'], ['hamstrings'], 'barbell'],
  ['deadlift', 'Deadlift', 'weight_reps', ['hamstrings', 'glutes', 'back'], ['forearms', 'core'], 'barbell'],
  ['walking_lunge', 'Walking Lunge', 'weight_reps', ['quads', 'glutes'], ['hamstrings'], 'dumbbell'],

  // Push
  ['incline_db_press', 'Incline Dumbbell Press', 'weight_reps', ['chest'], ['shoulders', 'triceps'], 'dumbbell'],
  ['flat_db_press', 'Flat Dumbbell Bench Press', 'weight_reps', ['chest'], ['shoulders', 'triceps'], 'dumbbell'],
  ['bench_press', 'Barbell Bench Press', 'weight_reps', ['chest'], ['shoulders', 'triceps'], 'barbell'],
  ['push_up', 'Push-Up', 'bodyweight_reps', ['chest'], ['shoulders', 'triceps', 'core'], 'bodyweight'],
  ['seated_db_shoulder_press', 'Seated Dumbbell Shoulder Press', 'weight_reps', ['shoulders'], ['triceps'], 'dumbbell'],
  ['overhead_press', 'Standing Overhead Press', 'weight_reps', ['shoulders'], ['triceps', 'core'], 'barbell'],
  ['db_lateral_raise', 'Dumbbell Lateral Raise', 'weight_reps', ['shoulders'], [], 'dumbbell'],
  ['band_lateral_raise', 'Band Lateral Raise', 'bodyweight_reps', ['shoulders'], [], 'band'],
  ['triceps_pushdown', 'Cable Triceps Pushdown', 'weight_reps', ['triceps'], [], 'cable'],
  ['overhead_triceps_extension', 'Overhead Triceps Extension', 'weight_reps', ['triceps'], [], 'dumbbell'],
  ['dip', 'Dip', 'bodyweight_reps', ['chest', 'triceps'], ['shoulders'], 'bodyweight'],

  // Pull
  ['seated_cable_row', 'Seated Cable Row', 'weight_reps', ['back'], ['biceps'], 'cable'],
  ['band_row', 'Band Row', 'bodyweight_reps', ['back'], ['biceps'], 'band'],
  ['weighted_pull_up', 'Weighted Pull-Up', 'bodyweight_reps', ['back'], ['biceps'], 'bodyweight'],
  ['pull_up', 'Pull-Up', 'bodyweight_reps', ['back'], ['biceps'], 'bodyweight'],
  ['lat_pulldown', 'Lat Pulldown', 'weight_reps', ['back'], ['biceps'], 'cable'],
  ['barbell_row', 'Barbell Row', 'weight_reps', ['back'], ['biceps', 'forearms'], 'barbell'],
  ['backpack_row', 'Backpack Bent-Over Row', 'weight_reps', ['back'], ['biceps'], 'other'],
  ['face_pull', 'Cable Face Pull', 'weight_reps', ['shoulders', 'back'], [], 'cable'],
  ['band_pull_apart', 'Band Pull-Apart', 'bodyweight_reps', ['shoulders', 'back'], [], 'band'],
  ['db_bicep_curl', 'Dumbbell Bicep Curl', 'weight_reps', ['biceps'], ['forearms'], 'dumbbell'],
  ['band_bicep_curl', 'Band Bicep Curl', 'bodyweight_reps', ['biceps'], ['forearms'], 'band'],
  ['incline_prone_y_raise', 'Incline Prone Y-Raise', 'weight_reps', ['shoulders', 'back'], [], 'dumbbell'],
  ['prone_y_raise', 'Prone Y-Raise', 'bodyweight_reps', ['shoulders', 'back'], [], 'bodyweight'],
  ['scapular_pull_up', 'Scapular Pull-Up', 'bodyweight_reps', ['back'], [], 'bodyweight'],
  ['wall_angel', 'Wall Angel', 'bodyweight_reps', ['shoulders', 'back'], [], 'bodyweight'],

  // Core
  ['pallof_press', 'Pallof Press', 'weight_reps', ['core'], [], 'cable'],
  ['plank', 'Plank', 'duration', ['core'], ['shoulders'], 'bodyweight'],
  ['hanging_knee_raise', 'Hanging Knee Raise', 'bodyweight_reps', ['core'], ['forearms'], 'bodyweight'],

  // Cardio
  ['run', 'Run', 'distance_duration', ['cardio'], ['quads', 'calves'], 'none'],
  ['bike', 'Bike', 'distance_duration', ['cardio'], ['quads'], 'machine'],
  ['row_erg', 'Rowing Machine', 'distance_duration', ['cardio'], ['back', 'quads'], 'machine']
].map(([id, name, tracking, primary, secondary, equipment]) => ({
  id, name, tracking, muscles: { primary, secondary }, equipment
}));

/** Built-in exercises merged with the user's own (custom ones win on the same id). */
let exerciseIndex = new Map(BUILT_IN_EXERCISES.map(e => [e.id, e]));

function setCustomExercises(customList) {
  exerciseIndex = new Map(BUILT_IN_EXERCISES.map(e => [e.id, e]));
  (customList || []).forEach(e => exerciseIndex.set(e.id, e));
}

function getExercise(id) {
  return exerciseIndex.get(id) || { id, name: id, tracking: 'weight_reps', muscles: { primary: [], secondary: [] } };
}

function allExercises() {
  return [...exerciseIndex.values()].filter(e => !e.archived);
}
