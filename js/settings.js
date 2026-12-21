/* Settings screen: choose a routine, units, and (in js/data.js) backups. */

function isBuiltInRoutine(id) {
  return BUILT_IN_ROUTINES.some(r => r.id === id);
}

function renderSettings() {
  renderRoutineList();
  renderUnitToggle();
  document.getElementById('sound-toggle').checked = !!settings.sound;
  document.getElementById('motion-toggle').checked = motionReduced();
  document.getElementById('weekly-goal').value = String(settings.weeklyGoal);
  updateDataTabStats();
}

/** Reduce motion when the user asked to, or (if they never chose) when the phone asks. */
function applyMotionSetting() {
  const reduce = settings.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('reduce-motion', !!reduce);
}

async function setReducedMotion(on) {
  await updateSetting('reducedMotion', on);
  applyMotionSetting();
}

async function setWeeklyGoal(value) {
  await updateSetting('weeklyGoal', Number(value));
  refreshCareer();
  renderHud();
}

function renderRoutineList() {
  const smallBtn = 'text-xs font-semibold px-3 py-2 rounded-lg active:scale-95 transition';
  document.getElementById('routine-list').innerHTML = allRoutines().map(r => {
    const active = r.id === activeRoutine.id;
    const builtIn = isBuiltInRoutine(r.id);
    return `
      <div data-routine-id="${escapeHtml(r.id)}" class="rounded-xl border p-3 space-y-2 ${active ? 'border-neon-pink bg-neon-pink/10' : 'border-neon-border/60 bg-black/40'}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-sm font-bold text-white">${escapeHtml(r.name)}</p>
            <p class="text-xs text-neon-gray">${escapeHtml(r.description || `${r.days.length} days`)}</p>
          </div>
          ${active
            ? '<span class="shrink-0 text-[11px] font-bold uppercase tracking-wider text-neon-pink bg-neon-pink/15 px-2.5 py-1 rounded-full">Active</span>'
            : `<button onclick="setActiveRoutine(this.dataset.id)" data-id="${escapeHtml(r.id)}" class="shrink-0 bg-neon-hot text-white ${smallBtn}">Use</button>`}
        </div>
        <div class="flex gap-2">
          ${builtIn ? '' : `<button onclick="openRoutineEditor(this.dataset.id)" data-id="${escapeHtml(r.id)}" class="bg-neon-elevated text-white ${smallBtn}">Edit</button>`}
          <button onclick="openRoutineEditor(this.dataset.id, { copy: true })" data-id="${escapeHtml(r.id)}" class="bg-neon-elevated text-white ${smallBtn}">Copy</button>
          ${builtIn ? '' : `<button onclick="promptDeleteRoutine(this.dataset.id)" data-id="${escapeHtml(r.id)}" class="text-neon-red ${smallBtn}">Delete</button>`}
        </div>
      </div>`;
  }).join('');
}

function renderUnitToggle() {
  ['lb', 'kg'].forEach(u => {
    document.getElementById(`unit-${u}`).className = `px-4 py-2 rounded-lg text-xs font-semibold transition ${settings.weightUnit === u ? 'bg-neon-elevated text-white' : 'text-neon-gray'}`;
  });
}

async function updateSetting(name, value) {
  settings[name] = value;
  await Store.setSetting(name, value);
}

async function setActiveRoutine(id) {
  saveDraft();
  await updateSetting('activeRoutineId', id);
  useRoutine(id);
  renderAll();
}

async function setWeightUnit(unit) {
  saveDraft();
  await updateSetting('weightUnit', unit);
  renderActiveWorkout();
  renderUnitToggle();
}

function promptDeleteRoutine(id) {
  const routine = getRoutine(id);
  openModal({
    title: `Delete ${routine.name}?`,
    message: 'The routine is removed from this list. Workouts you logged with it stay in your history.',
    confirmLabel: 'Delete',
    onConfirm: async () => {
      const stored = (await Store.getAll('routines')).find(r => r.id === id);
      if (stored) await Store.put('routines', { ...stored, archived: true });
      setCustomRoutines(await Store.getAll('routines'));
      if (activeRoutine.id === id) await setActiveRoutine(DEFAULT_SETTINGS.activeRoutineId);
      renderSettings();
      showToast('Routine deleted.');
    }
  });
}
