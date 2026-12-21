/* Routine registry. Built-in routines live one per file in routines/ and call
   registerRoutine(). Custom routines come from storage. */

const BUILT_IN_ROUTINES = [];
let customRoutines = [];

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Fill in ids and defaults so the rest of the app can rely on them. */
function normalizeRoutine(routine) {
  const r = structuredClone(routine);
  r.variants = r.variants || [];
  r.restPresetsSec = r.restPresetsSec || [60, 90, 120, 180];
  r.days = (r.days || []).map((day, d) => {
    const blocks = (day.blocks || []).map((block, b) => {
      const blockId = block.id || `b${b + 1}`;
      return {
        ...block,
        id: blockId,
        type: block.type || (block.items && block.items.length > 1 ? 'superset' : 'straight'),
        items: (block.items || []).map((item, i) => ({ ...item, id: item.id || `${blockId}i${i + 1}`, sets: item.sets || 1, target: item.target || {} }))
      };
    });
    return { ...day, id: day.id || `d${d + 1}`, shortName: day.shortName || day.name, blocks };
  });
  return r;
}

function registerRoutine(routine) {
  BUILT_IN_ROUTINES.push(normalizeRoutine(routine));
}

function setCustomRoutines(list) {
  customRoutines = (list || []).map(normalizeRoutine);
}

function allRoutines() {
  return [...BUILT_IN_ROUTINES, ...customRoutines].filter(r => !r.archived);
}

function getRoutine(id) {
  return allRoutines().find(r => r.id === id) || BUILT_IN_ROUTINES[0];
}

function getDay(routine, dayId) {
  return routine.days.find(d => d.id === dayId) || routine.days[0];
}

/** The day planned for today's weekday, else the first day. */
function dayForToday(routine, date = new Date()) {
  const today = routine.days.find(d => d.weekday === date.getDay());
  return (today || routine.days[0]).id;
}

/** The exercise an item uses in a variant (its swap, if it has one). */
function itemExercise(item, variantId) {
  const id = (item.swaps && variantId && item.swaps[variantId]) || item.exerciseId;
  return getExercise(id);
}

function dayItems(day) {
  return day.blocks.flatMap(block => block.items.map(item => ({ block, item })));
}

function isCardioOnly(day) {
  return dayItems(day).every(({ item }) => getExercise(item.exerciseId).tracking === 'distance_duration');
}

/** Every exercise id a routine can use, in order, including swaps. */
function routineExerciseIds(routine) {
  const ids = [];
  routine.days.forEach(day => dayItems(day).forEach(({ item }) => {
    [item.exerciseId, ...Object.values(item.swaps || {})].forEach(id => { if (!ids.includes(id)) ids.push(id); });
  }));
  return ids;
}
