/* =========================================================================
   6. HISTORY TAB
   ========================================================================= */
function renderHistory() {
  const listEl = document.getElementById('history-list');
  document.getElementById('history-count').textContent = `${allSessions.length} logged session${allSessions.length === 1 ? '' : 's'}`;

  if (allSessions.length === 0) {
    listEl.innerHTML = `
      <div class="bg-ios-card border border-ios-border/60 rounded-2xl p-8 text-center space-y-2">
        <p class="text-sm font-semibold text-white">No workouts logged yet</p>
        <p class="text-xs text-ios-gray">Complete a session in the Train tab to build your local history.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = allSessions.map(s => {
    const dateStr = new Date(s.timestamp).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = new Date(s.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

    let summaryBadge = '';
    let detailsHtml = '';

    if (s.type === 'run') {
      summaryBadge = `<span class="text-xs font-bold text-ios-green">${escapeHtml(s.runData.duration)} min • ${escapeHtml(s.runData.avgHr || '--')} bpm</span>`;
      detailsHtml = `
        <div class="text-xs text-white/80 space-y-1">
          <p><strong>Distance:</strong> 5.0 km (Zone 2)</p>
          <p><strong>Duration:</strong> ${escapeHtml(s.runData.duration)} mins</p>
          <p><strong>Average HR:</strong> ${s.runData.avgHr ? escapeHtml(s.runData.avgHr) + ' bpm' : 'Not recorded'}</p>
        </div>
      `;
    } else {
      let totalVol = 0;
      let totalSets = 0;
      s.exercises.forEach(ex => {
        ex.sets.forEach(st => {
          totalVol += (st.weight || 0) * (st.reps || 0);
          totalSets++;
        });
      });
      summaryBadge = `<span class="text-xs font-semibold text-ios-gray">${totalSets} sets • ${totalVol.toLocaleString()} lbs</span>`;

      detailsHtml = s.exercises.map(ex => `
        <div class="py-2 border-b border-ios-border/30 last:border-0">
          <p class="text-xs font-bold text-white mb-1">${escapeHtml(ex.name)}</p>
          <div class="flex flex-wrap gap-1.5">
            ${ex.sets.map(st => `
              <span class="text-[11px] bg-black/70 border border-ios-border/60 px-2 py-0.5 rounded-md text-white/90">
                ${escapeHtml(st.weight)}lb × ${escapeHtml(st.reps)}${st.rir !== null && st.rir !== undefined ? ` <span class="text-ios-gray">(${escapeHtml(st.rir)} RIR)</span>` : ''}
              </span>
            `).join('')}
          </div>
        </div>
      `).join('');
    }

    return `
      <div class="bg-ios-card border border-ios-border/60 rounded-2xl overflow-hidden">
        <button onclick="toggleHistoryCard(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="w-full p-4 flex items-center justify-between text-left active:bg-ios-elevated/50 transition">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-bold text-white">${escapeHtml(s.title)}</h3>
              ${s.type === 'lifting' ? `<span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-ios-elevated text-ios-gray">${escapeHtml(s.mode)}</span>` : ''}
            </div>
            <p class="text-[11px] text-ios-gray mt-0.5">${dateStr} at ${timeStr}</p>
          </div>
          <div class="text-right flex items-center gap-2">
            ${summaryBadge}
            <svg class="w-4 h-4 text-ios-gray" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
          </div>
        </button>
        <div id="hist-body-${escapeHtml(s.id)}" class="hidden px-4 pb-4 pt-1 border-t border-ios-border/40 space-y-3">
          ${detailsHtml}
          ${s.notes ? `<p class="text-xs text-ios-gray italic bg-black/40 p-2.5 rounded-xl">"${escapeHtml(s.notes)}"</p>` : ''}
          <div class="pt-1 flex justify-end">
            <button onclick="promptDeleteSession(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="text-sm font-semibold text-ios-red hover:underline px-3 py-2">Delete Entry</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleHistoryCard(id) {
  const body = document.getElementById(`hist-body-${id}`);
  if (body) body.classList.toggle('hidden');
}

function promptDeleteSession(id) {
  openModal('Delete Workout?', 'This will permanently remove this session from this device.', async () => {
    await LocalDB.deleteSession(id);
    allSessions = await LocalDB.getAllSessions();
    renderHistory();
    updateDataTabStats();
    showToast('Session deleted.');
  });
}
