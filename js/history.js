/* History screen: every saved workout, newest first. */

function sessionSummary(session) {
  const cardio = sessionCardioSet(session);
  if (cardio) return `${secondsToMinutes(cardio.durationSec)} min${cardio.avgHr ? ` • ${cardio.avgHr} bpm` : ''}`;
  const sets = sessionSetCount(session);
  return `${sets} set${sets === 1 ? '' : 's'} • ${sessionVolume(session, settings.weightUnit).toLocaleString()} ${settings.weightUnit}`;
}

function renderHistory() {
  const listEl = document.getElementById('history-list');
  const n = allSessions.length;
  document.getElementById('history-count').textContent = `${n} logged session${n === 1 ? '' : 's'}`;

  if (n === 0) {
    listEl.innerHTML = `
      <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-8 text-center space-y-2">
        <p class="text-sm font-semibold text-white">No workouts logged yet</p>
        <p class="text-xs text-neon-gray">Finish a workout on the Train tab to start your history.</p>
      </div>`;
    return;
  }

  listEl.innerHTML = allSessions.map(s => {
    const when = new Date(s.startedAt);
    const dateStr = when.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const variant = s.variant && (activeRoutine.variants.find(v => v.id === s.variant)?.name || s.variant);
    const details = s.entries.map(e => `
      <div class="py-2 border-b border-neon-border/30 last:border-0">
        <p class="text-xs font-bold text-white mb-1">${escapeHtml(e.exerciseName)}</p>
        <div class="flex flex-wrap gap-1.5">
          ${e.sets.map(st => `
            <span class="text-[11px] bg-black/70 border border-neon-border/60 px-2 py-0.5 rounded-md text-white/90">
              ${escapeHtml(formatSet(st, e.tracking, settings.weightUnit))}${st.rir != null ? ` <span class="text-neon-gray">(${escapeHtml(st.rir)} RIR)</span>` : ''}${st.avgHr ? ` <span class="text-neon-gray">${escapeHtml(st.avgHr)} bpm</span>` : ''}
            </span>`).join('')}
        </div>
      </div>`).join('');

    return `
      <div class="bg-neon-card border border-neon-border/60 rounded-2xl overflow-hidden">
        <button onclick="toggleHistoryCard(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="w-full p-4 flex items-center justify-between text-left active:bg-neon-elevated/50 transition">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-bold text-white">${escapeHtml(s.dayName)}</h3>
              ${variant ? `<span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-neon-elevated text-neon-gray">${escapeHtml(variant)}</span>` : ''}
            </div>
            <p class="text-[11px] text-neon-gray mt-0.5">${dateStr} at ${timeStr}</p>
          </div>
          <div class="text-right flex items-center gap-2">
            <span class="text-xs font-semibold text-neon-gray">${escapeHtml(sessionSummary(s))}</span>
            <svg class="w-4 h-4 text-neon-gray" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
          </div>
        </button>
        <div data-history-body="${escapeHtml(s.id)}" class="hidden px-4 pb-4 pt-1 border-t border-neon-border/40 space-y-3">
          ${details}
          ${s.notes ? `<p class="text-xs text-neon-gray italic bg-black/40 p-2.5 rounded-xl">"${escapeHtml(s.notes)}"</p>` : ''}
          <div class="pt-1 flex justify-end">
            <button onclick="promptDeleteSession(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="text-sm font-semibold text-neon-red hover:underline px-3 py-2">Delete Entry</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function toggleHistoryCard(id) {
  const body = document.querySelector(`[data-history-body="${CSS.escape(id)}"]`);
  if (body) body.classList.toggle('hidden');
}

function promptDeleteSession(id) {
  openModal({
    title: 'Delete Workout?',
    message: 'This will permanently remove this session from this device.',
    confirmLabel: 'Delete',
    onConfirm: async () => {
      await Store.delete('sessions', id);
      allSessions = await Store.getSessions();
      refreshCareer();
      renderHud();
      renderHistory();
      updateDataTabStats();
      showToast('Session deleted.');
    }
  });
}
