/* Navigation, toasts and the confirmation dialog. */

const TAB_NAMES = ['train', 'history', 'stats', 'trends', 'settings'];

function switchTab(tab) {
  TAB_NAMES.forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
    const navBtn = document.getElementById(`nav-${t}`);
    navBtn.classList.toggle('text-neon-pink', t === tab);
    navBtn.classList.toggle('text-neon-gray', t !== tab);
  });
  setHeader(tab);
  if (tab === 'history') renderHistory();
  if (tab === 'stats') renderStats();
  if (tab === 'trends') renderTrends();
  if (tab === 'settings') renderSettings();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setHeader(tab) {
  const titles = {
    train: ['Train', activeRoutine.name],
    history: ['History', 'Every mission, replayed'],
    stats: ['Stats', 'Your career on the coast'],
    trends: ['Trends', 'Progress over time'],
    settings: ['Settings', 'Routines, units and backups']
  };
  document.getElementById('header-title').textContent = titles[tab][0];
  document.getElementById('header-subtitle').textContent = titles[tab][1];
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `fixed toast-pos left-1/2 -translate-x-1/2 z-50 text-xs font-semibold px-4 py-2.5 rounded-full shadow-2xl border ${
    isError ? 'bg-neon-red/90 border-neon-red text-white' : 'bg-neon-elevated border-neon-border text-white'
  }`;
  toast.classList.remove('hidden');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.add('hidden'), 2800);
}

/**
 * Ask the user to choose. `onCancel` runs when they pick the cancel button.
 * `danger: false` shows the confirm button in blue instead of red.
 */
function openModal({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = true, onConfirm, onCancel }) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-message').textContent = message;
  const confirmBtn = document.getElementById('modal-confirm-btn');
  const cancelBtn = document.getElementById('modal-cancel-btn');
  confirmBtn.textContent = confirmLabel;
  cancelBtn.textContent = cancelLabel;
  confirmBtn.classList.toggle('bg-neon-red', danger);
  confirmBtn.classList.toggle('bg-neon-hot', !danger);
  const run = action => async () => {
    closeModal();
    if (action) await action();
  };
  confirmBtn.onclick = run(onConfirm);
  cancelBtn.onclick = run(onCancel);
  document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('confirm-modal').classList.add('hidden');
}

function setupKeyboardHandling() {
  const isField = el => el && el.matches && el.matches('input:not([type="file"]), textarea, select');
  document.addEventListener('focusin', e => {
    if (isField(e.target)) document.body.classList.add('keyboard-open');
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!isField(document.activeElement)) document.body.classList.remove('keyboard-open');
    }, 60);
  });
}
