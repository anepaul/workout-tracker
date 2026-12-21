/* =========================================================================
   5. TRAIN TAB: RENDERING & LOGGING
   ========================================================================= */
function renderDaySelector() {
  const container = document.getElementById('day-selector');
  container.innerHTML = WORKOUT_PLAN.map(day => {
    const active = day.id === selectedDayId;
    return `
      <button onclick="selectDay('${day.id}')" class="shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold border transition active:scale-95 ${
        active
          ? 'bg-ios-blue border-ios-blue text-white shadow-md shadow-ios-blue/25'
          : 'bg-ios-card border-ios-border/60 text-ios-gray hover:text-white'
      }">
        ${day.shortLabel}
      </button>
    `;
  }).join('');
}

function selectDay(dayId) {
  selectedDayId = dayId;
  renderDaySelector();
  renderActiveWorkout();
}

function setWorkoutMode(mode) {
  workoutMode = mode;
  renderActiveWorkout();
}

function getPreviousExerciseData(exerciseId) {
  for (const session of allSessions) {
    if (session.type === 'lifting' && session.exercises) {
      const found = session.exercises.find(e => e.exerciseId === exerciseId);
      if (found && found.sets && found.sets.length > 0) return found.sets;
    }
  }
  return null;
}

function getPreviousRunData() {
  return allSessions.find(s => s.type === 'run') || null;
}

function renderActiveWorkout() {
  const plan = WORKOUT_PLAN.find(d => d.id === selectedDayId);
  document.getElementById('workout-day-badge').textContent = plan.dayName;
  document.getElementById('workout-title').textContent = plan.title;
  document.getElementById('workout-focus').textContent = plan.focus;
  document.getElementById('session-notes').value = '';

  // Show/Hide Gym-Home toggle
  const toggleEl = document.getElementById('mode-toggle-container');
  if (plan.type === 'lifting') {
    toggleEl.classList.remove('hidden');
    document.getElementById('btn-mode-gym').className = `px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
      workoutMode === 'gym' ? 'bg-ios-elevated text-white' : 'text-ios-gray'
    }`;
    document.getElementById('btn-mode-home').className = `px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
      workoutMode === 'home' ? 'bg-ios-elevated text-white' : 'text-ios-gray'
    }`;
  } else {
    toggleEl.classList.add('hidden');
  }

  const container = document.getElementById('workout-exercises');

  if (plan.type === 'run') {
    const prevRun = getPreviousRunData();
    const prevText = prevRun
      ? `Last 5km: ${prevRun.runData.duration} mins • ${prevRun.runData.avgHr || '--'} bpm (${new Date(prevRun.timestamp).toLocaleDateString()})`
      : 'No previous 5km run logged yet.';

    container.innerHTML = `
      <div class="bg-ios-card border border-ios-border/60 rounded-2xl p-4 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-white">5km Zone 2 Run</h3>
          <span class="text-[11px] font-bold text-ios-green bg-ios-green/15 px-2.5 py-0.5 rounded-full">Aerobic</span>
        </div>
        <p class="text-xs text-ios-gray">${prevText}</p>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-ios-gray mb-1.5">Duration (mins)</label>
            <input id="run-duration" type="number" step="0.1" inputmode="decimal" enterkeyhint="next" placeholder="${prevRun ? prevRun.runData.duration : '28.0'}" class="w-full bg-black border border-ios-border/80 rounded-xl px-3 py-3 text-base font-bold text-white focus:outline-none focus:border-ios-blue" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-ios-gray mb-1.5">Avg HR (bpm)</label>
            <input id="run-hr" type="number" inputmode="numeric" enterkeyhint="done" placeholder="${prevRun && prevRun.runData.avgHr ? prevRun.runData.avgHr : '142'}" class="w-full bg-black border border-ios-border/80 rounded-xl px-3 py-3 text-base font-bold text-white focus:outline-none focus:border-ios-blue" />
          </div>
        </div>
      </div>
    `;
    restoreDraft(plan);
    return;
  }

  // Render Lifting Exercises
  container.innerHTML = plan.exercises.map((ex, exIdx) => {
    const displayName = workoutMode === 'gym' ? ex.gym : ex.home;
    const prevSets = getPreviousExerciseData(ex.id);

    let setsRows = '';
    for (let s = 0; s < ex.sets; s++) {
      const prev = prevSets && prevSets[s] ? `${prevSets[s].weight || 0}×${prevSets[s].reps || 0}` : '—';
      const prevWeightPh = prevSets && prevSets[s] && prevSets[s].weight ? prevSets[s].weight : 'lbs';
      const prevRepsPh = prevSets && prevSets[s] && prevSets[s].reps ? prevSets[s].reps : ex.reps.split('-')[0];

      setsRows += `
        <div class="set-grid py-1.5 set-row" data-ex-idx="${exIdx}" data-set-idx="${s}">
          <div class="text-center text-xs font-bold text-ios-gray">${s + 1}</div>
          <div class="text-center text-[11px] font-medium text-ios-gray truncate">${prev}</div>
          <input type="number" step="0.5" inputmode="decimal" enterkeyhint="next" aria-label="Set ${s + 1} weight" placeholder="${prevWeightPh}" class="set-weight w-full min-w-0 bg-black border border-ios-border/70 rounded-lg py-2 px-1 text-center text-base font-semibold text-white placeholder-ios-gray/50 focus:outline-none focus:border-ios-blue" />
          <input type="number" inputmode="numeric" enterkeyhint="next" aria-label="Set ${s + 1} reps" placeholder="${prevRepsPh}" class="set-reps w-full min-w-0 bg-black border border-ios-border/70 rounded-lg py-2 px-1 text-center text-base font-semibold text-white placeholder-ios-gray/50 focus:outline-none focus:border-ios-blue" />
          <input type="number" step="0.5" inputmode="decimal" enterkeyhint="next" aria-label="Set ${s + 1} reps in reserve" placeholder="${ex.rir}" class="set-rir w-full min-w-0 bg-black border border-ios-border/70 rounded-lg py-2 px-1 text-center text-base font-semibold text-white placeholder-ios-gray/50 focus:outline-none focus:border-ios-blue" />
          <div class="flex justify-center">
            <button type="button" onclick="toggleSetComplete(this)" aria-label="Mark set ${s + 1} done" aria-pressed="false" class="set-check w-10 h-10 rounded-xl bg-ios-elevated border border-ios-border flex items-center justify-center text-ios-gray transition active:scale-90" data-done="false">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
            </button>
          </div>
        </div>
      `;
    }

    return `
      <div class="bg-ios-card border border-ios-border/60 rounded-2xl p-4 space-y-2.5 exercise-card" data-ex-id="${ex.id}" data-ex-name="${escapeHtml(displayName)}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-sm font-bold text-white">${displayName}</h3>
              ${ex.superset ? `<span class="text-[10px] font-bold uppercase tracking-wider text-ios-purple bg-ios-purple/15 px-2 py-0.5 rounded-full">${ex.superset}</span>` : ''}
            </div>
            <p class="text-[11px] text-ios-gray mt-0.5">${ex.sets} sets × ${ex.reps} reps • Target ${ex.rir} RIR</p>
          </div>
        </div>
        ${ex.note ? `<p class="text-[11px] text-ios-orange/90 bg-ios-orange/10 border border-ios-orange/20 rounded-lg px-2.5 py-1.5">${ex.note}</p>` : ''}

        <!-- Column Headers -->
        <div class="set-grid text-[10px] font-bold uppercase tracking-wider text-ios-gray pt-1 border-b border-ios-border/40 pb-1">
          <div class="text-center">Set</div>
          <div class="text-center">Prev</div>
          <div class="text-center">Lbs</div>
          <div class="text-center">Reps</div>
          <div class="text-center">RIR</div>
          <div class="text-center">✓</div>
        </div>
        <div class="divide-y divide-ios-border/30">${setsRows}</div>
      </div>
    `;
  }).join('');
  restoreDraft(plan);
}

