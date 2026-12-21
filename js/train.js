/* Workout screen: pick a day, log sets, finish. Works for any routine:
   each item renders by its exercise's `tracking` type. */

function currentDay() {
  return getDay(activeRoutine, selectedDayId);
}

/** The variant a session records. Cardio-only days have none. */
function currentVariant() {
  return isCardioOnly(currentDay()) ? null : variantId;
}

function renderDaySelector() {
  document.getElementById('day-selector').innerHTML = activeRoutine.days.map(day => {
    const active = day.id === selectedDayId;
    return `
      <button onclick="selectDay(this.dataset.id)" data-id="${escapeHtml(day.id)}" class="shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold border transition active:scale-95 ${
        active ? 'bg-neon-hot border-neon-pink text-white shadow-md shadow-neon-pink/25' : 'bg-neon-card border-neon-border/60 text-neon-gray hover:text-white'
      }">${escapeHtml(day.shortName)}</button>`;
  }).join('');
}

function selectDay(dayId) {
  saveDraft();
  selectedDayId = dayId;
  renderDaySelector();
  renderActiveWorkout();
}

function setVariant(id) {
  saveDraft();
  variantId = id;
  renderActiveWorkout();
}

function renderVariantToggle(day) {
  const el = document.getElementById('mode-toggle-container');
  const show = activeRoutine.variants.length > 1 && !isCardioOnly(day);
  el.classList.toggle('hidden', !show);
  el.innerHTML = show ? activeRoutine.variants.map(v => `
    <button id="btn-mode-${escapeHtml(v.id)}" onclick="setVariant(this.dataset.id)" data-id="${escapeHtml(v.id)}" class="px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
      v.id === variantId ? 'bg-neon-elevated text-white' : 'text-neon-gray'
    }">${escapeHtml(v.name)}</button>`).join('') : '';
}

function renderActiveWorkout() {
  const day = currentDay();
  document.getElementById('workout-day-badge').textContent = day.weekday != null ? WEEKDAY_NAMES[day.weekday] : 'Any day';
  document.getElementById('workout-title').textContent = day.name;
  document.getElementById('workout-focus').textContent = day.focus || '';
  document.getElementById('session-notes').value = '';
  workoutStartedAt = null;
  renderVariantToggle(day);

  let supersetCount = 0;
  document.getElementById('workout-exercises').innerHTML = day.blocks.map(block => {
    const label = block.type === 'straight' ? '' : `${block.type === 'circuit' ? 'Circuit' : 'Superset'} ${++supersetCount}`;
    return block.items.map(item => renderItemCard(block, item, label)).join('');
  }).join('');
  restoreDraft();
}

const INPUT_CLASS = 'w-full min-w-0 bg-black border border-neon-border/70 rounded-lg py-2 px-1 text-center text-base font-semibold text-white placeholder-neon-gray/50 focus:outline-none focus:border-neon-pink';
const CHECK_ICON = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';

function checkButton(setNumber) {
  return `<div class="flex justify-center">
    <button type="button" onclick="toggleSetComplete(this)" aria-label="Mark set ${setNumber} done" aria-pressed="false" class="set-check w-10 h-10 rounded-xl bg-neon-elevated border border-neon-border flex items-center justify-center text-neon-gray transition active:scale-90" data-done="false">${CHECK_ICON}</button>
  </div>`;
}

function targetText(item, tracking) {
  const t = item.target;
  if (tracking === 'distance_duration') return t.distance ? `${t.distance} ${t.distanceUnit || settings.distanceUnit}` : '';
  if (tracking === 'duration') return `${item.sets} sets${t.durationSec ? ` × ${t.durationSec} s` : ''}`;
  return [`${item.sets} sets${t.reps ? ` × ${formatRange(t.reps)} reps` : ''}`, t.rir ? `Target ${formatRange(t.rir)} RIR` : ''].filter(Boolean).join(' • ');
}

function renderItemCard(block, item, supersetLabel) {
  const ex = itemExercise(item, variantId);
  const prev = lastEntryFor(allSessions, ex.id);
  const body = ex.tracking === 'distance_duration' ? cardioBody(item, prev)
    : ex.tracking === 'duration' ? durationRows(item, prev)
    : repRows(item, ex, prev);
  return `
    <div class="exercise-card bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-2.5" data-item-id="${escapeHtml(item.id)}" data-ex-id="${escapeHtml(ex.id)}">
      <div>
        <div class="flex items-center gap-2 flex-wrap">
          <h3 class="text-sm font-bold text-white">${escapeHtml(ex.name)}</h3>
          ${supersetLabel ? `<span class="text-[10px] font-bold uppercase tracking-wider text-neon-purple bg-neon-purple/15 px-2 py-0.5 rounded-full">${supersetLabel}</span>` : ''}
        </div>
        <p class="text-[11px] text-neon-gray mt-0.5">${escapeHtml(targetText(item, ex.tracking))}</p>
      </div>
      ${item.note ? `<p class="text-[11px] text-neon-orange/90 bg-neon-orange/10 border border-neon-orange/20 rounded-lg px-2.5 py-1.5">${escapeHtml(item.note)}</p>` : ''}
      ${body}
    </div>`;
}

