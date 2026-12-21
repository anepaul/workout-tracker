/* =========================================================================
   7. TRENDS TAB (CHART.JS)
   ========================================================================= */
function populateTrendsDropdown() {
  const select = document.getElementById('trend-exercise-select');
  const options = [{ id: 'run_5k', label: '5km Run (Zone 2 Duration)' }];
  const seen = new Set();

  WORKOUT_PLAN.forEach(day => {
    if (day.type === 'lifting') {
      day.exercises.forEach(ex => {
        if (!seen.has(ex.id)) {
          seen.add(ex.id);
          options.push({ id: ex.id, label: `${ex.gym} / ${ex.home}` });
        }
      });
    }
  });

  select.innerHTML = options.map(o => `<option value="${o.id}">${escapeHtml(o.label)}</option>`).join('');
  select.value = 'back_squat';
  setTrendMetric('maxWeight');
}

function setTrendMetric(metric) {
  trendMetric = metric;
  document.getElementById('btn-metric-max').className = `py-1.5 rounded-lg text-xs font-semibold transition ${
    metric === 'maxWeight' ? 'bg-ios-elevated text-white' : 'text-ios-gray'
  }`;
  document.getElementById('btn-metric-1rm').className = `py-1.5 rounded-lg text-xs font-semibold transition ${
    metric === 'est1RM' ? 'bg-ios-elevated text-white' : 'text-ios-gray'
  }`;
  renderTrendsChart();
}

function renderTrendsChart() {
  const selectedId = document.getElementById('trend-exercise-select').value;
  const isRun = selectedId === 'run_5k';
  document.getElementById('trend-metric-toggle').classList.toggle('hidden', isRun);

  // Extract chronological data points (oldest -> newest)
  const chronological = [...allSessions].reverse();
  const labels = [];
  const values = [];

  chronological.forEach(s => {
    const d = new Date(s.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (isRun && s.type === 'run' && s.runData?.duration) {
      labels.push(d);
      values.push(s.runData.duration);
    } else if (!isRun && s.type === 'lifting' && s.exercises) {
      const ex = s.exercises.find(e => e.exerciseId === selectedId);
      if (ex && ex.sets.length > 0) {
        let bestVal = 0;
        ex.sets.forEach(st => {
          const w = st.weight || 0;
          const r = st.reps || 0;
          const val = trendMetric === 'est1RM' ? Math.round(w * (1 + r / 30)) : w;
          if (val > bestVal) bestVal = val;
        });
        labels.push(d);
        values.push(bestVal);
      }
    }
  });

  // Update Summary Stats
  const unit = isRun ? 'm' : ' lbs';
  document.getElementById('stat-count').textContent = values.length;
  if (values.length > 0) {
    const latest = values[values.length - 1];
    const best = isRun ? Math.min(...values) : Math.max(...values);
    document.getElementById('stat-latest').textContent = `${latest}${unit}`;
    document.getElementById('stat-best').textContent = `${best}${unit}`;
  } else {
    document.getElementById('stat-latest').textContent = '--';
    document.getElementById('stat-best').textContent = '--';
  }

  const canvas = document.getElementById('trends-canvas');
  const emptyMsg = document.getElementById('trends-empty-msg');

  if (trendsChart) {
    trendsChart.destroy();
    trendsChart = null;
  }

  if (values.length === 0) {
    canvas.classList.add('hidden');
    emptyMsg.classList.remove('hidden');
    return;
  }

  canvas.classList.remove('hidden');
  emptyMsg.classList.add('hidden');

  const ctx = canvas.getContext('2d');
  trendsChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: isRun ? '5km Time (mins)' : (trendMetric === 'est1RM' ? 'Est. 1RM (lbs)' : 'Max Weight (lbs)'),
        data: values,
        borderColor: isRun ? '#30D158' : '#0A84FF',
        backgroundColor: isRun ? 'rgba(48, 209, 88, 0.15)' : 'rgba(10, 132, 255, 0.15)',
        borderWidth: 2.5,
        pointBackgroundColor: '#FFFFFF',
        pointRadius: 4,
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.06)' },
          ticks: { color: '#8E8E93', font: { size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.06)' },
          ticks: { color: '#8E8E93', font: { size: 11 } }
        }
      }
    }
  });
}
