/* Trends screen: one exercise's progress over time (Chart.js). */

let trendMetric = 'maxWeight'; // 'maxWeight' | 'est1RM'
let trendsChart = null;

/** Exercises worth charting: the active routine's, then anything else in history. */
function trendExerciseIds() {
  const ids = routineExerciseIds(activeRoutine);
  allSessions.forEach(s => s.entries.forEach(e => { if (!ids.includes(e.exerciseId)) ids.push(e.exerciseId); }));
  return ids;
}

function populateTrendsDropdown() {
  const select = document.getElementById('trend-exercise-select');
  const previous = select.value;
  const ids = trendExerciseIds();
  select.innerHTML = ids.map(id => `<option value="${escapeHtml(id)}">${escapeHtml(getExercise(id).name)}</option>`).join('');
  select.value = ids.includes(previous) ? previous : ids[0];
  setTrendMetric(trendMetric);
}

function setTrendMetric(metric) {
  trendMetric = metric;
  [['btn-metric-max', 'maxWeight'], ['btn-metric-1rm', 'est1RM']].forEach(([id, m]) => {
    document.getElementById(id).className = `py-1.5 rounded-lg text-xs font-semibold transition ${metric === m ? 'bg-neon-elevated text-white' : 'text-neon-gray'}`;
  });
  renderTrendsChart();
}

/** How to chart one exercise: which number per session, its unit, and whether lower is better. */
function trendSeriesFor(exercise) {
  const unit = settings.weightUnit;
  switch (exercise.tracking) {
    case 'distance_duration':
      return { label: 'Time (min)', unit: ' min', lowerIsBetter: true, value: e => secondsToMinutes(e.sets[0].durationSec) };
    case 'duration':
      return { label: 'Longest hold (s)', unit: ' s', value: e => Math.max(...e.sets.map(s => s.durationSec || 0)) };
    case 'bodyweight_reps':
      return { label: 'Most reps', unit: ' reps', value: e => Math.max(...e.sets.map(s => s.reps || 0)) };
    default:
      return trendMetric === 'est1RM'
        ? { label: `Est. 1RM (${unit})`, unit: ` ${unit}`, value: e => Math.round(Math.max(...e.sets.map(s => estimatedOneRepMax(convertWeight(s.weight, s.weightUnit, unit), s.reps)))) }
        : { label: `Max weight (${unit})`, unit: ` ${unit}`, value: e => roundWeight(Math.max(...e.sets.map(s => convertWeight(s.weight, s.weightUnit, unit)))) };
  }
}

function renderTrendsChart() {
  const exercise = getExercise(document.getElementById('trend-exercise-select').value);
  document.getElementById('trend-metric-toggle').classList.toggle('hidden', exercise.tracking !== 'weight_reps');
  const series = trendSeriesFor(exercise);

  const labels = [];
  const values = [];
  [...allSessions].reverse().forEach(s => {
    const entry = s.entries.find(e => e.exerciseId === exercise.id && e.sets.length);
    if (!entry) return;
    labels.push(new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
    values.push(series.value(entry));
  });

  document.getElementById('stat-count').textContent = values.length;
  const best = series.lowerIsBetter ? Math.min(...values) : Math.max(...values);
  document.getElementById('stat-latest').textContent = values.length ? `${values[values.length - 1]}${series.unit}` : '--';
  document.getElementById('stat-best').textContent = values.length ? `${best}${series.unit}` : '--';

  const canvas = document.getElementById('trends-canvas');
  if (trendsChart) { trendsChart.destroy(); trendsChart = null; }
  canvas.classList.toggle('hidden', !values.length);
  document.getElementById('trends-empty-msg').classList.toggle('hidden', !!values.length);
  if (!values.length || typeof Chart === 'undefined') return;

  const cardio = exercise.tracking === 'distance_duration';
  trendsChart = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: series.label,
        data: values,
        borderColor: cardio ? '#30D158' : '#0A84FF',
        backgroundColor: cardio ? 'rgba(48, 209, 88, 0.15)' : 'rgba(10, 132, 255, 0.15)',
        borderWidth: 2.5, pointBackgroundColor: '#FFFFFF', pointRadius: 4, tension: 0.3, fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#8E8E93', font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#8E8E93', font: { size: 11 } } }
      }
    }
  });
}
