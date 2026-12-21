/* Stats screen: career totals, favourite lift, fun comparisons, hidden packages,
   the story chapters, and last week's newspaper with a share button. */

let statsView = 'career'; // 'career' | 'turf' | 'story'

function formatVolume(lb) {
  const unit = settings.weightUnit;
  return `${Math.round(convertWeight(lb, 'lb', unit)).toLocaleString('en-US')} ${unit}`;
}

function formatDistance(km) {
  const unit = settings.distanceUnit || 'km';
  const value = unit === 'mi' ? km / KM_PER_MI : km;
  return `${(Math.round(value * 10) / 10).toLocaleString('en-US')} ${unit}`;
}

function formatDuration(minutes) {
  return minutes < 60 ? `${minutes} min` : `${(Math.round(minutes / 6) / 10).toLocaleString('en-US')} h`;
}

const shortDate = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function setStatsView(view) {
  statsView = view;
  ['career', 'turf', 'story'].forEach(v => {
    document.getElementById(`stats-${v}`).classList.toggle('hidden', v !== view);
    const btn = document.getElementById(`stats-view-${v}`);
    btn.classList.toggle('bg-neon-elevated', v === view);
    btn.classList.toggle('text-white', v === view);
    btn.classList.toggle('text-neon-gray', v !== view);
    btn.setAttribute('aria-pressed', String(v === view));
  });
}

function renderStats() {
  renderCareerStats();
  renderTurf();
  renderChapters();
  setStatsView(statsView);
}

function statTile(key, label, value, color = 'text-white', sub = '', wide = false) {
  return `
    <div class="bg-black/60 border border-neon-border/50 rounded-xl p-3 min-w-0 ${wide ? 'col-span-2' : ''}">
      <p class="text-[10px] font-bold uppercase tracking-wider text-neon-gray">${label}</p>
      <p data-stat="${key}" class="font-display text-base min-[380px]:text-lg ${color} tabular-nums truncate mt-0.5">${escapeHtml(value)}</p>
      ${sub ? `<p class="text-[10px] text-neon-gray">${escapeHtml(sub)}</p>` : ''}
    </div>`;
}

function renderCareerStats() {
  const review = weekInReview(allSessions, career, localDateStr());
  const fav = favouriteLift(allSessions);
  const minutes = minutesTrained(allSessions);
  const aim = targetRate(allSessions);
  const facts = funFacts({ volumeLb: career.volumeLb, km: career.km, minutes });
  const best = fav && career.records.get(fav.exerciseId);
  const foundById = new Map(career.packages.map(p => [p.id, p]));

  document.getElementById('stats-career').innerHTML = `
    <button onclick="openNewspaper()" class="w-full text-left neon-box bg-neon-card rounded-2xl p-4 space-y-1 active:scale-[0.99] transition">
      <p class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">Read last week's paper</p>
      <p class="font-display text-base text-white leading-snug">${escapeHtml(review.headline)}</p>
      <p class="text-[11px] text-neon-gray">${shortDate(parseLocalDate(review.from))} – ${shortDate(parseLocalDate(review.to))}</p>
    </button>

    <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-3">
      <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">Career</h2>
      <div class="grid grid-cols-2 gap-2.5">
        ${statTile('workouts', 'Workouts', String(career.workouts))}
        ${statTile('volume', 'Moved', formatVolume(career.volumeLb), 'text-neon-green')}
        ${statTile('distance', 'Distance', formatDistance(career.km))}
        ${statTile('time', 'Time trained', formatDuration(minutes))}
        ${statTile('records', 'Records', String(career.prCount), 'text-neon-pink')}
        ${statTile('streak', 'Streak', `${career.streakWeeks} wk`, 'text-neon-orange', `Best ${career.bestStreakWeeks} wk`)}
        ${statTile('on-target', 'On target', aim.judged ? `${Math.round(aim.hit / aim.judged * 100)}%` : '—', 'text-neon-green',
          aim.judged ? `of ${plural(aim.judged, 'judged set')} in missions` : 'Swipe through a mission to start', true)}
      </div>
    </div>

    <div id="favourite-lift" class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-1">
      <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">Favourite lift</h2>
      ${fav ? `
        <p class="chrome-text text-lg leading-tight">${escapeHtml(fav.name)}</p>
        <p class="text-xs text-neon-gray">${plural(fav.workouts, 'workout')}${best ? ` · best est. 1RM ${escapeHtml(formatVolume(best))}` : ''}</p>`
      : '<p class="text-xs text-neon-gray">Log a weighted lift to find your favourite.</p>'}
    </div>

    <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-2">
      <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">By the numbers</h2>
      ${facts.length
        ? `<ul id="fun-facts" class="space-y-1.5 text-sm text-white">${facts.map(f => `<li class="flex gap-2"><span class="text-neon-pink">▸</span><span>${escapeHtml(f)}</span></li>`).join('')}</ul>`
        : '<p id="fun-facts" class="text-xs text-neon-gray">Keep training and the comparisons will show up here.</p>'}
    </div>

    <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-3">
      <div class="flex items-baseline justify-between">
        <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">Hidden packages</h2>
        <p id="packages-count" class="font-display text-sm text-neon-yellow">${career.packages.length} / ${PACKAGES.length}</p>
      </div>
      <div id="packages" class="space-y-2">
        <div class="grid grid-cols-2 gap-2">
          ${career.packages.map(found => {
            const p = PACKAGES.find(x => x.id === found.id);
            return p ? `
            <div data-package-found="true" class="rounded-xl border border-neon-yellow/50 bg-neon-yellow/10 p-2.5 min-w-0">
              <p class="text-xs font-bold text-neon-yellow truncate">${escapeHtml(p.name)}</p>
              <p class="text-[10px] text-white/80 leading-snug">${escapeHtml(p.hint)}</p>
              <p class="text-[10px] text-neon-gray mt-0.5">${shortDate(new Date(found.at))}</p>
            </div>` : '';
          }).join('')}
        </div>
        <div class="flex flex-wrap gap-1" aria-label="${PACKAGES.length - career.packages.length} still hidden">
          ${PACKAGES.filter(p => !foundById.has(p.id)).map(() => '<span data-package-found="false" class="w-7 h-7 rounded-md border border-dashed border-neon-border flex items-center justify-center text-[10px] font-bold text-neon-border">???</span>').join('')}
        </div>
      </div>
    </div>`;
}

