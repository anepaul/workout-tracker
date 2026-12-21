/* Routine editor: a full-screen sheet for creating, copying and editing custom routines.
   It edits a flat working copy (each day is a list of items, each item can join the one
   above it in a superset) and turns it back into blocks on save. Ids are kept wherever
   they exist, so history stays linked. */

let editorModel = null;

const DEFAULT_VARIANTS = [{ id: 'gym', name: 'Gym' }, { id: 'home', name: 'Home' }];
const shortId = prefix => `${prefix}-${newId().replace(/[^a-z0-9]/gi, '').slice(0, 8)}`;

function defaultTarget(tracking) {
  if (tracking === 'duration') return { durationSec: 30 };
  if (tracking === 'distance_duration') return { distance: 5, distanceUnit: settings.distanceUnit };
  return { reps: [8, 12], rir: [1, 2] };
}

function newEditorItem(exerciseId = 'back_squat') {
  return { id: shortId('i'), exerciseId, swaps: {}, sets: 3, target: defaultTarget(getExercise(exerciseId).tracking), joinPrevious: false };
}

function newEditorDay(number) {
  return { id: shortId('d'), name: `Day ${number}`, shortName: `Day ${number}`, items: [newEditorItem()] };
}

/** Routine -> working copy. */
function toEditorModel(routine) {
  const r = structuredClone(routine);
  return {
    id: r.id, name: r.name, description: r.description || '', variants: r.variants || [], restPresetsSec: r.restPresetsSec,
    days: r.days.map(day => ({
      id: day.id, name: day.name, shortName: day.shortName, weekday: day.weekday, codename: day.codename || '', focus: day.focus || '',
      items: day.blocks.flatMap(block => block.items.map((item, i) => ({
        ...item, swaps: item.swaps || {}, blockId: block.id, blockType: block.type, joinPrevious: i > 0
      })))
    }))
  };
}

/** Working copy -> routine, or a user-facing error. */
function fromEditorModel(model) {
  if (!model.name.trim()) throw new Error('Give the routine a name.');
  if (!model.days.length) throw new Error('Add at least one day.');
  const extraVariants = model.variants.slice(1).map(v => v.id);
  const days = model.days.map(day => {
    if (!day.name.trim()) throw new Error('Give every day a name.');
    if (!day.items.length) throw new Error(`${day.name} needs at least one exercise.`);
    const usedBlockIds = new Set();
    const blocks = [];
    day.items.forEach(item => {
      const tracking = getExercise(item.exerciseId).tracking;
      const clean = { id: item.id, exerciseId: item.exerciseId, sets: Math.max(1, Math.round(item.sets || 1)), target: cleanTarget(item.target, tracking) };
      const swaps = Object.fromEntries(Object.entries(item.swaps || {}).filter(([v, ex]) => ex && extraVariants.includes(v)));
      if (Object.keys(swaps).length) clean.swaps = swaps;
      if (item.note && item.note.trim()) clean.note = item.note.trim();
      if (item.restSec) clean.restSec = item.restSec;

      const last = blocks[blocks.length - 1];
      if (item.joinPrevious && last) {
        last.items.push(clean);
        if (last.type === 'straight') last.type = 'superset';
      } else {
        const id = item.blockId && !usedBlockIds.has(item.blockId) ? item.blockId : shortId('b');
        usedBlockIds.add(id);
        blocks.push({ id, type: item.blockType === 'circuit' ? 'circuit' : 'straight', items: [clean] });
      }
    });
    blocks.forEach(b => { if (b.items.length === 1) b.type = 'straight'; else if (b.type === 'straight') b.type = 'superset'; });
    const out = { id: day.id, name: day.name.trim(), shortName: (day.shortName || '').trim() || day.name.trim(), blocks };
    if (day.weekday !== undefined && day.weekday !== null && day.weekday !== '') out.weekday = Number(day.weekday);
    if (day.codename && day.codename.trim()) out.codename = day.codename.trim();
    if (day.focus && day.focus.trim()) out.focus = day.focus.trim();
    return out;
  });
  const routine = { id: model.id, name: model.name.trim(), days, restPresetsSec: model.restPresetsSec || [60, 90, 120, 180] };
  if (model.description.trim()) routine.description = model.description.trim();
  if (model.variants.length > 1) routine.variants = model.variants;
  return routine;
}

function cleanTarget(target, tracking) {
  const t = target || {};
  if (tracking === 'duration') return t.durationSec ? { durationSec: t.durationSec } : {};
  if (tracking === 'distance_duration') return t.distance ? { distance: t.distance, distanceUnit: t.distanceUnit || settings.distanceUnit } : {};
  const out = {};
  ['reps', 'rir'].forEach(key => {
    const [lo, hi] = t[key] || [];
    if (lo == null && hi == null) return;
    const low = lo ?? hi;
    const high = hi ?? lo;
    out[key] = [Math.min(low, high), Math.max(low, high)];
  });
  return out;
}

