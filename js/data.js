/* Data screen: storage status, JSON backups (docs/DATA_MODEL.md, "Backup file"), CSV export, clearing. */

function updateDataTabStats() {
  document.getElementById('data-session-count').textContent = allSessions.length;
}

// Ask the browser to protect saved workouts from automatic cleanup, and explain where data lives
async function setupStorageStatus() {
  let persisted = false;
  try {
    if (navigator.storage && navigator.storage.persist) {
      persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    }
  } catch (e) {}

  const standalone = isStandalone();
  const statusEl = document.getElementById('data-storage-status');
  statusEl.textContent = persisted ? 'Protected' : (standalone ? 'Home Screen app' : 'This browser only');
  statusEl.className = `text-sm font-bold mt-2 ${persisted || standalone ? 'text-neon-green' : 'text-neon-orange'}`;

  if (standalone) {
    document.getElementById('storage-tip').className = 'bg-neon-green/10 border border-neon-green/30 rounded-2xl p-4 space-y-1.5';
    document.getElementById('storage-tip-title').className = 'flex items-center gap-2 text-neon-green font-bold text-xs uppercase tracking-wider';
    document.getElementById('storage-tip-heading').textContent = 'Running from your Home Screen';
    document.getElementById('storage-tip-body').textContent = 'Your workouts stay on this iPhone and work offline. They are kept apart from Safari, and deleting this app from the Home Screen deletes them, so export a JSON backup now and then.';
  } else if (!isIOS) {
    document.getElementById('storage-tip-heading').textContent = 'Back up your log';
    document.getElementById('storage-tip-body').textContent = 'Workouts are saved in this browser on this device only. Export a JSON backup now and then, and import it to move your log to another device.';
  }
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// On iPhone, open the share sheet (Save to Files, AirDrop, Mail...). Elsewhere, download.
async function saveOrShareFile(content, filename, mimeType) {
  if (isIOS && navigator.share && navigator.canShare) {
    try {
      const file = new File([content], filename, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return 'shared';
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }
  downloadFile(content, filename, mimeType);
  return 'downloaded';
}

async function exportJSON() {
  const backup = await Store.snapshot();
  const result = await saveOrShareFile(JSON.stringify(backup, null, 2), `workout_backup_${localDateStr()}.json`, 'application/json');
  if (result !== 'cancelled') showToast('JSON backup exported.');
}

/** "2 workouts", "1 rampage", "2 workouts and 1 rampage". */
function sessionCount(sessions) {
  const rampages = sessions.filter(s => s.kind === 'challenge').length;
  const workouts = sessions.length - rampages;
  return [workouts && plural(workouts, 'workout'), rampages && plural(rampages, 'rampage')].filter(Boolean).join(' and ') || plural(0, 'workout');
}

async function importJSON(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  let plan;
  try {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch (e) { throw new Error("This file isn't a backup from this app."); }
    plan = await planImport(readBackup(parsed));
  } catch (err) {
    showToast('Import failed: ' + err.message, true);
    return;
  }

  const finish = async (useFileCopies) => {
    try {
      const written = await applyImport(plan, { useFileCopies });
      await reloadData();
      const sessions = [...plan.fresh.sessions, ...(useFileCopies ? plan.conflicts.sessions : [])];
      showToast(written ? `Imported ${sessionCount(sessions)}.` : 'Nothing new to import.');
    } catch (err) {
      showToast('Import failed: ' + err.message, true);
    }
  };

  const conflictingSessions = plan.conflicts.sessions.length;
  const conflictingOther = RECORD_STORES.reduce((n, name) => n + (name === 'sessions' ? 0 : plan.conflicts[name].length), 0);
  if (!conflictingSessions && !conflictingOther) return finish(false);

  const parts = [conflictingSessions && sessionCount(plan.conflicts.sessions), conflictingOther && `${conflictingOther} other item${conflictingOther === 1 ? '' : 's'}`].filter(Boolean);
  openModal({
    title: 'Already on this phone',
    message: `${parts.join(' and ')} in this file already exist here with different details. Everything else will be added either way.`,
    confirmLabel: "Use the file's",
    cancelLabel: 'Keep mine',
    danger: false,
    onConfirm: () => finish(true),
    onCancel: () => finish(false)
  });
}

async function exportCSV() {
  const unit = settings.weightUnit;
  const rows = [['Date', 'Routine', 'Day', 'Variant', 'Exercise', 'Set', 'Set Type', 'Weight', 'Weight Unit', 'Reps', 'RIR', 'Distance', 'Distance Unit', 'Duration (s)', 'Avg HR (bpm)', 'Done', 'Notes']];
  [...allSessions].reverse().forEach(s => {
    if (s.kind === 'challenge') { // one row per rampage: the score goes under Reps, or Duration for a hold
      const c = challengeOf(s);
      const hold = c && c.mode === 'hold';
      const name = (c && c.name) || s.challengeName || s.challengeId;
      rows.push([s.localDate, 'Rampage', name, '', name, 1, 'challenge',
        '', '', hold ? '' : s.score, '', '', '', hold ? s.score : '', '', 'yes', s.notes || '']);
      return;
    }
    s.entries.forEach(e => e.sets.forEach((st, i) => {
      rows.push([s.localDate, s.routineName, s.dayName, s.variant || '', e.exerciseName, i + 1, st.type,
        st.weight ?? '', st.weight != null ? (st.weightUnit || unit) : '', st.reps ?? '', st.rir ?? '',
        st.distance ?? '', st.distanceUnit || '', st.durationSec ?? '', st.avgHr ?? '', st.done ? 'yes' : 'no', s.notes]);
    }));
  });
  const result = await saveOrShareFile(rows.map(csvRow).join('\n'), `workout_log_${localDateStr()}.csv`, 'text/csv');
  if (result !== 'cancelled') showToast('CSV spreadsheet exported.');
}

function promptClearDatabase() {
  openModal({
    title: 'Clear All Local Data?',
    message: 'This permanently erases every workout, custom routine and setting on this device. Export a JSON backup first if you want to keep them.',
    confirmLabel: 'Erase',
    onConfirm: async () => {
      await Store.clearData();
      await reloadData();
      showToast('Local database cleared.');
    }
  });
}
