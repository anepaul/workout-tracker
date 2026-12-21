/* =========================================================================
   3. APP STATE & INITIALIZATION
   ========================================================================= */
let currentTab = 'train';
let selectedDayId = 'mon';
let workoutMode = 'gym'; // 'gym' | 'home'
let allSessions = [];
let trendMetric = 'maxWeight'; // 'maxWeight' | 'est1RM'
let trendsChart = null;
let pendingModalAction = null;

// Rest Timer State (counts down to a fixed end time, so it stays right if the phone locks)
let timerSeconds = 120;
let timerRemaining = 120;
let timerEndAt = null;
let timerInterval = null;
let timerRunning = false;

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

window.addEventListener('DOMContentLoaded', async () => {
  // Auto-select today's day of week (Mon=1 .. Sat=6, Sun defaults to Mon)
  const dow = new Date().getDay();
  const dowMap = { 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
  if (dowMap[dow]) selectedDayId = dowMap[dow];

  // Reopen an unfinished workout (e.g. if iOS closed the app between sets)
  pruneDrafts();
  const recent = findRecentDraft();
  if (recent && WORKOUT_PLAN.some(d => d.id === recent.dayId)) {
    selectedDayId = recent.dayId;
    if (recent.mode === 'gym' || recent.mode === 'home') workoutMode = recent.mode;
  }

  try {
    await LocalDB.init();
    allSessions = await LocalDB.getAllSessions();
  } catch (err) {
    showToast('Storage error: ' + err.message, true);
  }

  renderDaySelector();
  renderActiveWorkout();
  populateTrendsDropdown();
  updateDataTabStats();
  setupStorageStatus();
  setupWorkoutAutosave();
  setupKeyboardHandling();
  if (recent) showToast('Picked up your unsaved workout.');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function setupKeyboardHandling() {
  const isField = el => el && el.matches && el.matches('input:not([type="file"]), textarea, select');
  document.addEventListener('focusin', e => {
    if (isField(e.target)) document.body.classList.add('keyboard-open');
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!isField(document.activeElement)) document.body.classList.remove('keyboard-open');
    }, 60);
  });
}
