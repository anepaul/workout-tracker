/* Mission mode: an overview of the day, then one card per set. Swipe right when the set hit
   the target reps in reserve, left when it didn't; either way it's logged and the next card
   comes up. Cards read and write the same set rows as the list, so drafts, autofill and
   saving all work the same, and you can switch between cards and list at any time. */

let missionQueue = [];
let missionPos = 0;
let missionBusy = false; // a card is flying away: ignore taps until the next one is up

/** Every set of the day in the order the cards come: straight blocks in order; supersets and
    circuits alternate between their exercises, or run one after another (setting `supersetMode`). */
function buildMissionQueue(day) {
  const slots = [];
  let objective = 0;
  day.blocks.forEach(block => {
    const grouped = block.type !== 'straight';
    const label = grouped ? `Objective ${++objective} · ${block.type === 'circuit' ? 'circuit' : 'superset'}` : '';
    const items = block.items.map(item => ({ item, ex: itemExercise(item, variantId), blockId: block.id }));
    const setsOf = x => (x.ex.tracking === 'distance_duration' ? 1 : x.item.sets);
    if (grouped && settings.supersetMode !== 'sequential') {
      const rounds = Math.max(...items.map(setsOf));
      for (let s = 0; s < rounds; s++) items.forEach(x => { if (s < setsOf(x)) slots.push({ ...x, setIdx: s, label }); });
    } else {
      items.forEach(x => { for (let s = 0; s < setsOf(x); s++) slots.push({ ...x, setIdx: s, label }); });
    }
  });
  return slots;
}

function slotCard(slot) {
  return document.querySelector(`#workout-exercises .exercise-card[data-item-id="${CSS.escape(slot.item.id)}"]`);
}

function slotRow(slot) {
  return slotCard(slot).querySelectorAll('.set-row')[slot.setIdx];
}

function slotDone(slot) {
  if (slot.ex.tracking === 'distance_duration') return slotCard(slot).querySelector('.cardio-duration').value !== '';
  return slotRow(slot).querySelector('.set-check').dataset.done === 'true';
}

const firstOpenSlot = () => { const i = missionQueue.findIndex(s => !slotDone(s)); return i === -1 ? missionQueue.length : i; };

/* ---- Overview ------------------------------------------------------------- */

function openMission() {
  saveDraft();
  renderMissionOverview();
  document.getElementById('mission').classList.remove('hidden');
  document.body.classList.add('overflow-hidden', 'mission-open');
}

function closeMission() {
  document.getElementById('mission').classList.add('hidden');
  document.body.classList.remove('overflow-hidden', 'mission-open');
}

function missionShell(inner) {
  const day = currentDay();
  return `
    <div class="max-w-lg mx-auto px-safe pt-safe pb-safe min-h-full flex flex-col gap-4">
      <div class="flex items-center justify-between gap-3 pt-2">
        <div class="min-w-0">
          <p class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">Mission</p>
          <p class="chrome-text text-lg leading-tight truncate">${escapeHtml(day.codename || day.name)}</p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button onclick="toggleTimerDrawer()" aria-label="Rest timer" class="min-w-[2.5rem] h-10 px-2.5 flex items-center justify-center gap-1 text-neon-pink border border-neon-border/70 rounded-full">
            <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"/></svg>
            <span id="mission-timer-badge" class="font-display text-xs tabular-nums empty:hidden">${timerRunning ? formatTime(timerRemaining) : ''}</span>
          </button>
          <button onclick="closeMission()" class="text-xs font-semibold text-neon-gray border border-neon-border/70 rounded-full px-3 py-2">Back to list</button>
        </div>
      </div>
      ${inner}
    </div>`;
}

