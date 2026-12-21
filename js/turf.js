/* The turf map: an original neon city with one district per muscle group (docs/GAME.md, "Turf").
   Districts light up with sets from the last 7 days and are held at GAME_RULES.turfFullSets.
   Never rename a district id: they are the muscle group ids. */

// [muscle group, district name, x, y, width, height] on a 300 × 300 map. The sea is below y 272.
const TURF_DISTRICTS = [
  ['shoulders', 'Ridgeline', 8, 8, 90, 62],
  ['chest', 'Chrome Heights', 104, 8, 92, 62],
  ['back', 'The Backlot', 202, 8, 90, 62],
  ['biceps', 'Flex Row', 8, 76, 64, 62],
  ['core', 'Downtown Core', 78, 76, 144, 62],
  ['triceps', 'Tri Point', 228, 76, 64, 62],
  ['forearms', 'Grip Street', 8, 144, 64, 62],
  ['quads', 'Quad Plaza', 78, 144, 70, 62],
  ['glutes', 'Glute Park', 154, 144, 68, 62],
  ['hamstrings', 'Ham Hollow', 228, 144, 64, 62],
  ['calves', 'Calf Creek', 8, 212, 140, 54],
  ['cardio', 'The Boardwalk', 154, 212, 138, 54]
].map(([id, name, x, y, w, h]) => ({ id, name, x, y, w, h }));

let turfSelected = null;

const muscleLabel = id => id.charAt(0).toUpperCase() + id.slice(1);
const controlOf = id => Math.round(((career.turf[id] || {}).control || 0) * 100) / 100;
const setsOf = id => (career.turf[id] || {}).sets || 0;

function renderTurf() {
  const held = TURF_DISTRICTS.filter(d => controlOf(d.id) >= 1).length;
  const districts = TURF_DISTRICTS.map(d => {
    const c = controlOf(d.id);
    const isHeld = c >= 1;
    const small = d.w < 80;
    const sets = setsOf(d.id);
    return `
      <g data-district="${d.id}" data-control="${c}" data-held="${isHeld}" role="button" tabindex="0" aria-label="${escapeHtml(d.name)}, ${muscleLabel(d.id)}, ${Math.round(c * 100)}% control"
        onclick="selectDistrict('${d.id}')" class="turf-district cursor-pointer ${isHeld ? 'turf-held' : ''} ${turfSelected === d.id ? 'turf-selected' : ''}">
        <rect x="${d.x}" y="${d.y}" width="${d.w}" height="${d.h}" rx="6" fill="#160A30" stroke="${isHeld ? '#2DE2E6' : '#3B2266'}" stroke-width="${isHeld ? 2 : 1}"/>
        <rect x="${d.x}" y="${d.y}" width="${d.w}" height="${d.h}" rx="6" fill="#FF4FA0" fill-opacity="${(0.06 + 0.6 * c).toFixed(2)}"/>
        ${windows(d, c)}
        <text x="${d.x + d.w / 2}" y="${d.y + d.h / 2 - 2}" text-anchor="middle" fill="#FFFFFF" font-size="${small ? 8 : 9.5}" font-family="Audiowide, system-ui, sans-serif">${escapeHtml(d.name)}</text>
        <text x="${d.x + d.w / 2}" y="${d.y + d.h / 2 + 11}" text-anchor="middle" fill="${isHeld ? '#2DE2E6' : '#A99BCB'}" font-size="8">${isHeld ? 'HELD' : `${Math.round(c * 100)}%`}${sets ? ` · ${Math.round(sets * 10) / 10}` : ''}</text>
      </g>`;
  }).join('');

  document.getElementById('stats-turf').innerHTML = `
    <div class="neon-box bg-neon-card rounded-2xl p-4 space-y-3">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="text-[10px] font-bold uppercase tracking-[0.25em] text-neon-cyan">The city</h2>
        <p id="turf-held" class="font-display text-sm text-neon-yellow">${held} / ${TURF_DISTRICTS.length} districts held</p>
      </div>
      <div id="turf-map">
        <svg viewBox="0 0 300 300" class="w-full h-auto" role="group" aria-label="Turf map">
          <rect x="0" y="272" width="300" height="28" fill="#2A0A4A"/>
          <path d="M0 282 q 12 -5 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0" fill="none" stroke="#2DE2E6" stroke-opacity=".5" stroke-width="1.2"/>
          <path d="M12 292 q 12 -5 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0" fill="none" stroke="#FF4FA0" stroke-opacity=".35" stroke-width="1"/>
          ${districts}
        </svg>
      </div>
      <p class="text-[11px] text-neon-gray">Sets from the last 7 days. A muscle's own exercises count 1 per set, helpers count half. ${GAME_RULES.turfFullSets} sets hold a district.</p>
    </div>
    <div id="turf-detail" class="bg-neon-card border border-neon-border/60 rounded-2xl p-4">${turfDetail()}</div>`;
}

/** A few lit windows: more of them as control grows. */
function windows(d, control) {
  const cols = Math.floor((d.w - 12) / 10);
  const lit = Math.round(cols * 2 * control);
  let out = '';
  for (let i = 0; i < cols * 2; i++) {
    const x = d.x + 6 + (i % cols) * 10;
    const y = d.y + (i < cols ? 6 : d.h - 11);
    out += `<rect x="${x}" y="${y}" width="5" height="5" rx="1" fill="${i < lit ? '#FFD319' : '#241047'}" fill-opacity="${i < lit ? 0.85 : 1}"/>`;
  }
  return out;
}

function turfDetail() {
  if (!turfSelected) return '<p class="text-xs text-neon-gray">Tap a district to see how it stands.</p>';
  const d = TURF_DISTRICTS.find(x => x.id === turfSelected);
  const sets = Math.round(setsOf(d.id) * 10) / 10;
  const need = Math.max(0, Math.ceil(GAME_RULES.turfFullSets - setsOf(d.id)));
  return `
    <p class="chrome-text text-lg leading-tight">${escapeHtml(d.name)}</p>
    <p class="text-[10px] font-bold uppercase tracking-wider text-neon-purple">${muscleLabel(d.id)}</p>
    <p class="text-sm text-white mt-1">${plural(sets, 'set')} this week · ${Math.round(controlOf(d.id) * 100)}% control</p>
    <p class="text-xs ${need ? 'text-neon-gray' : 'text-neon-cyan'}">${need ? `${plural(need, 'more set')} to hold it.` : 'Held. Keep showing up or it fades.'}</p>`;
}

function selectDistrict(id) {
  turfSelected = id;
  renderTurf();
}
