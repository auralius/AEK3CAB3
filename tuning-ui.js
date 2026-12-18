'use strict';

(() => {
  const form = document.getElementById('tuning-form');
  const settings = document.getElementById('tuning-settings');
  const status = document.getElementById('tuning-status');
  const metrics = document.getElementById('tuning-metrics');
  const outputPlot = document.getElementById('tuning-output');
  const commandPlot = document.getElementById('tuning-command');
  const targetSummary = document.getElementById('tuning-target-summary');
  const trackingLabel = document.getElementById('tuning-tracking-label');
  const suggestButton = document.getElementById('tuning-suggest-lambda');
  const applyButton = document.getElementById('tuning-apply-lambda');
  const suggestionText = document.getElementById('tuning-lambda-suggestion');
  const suggestionHelp = suggestionText.textContent;
  const tuning = globalThis.FirstOrderTuning;
  const methodStyles = [
    { color: '#a64e15' },
    { color: '#087c79' },
    { color: '#3054a0', dash: [6, 4] },
  ];
  let displayed = null;
  let suggestion = null;
  const number = (value, digits = 4) => Number(value.toPrecision(digits)).toString();

  function axisTicks(lo, hi, count) {
    const rawStep = (hi - lo) / count;
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const interval = ([1, 2, 2.5, 5, 10].find(n => n >= rawStep / magnitude) || 10) * magnitude;
    const first = Math.ceil(lo / interval - 1e-12);
    const last = Math.floor(hi / interval + 1e-12);
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => (first + i) * interval);
  }

  async function runCooperatively(iterator) {
    while (true) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const deadline = performance.now() + 8;
      do {
        const result = iterator.next();
        if (result.done) return result.value;
      } while (performance.now() < deadline);
    }
  }

  function readSettings() {
    const data = new FormData(form);
    const values = Object.fromEntries(data.entries());
    for (const key of Object.keys(values)) {
      if (key === 'controller') continue;
      values[key] = values[key] === '' ? NaN : Number(values[key]);
    }
    values.dt /= 1000;
    return tuning.setup(values);
  }

  function updateResults(model, runs) {
    const names = ['Optimized ' + model.controller, 'Target matching', 'Lambda PI'];
    trackingLabel.textContent = names[0];
    const settlingTicks = Math.ceil(-Math.log(0.02) * model.lambda / model.dt);
    targetSummary.textContent = 'Target λ = ' + number(model.lambda) + ' s (λ/τ = '
      + number(model.lambda / model.tau, 3) + '). It reaches 63.2% of the step at t = λ. Its sampled 2% settling time is '
      + number(settlingTicks * model.dt * 1000) + ' ms.';
    metrics.replaceChildren();
    for (let i = 0; i < runs.length; i++) {
      const run = runs[i];
      const row = metrics.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = names[i];
      row.append(heading);
      const labels = ['Kp', 'Ki', 'Kd', '2% settling', 'Time clipped'];
      [
        ...run.gains.map(gain => number(gain, 5)),
        run.settling === null ? 'Outside band' : number(run.settling * 1000) + ' ms',
        number(run.clipPercent, 3) + '%',
      ].forEach((value, j) => {
        const cell = row.insertCell();
        cell.dataset.label = labels[j];
        cell.textContent = value;
      });
    }
  }

  function plot(canvas, model, lines, { guides = [], band, marker, stepped = false, timeLabel = false } = {}) {
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const frame = { left: 52, right: width - 14, top: 9, bottom: height - (timeLabel ? 34 : 21) };
    const values = [...guides, ...(band || []), 0];
    let lo = Math.min(...values), hi = Math.max(...values);
    for (const line of lines) {
      for (const value of line.samples) {
        lo = Math.min(lo, value);
        hi = Math.max(hi, value);
      }
    }
    const pad = Math.max((hi - lo) * 0.08, 1e-10);
    lo -= pad;
    hi += pad;
    const x = k => frame.left + (frame.right - frame.left) * k / model.ticks;
    const y = value => frame.bottom - (frame.bottom - frame.top) * (value - lo) / (hi - lo);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#405b65';
    ctx.lineWidth = 1;

    if (band) {
      const [bottom, top] = band;
      ctx.fillStyle = '#e8f3f1';
      ctx.fillRect(frame.left, y(top), frame.right - frame.left, y(bottom) - y(top));
      ctx.fillStyle = '#405b65';
    }

    ctx.strokeStyle = '#dfe6e7';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const value of axisTicks(lo, hi, 5)) {
      const py = y(value);
      ctx.beginPath();
      ctx.moveTo(frame.left, py);
      ctx.lineTo(frame.right, py);
      ctx.stroke();
      ctx.fillText(number(value, 3), frame.left - 6, py);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const time of axisTicks(0, model.ticks * model.dt, width < 420 ? 4 : 6)) {
      const px = x(time / model.dt);
      ctx.beginPath();
      ctx.moveTo(px, frame.top);
      ctx.lineTo(px, frame.bottom);
      ctx.stroke();
      ctx.fillText(number(time, 3), px, frame.bottom + 4);
    }
    if (timeLabel) ctx.fillText('Time (s)', (frame.left + frame.right) / 2, height - 14);

    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top);
    ctx.clip();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#87999e';
    for (const value of guides) {
      ctx.beginPath();
      ctx.moveTo(frame.left, y(value));
      ctx.lineTo(frame.right, y(value));
      ctx.stroke();
    }
    for (const { samples, color, dash = [] } of lines) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x(0), y(samples[0]));
      for (let k = 1; k < samples.length; k++) {
        if (stepped) ctx.lineTo(x(k), y(samples[k - 1]));
        ctx.lineTo(x(k), y(samples[k]));
      }
      ctx.stroke();
    }
    if (marker && marker.time <= model.ticks * model.dt) {
      const px = x(marker.time / model.dt);
      ctx.strokeStyle = marker.color;
      ctx.fillStyle = marker.color;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(px, frame.top);
      ctx.lineTo(px, frame.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(px, y(marker.value), 3.5, 0, 2 * Math.PI);
      ctx.fill();
      const sign = px > frame.right - 20 ? -1 : 1;
      ctx.textAlign = sign < 0 ? 'right' : 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('λ', px + sign * 5, frame.top + 3);
    }
    ctx.restore();
  }

  function redraw() {
    if (!displayed) return;
    const { model, runs } = displayed;
    const paths = signal => runs.map((run, i) => ({ samples: run[signal], ...methodStyles[i] }));
    const step = new Float64Array(model.ticks + 1).fill(model.step);
    const bandHalfWidth = 0.02 * Math.abs(model.step);
    plot(outputPlot, model, [
      { samples: step, color: '#4c626a', dash: [5, 4] },
      { samples: model.target, color: '#665098', dash: [3, 5] },
      ...paths('output'),
    ], {
      band: [model.step - bandHalfWidth, model.step + bandHalfWidth],
      marker: { time: model.lambda, value: -model.step * Math.expm1(-1), color: '#665098' },
    });
    plot(commandPlot, model, paths('applied'),
      { guides: [model.lower, model.upper], stepped: true, timeLabel: true });
  }

  async function runComparison() {
    suggestButton.disabled = true;
    clearSuggestion();
    try {
      const model = readSettings();
      settings.disabled = true;
      status.classList.remove('error');
      status.textContent = 'Optimizing the ' + model.controller + ' gains…';
      const tracking = await runCooperatively(tuning.searchTracking(model));
      status.textContent = 'Matching the target response…';
      const matching = await runCooperatively(tuning.matchResponse(model));
      displayResults(model, tracking, matching);
      suggestButton.disabled = false;
      status.textContent = 'Compared over ' + number(model.ticks * model.dt) + ' s at '
        + number(model.dt * 1000) + ' ms per tick.';
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('error');
    } finally {
      settings.disabled = false;
    }
  }

  function displayResults(model, tracking, matching) {
    const runs = [tracking, matching, tuning.runLambdaPi(model)];
    if (runs.some(run => !run.gains.every(Number.isFinite)
        || !Number.isFinite(run.tracking) || !Number.isFinite(run.matching))) {
      throw new Error('The simulation overflowed. Check the plant units and input settings.');
    }
    displayed = { model, runs };
    updateResults(model, runs);
    redraw();
  }

  function clearSuggestion() {
    suggestion = null;
    suggestionText.textContent = suggestionHelp;
    applyButton.hidden = true;
  }

  const gapPercent = gap => number(100 * gap, 3) + '%';

  async function findSuggestedLambda() {
    const { model, runs: [tracking, matching] } = displayed;
    clearSuggestion();
    settings.disabled = true;
    suggestionText.textContent = 'Comparing candidate λ values…';
    try {
      suggestion = await runCooperatively(tuning.suggestLambda(model, tracking, matching));
      const { model: candidate, gap, currentGap } = suggestion;
      if (candidate.lambda === model.lambda) {
        suggestionText.textContent = 'Current λ is the closest tested match. Output RMS gap is '
          + gapPercent(gap) + ' of the step.';
      } else {
        suggestionText.textContent = 'Suggested λ = ' + candidate.lambda + ' s. Output RMS gap falls from '
          + gapPercent(currentGap) + ' to ' + gapPercent(gap) + ' of the step.';
        applyButton.hidden = false;
      }
    } catch (error) {
      suggestionText.textContent = error.message;
    } finally {
      settings.disabled = false;
      if (document.activeElement === document.body) suggestButton.focus({ preventScroll: true });
    }
  }

  suggestButton.addEventListener('click', () => {
    if (!settings.disabled && !suggestButton.disabled) void findSuggestedLambda();
  });
  applyButton.addEventListener('click', () => {
    if (!suggestion || settings.disabled) return;
    const { model, run, gap } = suggestion;
    try {
      displayResults(model, displayed.runs[0], run);
    } catch (error) {
      suggestionText.textContent = error.message;
      return;
    }
    form.elements.namedItem('lambda').value = model.lambda;
    clearSuggestion();
    suggestionText.textContent = 'Applied λ = ' + model.lambda + ' s. Output RMS gap is '
      + gapPercent(gap) + ' of the step.';
    suggestButton.focus({ preventScroll: true });
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!settings.disabled) void runComparison();
  });
  form.addEventListener('input', () => {
    if (!displayed) return;
    suggestButton.disabled = true;
    clearSuggestion();
    status.classList.remove('error');
    status.textContent = 'Settings changed. Run the comparison to update the results.';
  });
  const resize = new ResizeObserver(redraw);
  resize.observe(outputPlot);
  resize.observe(commandPlot);
  void runComparison();
})();
