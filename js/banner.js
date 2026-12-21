/* The mission banner shown after finishing a workout: payout, records,
   hidden packages and promotions, with a sting and a buzz. */

function formatRecord(pr) {
  switch (pr.kind) {
    case 'duration': return `${pr.value} s hold`;
    case 'reps': return `${pr.value} reps`;
    case 'pace': return `${formatTime(Math.round(1 / pr.value))} per km`;
    default: return `est. 1RM ${roundWeight(convertWeight(pr.value, 'lb', settings.weightUnit))} ${settings.weightUnit}`;
  }
}

function bannerSection(title, color, rows, delay) {
  if (!rows.length) return '';
  return `
    <div class="banner-line space-y-1.5" style="animation-delay:${delay}ms">
      <p class="text-[11px] font-bold uppercase tracking-[0.25em] ${color}">${title}</p>
      ${rows.join('')}
    </div>`;
}

/** Show the banner for a just-saved session. `before` and `after` are careers. */
function showMissionBanner(session, before, after) {
  const result = after.sessions.get(session.id);
  const day = activeRoutine.days.find(d => d.id === session.dayId);
  const promoted = after.rank.level > before.rank.level;
  const payoutRows = [
    ['base', 'Mission payout', result.base],
    ['work', 'Work', result.work],
    ['records', 'Record bonus', result.prBonus],
    ['quick', 'Quick log bonus', result.quickBonus]
  ].filter(([key, , amount]) => key === 'base' || key === 'work' || amount > 0)
    .map(([key, label, amount]) => `
      <div data-payout="${key}" class="flex justify-between text-sm"><span class="text-neon-gray">${label}</span><span class="font-display text-white tabular-nums">${formatCash(amount)}</span></div>`);

  const records = result.prs.map(pr => `
    <p class="text-sm text-white"><span class="font-bold">${escapeHtml(getExercise(pr.exerciseId).name)}</span> <span class="text-neon-gray">${escapeHtml(formatRecord(pr))}</span></p>`);
  const packages = result.newPackages.map(id => {
    const p = PACKAGES.find(x => x.id === id);
    return `<p class="text-sm text-white"><span class="font-bold">${escapeHtml(p.name)}</span> <span class="text-neon-gray">${escapeHtml(p.hint)}</span></p>`;
  });

  const el = document.getElementById('mission-banner');
  el.innerHTML = `
    <div class="min-h-full flex flex-col justify-center px-safe py-10">
      <div class="max-w-sm w-full mx-auto space-y-5 text-center">
        <div class="space-y-2">
          <h2 id="banner-title" class="banner-title font-marquee text-[2.6rem] leading-none text-neon-pink neon-glow-pink uppercase">Mission complete</h2>
          <p class="banner-line chrome-text text-lg" style="animation-delay:200ms">${escapeHtml((day && day.codename) || session.dayName)}</p>
          <p class="banner-line text-xs text-neon-gray" style="animation-delay:260ms">Workout saved</p>
        </div>
        <div class="banner-line neon-box bg-neon-card rounded-2xl p-4 space-y-2 text-left" style="animation-delay:350ms">
          ${payoutRows.join('')}
          <div data-payout="total" class="flex justify-between items-baseline border-t border-neon-border/60 pt-2 mt-1">
            <span class="text-xs font-bold uppercase tracking-widest text-neon-gray">Total</span>
            <span class="font-display text-3xl text-neon-green neon-glow-cyan tabular-nums">+${formatCash(result.total)}</span>
          </div>
        </div>
        <div class="text-left space-y-4">
          ${promoted ? bannerSection('Promoted', 'text-neon-yellow', [`<p class="chrome-text text-xl">${escapeHtml(after.rank.name)}</p>`], 500) : ''}
          ${bannerSection('New record', 'text-neon-cyan', records, 600)}
          ${bannerSection('Hidden package found', 'text-neon-orange', packages, 700)}
        </div>
        <button type="button" onclick="closeMissionBanner()" class="banner-line w-full bg-neon-hot text-white font-bold py-4 rounded-2xl shadow-lg shadow-neon-pink/30 active:scale-[0.98] transition" style="animation-delay:800ms">Continue</button>
      </div>
    </div>`;
  const style = equippedItem('bannerStyle').style;
  if (style) document.getElementById('banner-title').classList.add(style);
  el.classList.remove('hidden');
  el.scrollTop = 0;
  Sound.play(promoted ? 'promotion' : result.prs.length ? 'record' : 'mission');
}

function closeMissionBanner() {
  document.getElementById('mission-banner').classList.add('hidden');
  renderHud();
}