function renderChapters() {
  let nextShown = false;
  document.getElementById('stats-story').innerHTML = career.chapters.map((ch, i) => {
    const isNext = !ch.unlocked && !nextShown;
    if (isNext) nextShown = true;
    return `
      <div data-chapter="${escapeHtml(ch.id)}" data-unlocked="${ch.unlocked}" class="rounded-2xl p-4 space-y-1 ${
        ch.unlocked ? 'neon-box bg-neon-card' : isNext ? 'bg-neon-card border border-neon-cyan/60' : 'bg-neon-card border border-neon-border/50'}">
        <p class="text-[10px] font-bold uppercase tracking-[0.25em] ${ch.unlocked ? 'text-neon-pink' : 'text-neon-gray'}">Chapter ${i + 1}${ch.unlocked ? '' : isNext ? ' · Next' : ' · Locked'}</p>
        <h3 class="${ch.unlocked ? 'chrome-text' : 'font-display text-neon-gray'} text-lg leading-tight">${escapeHtml(ch.title)}</h3>
        ${ch.unlocked
          ? `<p class="text-sm text-white/90 leading-relaxed">${escapeHtml(ch.blurb)}</p>`
          : `<p class="text-xs ${isNext ? 'text-neon-cyan' : 'text-neon-gray'}">${escapeHtml(ch.goal)}</p>`}
      </div>`;
  }).join('');
}

/* ---- The weekly newspaper ---------------------------------------------------- */

const PAPER_NAME = 'The Boardwalk Bulletin';

function paperDates(review) {
  return `${shortDate(parseLocalDate(review.from))} – ${shortDate(parseLocalDate(review.to))}`;
}

function newspaperText(review) {
  const line = [plural(review.workouts, 'workout'), plural(review.prs.length, 'record'), `${formatCash(review.cash)} earned`, `${formatVolume(review.volumeLb)} moved`];
  if (review.km) line.push(`${formatDistance(review.km)} covered`);
  return `${PAPER_NAME}, ${paperDates(review)}\n${review.headline}\n${line.join(' · ')}\nTracked with Neon Reps`;
}

