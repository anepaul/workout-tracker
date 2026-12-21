/* Rampages: timed challenges (docs/GAME.md, "Rampages"). The catalogue is CHALLENGES in js/packages.js.
   A saved rampage is a session with kind 'challenge' and no entries; js/game.js pays it. */

let rampage = null; // { challenge, phase, score, startedAt, endsAt, timer, savedId }

function formatScore(challenge, score) {
  if (challenge && challenge.mode === 'hold') return formatClock(score);
  return plural(score, 'rep');
}

function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const challengeOf = session => CHALLENGES.find(c => c.id === session.challengeId);

function renderRampages() {
  const el = document.getElementById('rampages');
  if (!el) return;
  el.innerHTML = `
    <div>
      <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-orange">Rampages</h2>
      <p class="text-[11px] text-neon-gray">Quick timed challenges. They pay cash, but don't count as workouts.</p>
    </div>
    ${CHALLENGES.map(c => {
      const best = career.challengeBests.get(c.id);
      return `
      <button type="button" onclick="openRampage('${c.id}')" class="w-full flex items-center justify-between gap-3 text-left bg-black/30 border border-neon-border/50 rounded-xl px-3 py-3 active:bg-neon-elevated transition">
        <span class="min-w-0">
          <span class="block text-sm font-bold text-white">${escapeHtml(c.name)}</span>
          <span class="block text-[11px] text-neon-gray">${c.mode === 'hold' ? 'Hold as long as you can' : `${c.durationSec} seconds`}</span>
        </span>
        <span class="shrink-0 text-[11px] font-bold ${best !== undefined ? 'text-neon-green' : 'text-neon-gray'}">${best !== undefined ? `Best ${formatScore(c, best)}` : 'Not tried'}</span>
      </button>`;
    }).join('')}`;
}

function rampageEl() { return document.getElementById('rampage'); }

