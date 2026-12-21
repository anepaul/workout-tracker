/* History screen: the year heatmap, then every saved workout as a replay card, newest first. */

function sessionSummary(session) {
  const cardio = sessionCardioSet(session);
  if (cardio) return `${secondsToMinutes(cardio.durationSec)} min${cardio.avgHr ? ` • ${cardio.avgHr} bpm` : ''}`;
  const sets = sessionSetCount(session);
  return `${sets} set${sets === 1 ? '' : 's'} • ${sessionVolume(session, settings.weightUnit).toLocaleString()} ${settings.weightUnit}`;
}

const STAR_PATH = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';

/** The heat a session was done at, as five small stars. */
function heatStars(heat) {
  return `<span data-heat="${heat}" class="flex gap-px" aria-label="${heat} heat star${heat === 1 ? '' : 's'}">${
    Array.from({ length: GAME_RULES.maxHeat }, (_, i) => `<svg class="w-3 h-3 ${i < heat ? 'text-neon-yellow' : 'text-neon-border'}" viewBox="0 0 24 24" fill="currentColor"><path d="${STAR_PATH}"/></svg>`).join('')
  }</span>`;
}

/** The last 52 weeks as one square per day, Monday at the top. Scrolls sideways, opening on today. */
function renderHeatmap() {
  const days = heatmapDays(allSessions, localDateStr());
  const CELL = 11, GAP = 2, TOP = 14;
  const fill = n => (n === 0 ? '#241047' : n === 1 ? '#D0176B' : '#2DE2E6');
  let months = '';
  const cells = days.map((d, i) => {
    const col = Math.floor(i / 7), row = i % 7;
    const x = col * (CELL + GAP);
    if (row === 0 && (i === 0 || d.date.slice(8) <= '07')) {
      months += `<text x="${x}" y="10" fill="#A99BCB" font-size="9">${parseLocalDate(d.date).toLocaleDateString('en-US', { month: 'short' })}</text>`;
    }
    return `<rect data-date="${d.date}" data-count="${d.count}" x="${x}" y="${TOP + row * (CELL + GAP)}" width="${CELL}" height="${CELL}" rx="2" fill="${fill(d.count)}"/>`;
  }).join('');
  const cols = Math.ceil(days.length / 7);
  const width = cols * (CELL + GAP) - GAP;
  const height = TOP + 7 * (CELL + GAP) - GAP;
  const total = days.reduce((n, d) => n + d.count, 0);
  const active = days.filter(d => d.count).length;
  document.getElementById('heatmap-summary').textContent =
    `${total} workout${total === 1 ? '' : 's'} · ${active} day${active === 1 ? '' : 's'} on the streets`;
  const el = document.getElementById('heatmap');
  el.className = 'overflow-x-auto no-scrollbar';
  el.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Workouts per day over the last year">${months}${cells}</svg>`;
  el.scrollLeft = el.scrollWidth;
}

/** One set chip; the set that broke a record is lit up. */
function setChip(st, entry, isRecord) {
  return `
    <span ${isRecord ? 'data-record' : ''} class="text-[11px] px-2 py-0.5 rounded-md border ${isRecord ? 'bg-neon-pink/15 border-neon-pink text-white font-semibold' : 'bg-black/70 border-neon-border/60 text-white/90'}">
      ${st.hitTarget === true ? '<span data-hit="true" class="text-neon-green font-bold" aria-label="on target">✓</span> ' : st.hitTarget === false ? '<span data-hit="false" class="text-neon-red font-bold" aria-label="missed target">✗</span> ' : ''}${isRecord ? '<span class="text-neon-pink font-bold">REC</span> ' : ''}${escapeHtml(formatSet(st, entry.tracking, settings.weightUnit))}${st.rir != null ? ` <span class="text-neon-gray">(${escapeHtml(st.rir)} RIR)</span>` : ''}${st.avgHr ? ` <span class="text-neon-gray">${escapeHtml(st.avgHr)} bpm</span>` : ''}
    </span>`;
}

