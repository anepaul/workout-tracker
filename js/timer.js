/* =========================================================================
   8. REST TIMER (WITH WEB AUDIO BEEP)
   ========================================================================= */
function toggleTimerDrawer() {
  document.getElementById('timer-drawer').classList.toggle('hidden');
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updateTimerUI() {
  const formatted = formatTime(timerRemaining);
  document.getElementById('timer-display').textContent = formatted;
  document.getElementById('header-timer-badge').textContent = timerRunning ? formatted : 'Timer';
  document.getElementById('timer-start-btn').textContent = timerRunning ? 'Pause' : 'Start';
}

function setTimerPreset(sec) {
  stopTicking();
  timerRunning = false;
  timerSeconds = sec;
  timerRemaining = sec;
  updateTimerUI();
  toggleTimerRunning();
}

function secondsLeft() {
  return Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000));
}

function stopTicking() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function tickTimer() {
  if (!timerRunning) return;
  timerRemaining = secondsLeft();
  updateTimerUI();
  if (timerRemaining <= 0) finishTimer();
}

function finishTimer() {
  stopTicking();
  timerRunning = false;
  timerEndAt = null;
  updateTimerUI();
  releaseWakeLock();
  playBeep();
  showToast('Rest complete — hit your next set!');
}

function toggleTimerRunning() {
  unlockAudio(); // iOS only allows sound that was set up during a tap
  if (timerRunning) {
    timerRemaining = secondsLeft();
    stopTicking();
    timerRunning = false;
    timerEndAt = null;
    releaseWakeLock();
  } else {
    if (timerRemaining <= 0) timerRemaining = timerSeconds;
    timerEndAt = Date.now() + timerRemaining * 1000;
    timerRunning = true;
    stopTicking();
    timerInterval = setInterval(tickTimer, 250);
    requestWakeLock();
  }
  updateTimerUI();
}

function resetTimer() {
  stopTicking();
  timerRunning = false;
  timerEndAt = null;
  timerRemaining = timerSeconds;
  releaseWakeLock();
  updateTimerUI();
}

// Catch up when returning to the app (timers pause while the phone is locked)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    tickTimer();
    if (wakeLockWanted) requestWakeLock();
  } else {
    saveDraft();
  }
});

// One shared audio context, unlocked by a tap, so the end-of-rest beep can play on iPhone
let audioCtx = null;
function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const buffer = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(audioCtx.destination);
    src.start(0);
  } catch (e) {}
}

function playBeep() {
  try {
    if (!audioCtx) return;
    if (audioCtx.state !== 'running') audioCtx.resume();
    const t = audioCtx.currentTime + 0.05;
    [0, 0.3, 0.6].forEach(offset => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t + offset);
      gain.gain.setValueAtTime(0.25, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.22);
    });
  } catch (e) {}
}

// Keep the screen awake while resting, so the countdown and beep stay on screen
let wakeLock = null;
let wakeLockWanted = false;
async function requestWakeLock() {
  wakeLockWanted = true;
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) {}
}

function releaseWakeLock() {
  wakeLockWanted = false;
  if (wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}