function renderMissionOverview() {
  const day = currentDay();
  missionQueue = buildMissionQueue(day);
  const started = missionQueue.some(slotDone);
  const hasGroups = day.blocks.some(b => b.type !== 'straight');
  const sequential = settings.supersetMode === 'sequential';
  const modeBtn = (mode, label) => {
    const on = (mode === 'sequential') === sequential;
    return `<button onclick="setSupersetMode('${mode}')" aria-pressed="${on}" class="py-2.5 rounded-lg text-xs font-semibold transition ${on ? 'bg-neon-elevated text-white' : 'text-neon-gray'}">${label}</button>`;
  };
  let objective = 0;
  const blocks = day.blocks.map(block => {
    const grouped = block.type !== 'straight';
    const rows = block.items.map(item => {
      const ex = itemExercise(item, variantId);
      const plan = ex.tracking === 'distance_duration'
        ? (item.target.distance ? `${item.target.distance} ${item.target.distanceUnit || settings.distanceUnit}` : '')
        : `${item.sets} × ${item.target.reps ? formatRange(item.target.reps) : item.target.durationSec ? `${item.target.durationSec} s` : '?'}`;
      return `<p class="flex justify-between gap-3 text-sm"><span class="text-white truncate">${escapeHtml(ex.name)}</span><span class="text-neon-gray shrink-0 tabular-nums">${escapeHtml(plan)}</span></p>`;
    }).join('');
    return grouped
      ? `<div class="border-l-2 border-neon-purple pl-3 space-y-1"><p class="text-[10px] font-bold uppercase tracking-wider text-neon-purple">Objective ${++objective} · ${block.type === 'circuit' ? 'circuit' : 'superset'}</p>${rows}</div>`
      : rows;
  }).join('');

  document.getElementById('mission').innerHTML = missionShell(`
    <div class="neon-box bg-neon-card rounded-2xl p-4 space-y-3">
      <div class="flex items-baseline justify-between">
        <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">The plan</h2>
        <p class="text-xs text-neon-gray">${plural(missionQueue.length, 'set')}${started ? ` · ${missionQueue.filter(slotDone).length} done` : ''}</p>
      </div>
      <div class="space-y-2">${blocks}</div>
    </div>
    ${hasGroups ? `
      <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-2">
        <p class="text-xs text-neon-gray">Supersets</p>
        <div class="bg-black p-1 rounded-xl border border-neon-border/60 grid grid-cols-2 gap-1">
          ${modeBtn('alternate', 'Alternate')}${modeBtn('sequential', 'One after another')}
        </div>
      </div>` : ''}
    <label class="flex items-center justify-between gap-3 bg-neon-card border border-neon-border/60 rounded-2xl p-4">
      <span class="text-sm text-white">Start the rest timer after each set</span>
      <input type="checkbox" ${settings.autoRest !== false ? 'checked' : ''} onchange="updateSetting('autoRest', this.checked)" class="w-6 h-6 accent-neon-pink shrink-0" />
    </label>
    <p class="text-xs text-neon-gray text-center">Swipe right when you hit the target, left when you didn't.</p>
    <button onclick="beginMission()" class="mt-auto mb-4 w-full bg-neon-hot text-white font-bold py-4 rounded-2xl text-base active:scale-[0.98] transition">${started ? 'Resume mission' : 'Start mission'}</button>`);
}

async function setSupersetMode(mode) {
  await updateSetting('supersetMode', mode);
  renderMissionOverview();
}

/* ---- Cards ---------------------------------------------------------------- */

function beginMission() {
  Sound.unlock();
  missionQueue = buildMissionQueue(currentDay());
  missionPos = firstOpenSlot();
  renderMissionCard();
}

/** What a card starts with: what's in the row already (typed or copied), else last time, else the target. */
function cardValues(slot) {
  const card = slotCard(slot);
  if (slot.ex.tracking === 'distance_duration') {
    return { distance: numOrNull(card.querySelector('.cardio-distance').value), minutes: numOrNull(card.querySelector('.cardio-duration').value), hr: numOrNull(card.querySelector('.cardio-hr').value) };
  }
  const row = slotRow(slot);
  const now = rowValues(row);
  const repeat = row.querySelector('.set-repeat');
  const last = repeat ? JSON.parse(repeat.dataset.repeat) : {};
  const pick = k => now[k] ?? last[k] ?? null;
  if (slot.ex.tracking === 'duration') return { durationSec: pick('durationSec') ?? slot.item.target.durationSec ?? null };
  return { weight: pick('weight'), reps: pick('reps') ?? (slot.item.target.reps ? slot.item.target.reps[0] : null) };
}

function stepperField(field, label, value, unitLabel, step) {
  const btn = 'w-12 h-12 shrink-0 rounded-xl bg-neon-elevated border border-neon-border text-xl font-bold text-white active:scale-90 transition';
  const names = { weight: ['Less weight', 'More weight'], reps: ['Fewer reps', 'More reps'], durationSec: ['Fewer seconds', 'More seconds'] }[field];
  return `
    <div class="space-y-1">
      <p class="text-[10px] font-bold uppercase tracking-wider text-neon-gray text-center">${label}</p>
      <div class="flex items-center gap-2">
        <button type="button" onclick="stepMission('${field}', ${-step})" aria-label="${names[0]}" class="${btn}">−</button>
        <input data-field="${field}" type="number" inputmode="decimal" step="any" value="${value ?? ''}" placeholder="${escapeHtml(unitLabel)}"
          class="w-full min-w-0 bg-black border border-neon-border/70 rounded-xl py-2.5 text-center font-display text-2xl text-white placeholder-neon-gray/50 focus:outline-none focus:border-neon-pink" />
        <button type="button" onclick="stepMission('${field}', ${step})" aria-label="${names[1]}" class="${btn}">+</button>
      </div>
    </div>`;
}