/* ---- Opening and closing ------------------------------------------------- */

function openRoutineEditor(routineId, { copy = false } = {}) {
  if (!routineId) {
    editorModel = { id: newId(), name: '', description: '', variants: [], days: [newEditorDay(1)] };
  } else {
    editorModel = toEditorModel(getRoutine(routineId));
    if (copy) {
      editorModel.id = newId();
      editorModel.name = `${editorModel.name} (copy)`;
    }
  }
  editorModel.title = !routineId ? 'New routine' : copy ? 'Copy routine' : 'Edit routine';
  renderEditor();
  const sheet = document.getElementById('routine-editor');
  sheet.classList.remove('hidden');
  sheet.scrollTop = 0;
}

function closeRoutineEditor() {
  document.getElementById('routine-editor').classList.add('hidden');
  editorModel = null;
}

async function saveRoutineEditor() {
  let routine;
  try {
    routine = fromEditorModel(editorModel);
  } catch (err) {
    showToast(err.message, true);
    return;
  }
  await Store.put('routines', routine);
  setCustomRoutines(await Store.getAll('routines'));
  closeRoutineEditor();
  await setActiveRoutine(routine.id);
  showToast('Routine saved.');
}

/* ---- Rendering ----------------------------------------------------------- */

const EDITOR_INPUT = 'w-full min-w-0 bg-black border border-neon-border/70 rounded-lg px-2.5 py-2 text-base text-white placeholder-neon-gray/50 focus:outline-none focus:border-neon-pink';
const EDITOR_NUM = 'w-full min-w-0 bg-black border border-neon-border/70 rounded-lg px-1 py-2 text-base text-center text-white placeholder-neon-gray/50 focus:outline-none focus:border-neon-pink';
const ICON_BTN = 'w-10 h-10 shrink-0 rounded-lg bg-neon-elevated text-neon-gray flex items-center justify-center active:scale-95 transition disabled:opacity-30';
const ICONS = {
  up: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7"/></svg>',
  down: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>',
  remove: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>'
};

