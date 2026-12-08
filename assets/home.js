(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const slider = byId("demo-frequency");
  const value = byId("demo-value");
  const play = byId("demo-play");
  const playLabel = byId("demo-play-label");
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const waveform = byId("demo-waveform");
  const spectrum = byId("demo-spectrum");
  const well = byId("demo-well");
  const canvases = [waveform, spectrum, well];
  const contexts = canvases.map((canvas) => canvas.getContext("2d"));
  if (contexts.some((context) => !context)) return;

  const tau = 2 * Math.PI;
  const duration = 0.08;
  const harmonic = 0.18;
  const color = { grid: "#2b483d", axis: "#668777", label: "#aec9b9", mint: "#9eebc7", orange: "#f3b783" };
  let frequency = slider.valueAsNumber;
  let phase = 0;
  let playing = false;
  let frameId = 0;
  let previousTime = 0;

  function prepare(canvas, context) {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * scale));
    const pixelHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    return { context, width, height };
  }

  function plotFrame(context, width, height, ticks) {
    const left = 2;
    const right = width - 2;
    const top = 6;
    const bottom = height - 15;
    const size = right - left;
    const plotHeight = bottom - top;

    context.strokeStyle = color.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let index = 0; index <= 4; index += 1) {
      const x = left + index * size / 4;
      const y = top + index * plotHeight / 4;
      context.moveTo(x, top);
      context.lineTo(x, bottom);
      context.moveTo(left, y);
      context.lineTo(right, y);
    }
    context.stroke();

    context.fillStyle = color.label;
    context.font = "10px Consolas, monospace";
    context.textBaseline = "top";
    context.textAlign = "left";
    context.fillText(ticks[0], left, bottom + 4);
    context.textAlign = "center";
    context.fillText(ticks[1], left + size / 2, bottom + 4);
    context.textAlign = "right";
    context.fillText(ticks[2], right, bottom + 4);

    return { left, right, top, bottom, size, plotHeight };
  }

  function drawWaveform() {
    const { context, width, height } = prepare(waveform, contexts[0]);
    if (width < 20 || height < 30) return;
    const { left, right, top, bottom, size, plotHeight } = plotFrame(context, width, height, ["0", "40", "80"]);
    const center = (top + bottom) / 2;
    const samples = Math.ceil(size);
    const wave = new Path2D();
    let endY = center;
    for (let index = 0; index <= samples; index += 1) {
      const sample = index / samples;
      const angle = tau * frequency * duration * sample - phase;
      const signal = Math.sin(angle) + harmonic * Math.sin(2 * angle + 0.4);
      const x = left + size * sample;
      endY = center - signal * plotHeight * 0.37;
      if (index === 0) wave.moveTo(x, endY);
      else wave.lineTo(x, endY);
    }

    const area = new Path2D(wave);
    area.lineTo(right, bottom);
    area.lineTo(left, bottom);
    area.closePath();
    const fill = context.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, "#9eebc74d");
    fill.addColorStop(1, "#9eebc703");
    context.fillStyle = fill;
    context.fill(area);
    context.strokeStyle = color.mint;
    context.lineWidth = 1.6;
    context.stroke(wave);

    context.fillStyle = color.mint;
    context.beginPath();
    context.arc(right - 1, endY, 1.9, 0, tau);
    context.fill();
  }

  function drawSpectrum() {
    const { context, width, height } = prepare(spectrum, contexts[1]);
    if (width < 20 || height < 30) return;
    const { left, top, bottom, size, plotHeight } = plotFrame(context, width, height, ["0", "50", "100"]);
    const binCount = Math.max(20, Math.floor(size / 4));
    const barWidth = size / binCount;
    const primaryPeak = left + size * frequency / 100;

    for (let index = 0; index < binCount; index += 1) {
      const hertz = 100 * (index + 0.5) / binCount;
      const fundamental = Math.exp(-0.5 * ((hertz - frequency) / 2.7) ** 2);
      const overtone = harmonic * Math.exp(-0.5 * ((hertz - 2 * frequency) / 3.1) ** 2);
      const bar = (0.035 + 0.91 * fundamental + overtone) * plotHeight;
      context.fillStyle = fundamental > 0.4 ? color.mint : "#4f947a";
      context.fillRect(left + index * barWidth + 0.5, bottom - bar, Math.max(1, barWidth - 1.5), bar);
    }

    context.strokeStyle = color.orange;
    context.lineWidth = 1;
    context.setLineDash([2, 3]);
    context.beginPath();
    context.moveTo(primaryPeak, top + 1);
    context.lineTo(primaryPeak, bottom);
    context.stroke();
    context.setLineDash([]);
  }

  function ellipse(context, x, y, horizontal, vertical) {
    context.beginPath();
    context.ellipse(x, y, horizontal, vertical, 0, 0, tau);
  }

  function drawWell() {
    const { context, width, height } = prepare(well, contexts[2]);
    if (width < 20 || height < 30) return;

    const centerX = width / 2;
    const radius = Math.min(width * 0.4, height * 0.59);
    const depth = radius * 0.26;
    const ellipseY = radius * 0.43;
    const rimY = height * 0.48;
    const waterRadius = radius * 0.85;
    const waterY = rimY + depth * 0.24;

    const ratio = frequency / 62;
    const damping = 0.42 * ratio;
    const lag = Math.atan2(damping, 1 - ratio ** 2);
    const response = Math.min(1, 0.42 / Math.hypot(1 - ratio ** 2, damping));
    const tilt = Math.cos(phase - lag) * response;

    const gridY = rimY + depth + ellipseY * 0.63;
    context.strokeStyle = "#365749";
    context.lineWidth = 0.8;
    context.beginPath();
    context.moveTo(centerX - radius * 1.13, gridY);
    context.lineTo(centerX + radius * 1.13, gridY);
    context.moveTo(centerX, rimY - ellipseY * 1.4);
    context.lineTo(centerX, gridY + ellipseY * 0.71);
    context.stroke();

    ellipse(context, centerX, gridY + 3, radius * 1.07, ellipseY * 0.83);
    context.fillStyle = "#0b1c176b";
    context.fill();

    const wall = context.createLinearGradient(centerX - radius, 0, centerX + radius, 0);
    wall.addColorStop(0, "#172f26");
    wall.addColorStop(0.6, "#2c5a46");
    wall.addColorStop(1, "#1b392c");
    context.beginPath();
    context.ellipse(centerX, rimY + depth, radius, ellipseY, 0, 0, Math.PI);
    context.lineTo(centerX - radius, rimY);
    context.ellipse(centerX, rimY, radius, ellipseY, 0, Math.PI, 0, true);
    context.closePath();
    context.fillStyle = wall;
    context.fill();
    context.strokeStyle = color.axis;
    context.stroke();

    ellipse(context, centerX, rimY, radius, ellipseY);
    context.fillStyle = "#152e23";
    context.fill();
    context.strokeStyle = "#8bc6aa";
    context.lineWidth = 1.05;
    context.stroke();

    function projectedPoint(x, y) {
      const rimWeight = 1 - x ** 2 - y ** 2;
      const movement = tilt * (x * 0.62 + y * 0.38) * (0.55 + rimWeight * 0.85);
      return [centerX + waterRadius * x, waterY + ellipseY * 0.82 * y - radius * 0.14 * movement];
    }

    const liquid = new Path2D();
    for (let index = 0; index <= 88; index += 1) {
      const angle = tau * index / 88;
      const [x, y] = projectedPoint(Math.cos(angle), Math.sin(angle));
      if (index === 0) liquid.moveTo(x, y);
      else liquid.lineTo(x, y);
    }
    liquid.closePath();
    const water = context.createLinearGradient(0, waterY - ellipseY, 0, waterY + ellipseY);
    water.addColorStop(0, "#2d6650");
    water.addColorStop(1, "#68c196");
    context.fillStyle = water;
    context.fill(liquid);
    context.strokeStyle = color.mint;
    context.lineWidth = 1;
    context.stroke(liquid);

    context.lineWidth = 0.75;
    context.beginPath();
    for (let line = -3; line <= 3; line += 1) {
      const fixed = line / 4;
      const limit = Math.sqrt(1 - fixed ** 2);
      for (let step = 0; step <= 24; step += 1) {
        const position = (step / 12 - 1) * limit;
        const [x, y] = projectedPoint(fixed, position);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      for (let step = 0; step <= 24; step += 1) {
        const position = (step / 12 - 1) * limit;
        const [x, y] = projectedPoint(position, fixed);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
    }
    context.strokeStyle = "#def9e370";
    context.stroke();

    const [markerX, markerY] = projectedPoint(0.61, -0.27);
    context.beginPath();
    context.arc(markerX, markerY, 3, 0, tau);
    context.fillStyle = color.orange;
    context.fill();
  }

  function drawAll() {
    drawWaveform();
    drawSpectrum();
    drawWell();
  }

  function tick(time) {
    if (previousTime) phase = (phase + Math.min(time - previousTime, 45) * frequency * 0.00009) % tau;
    previousTime = time;
    drawWaveform();
    drawWell();
    frameId = requestAnimationFrame(tick);
  }

  function setPlaying(next) {
    cancelAnimationFrame(frameId);
    previousTime = 0;
    playing = next;
    play.dataset.playing = String(playing);
    playLabel.textContent = playing ? "Pause" : "Play";
    play.setAttribute("aria-label", `${playLabel.textContent} animation`);
    if (playing) frameId = requestAnimationFrame(tick);
  }

  slider.addEventListener("input", () => {
    frequency = slider.valueAsNumber;
    slider.setAttribute("aria-valuetext", `${frequency} hertz`);
    value.textContent = `${frequency} Hz`;
    drawAll();
  });
  play.addEventListener("click", () => setPlaying(!playing));
  motionPreference.addEventListener("change", (event) => {
    if (event.matches) setPlaying(false);
  });

  play.hidden = false;
  byId("demo-controls").hidden = false;
  const observer = new ResizeObserver(drawAll);
  canvases.forEach((canvas) => observer.observe(canvas));
  drawAll();
  setPlaying(!motionPreference.matches);
})();
