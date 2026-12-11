// Each row is an isocurve. Its samples keep their index when the surface changes.
function createParametricField() {
  const width = 1600, height = 900, rows = 30, columns = 89;
  const canvas = document.createElement('canvas');
  canvas.className = 'parametric-field';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Center height, rise across the page, fold amplitude, depth and phase.
  const baseline = [791, -65, 66, 122, .5];
  const modelBand = [884, -52, 43, 82, 1.4];
  const practiceBand = [757, 140, 50, 93, -1.8];
  const layouts = {
    a: [818, -48, 94, 171, -.5], finish: [809, -80, 68, 153, .2],
    speaker: [725, -150, 100, 160, 0], task: [787, -32, 90, 150, 1],
    question: [793, -250, 85, 142, -.7], route: [845, -32, 61, 110, 0],
    visual: [808, -171, 82, 132, .2], tool: [780, -120, 63, 135, 1.7],
    'try-sintez': [842, -60, 53, 102, -.8],
    'brusnika-site': [826, -104, 62, 92, 1.5], 'brusnika-lanterns': [836, -77, 64, 106, 0],
    software: modelBand, case: modelBand,
    practice: practiceBand, villa: practiceBand, 'agr-reels': practiceBand, game: practiceBand
  };
  const resourceBand = [859, -40, 54, 100, -.8];
  const paperSlides = new Set(['visual', 'tool', 'software']);
  const glyphs = ['·', '/', '\\', '=', '+'];
  const atlas = document.createElement('canvas');
  const tile = 26;
  atlas.width = glyphs.length * tile;
  atlas.height = 6 * tile;
  const ink = atlas.getContext('2d');
  ink.font = '650 19px Consolas, monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ['#79b3b0','#bcf071','#ecf6c6','#41675d','#536d29','#344938'].forEach((color, band) => {
    ink.fillStyle = color;
    glyphs.forEach((g, i) => ink.fillText(g,(i+.5)*tile,(band+.5)*tile));
  });
  const wake = new Float32Array(columns);
  const choices = new WeakMap();
  let active, frame = 0, suspended = false, lastPaint = 0;
  let choice = 0;
  const mobile = matchMedia('(max-width: 650px) and (orientation: portrait)');
  const stage = document.querySelector('.stage');
  const dialog = document.querySelector('#demo-view');
  let mobileAspect = 0, hand = 0, previousHand = 0, targetHand = 0;
  let quiet = false, heldAt = 0, heldDuration = 0;
  const hoverRadius = 210;
  let pointer = null, pointerTarget = null, contact = 0, tap = null;
  const grid = new Float32Array(rows * columns * 2);
  const oldGrid = new Float32Array(grid.length);
  // Cache a soft knockout around actual lines of copy, including wrapped mobile text.
  const textMask = document.createElement('canvas');
  textMask.width = width / 2;
  textMask.height = height / 2;
  const mask = textMask.getContext('2d');
  function measureCopy() {
    if (!active || active.hidden) return;
    const box = active.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const sx = textMask.width/box.width, sy = textMask.height/box.height;
    mask.clearRect(0,0,textMask.width,textMask.height);
    mask.filter = 'blur(4px)';
    for (const element of active.querySelectorAll('h1,h2,.case-question,.case-tool,.lead,.question-prompt,.competition-layout p,.intensive-info,.sintez-copy p,.last-note,.cover-question')) {
      const range = document.createRange();
      range.selectNodeContents(element);
      for (const line of range.getClientRects()) {
        mask.fillRect((line.left-box.left)*sx-5,(line.top-box.top)*sy-4,line.width*sx+10,line.height*sy+8);
      }
    }
  }

  // Only a tap launches a wake. Hover bends the surface locally without adding energy.
  function sampleWake(now) {
    wake.fill(0);
    if (!tap) return;
    const age = Math.max(0, now - tap.at) / 1000;
    if (age > 1.15) { tap = null; return; }
    const strength = 12 * Math.min(1, age / .09) * Math.exp(-2.7 * age);
    for (let c = 0; c < columns; c++) {
      const distance = Math.abs(c / (columns-1) * 1760 - 80 - tap.x);
      const offset = (distance - age * 430) / 82;
      if (Math.abs(offset) < 3) {
        wake[c] = strength * Math.cos(offset * 2.15) * Math.exp(-offset * offset * .65);
      }
    }
  }

  function clearInteraction() {
    pointer = pointerTarget = tap = null;
    contact = targetHand = 0;
  }

  function sample(slide, time, variant, buffer) {
    let profile = slide.dataset.study ? modelBand : baseline;
    if (slide.matches('.resources, .intensive')) profile = resourceBand;
    const [base, rise, amplitude, depth, offset] = layouts[slide.id] || profile;
    for (let r = 0; r < rows; r++) {
      const v = r/(rows-1), w = v-.5;
      for (let c = 0; c < columns; c++) {
        const u = c/(columns-1);
        const phase = 5.55*u + 3.65*v - time + offset + variant*.14;
        const x = -80 + 1760*u + 32*Math.sin(phase+.8);
        const crest = Math.sin(phase) * (amplitude + 16*Math.sin(u*4.3));
        const y = base + rise*u + depth*w + crest + 12*Math.sin(phase*1.65 + u*2);
        const weight = pointer ? Math.max(0, 1 - ((x-pointer.x)**2 + (y-pointer.y)**2) / hoverRadius**2) : 0;
        const ripple = tap ? wake[c] * Math.max(0, 1 - ((y-tap.y) / 245)**2) : 0;
        const i = 2*(r*columns+c);
        buffer[i] = x;
        buffer[i+1] = y - 11 * contact * weight**2 - ripple;
      }
    }
  }

  function drawStudy(context, slide, time, input, opacity) {
    if (!slide.dataset.study || opacity <= 0) return;
    sampleCaseStudy(slide.dataset.study, time, input, oldGrid, rows, columns, mobileAspect);
    const paper = paperSlides.has(slide.id);
    for (let r=0; r<rows; r++) {
      const seam = r===3 || r===rows-5;
      context.strokeStyle = paper ? '#32503c' : r<8 ? '#c6ff4a' : r<20 ? '#78b5bb' : '#e0ead9';
      context.globalAlpha = opacity * (seam ? .87 : .54);
      context.lineWidth = seam ? 2 : 1.35;
      context.beginPath();
      for (let c=0; c<columns; c++) {
        const i = 2*(r*columns+c);
        if (!c) context.moveTo(oldGrid[i],oldGrid[i+1]);
        else context.lineTo(oldGrid[i],oldGrid[i+1]);
      }
      context.stroke();
    }
  }

  function draw(context, slide, now, outgoing, blend = 1) {
    const time = reduce.matches ? 0 : ((quiet ? heldAt : now)-heldDuration)*.00048;
    sampleWake(reduce.matches ? Infinity : now);
    sample(slide,time,choice,grid);
    if (outgoing) {
      sample(outgoing,time,choices.get(outgoing)||0,oldGrid);
      const lift = 38*Math.sin(Math.PI*blend);
      for (let i=0; i<grid.length; i+=2) {
        grid[i] = oldGrid[i] + (grid[i]-oldGrid[i])*blend;
        grid[i+1] = oldGrid[i+1] + (grid[i+1]-oldGrid[i+1])*blend - lift*Math.sin(i/2%columns/columns*6.28);
      }
    }
    context.clearRect(0,0,width,height);
    const paper = paperSlides.has(slide.id);
    const study = !!slide.dataset.study;
    const glyphW = mobileAspect ? 31 : slide.id==='a' ? 23 : 21;
    const glyphH = mobileAspect ? glyphW*mobileAspect*height/width : glyphW;
    for (let r=0; r<rows; r++) {
      const v = r/(rows-1);
      const band = (paper ? 3 : 0) + (r<12 ? 0 : r<23 ? 1 : 2);
      const opacity = (.36+.46*Math.sin(Math.PI*v)) * (study ? .43 : paper ? .77 : .91);
      context.globalAlpha = opacity;
      for (let c=1; c<columns-1; c++) {
        if (mobileAspect && (c+r)%2) continue;
        const i = 2*(r*columns+c);
        const slope = grid[i+3]-grid[i-1];
        const stamp = (r*3+c)%17===0 ? 4 : Math.abs(slope)<3 ? 3 : slope>0 ? 2 : 1;
        const glyph = (r+c)%6===0 ? 0 : stamp;
        context.drawImage(atlas,glyph*tile,band*tile,tile,tile,
          grid[i]-glyphW/2,grid[i+1]-glyphH/2,glyphW,glyphH);
      }
    }
    if (outgoing) drawStudy(context,outgoing,time,previousHand,1-blend);
    drawStudy(context,slide,time,hand,blend);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'destination-out';
    context.drawImage(textMask,0,0,width,height);
    context.globalCompositeOperation = 'source-over';
  }

  function resize() {
    if (!active || !ctx || suspended || !canvas.isConnected) return;
    measureCopy();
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
      const follow = 1 - Math.exp(-Math.min(100, now - lastPaint) / 175);
      lastPaint = now;
      if (pointerTarget) {
        pointer ??= { ...pointerTarget };
        pointer.x += (pointerTarget.x - pointer.x) * follow;
        pointer.y += (pointerTarget.y - pointer.y) * follow;
      }
      contact += ((pointerTarget ? 1 : 0) - contact) * follow;
      if (!pointerTarget && contact < .005) pointer = null;
      hand += (targetHand - hand) * follow;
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
    measureCopy();
    clearInteraction();
    choice = choices.get(slide) || 0;
    if (slide.matches('.speaker-profile, .task-slide')) canvas.remove();
    else slide.prepend(canvas);
    syncQuiet();
    resume();
  }

  function syncQuiet() {
    const playing = active && [...active.querySelectorAll('video')].some(v => !v.paused && !v.ended && !v.error);
    const hold = Boolean(playing || dialog.open);
    if (quiet === hold) return;
    const now = performance.now();
    if (hold) heldAt = now;
    else heldDuration += now - heldAt;
    quiet = hold;
    canvas.classList.toggle('is-quiet', hold);
    if (hold) { clearInteraction(); cancelAnimationFrame(frame); }
    else resume();
  }
  for (const event of ['play', 'pause', 'ended', 'emptied', 'error'])
    stage.addEventListener(event, syncQuiet, true);
  new MutationObserver(syncQuiet).observe(dialog, { attributes: true, attributeFilter: ['open'] });

  function releasePointer() {
    pointerTarget = null;
    targetHand = 0;
  }

  function approach(event) {
    if (!active || reduce.matches || suspended || quiet) return;
    if (!canvas.isConnected || event.target.closest('.recording, .resource-cards, dialog')) {
      releasePointer();
      return;
    }
    const box = active.getBoundingClientRect();
    const x = (event.clientX-box.left)*width/box.width;
    const y = (event.clientY-box.top)*height/box.height;
    const handWidth = active.classList.contains('case-slide') && !mobileAspect ? 650 : width;
    const nearStudy = Math.max(0, Math.min(1, (y - height * .48) / (height * .26)));
    targetHand = active.dataset.study ? Math.max(-.5, Math.min(.5, x/handWidth-.5)) * .64 * nearStudy : 0;
    pointerTarget = {x, y};
    if (event.type === 'pointerdown' && !event.target.closest('a, button')) {
      tap = {x, y, at: performance.now()};
    }
  }
  stage.addEventListener('pointermove', approach);
  stage.addEventListener('pointerdown', approach);
  stage.addEventListener('pointerleave', releasePointer);
  stage.addEventListener('pointercancel', releasePointer);
  stage.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') releasePointer(); });
  stage.addEventListener('click', event => {
    const option = event.target.closest('.answer-list button, .view-choices button');
    if (!option || !active) return;
    requestAnimationFrame(measureCopy);
    choices.set(active, 1 + [...option.parentElement.children].indexOf(option));
    if (reduce.matches) { choice = choices.get(active); resize(); }
  });
  document.fonts.ready.then(resize);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', resume);
  reduce.addEventListener('change', () => { clearInteraction(); resume(); });
  return { show, draw, settle() { suspended = false; resume(); } };
}
