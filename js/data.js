/* =========================================================================
   9. DATA TAB: EXPORT JSON, IMPORT JSON, EXPORT CSV, CLEAR DB
   ========================================================================= */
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
  statusEl.className = `text-sm font-bold mt-2 ${persisted || standalone ? 'text-ios-green' : 'text-ios-orange'}`;

  if (standalone) {
    document.getElementById('storage-tip').className = 'bg-ios-green/10 border border-ios-green/30 rounded-2xl p-4 space-y-1.5';
    document.getElementById('storage-tip-title').className = 'flex items-center gap-2 text-ios-green font-bold text-xs uppercase tracking-wider';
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
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'HybridAthleteTracker',
    sessions: allSessions
  };
  const result = await saveOrShareFile(JSON.stringify(payload, null, 2), `hybrid_tracker_backup_${localDateStr(new Date())}.json`, 'application/json');
  if (result !== 'cancelled') showToast('JSON backup exported.');
}

async function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const sessionsToImport = Array.isArray(parsed) ? parsed : parsed.sessions;
    if (!Array.isArray(sessionsToImport)) throw new Error('Invalid backup format.');

    for (const s of sessionsToImport) {
      if (s.id && s.timestamp) await LocalDB.saveSession(s);
    }
    allSessions = await LocalDB.getAllSessions();
    updateDataTabStats();
    renderActiveWorkout();
    showToast(`Imported ${sessionsToImport.length} sessions.`);
  } catch (err) {
    showToast('Import failed: ' + err.message, true);
  } finally {
    event.target.value = '';
  }
}

function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function exportCSV() {
  const rows = [['Date', 'Day', 'Workout', 'Mode', 'Exercise', 'Set', 'Weight (lbs)', 'Reps', 'RIR', 'Run Duration (min)', 'Avg HR (bpm)', 'Notes']];
  allSessions.forEach(s => {
    const date = localDateStr(new Date(s.timestamp));
    const safeNotes = `"${(s.notes || '').replace(/"/g, '""')}"`;
    if (s.type === 'run') {
      rows.push([date, s.dayName, s.title, 'Outdoor', '5km Zone 2 Run', '', '', '', '', s.runData.duration, s.runData.avgHr || '', safeNotes]);
    } else {
      s.exercises.forEach(ex => {
        ex.sets.forEach(st => {
          rows.push([date, s.dayName, s.title, s.mode, `"${ex.name}"`, st.set, st.weight, st.reps, st.rir ?? '', '', '', safeNotes]);
        });
      });
    }
  });
  const csvString = rows.map(r => r.join(',')).join('\n');
  const result = await saveOrShareFile(csvString, `hybrid_athlete_log_${localDateStr(new Date())}.csv`, 'text/csv');
  if (result !== 'cancelled') showToast('CSV spreadsheet exported.');
}

function promptClearDatabase() {
  openModal('Clear All Local Data?', 'This will permanently erase every workout saved on this device. Export a JSON backup first if you want to keep your history.', async () => {
    await LocalDB.clearAll();
    allSessions = [];
    updateDataTabStats();
    renderActiveWorkout();
    showToast('Local database cleared.');
  });
}
