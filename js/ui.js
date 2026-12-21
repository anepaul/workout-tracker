/* =========================================================================
   4. NAVIGATION & UI HELPERS
   ========================================================================= */
function switchTab(tab) {
  currentTab = tab;
  ['train', 'history', 'trends', 'data'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
    const navBtn = document.getElementById(`nav-${t}`);
    navBtn.classList.toggle('text-ios-blue', t === tab);
    navBtn.classList.toggle('text-ios-gray', t !== tab);
  });

  const titles = {
    train: ['Train', 'Hybrid DUP • 1–2 RIR Protocol'],
    history: ['History', 'Your Workout Log'],
    trends: ['Trends', 'Progressive Overload & Aerobic Curve'],
    data: ['Data', 'Local Storage & Backup Tools']
  };
  document.getElementById('header-title').textContent = titles[tab][0];
  document.getElementById('header-subtitle').textContent = titles[tab][1];

  if (tab === 'history') renderHistory();
  if (tab === 'trends') renderTrendsChart();
  if (tab === 'data') updateDataTabStats();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `fixed toast-pos left-1/2 -translate-x-1/2 z-50 text-xs font-semibold px-4 py-2.5 rounded-full shadow-2xl border ${
    isError ? 'bg-ios-red/90 border-ios-red text-white' : 'bg-ios-elevated border-ios-border text-white'
  }`;
  toast.classList.remove('hidden');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.add('hidden'), 2800);
}

function openModal(title, message, onConfirm) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-message').textContent = message;
  pendingModalAction = onConfirm;
  document.getElementById('modal-confirm-btn').onclick = async () => {
    closeModal();
    if (pendingModalAction) await pendingModalAction();
  };
  document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('confirm-modal').classList.add('hidden');
  pendingModalAction = null;
}
