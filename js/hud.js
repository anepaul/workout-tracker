/* The HUD at the top of the workout screen: bank, rank, heat stars and streak. */

function formatCash(n) {
  const whole = Math.round(n);
  return `${whole < 0 ? '-' : ''}$${Math.abs(whole).toLocaleString('en-US')}`;
}

function motionReduced() {
  return document.documentElement.classList.contains('reduce-motion');
}

/** Count a number up (or down) on screen. Jumps straight there when motion is reduced. */
function rollNumber(el, to, format, durationMs = 900) {
  const from = Number(el.dataset.value || 0);
  el.dataset.value = String(to);
  cancelAnimationFrame(el._roll);
  if (from === to || motionReduced()) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1) el._roll = requestAnimationFrame(step);
  };
  el._roll = requestAnimationFrame(step);
}

function renderHud() {
  if (!career) return;
  rollNumber(document.getElementById('hud-bank'), bankBalance(career, purchases), formatCash);

  const rank = career.rank;
  document.getElementById('hud-rank').textContent = rank.name;
  document.getElementById('hud-level').textContent = `LV ${rank.level}`;
  document.getElementById('hud-rank-bar').style.width = `${Math.round(rank.progress * 100)}%`;
  document.getElementById('hud-next').textContent = rank.next
    ? `${(rank.next.minXp - career.xp).toLocaleString('en-US')} XP to ${rank.next.name}`
    : 'Top rank. The city is yours.';

  document.querySelectorAll('#hud-heat [data-lit]').forEach((star, i) => {
    const lit = i < career.heat;
    star.dataset.lit = String(lit);
    star.className = lit ? 'text-neon-yellow drop-shadow-[0_0_6px_rgba(255,211,25,0.8)]' : '';
  });

  document.getElementById('hud-streak').textContent = `${career.streakWeeks} wk`;
}
