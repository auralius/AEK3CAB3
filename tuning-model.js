'use strict';

// Shared zero-order-hold plant and firmware PID for all three tuning methods.
(() => {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function setup(config) {
    const { gain, tau, dt, duration, step, lower, upper, lambda, weight, controller } = config;
    if (![gain, tau, dt, duration, step, lower, upper, lambda, weight].every(Number.isFinite)) {
      throw new Error('Enter a finite number in each setting.');
    }
    if (!gain || !step || Math.min(tau, dt, lambda, duration) <= 0 || weight < 0) {
      throw new Error('Use a nonzero plant gain and step, positive times, and a nonnegative movement weight.');
    }
    if (lower > 0 || upper < 0 || lower >= upper) {
      throw new Error('The actuator bounds must include the starting command of zero.');
    }
    if (step / gain < lower || step / gain > upper) {
      throw new Error('The steady command for this step is outside the actuator bounds.');
    }
    const ticks = Math.ceil(duration / dt - 1e-10);
    if (!(ticks >= 2 && ticks <= 12000)) {
      throw new Error('Choose a test duration and sample period that give between 2 and 12,000 control ticks.');
    }
    const h = dt / tau;
    const a = Math.exp(-h);
    const fraction = -Math.expm1(-h);
    const b = gain * fraction;
    const budget = (1 + a) / fraction;
    const scales = [1 / gain, 1 / (tau * gain), tau / gain];
    const bounds = [Math.min(8, budget), Math.min(16, 2 * budget / h),
      controller === 'PID' ? Math.min(1, 0.5 * budget * h) : 0];
    if (![b, ...scales, ...bounds].every(Number.isFinite) || !b) {
      throw new Error('The plant values are outside the numerical range of this simulation.');
    }
    const target = Float64Array.from({ length: ticks + 1 },
      (_, k) => -step * Math.expm1(-k * dt / lambda));
    return { ...config, a, b, ticks, target, scales, bounds };
  }

  function lambdaPiGains({ a, b, dt, tau }, lambda) {
    const g = -Math.expm1(-dt / lambda) / b;
    return [a * g, -Math.expm1(-dt / tau) * g / dt, 0];
  }

  function runLambdaPi(model) {
    return simulate(model, lambdaPiGains(model, model.lambda), { trace: true });
  }

  // Schur recursion for a real polynomial. Remove the unused integral for PD/P.
  function isStable({ a, b, dt }, [kp, ki, kd]) {
    const d = kd / dt;
    let coefficients = ki === 0
      ? [1, -a + b * (kp + d), -b * d]
      : [1, -(1 + a) + b * (kp + ki * dt + d), a - b * (kp + 2 * d), b * d];
    while (coefficients.length > 1) {
      const degree = coefficients.length - 1;
      const ratio = coefficients[degree] / coefficients[0];
      if (!(Math.abs(ratio) < 1)) return false;
      coefficients = coefficients.slice(0, degree)
        .map((coefficient, i) => coefficient - ratio * coefficients[degree - i]);
    }
    return true;
  }

  function simulate(model, gains, { gradient = false, trace = false } = {}) {
    const { a, b, dt, ticks, step, target, weight, lower, upper } = model;
    const [kp, ki, kd] = gains;
    const commandScale = Math.max(-lower, upper);
    const stepScale = Math.abs(step);
    let y = 0, integral = 0, lastError = 0, lastCommand = 0;
    let tracking = 0, matching = 0, clipped = 0, lastOutside = -1;
    const dy = gradient ? [0, 0, 0] : null;
    const di = gradient ? [0, 0, 0] : null;
    const lastDe = gradient ? [0, 0, 0] : null;
    const grad = gradient ? [0, 0, 0] : null;
    const output = trace ? new Float64Array(ticks + 1) : null;
    const applied = trace ? new Float64Array(ticks + 1) : null;

    for (let k = 0; k < ticks; k++) {
      const error = step - y;
      integral += dt * error;
      const derivative = (error - lastError) / dt;
      const request = kp * error + ki * integral + kd * derivative;
      const command = clamp(request, lower, upper);
      const move = (command - lastCommand) / commandScale;
      tracking += Math.abs(error) / stepScale + weight * move * move;
      if (Math.abs(error) > 0.02 * stepScale) lastOutside = k;
      if (command !== request) clipped++;
      y = a * y + b * command;
      const residual = (y - target[k + 1]) / stepScale;
      matching += 0.5 * residual * residual;

      if (gradient) {
        const contributions = [error, integral, derivative];
        for (let j = 0; j < 3; j++) {
          const de = -dy[j];
          di[j] += dt * de;
          const dd = (de - lastDe[j]) / dt;
          const rawSensitivity = contributions[j] + kp * de + ki * di[j] + kd * dd;
          const du = lower < request && request < upper ? rawSensitivity : 0;
          dy[j] = a * dy[j] + b * du;
          grad[j] += residual * dy[j] / stepScale;
          lastDe[j] = de;
        }
      }
      if (trace) {
        output[k + 1] = y;
        applied[k] = command;
      }
      lastCommand = command;
      lastError = error;
    }

    if (trace) applied[ticks] = lastCommand;
    if (Math.abs(step - y) > 0.02 * stepScale) lastOutside = ticks;
    const settling = lastOutside === ticks ? null : (lastOutside + 1) * dt;
    return { gains, output, applied, settling, clipPercent: 100 * clipped / ticks,
      tracking: tracking / ticks, matching: matching / ticks,
      gradient: grad?.map(value => value / ticks) };
  }

  const gainUnits = (model, scaled) => scaled.map((x, i) => x * model.scales[i]);
  const scaledUnits = (model, gains) => gains.map((x, i) => x / model.scales[i]);

  function seededRandom() {
    let state = 42;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  // Bounded, seeded differential evolution for tracking plus command movement.
  function* searchTracking(model) {
    const { bounds, tau } = model;
    const random = seededRandom();
    const population = Array.from({ length: bounds[2] ? 30 : 20 },
      () => bounds.map(max => random() * max));
    // Give every target comparison the same optimized reference.
    population[0] = scaledUnits(model, lambdaPiGains(model, tau))
      .map((x, j) => clamp(x, 0, bounds[j]));
    const score = scaled => {
      const gains = gainUnits(model, scaled);
      return isStable(model, gains) ? simulate(model, gains).tracking : Infinity;
    };
    const scores = population.map(score);
    let best = scores.indexOf(Math.min(...scores));
    if (!Number.isFinite(scores[best])) throw new Error('No stable tracking candidate was found.');
    for (let generation = 0; generation < 40; generation++) {
      const mutation = 0.5 + random() * 0.5;
      for (let i = 0; i < population.length; i++) {
        let r1, r2;
        do { r1 = Math.floor(random() * population.length); } while (r1 === i);
        do { r2 = Math.floor(random() * population.length); } while (r2 === i || r2 === r1);
        const forced = Math.floor(random() * (bounds[2] ? 3 : 2));
        const candidate = population[i].map((current, j) => {
          if (j !== forced && random() > 0.7) return current;
          const mutated = population[best][j] + mutation * (population[r1][j] - population[r2][j]);
          return mutated < 0 || mutated > bounds[j] ? random() * bounds[j] : mutated;
        });
        const value = score(candidate);
        if (value < scores[i]) {
          population[i] = candidate;
          scores[i] = value;
          if (value < scores[best]) best = i;
        }
      }
      yield;
    }
    return simulate(model, gainUnits(model, population[best]), { trace: true });
  }

  // Local response matching using the derivatives of the sampled loop.
  function* matchResponse(model) {
    const { bounds, scales, lambda } = model;
    let scaled = [0.4, 0.4, 0.001].map((x, j) => clamp(x, 0, bounds[j]));
    if (!isStable(model, gainUnits(model, scaled))) {
      scaled = scaledUnits(model, lambdaPiGains(model, lambda));
    }
    let run = simulate(model, gainUnits(model, scaled), { gradient: true });
    let stepSize = 8;
    for (let iteration = 0; iteration < 250; iteration++) {
      const direction = run.gradient.map((value, j) => bounds[j] ? value * scales[j] : 0);
      if (Math.max(...direction.map(Math.abs)) < 1e-9) break;
      let accepted = false;
      for (let attempt = 0; attempt < 24; attempt++) {
        const trial = scaled.map((x, j) => clamp(x - stepSize * direction[j], 0, bounds[j]));
        const gains = gainUnits(model, trial);
        if (isStable(model, gains)) {
          const candidate = simulate(model, gains, { gradient: true });
          if (candidate.matching < run.matching) {
            scaled = trial;
            run = candidate;
            stepSize = Math.min(1.5 * stepSize, 64);
            accepted = true;
            break;
          }
        }
        stepSize *= 0.5;
      }
      if (!accepted) break;
      yield;
    }
    return simulate(model, gainUnits(model, scaled), { trace: true });
  }

  function outputGap(model, reference, run) {
    const stepScale = Math.abs(model.step);
    let squaredError = 0;
    for (let k = 1; k <= model.ticks; k++) {
      const error = (run.output[k] - reference.output[k]) / stepScale;
      squaredError += error * error;
    }
    return Math.sqrt(squaredError / model.ticks);
  }

  function* suggestLambda(model, reference, matching) {
    const currentGap = outputGap(model, reference, matching);
    let best = { model, run: matching, gap: currentGap };
    const tested = new Set([model.lambda]);
    const lower = model.dt;
    const upper = Math.min(Number.MAX_VALUE, 2 * Math.max(model.tau, model.ticks * model.dt));
    const logLower = Math.log(lower);
    const logStep = (Math.log(upper) - logLower) / 16;

    function* tryLambda(logLambda) {
      const lambda = clamp(Number(Math.exp(logLambda).toPrecision(6)), lower, upper);
      if (tested.has(lambda)) return;
      tested.add(lambda);
      const candidateModel = setup({ ...model, lambda });
      const run = yield* matchResponse(candidateModel);
      const gap = outputGap(candidateModel, reference, run);
      if (gap < best.gap && Number.isFinite(run.matching) && Number.isFinite(run.tracking)
          && isStable(candidateModel, run.gains)) {
        best = { model: candidateModel, run, gap };
      }
      yield;
    }

    // Sample on a logarithmic grid, then refine around the strongest candidate.
    for (let i = 0; i <= 16; i++) yield* tryLambda(logLower + i * logStep);
    for (const fraction of [0.5, 0.25, 0.125]) {
      const center = Math.log(best.model.lambda);
      if (best.model.lambda < lower || best.model.lambda > upper) break;
      const offset = fraction * logStep;
      yield* tryLambda(center - offset);
      yield* tryLambda(center + offset);
    }
    return { ...best, currentGap };
  }

  globalThis.FirstOrderTuning = { setup, isStable, simulate, runLambdaPi, searchTracking, matchResponse, suggestLambda };
})();
