/* App state and startup. Loaded last: every other file only defines things. */

let allSessions = [];
let settings = { ...DEFAULT_SETTINGS };
let activeRoutine = null;
let selectedDayId = null;
let variantId = null;
let workoutStartedAt = null; // when the first set of the workout on screen was logged
let purchases = [];
let career = null; // computeCareer(allSessions): cash, rank, heat... (js/game.js)

function refreshCareer() {
  career = computeCareer(allSessions, { weeklyGoal: settings.weeklyGoal });
}

/** Re-read everything from storage and redraw. Used at startup, after imports and after clearing. */
async function reloadData() {
  const [sessions, savedSettings, customExercises, routines, bought] = await Promise.all([
    Store.getSessions(), Store.getSettings(), Store.getAll('exercises'), Store.getAll('routines'), Store.getAll('purchases')
  ]);
  allSessions = sessions;
  settings = savedSettings;
  purchases = bought;
  applyMotionSetting();
  refreshCareer();
  applyCosmetics();
  setCustomExercises(customExercises);
  setCustomRoutines(routines);
  useRoutine(settings.activeRoutineId);
  renderAll();
}

/** Switch the workout screen to a routine, keeping the day and variant if they still exist. */
function useRoutine(routineId) {
  activeRoutine = getRoutine(routineId);
  if (!activeRoutine.days.some(d => d.id === selectedDayId)) selectedDayId = dayForToday(activeRoutine);
  if (!activeRoutine.variants.some(v => v.id === variantId)) variantId = activeRoutine.variants[0]?.id ?? null;
}

function renderAll() {
  setHeader('train');
  renderHud();
  renderDaySelector();
  renderActiveWorkout();
  renderTimerPresets();
  renderRampages();
  renderSettings();
}

/** Reopen an unfinished workout (e.g. if iOS closed the app between sets). */
function resumeRecentDraft() {
  pruneDrafts();
  const recent = findRecentDraft();
  if (!recent || recent.routineId !== activeRoutine.id || !activeRoutine.days.some(d => d.id === recent.dayId)) return false;
  selectedDayId = recent.dayId;
  if (recent.variant && activeRoutine.variants.some(v => v.id === recent.variant)) variantId = recent.variant;
  return true;
}

window.addEventListener('DOMContentLoaded', async () => {
  try {
    await Store.open();
    await cleanUpLegacyData();
    await reloadData();
    if (resumeRecentDraft()) {
      renderAll();
      showToast('Picked up your unsaved workout.');
    }
  } catch (err) {
    if (!activeRoutine) useRoutine(settings.activeRoutineId);
    if (!career) refreshCareer();
    renderAll();
    showToast('Storage error: ' + err.message, true);
  }
  setupStorageStatus();
  setupWorkoutAutosave();
  setupKeyboardHandling();
  document.documentElement.dataset.ready = 'true';
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
