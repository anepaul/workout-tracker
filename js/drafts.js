/* =========================================================================
   3b. UNSAVED WORKOUT DRAFTS (autosaved as you type)
   ========================================================================= */
const DRAFT_PREFIX = 'hat_draft_';
const DRAFT_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const DRAFT_RESUME_MS = 12 * 60 * 60 * 1000;

function currentPlan() {
  return WORKOUT_PLAN.find(d => d.id === selectedDayId);
}

function draftKey(plan) {
  return DRAFT_PREFIX + plan.id + '_' + (plan.type === 'lifting' ? workoutMode : 'run');
}

function readDraft(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}

function allDraftKeys() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(DRAFT_PREFIX)) keys.push(k);
    }
  } catch (e) {}
  return keys;
}

function pruneDrafts() {
  const now = Date.now();
  allDraftKeys().forEach(k => {
    const d = readDraft(k);
    if (!d || !d.updatedAt || now - d.updatedAt > DRAFT_MAX_AGE_MS) {
      try { localStorage.removeItem(k); } catch (e) {}
    }
  });
}

function findRecentDraft() {
  let best = null;
  allDraftKeys().forEach(k => {
    const d = readDraft(k);
    if (d && d.updatedAt && Date.now() - d.updatedAt < DRAFT_RESUME_MS && (!best || d.updatedAt > best.updatedAt)) best = d;
  });
  return best;
}

function saveDraft() {
  const plan = currentPlan();
  if (!plan) return;
  const notes = document.getElementById('session-notes').value;
  const draft = { dayId: plan.id, mode: workoutMode, updatedAt: Date.now(), notes, sets: {}, run: null };
  let hasData = notes.trim() !== '';

  if (plan.type === 'run') {
    const durEl = document.getElementById('run-duration');
    const hrEl = document.getElementById('run-hr');
    if (!durEl || !hrEl) return;
    draft.run = { duration: durEl.value, hr: hrEl.value };
    if (durEl.value || hrEl.value) hasData = true;
  } else {
    document.querySelectorAll('.set-row').forEach(row => {
      const w = row.querySelector('.set-weight').value;
      const r = row.querySelector('.set-reps').value;
      const rir = row.querySelector('.set-rir').value;
      const done = row.querySelector('.set-check').dataset.done === 'true';
      if (w || r || rir || done) {
        draft.sets[`${row.dataset.exIdx}_${row.dataset.setIdx}`] = { w, r, rir, done };
        hasData = true;
      }
    });
  }

  try {
    if (hasData) localStorage.setItem(draftKey(plan), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(plan));
  } catch (e) {}
}

function restoreDraft(plan) {
  const draft = readDraft(draftKey(plan));
  if (!draft) return;
  document.getElementById('session-notes').value = draft.notes || '';
  if (plan.type === 'run') {
    if (draft.run) {
      document.getElementById('run-duration').value = draft.run.duration || '';
      document.getElementById('run-hr').value = draft.run.hr || '';
    }
    return;
  }
  document.querySelectorAll('.set-row').forEach(row => {
    const saved = draft.sets && draft.sets[`${row.dataset.exIdx}_${row.dataset.setIdx}`];
    if (!saved) return;
    row.querySelector('.set-weight').value = saved.w || '';
    row.querySelector('.set-reps').value = saved.r || '';
    row.querySelector('.set-rir').value = saved.rir || '';
    setCheckState(row.querySelector('.set-check'), !!saved.done);
  });
}

function clearDraft(plan) {
  try { localStorage.removeItem(draftKey(plan)); } catch (e) {}
}

function setupWorkoutAutosave() {
  const trainTab = document.getElementById('tab-train');
  trainTab.addEventListener('input', saveDraft);
  trainTab.addEventListener('change', saveDraft);
  window.addEventListener('pagehide', saveDraft);
}