function renderHistory() {
  renderHeatmap();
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
    if (s.kind === 'challenge') return challengeCard(s);
    const result = career.sessions.get(s.id);
    const recordIds = new Set(result ? result.prs.map(pr => pr.exerciseId) : []);
    const when = new Date(s.startedAt);
    const dateStr = when.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const variant = s.variant && (activeRoutine.variants.find(v => v.id === s.variant)?.name || s.variant);
    const details = s.entries.map(e => {
      const recordIdx = recordIds.has(e.exerciseId) ? recordSetIndex(e) : -1;
      return `
      <div class="py-2 border-b border-neon-border/30 last:border-0">
        <p class="text-xs font-bold text-white mb-1">${escapeHtml(e.exerciseName)}</p>
        <div class="flex flex-wrap gap-1.5">${e.sets.map((st, i) => setChip(st, e, i === recordIdx)).join('')}</div>
      </div>`;
    }).join('');
    const prCount = result ? result.prs.length : 0;
    const found = result ? result.newPackages.length : 0;
    const aim = targetRate([s]);

    return `
      <div data-replay class="bg-neon-card border border-neon-border/60 rounded-2xl overflow-hidden">
        <button onclick="toggleHistoryCard(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="w-full p-4 text-left active:bg-neon-elevated/50 transition space-y-2">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-white truncate">${escapeHtml(s.dayName)}</h3>
                ${variant ? `<span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-neon-elevated text-neon-gray shrink-0">${escapeHtml(variant)}</span>` : ''}
              </div>
              <p class="text-[11px] text-neon-gray mt-0.5">${dateStr} at ${timeStr}</p>
            </div>
            <div class="text-right shrink-0">
              <p data-cash class="font-display text-base text-neon-green tabular-nums leading-tight">${result ? formatCash(result.total) : ''}</p>
              ${result ? heatStars(result.heat) : ''}
            </div>
          </div>
          <div class="flex items-center flex-wrap gap-1.5">
            <span class="text-[11px] font-semibold text-neon-gray">${escapeHtml(sessionSummary(s))}</span>
            ${prCount ? `<span data-record-count class="text-[10px] font-bold uppercase tracking-wider text-neon-pink bg-neon-pink/15 px-2 py-0.5 rounded-full">${prCount} record${prCount === 1 ? '' : 's'}</span>` : ''}
            ${aim.judged ? `<span data-on-target class="text-[10px] font-bold uppercase tracking-wider text-neon-green bg-neon-green/15 px-2 py-0.5 rounded-full">${aim.hit}/${aim.judged} on target</span>` : ''}
            ${found ? `<span class="text-[10px] font-bold uppercase tracking-wider text-neon-yellow bg-neon-yellow/15 px-2 py-0.5 rounded-full">${found} package${found === 1 ? '' : 's'}</span>` : ''}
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

/** A rampage in History: name, score and payout; its body only holds the delete button. */
function challengeCard(s) {
  const result = career.sessions.get(s.id);
  const challenge = challengeOf(s);
  const when = new Date(s.startedAt);
  const dateStr = when.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `
    <div data-replay="challenge" class="bg-neon-card border border-neon-orange/40 rounded-2xl overflow-hidden">
      <button onclick="toggleHistoryCard(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="w-full p-4 text-left active:bg-neon-elevated/50 transition space-y-2">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-bold text-white truncate">${escapeHtml(challenge ? challenge.name : s.challengeName || 'Rampage')}</h3>
              <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-neon-orange/15 text-neon-orange shrink-0">Rampage</span>
            </div>
            <p class="text-[11px] text-neon-gray mt-0.5">${dateStr} at ${timeStr}</p>
          </div>
          <p data-cash class="shrink-0 font-display text-base text-neon-green tabular-nums leading-tight">${result ? formatCash(result.total) : ''}</p>
        </div>
        <div class="flex items-center flex-wrap gap-1.5">
          <span class="text-[11px] font-semibold text-white">${escapeHtml(formatScore(challenge, Number(s.score) || 0))}</span>
          ${result && result.best ? '<span class="text-[10px] font-bold uppercase tracking-wider text-neon-pink bg-neon-pink/15 px-2 py-0.5 rounded-full">New best</span>' : ''}
        </div>
      </button>
      <div data-history-body="${escapeHtml(s.id)}" class="hidden px-4 pb-4 pt-1 border-t border-neon-border/40 flex justify-end">
        <button onclick="promptDeleteSession(this.dataset.id)" data-id="${escapeHtml(s.id)}" class="text-sm font-semibold text-neon-red hover:underline px-3 py-2">Delete Entry</button>
      </div>
    </div>`;
}

function toggleHistoryCard(id) {
  const body = document.querySelector(`[data-history-body="${CSS.escape(id)}"]`);
  if (body) body.classList.toggle('hidden');
}

function promptDeleteSession(id) {
  const session = allSessions.find(s => s.id === id);
  openModal({
    title: session && session.kind === 'challenge' ? 'Delete Rampage?' : 'Delete Workout?',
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