function cardFields(slot, v) {
  const unit = settings.weightUnit;
  const field = 'w-full min-w-0 bg-black border border-neon-border/70 rounded-xl py-2.5 text-center font-display text-xl text-white placeholder-neon-gray/50 focus:outline-none focus:border-neon-pink';
  switch (slot.ex.tracking) {
    case 'distance_duration': {
      const dUnit = slot.item.target.distanceUnit || settings.distanceUnit;
      const input = (key, label, value, ph) => `<div class="space-y-1 min-w-0"><p class="text-[10px] font-bold uppercase tracking-wider text-neon-gray text-center">${label}</p><input data-field="${key}" type="number" inputmode="decimal" step="any" value="${value ?? ''}" placeholder="${ph}" class="${field}" /></div>`;
      return `<div class="grid grid-cols-3 gap-2">${input('distance', escapeHtml(dUnit), v.distance, dUnit)}${input('minutes', 'Minutes', v.minutes, 'min')}${input('hr', 'Avg HR', v.hr, 'bpm')}</div>`;
    }
    case 'duration':
      return stepperField('durationSec', 'Seconds', v.durationSec, 'sec', 5);
    default:
      return `${stepperField('weight', slot.ex.tracking === 'bodyweight_reps' ? `Added ${unit}` : unit, v.weight, unit, unit === 'kg' ? 2.5 : 5)}
        ${stepperField('reps', 'Reps', v.reps, 'reps', 1)}`;
  }
}

function renderMissionCard() {
  const total = missionQueue.length;
  const done = missionQueue.filter(slotDone).length;
  if (missionPos >= total) return renderMissionComplete();
  const slot = missionQueue[missionPos];
  const t = slot.item.target;
  const target = slot.ex.tracking === 'distance_duration'
    ? (t.distance ? `${t.distance} ${t.distanceUnit || settings.distanceUnit}` : 'Go the distance')
    : [t.reps ? `${formatRange(t.reps)} reps` : t.durationSec ? `${t.durationSec} s` : '', t.rir ? `${formatRange(t.rir)} RIR` : ''].filter(Boolean).join(' · ');
  const hitLabel = t.rir ? `Hit target (${formatRange(t.rir)} RIR)` : 'Hit target';
  const later = missionQueue.slice(missionPos + 1).filter(s => !slotDone(s));
  const next = later[0];
  const sets = slot.ex.tracking === 'distance_duration' ? 1 : slot.item.sets;
  // Cards still to come, face down. A card keeps its colour as it moves up the deck (tone follows its place in the queue).
  const deck = Array.from({ length: Math.min(2, later.length) }, (_, i) =>
    `<div data-deck-card data-depth="${i + 1}" data-tone="${(missionPos + i + 1) % 2 ? 'pink' : 'cyan'}" class="deck-card" aria-hidden="true"></div>`).reverse().join('');

  document.getElementById('mission').innerHTML = missionShell(`
    <div class="flex-1 flex flex-col justify-center gap-5 pb-6">
    <div>
      <div class="flex justify-between text-[11px] text-neon-gray mb-1"><span id="mission-progress">${done} / ${total} sets</span><span>${total - done} to go</span></div>
      <div class="h-1.5 rounded-full bg-neon-elevated overflow-hidden"><div class="h-full bg-gradient-to-r from-neon-cyan to-neon-pink" style="width:${Math.round(done / total * 100)}%"></div></div>
    </div>
    <div class="mission-deck">
      ${deck}
      <div id="mission-card" class="mission-card rounded-3xl p-5 space-y-4">
        <span class="card-suit" aria-hidden="true">◆</span>
        <div data-swipe-handle class="relative flex gap-3 cursor-grab select-none">
          <div class="card-corner" aria-hidden="true"><span>${sets > 1 ? slot.setIdx + 1 : '1'}</span><span class="text-neon-pink">◆</span></div>
          <div class="min-w-0 space-y-1">
            ${slot.label ? `<p class="text-[10px] font-bold uppercase tracking-wider text-neon-yellow">${slot.label}</p>` : ''}
            <h2 data-card-exercise class="chrome-text text-xl leading-tight">${escapeHtml(slot.ex.name)}</h2>
            <p class="text-sm text-white">${sets > 1 ? `Set ${slot.setIdx + 1} of ${sets}` : 'One set'}${target ? ` <span class="text-neon-cyan">· ${escapeHtml(target)}</span>` : ''}</p>
            ${lastTimeLine(slot)}
            ${slot.item.note ? `<p class="text-[11px] text-neon-orange/90">${escapeHtml(slot.item.note)}</p>` : ''}
          </div>
        </div>
        <div class="space-y-3">${cardFields(slot, cardValues(slot))}</div>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
          <button type="button" onclick="logMissionSet(false)" aria-label="Missed target" class="py-3.5 rounded-2xl border border-neon-red/60 text-neon-red font-bold text-sm active:scale-95 transition">← Missed</button>
          <button type="button" onclick="logMissionSet(true)" aria-label="${escapeHtml(hitLabel)}" class="py-3.5 rounded-2xl bg-neon-hot text-white font-bold text-sm active:scale-95 transition">Hit it →</button>
        </div>
        <span data-swipe-stamp class="mission-stamp hidden"></span>
      </div>
    </div>
    <p class="text-[11px] text-neon-gray text-center">${next ? `Up next: <span class="text-white">${escapeHtml(next.ex.name)}</span>${next.ex.tracking === 'distance_duration' ? '' : ` · set ${next.setIdx + 1}`}` : 'Last set of the mission'}</p>
    </div>`);
  setupSwipe(document.getElementById('mission-card'));
}