function setCheckState(btn, done) {
  btn.dataset.done = done.toString();
  btn.setAttribute('aria-pressed', done.toString());
  btn.classList.toggle('bg-ios-elevated', !done);
  btn.classList.toggle('border-ios-border', !done);
  btn.classList.toggle('text-ios-gray', !done);
  btn.classList.toggle('bg-ios-green', done);
  btn.classList.toggle('border-ios-green', done);
  btn.classList.toggle('text-black', done);
}

function toggleSetComplete(btn) {
  setCheckState(btn, btn.dataset.done !== 'true');
  saveDraft();
}

async function finishAndSaveWorkout() {
  const plan = WORKOUT_PLAN.find(d => d.id === selectedDayId);
  const notes = document.getElementById('session-notes').value.trim();

  const session = {
    id: 'sess_' + Date.now(),
    timestamp: Date.now(),
    dayId: plan.id,
    dayName: plan.dayName,
    title: plan.title,
    type: plan.type,
    mode: plan.type === 'lifting' ? workoutMode : 'outdoor',
    notes: notes
  };

  if (plan.type === 'run') {
    const duration = parseFloat(document.getElementById('run-duration').value);
    const avgHr = parseInt(document.getElementById('run-hr').value, 10) || null;
    if (!duration || duration <= 0) {
      showToast('Enter your 5km run duration (mins) to save.', true);
      return;
    }
    session.runData = { duration, avgHr };
  } else {
    const cards = document.querySelectorAll('.exercise-card');
    const loggedExercises = [];
    let hasAnyData = false;

    cards.forEach(card => {
      const exId = card.dataset.exId;
      const exName = card.dataset.exName;
      const rows = card.querySelectorAll('.set-row');
      const sets = [];

      rows.forEach((row, idx) => {
        const w = parseFloat(row.querySelector('.set-weight').value);
        const r = parseInt(row.querySelector('.set-reps').value, 10);
        const rir = parseFloat(row.querySelector('.set-rir').value);
        const done = row.querySelector('.set-check').dataset.done === 'true';

        if (!isNaN(w) || !isNaN(r) || done) {
          hasAnyData = true;
          sets.push({
            set: idx + 1,
            weight: isNaN(w) ? 0 : w,
            reps: isNaN(r) ? 0 : r,
            rir: isNaN(rir) ? null : rir,
            done
          });
        }
      });

      if (sets.length > 0) {
        loggedExercises.push({ exerciseId: exId, name: exName, sets });
      }
    });

    if (!hasAnyData) {
      showToast('Log at least one set before saving.', true);
      return;
    }
    session.exercises = loggedExercises;
  }

  try {
    await LocalDB.saveSession(session);
    clearDraft(plan);
    allSessions = await LocalDB.getAllSessions();
    showToast('Workout saved!');
    renderActiveWorkout(); // Refresh placeholders with new PRs/prev data
    updateDataTabStats();
  } catch (err) {
    showToast('Failed to save: ' + err.message, true);
  }
}