function openRampage(id) {
  const challenge = CHALLENGES.find(c => c.id === id);
  rampage = { challenge, phase: 'intro', score: 0 };
  Sound.unlock();
  renderRampage();
  rampageEl().classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeRampage() {
  stopRampageTimer();
  releaseWakeLock();
  rampage = null;
  rampageEl().classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
  renderRampages(); // only the rampage list and the bank changed; the workout underneath is left alone
  renderHud();
}

function stopRampageTimer() {
  if (rampage && rampage.timer) clearInterval(rampage.timer);
  if (rampage) rampage.timer = null;
}

function startRampage() {
  rampage.phase = 'countdown';
  rampage.goAt = Date.now() + 3000;
  requestWakeLock();
  renderRampage();
  rampage.timer = setInterval(tickRampage, 200);
}

function tickRampage() {
  const now = Date.now();
  if (rampage.phase === 'countdown') {
    const left = Math.ceil((rampage.goAt - now) / 1000);
    if (left > 0) {
      const el = document.getElementById('rampage-countdown');
      if (el && el.textContent !== String(left)) el.textContent = left;
      return;
    }
    rampage.phase = 'running';
    rampage.startedAt = rampage.goAt;
    if (rampage.challenge.mode === 'reps') rampage.endsAt = rampage.startedAt + rampage.challenge.durationSec * 1000;
    navigator.vibrate?.(120);
    renderRampage();
  }
  if (rampage.phase !== 'running') return;
  const clock = document.getElementById('rampage-clock');
  if (rampage.challenge.mode === 'hold') {
    if (clock) clock.textContent = formatClock((now - rampage.startedAt) / 1000);
    return;
  }
  const left = (rampage.endsAt - now) / 1000;
  if (left <= 0) return endRampage('time');
  if (clock) clock.textContent = formatClock(Math.ceil(left));
}

/** Stop the clock and go to the score form. `why` is 'time', 'stop' or 'early'. */
function endRampage(why) {
  stopRampageTimer();
  releaseWakeLock();
  const now = Date.now();
  rampage.endedAt = Math.min(now, rampage.endsAt || now);
  if (rampage.challenge.mode === 'hold') rampage.score = Math.min(rampage.challenge.maxScore, Math.floor((rampage.endedAt - rampage.startedAt) / 1000));
  rampage.phase = 'result';
  rampage.why = why;
  if (why !== 'early') Sound.play(equippedItem('timerSound').sound);
  renderRampage();
}

function countRep(delta) {
  rampage.score = Math.max(0, rampage.score + delta);
  document.getElementById('rampage-score').textContent = rampage.score;
  if (delta > 0) navigator.vibrate?.(15);
}

async function saveRampage() {
  const input = rampageEl().querySelector('[data-field="score"]');
  const c = rampage.challenge;
  const score = Math.floor(Number(input.value));
  if (!Number.isFinite(score) || score < 0 || input.value.trim() === '') {
    input.focus();
    return showToast('Enter your score first.', true);
  }
  if (score > c.maxScore) {
    input.focus();
    return showToast(`The most this rampage counts is ${formatScore(c, c.maxScore)}.`, true);
  }
  const session = {
    id: newId(), kind: 'challenge', challengeId: c.id, challengeName: c.name, score,
    startedAt: rampage.startedAt, endedAt: rampage.endedAt, localDate: localDateStr(new Date(rampage.startedAt)), notes: '', entries: []
  };
  await Store.put('sessions', session);
  allSessions = await Store.getSessions();
  refreshCareer();
  renderHud();
  rampage.phase = 'saved';
  rampage.savedId = session.id;
  rampage.score = score;
  const result = career.sessions.get(session.id);
  Sound.play(result && result.best ? 'record' : 'mission');
  renderRampage();
}

function promptDiscardRampage() {
  openModal({
    title: 'Discard this rampage?',
    message: 'The score won\'t be saved and pays nothing.',
    confirmLabel: 'Discard',
    onConfirm: () => closeRampage()
  });
}

function rampageBody() {
  const c = rampage.challenge;
  const best = career.challengeBests.get(c.id);
  const big = 'w-full bg-neon-hot text-white font-bold py-4 rounded-2xl shadow-lg shadow-neon-pink/30 active:scale-[0.98] transition';
  const quiet = 'w-full text-sm font-semibold text-neon-gray border border-neon-border/70 rounded-2xl py-3 active:bg-neon-elevated transition';

  if (rampage.phase === 'intro') {
    return `
      <p class="text-sm text-white">${escapeHtml(c.blurb)}</p>
      <p class="text-xs text-neon-gray">${c.mode === 'hold' ? 'The clock runs until you tap Stop.' : `Tap the big button once per rep. You can fix the count at the end.`}</p>
      <p class="font-display text-lg ${best !== undefined ? 'text-neon-green' : 'text-neon-gray'}">${best !== undefined ? `Beat ${escapeHtml(formatScore(c, best))}` : 'First attempt'}</p>
      <button type="button" onclick="startRampage()" class="${big}">Start</button>
      <button type="button" onclick="closeRampage()" class="${quiet}">Not now</button>`;
  }
  if (rampage.phase === 'countdown') {
    return `<p class="text-xs font-bold uppercase tracking-[0.3em] text-neon-gray">Get ready</p>
      <p id="rampage-countdown" class="rampage-count font-marquee text-[7rem] leading-none text-neon-pink neon-glow-pink">3</p>`;
  }
  if (rampage.phase === 'running' && c.mode === 'hold') {
    return `
      <p id="rampage-clock" class="font-display text-7xl text-neon-cyan neon-glow-cyan tabular-nums">00:00</p>
      <p class="text-xs text-neon-gray">Hold it. Tap Stop when you break.</p>
      <button type="button" onclick="endRampage('stop')" class="w-full aspect-[4/3] max-h-[40vh] rounded-3xl bg-neon-hot text-white font-display text-4xl shadow-lg shadow-neon-pink/30 active:scale-[0.98] transition">Stop</button>
      <button type="button" onclick="endRampage('early')" class="${quiet}">End early</button>`;
  }
  if (rampage.phase === 'running') {
    return `
      <p id="rampage-clock" class="font-display text-5xl text-neon-cyan neon-glow-cyan tabular-nums">${formatClock(c.durationSec)}</p>
      <button type="button" onclick="countRep(1)" aria-label="Count a rep" class="w-full aspect-[4/3] max-h-[42vh] rounded-3xl bg-neon-card border-2 border-neon-pink/70 neon-box flex flex-col items-center justify-center active:scale-[0.97] active:bg-neon-elevated transition">
        <span id="rampage-score" class="font-display text-7xl text-white tabular-nums">${rampage.score}</span>
        <span class="text-[11px] font-bold uppercase tracking-[0.25em] text-neon-gray mt-1">Tap per rep</span>
      </button>
      <div class="grid grid-cols-2 gap-3">
        <button type="button" onclick="countRep(-1)" aria-label="Undo a rep" class="${quiet}">−1</button>
        <button type="button" onclick="endRampage('early')" class="${quiet}">End early</button>
      </div>`;
  }
  if (rampage.phase === 'result') {
    const heading = rampage.why === 'time' ? 'Time!' : rampage.why === 'stop' ? 'Stopped!' : 'Ended early';
    const unit = c.mode === 'hold' ? 'seconds' : 'reps';
    return `
      <p class="font-marquee text-5xl text-neon-pink neon-glow-pink uppercase">${heading}</p>
      <label class="block space-y-1">
        <span class="text-xs text-neon-gray">Your score (${unit})</span>
        <input data-field="score" type="number" inputmode="numeric" min="0" max="${c.maxScore}" step="1" value="${rampage.score}" class="w-full bg-black border border-neon-border rounded-xl text-center font-display text-4xl text-white py-3 focus:border-neon-pink focus:outline-none">
      </label>
      <button type="button" onclick="saveRampage()" class="${big}">Save</button>
      <button type="button" onclick="promptDiscardRampage()" class="${quiet}">Discard</button>`;
  }
  const result = career.sessions.get(rampage.savedId);
  return `
    <p class="font-marquee text-4xl text-neon-pink neon-glow-pink uppercase">${result && result.best ? 'New best' : 'Rampage over'}</p>
    <p class="chrome-text text-2xl">${escapeHtml(formatScore(c, rampage.score))}</p>
    <p class="font-display text-4xl text-neon-green neon-glow-cyan tabular-nums">+${formatCash(result ? result.total : 0)}</p>
    ${result && result.prBonus ? `<p class="text-xs text-neon-yellow">Includes a ${formatCash(result.prBonus)} best-score bonus</p>` : ''}
    ${result && !result.base && rampage.score > 0 ? '<p class="text-xs text-neon-gray">Each rampage pays once a day. Come back tomorrow, or beat your best for a bonus.</p>' : ''}
    <button type="button" onclick="closeRampage()" class="${big}">Done</button>`;
}

function renderRampage() {
  rampageEl().innerHTML = `
    <div class="min-h-full flex flex-col justify-center px-safe py-8">
      <div class="max-w-sm w-full mx-auto space-y-5 text-center">
        <div>
          <p class="text-[10px] font-bold uppercase tracking-[0.3em] text-neon-orange">Rampage</p>
          <h2 class="chrome-text text-2xl">${escapeHtml(rampage.challenge.name)}</h2>
        </div>
        ${rampageBody()}
      </div>
    </div>`;
}
