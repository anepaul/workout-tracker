/* Small helpers shared by every screen. */

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** The calendar day on this phone, as YYYY-MM-DD. */
function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function newId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/** Parse a number from an input's value. Empty or invalid gives null. */
function numOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** plural(1, 'record') -> "1 record", plural(1200, 'rep') -> "1,200 reps" */
function plural(n, word) {
  return `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
}

/** [6, 8] -> "6-8", [10, 10] -> "10". */
function formatRange(range) {
  if (!Array.isArray(range)) return range ?? '';
  return range[0] === range[1] ? String(range[0]) : `${range[0]}-${range[1]}`;
}

const KG_PER_LB = 0.45359237;
function convertWeight(value, fromUnit, toUnit) {
  if (!value || fromUnit === toUnit) return value || 0;
  return toUnit === 'kg' ? value * KG_PER_LB : value / KG_PER_LB;
}

/** 1710 -> 28.5 */
function secondsToMinutes(sec) {
  return Math.round((sec || 0) / 6) / 10;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

/** One CSV line, quoting any field that needs it. */
function csvRow(fields) {
  return fields.map(f => {
    const s = String(f ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
}

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