function repRows(item, ex, prev) {
  const unit = settings.weightUnit;
  const bodyweight = ex.tracking === 'bodyweight_reps';
  const rows = Array.from({ length: item.sets }, (_, s) => {
    const p = prev && prev.sets[s];
    const prevWeight = p && p.weight ? roundWeight(convertWeight(p.weight, p.weightUnit || unit, unit)) : null;
    return `
      <div class="set-grid py-1.5 set-row" data-set-idx="${s}">
        <div class="text-center text-xs font-bold text-neon-gray">${s + 1}</div>
        <div class="text-center text-[11px] font-medium text-neon-gray truncate">${p ? escapeHtml(formatSet(p, ex.tracking, unit).replace(` ${unit}`, '')) : '—'}</div>
        <input type="number" step="0.5" inputmode="decimal" enterkeyhint="next" aria-label="Set ${s + 1} ${bodyweight ? 'added weight' : 'weight'}" placeholder="${prevWeight ?? (bodyweight ? '+0' : unit)}" class="set-weight ${INPUT_CLASS}" />
        <input type="number" inputmode="numeric" enterkeyhint="next" aria-label="Set ${s + 1} reps" placeholder="${p && p.reps ? p.reps : (item.target.reps ? item.target.reps[0] : '')}" class="set-reps ${INPUT_CLASS}" />
        <input type="number" step="0.5" inputmode="decimal" enterkeyhint="next" aria-label="Set ${s + 1} reps in reserve" placeholder="${item.target.rir ? formatRange(item.target.rir) : ''}" class="set-rir ${INPUT_CLASS}" />
        ${checkButton(s + 1)}
      </div>`;
  }).join('');
  return `
    <div class="set-grid text-[10px] font-bold uppercase tracking-wider text-neon-gray pt-1 border-b border-neon-border/40 pb-1">
      <div class="text-center">Set</div><div class="text-center">Prev</div>
      <div class="text-center">${bodyweight ? '+' : ''}${unit}</div><div class="text-center">Reps</div>
      <div class="text-center">RIR</div><div class="text-center">✓</div>
    </div>
    <div class="divide-y divide-neon-border/30">${rows}</div>`;
}

function durationRows(item, prev) {
  const rows = Array.from({ length: item.sets }, (_, s) => {
    const p = prev && prev.sets[s];
    return `
      <div class="duration-grid py-1.5 set-row" data-set-idx="${s}">
        <div class="text-center text-xs font-bold text-neon-gray">${s + 1}</div>
        <div class="text-center text-[11px] font-medium text-neon-gray">${p ? `${p.durationSec} s` : '—'}</div>
        <input type="number" inputmode="numeric" enterkeyhint="next" aria-label="Set ${s + 1} seconds" placeholder="${p ? p.durationSec : (item.target.durationSec || 'sec')}" class="set-duration ${INPUT_CLASS}" />
        ${checkButton(s + 1)}
      </div>`;
  }).join('');
  return `
    <div class="duration-grid text-[10px] font-bold uppercase tracking-wider text-neon-gray pt-1 border-b border-neon-border/40 pb-1">
      <div class="text-center">Set</div><div class="text-center">Prev</div><div class="text-center">Seconds</div><div class="text-center">✓</div>
    </div>
    <div class="divide-y divide-neon-border/30">${rows}</div>`;
}

function cardioBody(item, prev) {
  const p = prev && prev.sets[0];
  const unit = item.target.distanceUnit || settings.distanceUnit;
  const field = 'w-full bg-black border border-neon-border/80 rounded-xl px-3 py-3 text-base font-bold text-white focus:outline-none focus:border-neon-pink';
  return `
    <p class="text-xs text-neon-gray">${p ? `Last time: ${escapeHtml(formatSet(p, 'distance_duration'))}${p.avgHr ? ` • ${p.avgHr} bpm` : ''}` : 'No previous run logged yet.'}</p>
    <div class="grid grid-cols-3 gap-2.5" data-distance-unit="${escapeHtml(unit)}">
      <div>
        <label class="block text-xs font-semibold text-neon-gray mb-1.5">Distance (${escapeHtml(unit)})</label>
        <input type="number" step="0.01" inputmode="decimal" value="${item.target.distance ?? ''}" class="cardio-distance ${field}" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-neon-gray mb-1.5">Time (min)</label>
        <input type="number" step="0.1" inputmode="decimal" enterkeyhint="next" placeholder="${p ? secondsToMinutes(p.durationSec) : '28.0'}" class="cardio-duration ${field}" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-neon-gray mb-1.5">Avg HR</label>
        <input type="number" inputmode="numeric" enterkeyhint="done" placeholder="${p && p.avgHr ? p.avgHr : 'bpm'}" class="cardio-hr ${field}" />
      </div>
    </div>`;
}