function exerciseOptions(selected, { allowSame = false } = {}) {
  const list = allExercises().sort((a, b) => a.name.localeCompare(b.name));
  return (allowSame ? `<option value="">Same exercise</option>` : '') +
    list.map(e => `<option value="${escapeHtml(e.id)}" ${e.id === selected ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('');
}

/** data-* attributes that tell the input handler what an element edits. */
function bind(field, d, i) {
  return `data-field="${field}" data-day="${d}"${i === undefined ? '' : ` data-item="${i}"`}`;
}

function moveButtons(kind, d, i, count) {
  const index = i === undefined ? d : i;
  const where = i === undefined ? `data-day="${d}"` : `data-day="${d}" data-item="${i}"`;
  return `
    <button type="button" data-action="move-${kind}-up" ${where} aria-label="Move ${kind === 'item' ? 'exercise' : 'day'} up" class="${ICON_BTN}" ${index === 0 ? 'disabled' : ''}>${ICONS.up}</button>
    <button type="button" data-action="move-${kind}-down" ${where} aria-label="Move ${kind === 'item' ? 'exercise' : 'day'} down" class="${ICON_BTN}" ${index === count - 1 ? 'disabled' : ''}>${ICONS.down}</button>
    <button type="button" data-action="remove-${kind}" ${where} aria-label="Remove ${kind === 'item' ? 'exercise' : 'day'}" class="${ICON_BTN} text-neon-red">${ICONS.remove}</button>`;
}

function targetFields(item, d, i) {
  const tracking = getExercise(item.exerciseId).tracking;
  const t = item.target || {};
  const num = (cls, field, value, label, placeholder = '') =>
    `<label class="block"><span class="block text-[10px] font-bold uppercase tracking-wider text-neon-gray mb-1">${label}</span>
      <input type="number" inputmode="decimal" ${bind(field, d, i)} value="${value ?? ''}" placeholder="${placeholder}" class="editor-item-${cls} ${EDITOR_NUM}" /></label>`;
  if (tracking === 'duration') {
    return `<div class="grid grid-cols-2 gap-2">${num('sets', 'sets', item.sets, 'Sets')}${num('seconds', 'target.durationSec', t.durationSec, 'Seconds', '30')}</div>`;
  }
  if (tracking === 'distance_duration') {
    return `<div class="grid grid-cols-2 gap-2">${num('distance', 'target.distance', t.distance, `Distance (${escapeHtml(t.distanceUnit || settings.distanceUnit)})`, '5')}</div>`;
  }
  const reps = t.reps || [];
  const rir = t.rir || [];
  return `<div class="grid grid-cols-5 gap-2">
    ${num('sets', 'sets', item.sets, 'Sets')}
    ${num('reps-low', 'target.reps.0', reps[0], 'Reps', '8')}
    ${num('reps-high', 'target.reps.1', reps[1], 'to', '12')}
    ${num('rir-low', 'target.rir.0', rir[0], 'RIR', '1')}
    ${num('rir-high', 'target.rir.1', rir[1], 'to', '2')}
  </div>`;
}

function renderEditorItem(item, d, i, count) {
  const swapSelects = editorModel.variants.slice(1).map(v => `
    <label class="block"><span class="block text-[10px] font-bold uppercase tracking-wider text-neon-gray mb-1">${escapeHtml(v.name)} version</span>
      <select ${bind(`swaps.${v.id}`, d, i)} class="editor-item-swap ${EDITOR_INPUT}">${exerciseOptions(item.swaps[v.id] || '', { allowSame: true })}</select></label>`).join('');
  return `
    <div class="editor-item rounded-xl border p-3 space-y-2.5 ${item.joinPrevious ? 'border-neon-purple/60 bg-neon-purple/5' : 'border-neon-border/60 bg-black/40'}">
      <div class="flex gap-2 items-end">
        <label class="block flex-1 min-w-0"><span class="block text-[10px] font-bold uppercase tracking-wider text-neon-gray mb-1">Exercise ${i + 1}</span>
          <select ${bind('exerciseId', d, i)} class="editor-item-exercise ${EDITOR_INPUT}">${exerciseOptions(item.exerciseId)}</select></label>
      </div>
      ${swapSelects}
      ${targetFields(item, d, i)}
      <input type="text" ${bind('note', d, i)} value="${escapeHtml(item.note || '')}" placeholder="Note (optional)" aria-label="Note" class="editor-item-note ${EDITOR_INPUT}" />
      <div class="flex items-center justify-between gap-2">
        ${i > 0 ? `<label class="flex items-center gap-2 text-xs text-white min-h-[2.5rem]">
          <input type="checkbox" ${bind('joinPrevious', d, i)} ${item.joinPrevious ? 'checked' : ''} class="editor-item-superset w-5 h-5 accent-neon-purple" /> Superset with the one above</label>` : '<span></span>'}
        <div class="flex gap-1.5">${moveButtons('item', d, i, count)}</div>
      </div>
    </div>`;
}

function renderEditorDay(day, d, count) {
  const weekdays = ['<option value="">Any day</option>', ...WEEKDAY_NAMES.map((n, w) => `<option value="${w}" ${day.weekday === w ? 'selected' : ''}>${n}</option>`)].join('');
  return `
    <div class="editor-day bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-neon-gray">Day ${d + 1}</h3>
        <div class="flex gap-1.5">${moveButtons('day', d, undefined, count)}</div>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <input type="text" ${bind('name', d)} value="${escapeHtml(day.name)}" placeholder="Day name" aria-label="Day name" class="editor-day-name col-span-2 ${EDITOR_INPUT}" />
        <input type="text" ${bind('shortName', d)} value="${escapeHtml(day.shortName || '')}" maxlength="8" placeholder="Label" aria-label="Short label" class="editor-day-short ${EDITOR_INPUT}" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <select ${bind('weekday', d)} aria-label="Weekday" class="editor-day-weekday ${EDITOR_INPUT}">${weekdays}</select>
        <input type="text" ${bind('codename', d)} value="${escapeHtml(day.codename || '')}" placeholder="Mission name" aria-label="Mission name" class="editor-day-codename ${EDITOR_INPUT}" />
      </div>
      <input type="text" ${bind('focus', d)} value="${escapeHtml(day.focus || '')}" placeholder="Focus (optional)" aria-label="Focus" class="editor-day-focus ${EDITOR_INPUT}" />
      <div class="space-y-2">${day.items.map((item, i) => renderEditorItem(item, d, i, day.items.length)).join('')}</div>
      <button type="button" data-action="add-item" data-day="${d}" class="w-full py-3 rounded-xl border border-dashed border-neon-border text-sm font-semibold text-neon-pink active:scale-[0.98] transition">Add exercise</button>
    </div>`;
}

function renderEditor() {
  const m = editorModel;
  document.getElementById('routine-editor').innerHTML = `
    <div class="sticky top-0 z-10 bg-black/90 backdrop-blur-xl border-b border-neon-border/60 pt-safe px-safe pb-3">
      <div class="max-w-lg mx-auto flex items-center justify-between">
        <button type="button" data-action="cancel" class="text-neon-pink text-base font-semibold py-2 pr-3">Cancel</button>
        <h2 class="text-base font-bold">${m.title}</h2>
        <button type="button" data-action="save" class="text-neon-pink text-base font-bold py-2 pl-3">Save</button>
      </div>
    </div>
    <div class="max-w-lg mx-auto px-safe pt-4 pb-24 space-y-4">
      <div class="bg-neon-card border border-neon-border/60 rounded-2xl p-4 space-y-2.5">
        <input id="editor-name" type="text" data-field="name" value="${escapeHtml(m.name)}" placeholder="Routine name" aria-label="Routine name" class="${EDITOR_INPUT} font-bold" />
        <input id="editor-description" type="text" data-field="description" value="${escapeHtml(m.description)}" placeholder="Description (optional)" aria-label="Description" class="${EDITOR_INPUT}" />
        <label class="flex items-center gap-2 text-sm text-white min-h-[2.75rem]">
          <input id="editor-variants" type="checkbox" data-field="hasVariants" ${m.variants.length > 1 ? 'checked' : ''} class="w-5 h-5 accent-neon-pink" />
          Gym and home versions
        </label>
      </div>
      <div id="editor-days" class="space-y-4">${m.days.map((day, d) => renderEditorDay(day, d, m.days.length)).join('')}</div>
      <button type="button" data-action="add-day" class="w-full py-3.5 rounded-2xl bg-neon-card border border-neon-border/60 text-sm font-semibold text-neon-pink active:scale-[0.98] transition">Add day</button>
    </div>`;
}

/* ---- Editing ------------------------------------------------------------- */

function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k, idx) => {
    if (o[k] === undefined || o[k] === null) o[k] = /^\d+$/.test(keys[idx + 1]) ? [] : {};
    o = o[k];
  });
  o[keys[keys.length - 1]] = value;
}

function readEditorValue(el, field) {
  if (el.type === 'checkbox') return el.checked;
  if (field === 'weekday') return el.value === '' ? undefined : Number(el.value);
  if (el.type === 'number') return numOrNull(el.value);
  return el.value;
}

function onEditorInput(e) {
  const el = e.target;
  const field = el.dataset.field;
  if (!field || !editorModel) return;
  const value = readEditorValue(el, field);

  if (field === 'hasVariants') {
    editorModel.variants = value ? (editorModel.variants.length > 1 ? editorModel.variants : DEFAULT_VARIANTS) : [];
    return renderEditor();
  }
  if (el.dataset.day === undefined) {
    editorModel[field] = value;
    return;
  }
  const day = editorModel.days[Number(el.dataset.day)];
  const target = el.dataset.item === undefined ? day : day.items[Number(el.dataset.item)];
  if (field === 'exerciseId') {
    const before = getExercise(target.exerciseId).tracking;
    target.exerciseId = value;
    if (getExercise(value).tracking !== before) target.target = defaultTarget(getExercise(value).tracking);
    return renderEditor();
  }
  setPath(target, field, value);
  if (field === 'joinPrevious') renderEditor();
}

function moveInArray(list, from, to) {
  if (to < 0 || to >= list.length) return;
  const [x] = list.splice(from, 1);
  list.splice(to, 0, x);
}

function onEditorClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn || !editorModel) return;
  const d = Number(btn.dataset.day);
  const i = Number(btn.dataset.item);
  const days = editorModel.days;
  switch (btn.dataset.action) {
    case 'cancel': return closeRoutineEditor();
    case 'save': return saveRoutineEditor();
    case 'add-day': days.push(newEditorDay(days.length + 1)); break;
    case 'add-item': days[d].items.push(newEditorItem()); break;
    case 'remove-day': days.splice(d, 1); break;
    case 'remove-item': days[d].items.splice(i, 1); break;
    case 'move-day-up': moveInArray(days, d, d - 1); break;
    case 'move-day-down': moveInArray(days, d, d + 1); break;
    case 'move-item-up': moveInArray(days[d].items, i, i - 1); break;
    case 'move-item-down': moveInArray(days[d].items, i, i + 1); break;
    default: return;
  }
  days.forEach(day => { if (day.items[0]) day.items[0].joinPrevious = false; });
  renderEditor();
}

document.addEventListener('DOMContentLoaded', () => {
  const sheet = document.getElementById('routine-editor');
  sheet.addEventListener('input', e => { if (e.target.tagName !== 'SELECT' && e.target.type !== 'checkbox') onEditorInput(e); });
  sheet.addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') onEditorInput(e); });
  sheet.addEventListener('click', onEditorClick);
});
