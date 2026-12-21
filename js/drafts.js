/* Unfinished workouts, autosaved to localStorage as you type, one per routine/day/variant.
   A draft is a session (collectSession({ forDraft: true })) plus updatedAt. */

const DRAFT_PREFIX = 'wt:draft:';
const DRAFT_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const DRAFT_RESUME_MS = 12 * 60 * 60 * 1000;

function draftKey() {
  return `${DRAFT_PREFIX}${activeRoutine.id}:${selectedDayId}:${currentVariant() || '-'}`;
}

function readDraft(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}

function allDraftKeys() {
  try { return Object.keys(localStorage).filter(k => k.startsWith(DRAFT_PREFIX)); } catch (e) { return []; }
}

function draftHasData(draft) {
  return draft.notes !== '' || draft.entries.some(e => e.sets.some(s =>
    s.done || s.weight != null || s.reps != null || s.rir != null || (e.tracking !== 'distance_duration' && s.durationSec != null)
  ));
}

function saveDraft() {
  if (!activeRoutine) return;
  const draft = collectSession({ forDraft: true });
  try {
    if (!draftHasData(draft)) {
      localStorage.removeItem(draftKey());
      workoutStartedAt = null;
      return;
    }
    workoutStartedAt = workoutStartedAt ?? Date.now();
    draft.startedAt = workoutStartedAt;
    draft.updatedAt = Date.now();
    localStorage.setItem(draftKey(), JSON.stringify(draft));
  } catch (e) {}
}

/** Put a saved draft back on screen. Sets go back by position, only onto the same exercise. */
function restoreDraft() {
  const draft = readDraft(draftKey());
  if (!draft) return;
  workoutStartedAt = draft.startedAt ?? null;
  document.getElementById('session-notes').value = draft.notes || '';
  const valueOf = v => (v === null || v === undefined ? '' : v);
  draft.entries.forEach(entry => {
    const card = document.querySelector(`#workout-exercises .exercise-card[data-item-id="${CSS.escape(entry.itemId)}"]`);
    if (!card || card.dataset.exId !== entry.exerciseId) return;
    if (entry.tracking === 'distance_duration') {
      const s = entry.sets[0] || {};
      if (s.distance != null) card.querySelector('.cardio-distance').value = s.distance;
      card.querySelector('.cardio-duration').value = s.durationSec != null ? s.durationSec / 60 : '';
      card.querySelector('.cardio-hr').value = valueOf(s.avgHr);
      if (s.hitTarget != null) card.dataset.hitTarget = String(s.hitTarget);
      return;
    }
    card.querySelectorAll('.set-row').forEach((row, i) => {
      const s = entry.sets[i];
      if (!s) return;
      if (entry.tracking === 'duration') {
        row.querySelector('.set-duration').value = valueOf(s.durationSec);
      } else {
        row.querySelector('.set-weight').value = valueOf(s.weight);
        row.querySelector('.set-reps').value = valueOf(s.reps);
        row.querySelector('.set-rir').value = valueOf(s.rir);
      }
      setCheckState(row.querySelector('.set-check'), !!s.done);
      // A repeat or a copy from the set before restores as exactly what is in the row now.
      if (s.prefilled) markRow(row, 'prefilled');
      if (s.autofill) markRow(row, 'autofill');
      if (s.hitTarget != null) row.dataset.hitTarget = String(s.hitTarget);
      showAutofill(row);
    });
  });
}

function clearDraft() {
  try { localStorage.removeItem(draftKey()); } catch (e) {}
  workoutStartedAt = null;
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

/** The most recently touched draft from the last 12 hours, if any. */
function findRecentDraft() {
  return allDraftKeys().map(readDraft)
    .filter(d => d && d.updatedAt && Date.now() - d.updatedAt < DRAFT_RESUME_MS)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
}

function setupWorkoutAutosave() {
  const trainTab = document.getElementById('tab-train');
  trainTab.addEventListener('input', e => { showAutofill(e.target.closest('.set-row')); saveDraft(); });
  trainTab.addEventListener('change', saveDraft);
  window.addEventListener('pagehide', saveDraft);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveDraft(); });
}
