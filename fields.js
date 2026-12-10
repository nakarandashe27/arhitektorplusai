// Each row is an isocurve. Its samples keep their index when the surface changes.
function createParametricField() {
  const width = 1600, height = 900, rows = 30, columns = 89;
  const canvas = document.createElement('canvas');
  canvas.className = 'parametric-field';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const layouts = {
    a: 'fold', speaker: 'bank', question: 'fan', task: 'bank', route: 'strata',
    visual: 'veil', sintez: 'veil', 'try-sintez': 'lens', comfyui: 'veil',
    tool: 'strata', 'site-analysis': 'strata', 'brusnika-site': 'survey',
    'brusnika-model': 'vault', 'brusnika-lanterns': 'lantern', finish: 'fold'
  };
  const lime = '#c6ff4a', teal = '#78b5bb', pale = '#e0ead9';
  const choices = new WeakMap();
  let active, frame = 0, suspended = false, lastPaint = 0;
  let px = -2000, py = -2000, pressure = 0, targetPressure = 0, choice = 0;
  const mobile = matchMedia('(max-width: 650px) and (orientation: portrait)');
  const stage = document.querySelector('.stage');
  const dialog = document.querySelector('#demo-view');
  let mobileAspect = 0, hand = 0, previousHand = 0, targetHand = 0;
  let quiet = false, heldAt = 0, heldDuration = 0;
  let targetX = px, targetY = py;
  const grid = new Float32Array(rows * columns * 2);
  const oldGrid = new Float32Array(grid.length);

  function sample(slide, time, variant, buffer, input) {
    if (slide.dataset.study) {
      sampleCaseStudy(slide.dataset.study, time, input, buffer, rows, columns, mobileAspect);
      return;
    }
    const layout = layouts[slide.id] || 'bank';
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1), w = v - .5;
      for (let c = 0; c < columns; c++) {
        const u = c / (columns - 1), a = tau * u;
        const sway = .12 * Math.sin(time + u * 3) + variant * .13;
        const phase = a + sway;
        let x, y;
        switch (layout) {
          case 'fold': {
            const twist = 2 * a + .6 + .24 * Math.sin(time);
            x = 800 + (860 + w * 310 * Math.cos(twist)) * Math.cos(a) + 95 * Math.sin(a);
            y = 450 + (386 + w * 258 * Math.sin(twist)) * Math.sin(a) - 83 * Math.cos(a);
            break;
          }
          case 'lens':
          case 'lantern': {
            const lens = layout === 'lens';
            const radius = 1 + .21 * Math.cos(3 * a + sway) + w * .57;
            x = (lens ? 1170 : 315) + (lens ? 485 : 360) * radius * Math.cos(a) + 83 * w * Math.sin(a);
            y = (lens ? 580 : 831) + (lens ? 340 : 178) * radius * Math.sin(a) - 102 * Math.cos(a + sway);
            break;
          }
          case 'strata':
          case 'survey': {
            const left = layout === 'survey';
            const rho = .38 + .93 * v + .047 * Math.sin(3 * a + 8 * v + sway);
            const coast = 1 + .23 * Math.cos(2 * a + sway) + .17 * Math.sin(3 * a + v + sway);
            x = (left ? 290 : 690) + 655 * rho * coast * Math.cos(a);
            y = (left ? 832 : 786) + 180 * rho * coast * Math.sin(a) - x * .057 + 35 * Math.cos(a);
            break;
          }
          case 'vault': {
            const arch = Math.PI * u;
            x = -115 + 820 * u + 1080 * v;
            y = 905 - (200 + 94 * Math.cos(4 * v + sway)) * Math.sin(arch) - 198 * v + 45 * Math.cos(2 * arch + sway);
            break;
          }
          case 'fan': {
            x = -75 + 1805 * u + 87 * w * Math.sin(phase);
            y = 726 - 520 * u + 162 * Math.sin(phase + .3) + w * (256 + 170 * Math.cos(phase * 1.5 + sway));
            break;
          }
          default: {
            const veil = layout === 'veil';
            x = -105 + 1810 * u + w * 69 * Math.cos(phase);
            y = (veil ? 747 : 775) - (veil ? 277 : 125) * u + 96 * Math.sin(phase + 2.2 * v) + w * (215 + 105 * Math.cos(phase + sway));
          }
        }
        const index = (r * columns + c) * 2;
        buffer[index] = x;
        buffer[index + 1] = y;
      }
    }
  }

  function draw(context, slide, now, outgoing, blend = 1) {
    const time = reduce.matches ? 0 : ((quiet ? heldAt : now) - heldDuration) * .00028;
    sample(slide, time, choice, grid, hand);
    if (outgoing) sample(outgoing, time, choices.get(outgoing) || 0, oldGrid, previousHand);
    const lift = outgoing ? Math.sin(Math.PI * blend) : 0;
    for (let i = 0; i < grid.length; i += 2) {
      let x = grid[i], y = grid[i + 1];
      if (outgoing) {
        const twist = i / 2 % columns / (columns - 1) * tau;
        x = oldGrid[i] + (x - oldGrid[i]) * blend + lift * 58 * Math.sin(twist);
        y = oldGrid[i + 1] + (y - oldGrid[i + 1]) * blend - lift * 68 * Math.cos(2 * twist);
      }
      if (!slide.dataset.study && pressure > .005) {
        const dx = x - px, dy = y - py;
        const weight = Math.max(0, 1 - (dx * dx + dy * dy) / 115600);
        x += pressure * weight * weight * (dx * .40 - dy * .12);
        y += pressure * weight * weight * (dy * .40 + 25);
      }
      grid[i] = x;
      grid[i + 1] = y;
    }
    const hero = slide.id === 'a';
    const study = !!slide.dataset.study;
    context.clearRect(0, 0, width, height);
    context.font = '12px Consolas, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (let r = 0; r < rows; r++) {
      const first = r * columns * 2;
      const seam = r === 3 || r === rows - 5;
      const color = r < 8 ? lime : r < 20 ? teal : pale;
      context.strokeStyle = context.fillStyle = color;
      context.globalAlpha = seam ? (hero ? .83 : .50) : (hero ? .38 : .21);
      context.lineWidth = seam ? 1.8 : .9;
      if (study) {
        context.globalAlpha = seam ? .9 : .57;
        context.lineWidth = seam ? 2 : 1.35;
      }
      context.beginPath();
      context.moveTo(grid[first], grid[first + 1]);
      for (let c = 1; c < columns; c++) {
        const k = first + c * 2;
        context.lineTo(grid[k], grid[k + 1]);
      }
      context.stroke();
      if (r % 3 !== 0) continue;
      context.globalAlpha = hero ? .70 : .44;
      for (let c = 1 + r % 4; c < columns - 1; c += study ? 18 : 4) {
        const k = first + c * 2;
        const dy = grid[k + 3] - grid[k + 1];
        context.fillText(c % 5 === 0 ? '+' : Math.abs(dy) < 3 ? '·' : dy > 0 ? '\\' : '/', grid[k], grid[k + 1] - 4);
      }
    }
    context.globalAlpha = 1;
  }

  function resize() {
    if (!active || !ctx || suspended || !canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    mobileAspect = mobile.matches && !document.fullscreenElement ? rect.width / rect.height : 0;
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.max(1, Math.round(rect.width * scale));
    canvas.height = Math.max(1, Math.round(rect.height * scale));
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    draw(ctx, active, performance.now());
  }

  function tick(now) {
    if (now - lastPaint >= 32) {
      const follow = 1 - Math.exp(-Math.min(100, now - lastPaint) / 130);
      lastPaint = now;
      hand += (targetHand - hand) * follow;
      px += (targetX - px) * follow;
      py += (targetY - py) * follow;
      pressure += (targetPressure - pressure) * follow;
      choice += ((choices.get(active) || 0) - choice) * follow;
      draw(ctx, active, now);
    }
    frame = requestAnimationFrame(tick);
  }

  function resume() {
    cancelAnimationFrame(frame);
    if (!active || suspended || !ctx || !canvas.isConnected || document.hidden) return;
    resize();
    if (!reduce.matches && !quiet) frame = requestAnimationFrame(tick);
  }
  function show(slide, wait) {
    cancelAnimationFrame(frame);
    previousHand = hand;
    hand = targetHand = 0;
    active = slide;
    const rect = slide.getBoundingClientRect();
    mobileAspect = mobile.matches && !document.fullscreenElement ? rect.width / rect.height : 0;
    suspended = !!wait;
    pressure = targetPressure = 0;
    choice = choices.get(slide) || 0;
    if (slide.matches('.speaker-profile, .task-slide')) canvas.remove();
    else slide.prepend(canvas);
    syncQuiet();
    resume();
  }

  function syncQuiet() {
    const playing = active?.dataset.study && [...active.querySelectorAll('video')].some(v => !v.paused && !v.ended && !v.error);
    const hold = Boolean(playing || dialog.open);
    if (quiet === hold) return;
    const now = performance.now();
    if (hold) heldAt = now;
    else heldDuration += now - heldAt;
    quiet = hold;
    canvas.classList.toggle('is-quiet', hold);
    if (hold) cancelAnimationFrame(frame);
    else resume();
  }
  for (const event of ['play', 'pause', 'ended', 'emptied', 'error'])
    stage.addEventListener(event, syncQuiet, true);
  new MutationObserver(syncQuiet).observe(dialog, { attributes: true, attributeFilter: ['open'] });

  function touch(event) {
    if (!active || reduce.matches || suspended || quiet) return;
    if (active.dataset.study && event.target.closest('.recording, .resource-cards, dialog')) {
      targetPressure = targetHand = 0;
      return;
    }
    const box = active.getBoundingClientRect();
    targetX = (event.clientX - box.left) * width / box.width;
    targetY = (event.clientY - box.top) * height / box.height;
    const handWidth = active.classList.contains('case-slide') && !mobileAspect ? 650 : width;
    targetHand = Math.max(-.5, Math.min(.5, targetX / handWidth - .5));
    if (pressure < .01) { px = targetX; py = targetY; }
    targetPressure = 1;
  }
  stage.addEventListener('pointermove', touch);
  stage.addEventListener('pointerdown', touch);
  for (const event of ['pointerleave', 'pointerup', 'pointercancel'])
    stage.addEventListener(event, () => { targetPressure = targetHand = 0; });
  stage.addEventListener('click', event => {
    const option = event.target.closest('.answer-list button, .view-choices button');
    if (!option || !active) return;
    choices.set(active, 1 + [...option.parentElement.children].indexOf(option));
    if (reduce.matches) { choice = choices.get(active); resize(); }
  });
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', resume);
  reduce.addEventListener('change', resume);
  return { show, draw, settle() { suspended = false; resume(); } };
}
