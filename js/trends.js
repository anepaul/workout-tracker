/* Trends screen (Chart.js, neon style): one exercise's progress over time,
   weekly volume, and run pace with heart rate. */

let trendMetric = 'maxWeight'; // 'maxWeight' | 'est1RM'
let trendsChart = null;
let volumeChart = null;
let runChart = null;

const NEON = { pink: '#FF4FA0', cyan: '#2DE2E6', yellow: '#FFD319', green: '#3DFFA2', gray: '#A99BCB', grid: 'rgba(185, 103, 255, 0.15)' };

function renderTrends() {
  populateTrendsDropdown();
  renderVolumeChart();
  renderRunChart();
}

/** Shared look: neon axes, no legend, and no animation when motion is reduced (CSS can't stop Chart.js). */
function neonChartOptions(extra = {}) {
  const axis = { grid: { color: NEON.grid }, ticks: { color: NEON.gray, font: { size: 11 } } };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: motionReduced() ? false : undefined,
    plugins: { legend: { display: false } },
    ...extra,
    scales: { x: { ...axis }, y: { ...axis }, ...(extra.scales || {}) }
  };
}

/** Draw a chart on a canvas, replacing whatever was there. */
function drawChart(previous, canvasId, config) {
  if (previous) previous.destroy();
  if (typeof Chart === 'undefined') return null;
  return new Chart(document.getElementById(canvasId).getContext('2d'), config);
}

const shortLabel = dateStr => parseLocalDate(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function renderVolumeChart() {
  const unit = settings.weightUnit;
  const weeks = weeklyVolume(allSessions, unit, localDateStr());
  volumeChart = drawChart(volumeChart, 'volume-canvas', {
    type: 'bar',
    data: {
      labels: weeks.map(w => shortLabel(w.week)),
      datasets: [{ label: `Volume (${unit})`, data: weeks.map(w => w.volume), backgroundColor: 'rgba(255, 79, 160, 0.55)', borderColor: NEON.pink, borderWidth: 1.5, borderRadius: 4 }]
    },
    options: neonChartOptions()
  });
}

function renderRunChart() {
  const unit = settings.distanceUnit || 'km';
  const runs = [];
  [...allSessions].reverse().forEach(s => s.entries.forEach(e => {
    if (e.tracking !== 'distance_duration') return;
    e.sets.filter(st => st.distance > 0 && st.durationSec > 0).forEach(st => {
      const km = toKm(st.distance, st.distanceUnit);
      const dist = unit === 'mi' ? km / KM_PER_MI : km;
      runs.push({ date: s.localDate, pace: Math.round(st.durationSec / 60 / dist * 100) / 100, hr: st.avgHr || null });
    });
  }));
  document.getElementById('run-canvas').classList.toggle('hidden', !runs.length);
  document.getElementById('run-empty-msg').classList.toggle('hidden', !!runs.length);
  if (!runs.length) { if (runChart) runChart.destroy(); runChart = null; return; }
  runChart = drawChart(runChart, 'run-canvas', {
    type: 'line',
    data: {
      labels: runs.map(r => shortLabel(r.date)),
      datasets: [
        { label: `Pace (min/${unit})`, data: runs.map(r => r.pace), yAxisID: 'y', borderColor: NEON.cyan, backgroundColor: NEON.cyan, borderWidth: 2.5, pointRadius: 3, tension: 0.3 },
        { label: 'Avg heart rate', data: runs.map(r => r.hr), yAxisID: 'hr', borderColor: NEON.pink, backgroundColor: NEON.pink, borderWidth: 2, borderDash: [4, 3], pointRadius: 3, tension: 0.3, spanGaps: true }
      ]
    },
    options: neonChartOptions({
      plugins: { legend: { display: true, labels: { color: NEON.gray, boxWidth: 10, font: { size: 11 } } } },
      scales: {
        y: { reverse: true, grid: { color: NEON.grid }, ticks: { color: NEON.cyan, font: { size: 11 }, callback: v => formatTime(Math.round(v * 60)).replace(/^0/, '') } }, // faster pace is higher
        hr: { position: 'right', grid: { display: false }, ticks: { color: NEON.pink, font: { size: 11 } } }
      }
    })
  });
}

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
  canvas.classList.toggle('hidden', !values.length);
  document.getElementById('trends-empty-msg').classList.toggle('hidden', !!values.length);
  if (!values.length) { if (trendsChart) trendsChart.destroy(); trendsChart = null; return; }

  const color = exercise.tracking === 'distance_duration' ? NEON.cyan : NEON.pink;
  trendsChart = drawChart(trendsChart, 'trends-canvas', {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: series.label,
        data: values,
        borderColor: color,
        backgroundColor: color === NEON.cyan ? 'rgba(45, 226, 230, 0.15)' : 'rgba(255, 79, 160, 0.15)',
        borderWidth: 2.5, pointBackgroundColor: '#FFFFFF', pointRadius: 4, tension: 0.3, fill: true
      }]
    },
    options: neonChartOptions()
  });
}