/** "Last time: 300 × 8 · ✗ missed" for this set, from the last session with this exercise. */
function lastTimeLine(slot) {
  const entry = lastEntryFor(allSessions, slot.ex.id);
  const set = entry && entry.sets[slot.ex.tracking === 'distance_duration' ? 0 : slot.setIdx];
  if (!set) return '';
  const unit = settings.weightUnit;
  const text = formatSet(set, slot.ex.tracking, unit).replace(` ${unit}`, '');
  const missed = set.hitTarget === false;
  return `<p data-last-time ${missed ? 'data-missed="true"' : ''} class="text-[11px] ${missed ? 'text-neon-red font-semibold' : 'text-neon-gray'}">Last time: ${escapeHtml(text)}${missed ? ' · ✗ missed' : ''}</p>`;
}

function stepMission(field, delta) {
  const input = document.querySelector(`#mission-card [data-field="${field}"]`);
  input.value = String(Math.max(0, Math.round(((numOrNull(input.value) ?? 0) + delta) * 100) / 100));
}

/** Copy the card into its set row (or run card), tick it, and move on. */
function logMissionSet(hit) {
  if (missionBusy) return;
  const slot = missionQueue[missionPos];
  const el = document.getElementById('mission-card');
  const val = f => { const input = el.querySelector(`[data-field="${f}"]`); return input ? numOrNull(input.value) : null; };

  if (slot.ex.tracking === 'distance_duration') {
    if (val('minutes') == null) return rejectCard(el, 'Enter your time first.');
    const card = slotCard(slot);
    card.querySelector('.cardio-distance').value = val('distance') ?? '';
    card.querySelector('.cardio-duration').value = val('minutes');
    card.querySelector('.cardio-hr').value = val('hr') ?? '';
    card.dataset.hitTarget = String(hit);
  } else {
    const row = slotRow(slot);
    if (slot.ex.tracking === 'duration') {
      if (val('durationSec') == null) return rejectCard(el, 'Enter the seconds first.');
      row.querySelector('.set-duration').value = val('durationSec');
    } else {
      if (slot.ex.tracking === 'weight_reps' && val('weight') == null) return rejectCard(el, 'Enter the weight first.');
      if (val('reps') == null) return rejectCard(el, 'Enter the reps first.');
      row.querySelector('.set-weight').value = val('weight') ?? '';
      row.querySelector('.set-reps').value = val('reps');
    }
    row.dataset.hitTarget = String(hit);
    setCheckState(row.querySelector('.set-check'), true);
    fillNextSet(row);
  }
  saveDraft();
  buzz(hit ? 30 : [20, 40, 20]);
  let nextPos = missionQueue.findIndex((s, i) => i > missionPos && !slotDone(s));
  if (nextPos === -1) nextPos = firstOpenSlot();
  if (shouldRestBefore(slot, missionQueue[nextPos])) startRest(slot.item.restSec || timerSeconds);
  missionBusy = true;
  const deck = el.closest('.mission-deck');
  const dealt = deck ? deck.querySelectorAll('[data-deck-card]').length : 0;
  const riser = deck && deck.querySelector('[data-deck-card][data-depth="1"]'); // becomes the new top card
  if (deck && dealt && !motionReduced()) deck.classList.add('dealing'); // the deck moves up while the card flies off
  flyAway(el, hit ? 1 : -1, () => {
    missionBusy = false;
    missionPos = nextPos;
    renderMissionCard();
    const next = document.getElementById('mission-card');
    if (!next) return;
    // The top of the deck turns face up; a fresh card slides in underneath if the deck is still as deep.
    if (riser) next.dataset.backTone = riser.dataset.tone; // it starts face down, showing the back that rose
    if (!motionReduced()) next.classList.add(dealt ? 'mission-card-deal' : 'mission-card-enter');
    const bottom = document.querySelectorAll('#mission [data-deck-card]');
    if (dealt && bottom.length === dealt) bottom[0].classList.add('deck-card-new');
    if (dealt && !motionReduced()) buzz(DEAL_BUZZ); // the next card lands
  });
}