function setCheckState(btn, done) {
  btn.dataset.done = String(done);
  btn.setAttribute('aria-pressed', String(done));
  btn.classList.toggle('bg-neon-elevated', !done);
  btn.classList.toggle('border-neon-border', !done);
  btn.classList.toggle('text-neon-gray', !done);
  btn.classList.toggle('bg-neon-green', done);
  btn.classList.toggle('border-neon-green', done);
  btn.classList.toggle('text-black', done);
}

function toggleSetComplete(btn) {
  setCheckState(btn, btn.dataset.done !== 'true');
  saveDraft();
}

/* ---- Reading the screen into a session ---------------------------------- */

/** Raw values of every set on a card, in order, including empty ones. */
function readCardSets(card, tracking) {
  if (tracking === 'distance_duration') {
    const minutes = numOrNull(card.querySelector('.cardio-duration').value);
    return [{
      distance: numOrNull(card.querySelector('.cardio-distance').value),
      distanceUnit: card.querySelector('[data-distance-unit]').dataset.distanceUnit,
      durationSec: minutes === null ? null : Math.round(minutes * 60),
      avgHr: numOrNull(card.querySelector('.cardio-hr').value),
      done: minutes !== null
    }];
  }
  return [...card.querySelectorAll('.set-row')].map(row => {
    const done = row.querySelector('.set-check').dataset.done === 'true';
    if (tracking === 'duration') return { durationSec: numOrNull(row.querySelector('.set-duration').value), done };
    return {
      weight: numOrNull(row.querySelector('.set-weight').value),
      reps: numOrNull(row.querySelector('.set-reps').value),
      rir: numOrNull(row.querySelector('.set-rir').value),
      done
    };
  });
}

/** Turn raw values into a saved set, or null if nothing was logged. */
function toSavedSet(raw, tracking) {
  const set = { type: 'normal' };
  if (tracking === 'distance_duration') {
    if (!raw.durationSec) return null;
    Object.assign(set, { distance: raw.distance, distanceUnit: raw.distanceUnit, durationSec: raw.durationSec });
    if (raw.avgHr !== null) set.avgHr = raw.avgHr;
  } else if (tracking === 'duration') {
    if (raw.durationSec === null && !raw.done) return null;
    set.durationSec = raw.durationSec ?? 0;
  } else {
    if (raw.weight === null && raw.reps === null && !raw.done) return null;
    if (tracking === 'weight_reps' || raw.weight !== null) Object.assign(set, { weight: raw.weight ?? 0, weightUnit: settings.weightUnit });
    set.reps = raw.reps ?? 0;
    if (raw.rir !== null) set.rir = raw.rir;
  }
  set.done = raw.done;
  return set;
}

/** The workout on screen as a session. Drafts keep every set (raw) so they can be put back in place. */
function collectSession({ forDraft = false } = {}) {
  const day = currentDay();
  const items = new Map(dayItems(day).map(x => [x.item.id, x]));
  const entries = [];
  document.querySelectorAll('#workout-exercises .exercise-card').forEach(card => {
    const found = items.get(card.dataset.itemId);
    if (!found) return;
    const ex = itemExercise(found.item, variantId);
    const raw = readCardSets(card, ex.tracking);
    const sets = forDraft ? raw : raw.map(r => toSavedSet(r, ex.tracking)).filter(Boolean);
    if (!sets.length) return;
    entries.push({
      exerciseId: ex.id, exerciseName: ex.name, tracking: ex.tracking,
      itemId: found.item.id, blockId: found.block.id, target: structuredClone(found.item.target), sets
    });
  });

  const now = Date.now();
  const startedAt = workoutStartedAt ?? now;
  const session = {
    id: newId(), kind: 'workout', startedAt, endedAt: now, localDate: localDateStr(new Date(startedAt)),
    routineId: activeRoutine.id, routineName: activeRoutine.name, dayId: day.id, dayName: day.name,
    notes: document.getElementById('session-notes').value.trim(), entries
  };
  const variant = currentVariant();
  if (variant) session.variant = variant;
  return session;
}

async function finishAndSaveWorkout() {
  Sound.unlock(); // this tap may end in a sting
  const session = collectSession();
  if (!session.entries.length) {
    showToast(isCardioOnly(currentDay()) ? 'Enter your time to save.' : 'Log at least one set before saving.', true);
    return;
  }
  try {
    await Store.put('sessions', session);
    clearDraft();
    allSessions = await Store.getSessions();
    const before = career;
    refreshCareer();
    renderActiveWorkout();
    updateDataTabStats();
    showMissionBanner(session, before, career);
  } catch (err) {
    showToast('Failed to save: ' + err.message, true);
  }
}