function openNewspaper() {
  const review = weekInReview(allSessions, career, localDateStr());
  const figure = (key, label, value) => `
    <div class="border border-neon-border/60 rounded-xl p-2.5 text-center min-w-0">
      <p data-paper="${key}" class="font-display text-lg text-white tabular-nums truncate">${escapeHtml(value)}</p>
      <p class="text-[10px] uppercase tracking-wider text-neon-gray">${label}</p>
    </div>`;
  const story = (title, rows) => rows.length ? `
    <div class="space-y-1.5">
      <p class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan border-b border-neon-border/60 pb-1">${title}</p>
      ${rows.join('')}
    </div>` : '';
  const bestPerExercise = new Map();
  review.prs.forEach(pr => { if (!(bestPerExercise.get(pr.exerciseId)?.value >= pr.value)) bestPerExercise.set(pr.exerciseId, pr); });
  const records = [...bestPerExercise.values()].map(pr => `<p class="text-sm"><span class="font-bold text-white">${escapeHtml(getExercise(pr.exerciseId).name)}</span> <span class="text-neon-gray">${escapeHtml(formatRecord(pr))}</span></p>`);
  const packages = review.packages.map(id => PACKAGES.find(p => p.id === id)).filter(Boolean)
    .map(p => `<p class="text-sm"><span class="font-bold text-neon-yellow">${escapeHtml(p.name)}</span> <span class="text-neon-gray">${escapeHtml(p.hint)}</span></p>`);
  const top = review.topLift ? [`<p class="text-sm"><span class="font-bold text-white">${escapeHtml(review.topLift.name)}</span> <span class="text-neon-gray">in ${plural(review.topLift.workouts, 'workout')}</span></p>`] : [];

  const el = document.getElementById('newspaper');
  el.innerHTML = `
    <div class="max-w-lg mx-auto px-safe pt-safe pb-safe min-h-full flex flex-col">
      <div class="flex-1 my-4 bg-neon-card neon-box rounded-2xl p-4 space-y-4">
        <div class="text-center border-b-2 border-double border-neon-pink/60 pb-3 space-y-1">
          <p class="font-marquee text-2xl min-[380px]:text-3xl text-neon-pink neon-glow-pink leading-tight">${PAPER_NAME}</p>
          <p class="text-[10px] uppercase tracking-[0.2em] text-neon-gray">Week of ${escapeHtml(paperDates(review))} · Price $0</p>
        </div>
        <h2 class="font-display text-xl min-[380px]:text-2xl text-white uppercase leading-tight text-center">${escapeHtml(review.headline)}</h2>
        <div class="grid grid-cols-2 gap-2">
          ${figure('workouts', 'Workouts', String(review.workouts))}
          ${figure('cash', 'Earned', formatCash(review.cash))}
          ${figure('volume', 'Moved', formatVolume(review.volumeLb))}
          ${figure('distance', 'Covered', formatDistance(review.km))}
        </div>
        ${story('Records broken', records)}
        ${story('Most worked', top)}
        ${story('Packages found', packages)}
        ${review.workouts ? `<p class="text-xs text-neon-gray italic">${review.goalMet ? 'Weekly goal met.' : `${plural(Math.max(0, career.weeklyGoal - review.workouts), 'workout')} short of the weekly goal.`}</p>`
          : '<p class="text-sm text-neon-gray">No workouts last week. This week is a fresh edition.</p>'}
      </div>
      <div class="grid grid-cols-2 gap-2.5 pb-4">
        <button onclick="closeNewspaper()" class="bg-neon-elevated text-white font-semibold py-3.5 rounded-xl">Close</button>
        <button onclick="shareNewspaper()" class="bg-neon-hot text-white font-bold py-3.5 rounded-xl">Share</button>
      </div>
    </div>`;
  el.classList.remove('hidden');
  el.scrollTop = 0;
}

function closeNewspaper() {
  document.getElementById('newspaper').classList.add('hidden');
}

/** Share last week's front page as text: the share sheet where there is one, else the clipboard. */
async function shareNewspaper() {
  const text = newspaperText(weekInReview(allSessions, career, localDateStr()));
  try {
    if (navigator.share) {
      await navigator.share({ title: PAPER_NAME, text });
    } else {
      await navigator.clipboard.writeText(text);
      showToast('Front page copied.');
    }
  } catch (e) {
    if (e && e.name !== 'AbortError') showToast('Could not share the paper.', true);
  }
}