/** Rest after a set unless it was the last one, or the next card is its partner in the same superset round. */
function shouldRestBefore(slot, next) {
  if (settings.autoRest === false || !next) return false;
  const partner = settings.supersetMode !== 'sequential' && next.blockId === slot.blockId && next.setIdx === slot.setIdx && next.item.id !== slot.item.id;
  return !partner;
}

function rejectCard(el, message) {
  showToast(message, true);
  el.style.transform = '';
  el.classList.remove('mission-card-shake');
  void el.offsetWidth;
  el.classList.add('mission-card-shake');
}

/** Throw the card off to one side, then carry on. Instant when motion is reduced. */
/** A quick double tick, like a card snapping down, when the next card is dealt. */
const DEAL_BUZZ = [8, 40, 16];

function flyAway(el, dir, then) {
  if (motionReduced()) return then();
  el.style.transition = 'transform .22s ease-in, opacity .22s ease-in';
  el.style.transform = `translateX(${dir * 120}%) rotate(${dir * 14}deg)`;
  el.style.opacity = '0';
  setTimeout(then, 220);
}

/** Drag the card sideways; let go past the threshold to log it. Fields and buttons stay tappable. */
function setupSwipe(el) {
  const THRESHOLD = 90;
  const stamp = el.querySelector('[data-swipe-stamp]');
  let startX = null, startY = 0, dx = 0, id = null;
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('input, button')) return;
    startX = e.clientX; startY = e.clientY; dx = 0; id = e.pointerId;
    el.style.transition = 'none';
  });
  el.addEventListener('pointermove', e => {
    if (startX === null || e.pointerId !== id) return;
    dx = e.clientX - startX;
    if (Math.abs(dx) < 8 && Math.abs(e.clientY - startY) > 12) { startX = null; return; } // a scroll, not a swipe
    if (Math.abs(dx) > 8 && el.setPointerCapture) { try { el.setPointerCapture(id); } catch (err) {} }
    el.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    const past = Math.abs(dx) > THRESHOLD;
    stamp.classList.toggle('hidden', !past);
    stamp.textContent = dx > 0 ? 'ON TARGET' : 'MISSED';
    stamp.dataset.side = dx > 0 ? 'hit' : 'miss';
  });
  const end = () => {
    if (startX === null) return;
    startX = null;
    if (Math.abs(dx) > THRESHOLD) return logMissionSet(dx > 0);
    el.style.transition = 'transform .2s ease-out';
    el.style.transform = '';
    stamp.classList.add('hidden');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function renderMissionComplete() {
  const total = missionQueue.length;
  const hits = missionQueue.filter(s => {
    const holder = s.ex.tracking === 'distance_duration' ? slotCard(s) : slotRow(s);
    return holder.dataset.hitTarget === 'true';
  }).length;
  document.getElementById('mission').innerHTML = missionShell(`
    <div class="neon-box bg-neon-card rounded-3xl p-6 text-center space-y-3 mission-card-enter">
      <p class="font-marquee text-3xl text-neon-pink neon-glow-pink leading-tight">All sets logged</p>
      <p class="text-sm text-white">${plural(total, 'set')} · <span class="text-neon-green">${hits} on target</span></p>
    </div>
    <button onclick="closeMission(); finishAndSaveWorkout()" class="mt-auto w-full bg-neon-hot text-white font-bold py-4 rounded-2xl text-base active:scale-[0.98] transition">Finish & save</button>
    <button onclick="closeMission()" class="mb-4 w-full text-neon-gray text-sm font-semibold py-3">Review in the list first</button>`);
}
