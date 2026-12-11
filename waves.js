// A fingertip applies pressure to a patch of the surface. Neighbouring
// patches share the displacement; damping lets the wake settle after release.
function createWaterSurface() {
  const cell = 25;
  const cols = 65, rows = 37;
  const height = new Float32Array(cols * rows);
  const velocity = new Float32Array(height.length);
  const step = 1 / 120;
  const spread = (215 / cell) ** 2;
  const radius = 245;
  let active = false, remainder = 0, pressure = 0, timeLeft = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  function touch(px, py) {
    if (!active || (timeLeft <= 0 && pressure < .015)) {
      x = px;
      y = py;
    }
    active = true;
    targetX = px;
    targetY = py;
    timeLeft = .28;
  }

  function release() {
    // Keep very short taps perceptible even between two paint frames.
    timeLeft = Math.min(timeLeft, .075);
  }

  function advance(dt) {
    if (!active) return;
    remainder += dt;
    while (remainder >= step) {
      remainder -= step;
      const follow = 1 - Math.exp(-step / .085);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      const touching = timeLeft > 0;
      timeLeft -= step;
      pressure += ((touching ? 1 : 0) - pressure) *
        (1 - Math.exp(-step / (touching ? .12 : .32)));

      for (let j = 0; j < rows; j++) {
        const dy = (j * cell - y) / radius;
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          const h = height[k];
          const curvature = (i ? height[k - 1] - h : 0)
            + (i + 1 < cols ? height[k + 1] - h : 0)
            + (j ? height[k - cols] - h : 0)
            + (j + 1 < rows ? height[k + cols] - h : 0);
          const dx = (i * cell - x) / radius;
          const weight = Math.max(0, 1 - dx * dx - dy * dy);
          const force = 160 * pressure * weight * weight;
          velocity[k] += step * (spread * curvature - 7 * h - 3.7 * velocity[k] + force);
        }
      }
      for (let k = 0; k < height.length; k++) height[k] += velocity[k] * step;
      if (timeLeft < -6) { reset(); break; }
    }
  }

  function heightAt(px, py) {
    if (!active) return 0;
    const gx = Math.max(0, Math.min(cols - 1, px / cell));
    const gy = Math.max(0, Math.min(rows - 1, py / cell));
    const i = Math.min(cols - 2, Math.floor(gx)), j = Math.min(rows - 2, Math.floor(gy));
    const k = j * cols + i;
    const u = gx - i, v = gy - j;
    // A shallow contact depression follows the fingertip while the grid
    // carries the slower wake. Both use the same eased pressure and position.
    const contact = Math.max(0, 1 - ((px - x) ** 2 + (py - y) ** 2) / radius ** 2);
    return 4 * pressure * contact * contact
      + (height[k] * (1 - u) + height[k + 1] * u) * (1 - v)
      + (height[k + cols] * (1 - u) + height[k + cols + 1] * u) * v;
  }

  function reset() {
    active = false;
    pressure = timeLeft = remainder = 0;
    height.fill(0);
    velocity.fill(0);
  }

  return { touch, release, advance, heightAt, reset };
}

// Draw the ASCII field in the same coordinates as the water model.
function createWave(canvas) {
  const slide = canvas.closest('.slide');
  const task = slide.classList.contains('task-slide');
  const rows = task ? 24 : 31;
  const columns = task ? 75 : 112;
  const glyphSize = task ? 36 : 22;
  const ctx = canvas.getContext('2d');
  const water = createWaterSurface();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const atlas = document.createElement('canvas');
  const glyphs = ['/', '\\', '=', '+'];
  const toneCount = 8;
  const tile = 32;
  atlas.width = glyphs.length * tile;
  atlas.height = toneCount * tile;
  const ink = atlas.getContext('2d');
  const colors = getComputedStyle(slide);
  const blue = colors.getPropertyValue('--wave-blue').trim();
  const lime = colors.getPropertyValue('--lime').trim();
  ink.font = '650 24px Consolas, monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  for (let tone = 0; tone < toneCount; tone++) {
    ink.fillStyle = task ? lime : `color-mix(in srgb, ${blue}, ${lime} ${tone * 13}%)`;
    ink.globalAlpha = .14 + tone * (task ? .09 : .052);
    glyphs.forEach((glyph, i) => ink.fillText(glyph, (i + .5) * tile, (tone + .5) * tile));
  }

  let frame = 0;
  let lastFrame = 0;
  let time = 0;

  function paint() {
    ctx.clearRect(0, 0, 1600, 900);
    for (let row = 0; row < rows; row++) {
      const depth = row / (rows - 1);
      for (let column = 0; column < columns; column++) {
        const progress = column / (columns - 6);
        const phase = progress * 5.4 + depth * 4.65 + time * .24;
        const slope = Math.cos(phase);
        const x = progress * 1690 - 57 + 51 * Math.sin(phase);
        const y = task
          ? 735 - 100 * Math.cos((progress - .5) * 7) + Math.sin(phase) * 59 + depth * 176
          : 665 + Math.sin(phase) * (105 + 32 * Math.sin(progress * 3.8)) + depth * 166 - 183 * progress;
        const bend = water.heightAt(x, y);
        const glyph = task && (column + row * 3) % 11 === 0 ? 3 : Math.abs(slope) < .20 ? 2 : slope > 0 ? 1 : 0;
        const tone = Math.round((.5 + .5 * Math.cos(phase + .7)) * (toneCount - 1));
        ctx.drawImage(atlas, glyph * tile, tone * tile, tile, tile,
          x - glyphSize / 2 - bend * .32, y - glyphSize / 2 + bend, glyphSize, glyphSize);
      }
    }
  }

  function resize() {
    if (slide.hidden || slide.inert || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.max(1, Math.round(bounds.width * scale));
    canvas.height = Math.max(1, Math.round(bounds.height * scale));
    ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
    paint();
  }

  function loop(now) {
    const elapsed = Math.min(.05, (now - lastFrame) / 1000);
    lastFrame = now;
    time += elapsed;
    water.advance(elapsed);
    paint();
    frame = requestAnimationFrame(loop);
  }

  function sync() {
    cancelAnimationFrame(frame);
    water.reset();
    if (slide.hidden || slide.inert || document.hidden) return;
    if (reduced.matches) time = 0;
    resize();
    lastFrame = performance.now();
    if (!reduced.matches) frame = requestAnimationFrame(loop);
  }

  function disturb(event) {
    if (reduced.matches) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * 1600 / bounds.width;
    const y = (event.clientY - bounds.top) * 900 / bounds.height;
    water.touch(x, y);
  }

  slide.addEventListener('pointermove', disturb);
  slide.addEventListener('pointerdown', disturb);
  for (const event of ['pointerleave', 'pointerup', 'pointercancel']) {
    slide.addEventListener(event, water.release);
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  return { sync };
}

function createSlideTransition(stage, field) {
  const canvas = document.createElement('canvas');
  canvas.className = 'slide-wave';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 940;
  const mediaSelector = '.route-list a, .answer-list button, .resource-cards a, .chapter-media > img, .portrait, .competition-views, .recording';
  let cleanup, frame, deadline;

  function capture(slide, selector = '.sea, .parametric-field') {
    const element = slide.querySelector(selector);
    if (!element) return;
    const { left, top, width, height } = element.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    const { opacity, maskImage } = getComputedStyle(element);
    return { element, x: left - stageBounds.left, y: top - stageBounds.top, width, height, opacity: +opacity, maskImage };
  }

  function placeSea({ element, x, y, width, height, maskImage }) {
    // Both seas must paint below both slides' foreground stacking contexts.
    const slide = element.parentElement;
    const style = element.style.cssText;
    Object.assign(element.style, {
      inset: `${y}px auto auto ${x}px`,
      width: `${width}px`, height: `${height}px`, maskImage
    });
    stage.append(element);
    return () => {
      slide.prepend(element);
      element.style.cssText = style;
    };
  }

  function finish() {
    if (!cleanup) return;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    canvas.hidden = true;
    cleanup();
    cleanup = null;
  }

  function play(outgoing, incoming, outgoingWave, fromRight, onFinish) {
    stage.style.setProperty('--outgoing-backdrop', getComputedStyle(outgoing).background);
    stage.style.setProperty('--incoming-backdrop', getComputedStyle(incoming).background);
    stage.classList.add('is-transitioning');
    outgoing.classList.add('is-outgoing');
    outgoing.inert = true;
    incoming.classList.add('is-incoming');
    const incomingSea = capture(incoming, '.sea');
    const outgoingSea = outgoingWave?.element.matches('.sea') ? outgoingWave : null;
    const restoreOutgoing = outgoingSea && placeSea(outgoingSea);
    const restoreIncoming = incomingSea && placeSea(incomingSea);
    canvas.hidden = false;
    const rect = stage.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.max(1, Math.round(rect.width * scale));
    canvas.height = Math.max(1, Math.round(rect.height * scale));
    ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);

    const motion = [];
    const foreground = [];
    const direction = fromRight ? 1 : -1;
    for (const [slide, entering] of [[outgoing, false], [incoming, true]]) {
      const blocks = slide.querySelectorAll(':scope > :not(canvas, header), .case-layout > *, .competition-layout > *');
      for (const block of blocks) {
        if (block.matches('.case-layout, .competition-layout')) continue;
        const distance = block.matches('figure, .competition-views, .resource-cards, .portrait') ? 27 : 13;
        const shift = (entering ? 1 : -1) * distance * direction;
        const displaced = { translate: '0 ' + shift + 'px', opacity: 0 };
        const resting = { translate: '0 0', opacity: 1 };
        const animation = block.animate(entering ? [displaced, resting] : [resting, displaced], {
          duration: duration * (entering ? .76 : .48), delay: entering ? duration * .24 : 0,
          easing: 'cubic-bezier(.36,0,.2,1)', fill: 'both'
        });
        motion.push(animation);
        const media = block.matches(mediaSelector) ? [block] : block.querySelectorAll(mediaSelector);
        for (const element of media) {
          const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
          foreground.push({ element, animation, entering, radius });
        }
      }
    }

    function clearBehindMedia() {
      if (!foreground.length) return;
      const bounds = canvas.getBoundingClientRect();
      ctx.save();
      ctx.setTransform(canvas.width / bounds.width, 0, 0, canvas.height / bounds.height, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      for (const {element, animation, entering, radius} of foreground) {
        const { progress } = animation.effect.getComputedTiming();
        if (progress === null || progress === (entering ? 0 : 1)) continue;
        const box = element.getBoundingClientRect();
        if (box.width && box.height) {
          ctx.roundRect(box.left - bounds.left, box.top - bounds.top, box.width, box.height, radius);
        }
      }
      ctx.fill();
      ctx.restore();
    }

    cleanup = () => {
      outgoing.hidden = true;
      outgoing.inert = false;
      restoreOutgoing?.();
      restoreIncoming?.();
      outgoing.classList.remove('is-outgoing');
      incoming.classList.remove('is-incoming');
      stage.classList.remove('is-transitioning');
      for (const property of ['--outgoing-backdrop', '--incoming-backdrop', '--backdrop-mix']) {
        stage.style.removeProperty(property);
      }
      motion.forEach(animation => animation.cancel());
      onFinish();
      field.settle();
    };
    const start = performance.now();
    function render(now) {
      const t = Math.max(0, (now - start) / duration);
      if (t >= 1) return finish();
      const p = t * t * (3 - 2 * t);
      let strength = 1;
      if (outgoingSea) outgoingSea.element.style.opacity = outgoingSea.opacity * (1 - p);
      if (incomingSea) {
        incomingSea.element.style.opacity = incomingSea.opacity * p;
        ctx.clearRect(0, 0, 1600, 900);
        strength = 0;
        if (outgoingWave && !outgoingSea) {
          // Retain the last painted field, including its response to the pointer.
          const sx = 1600 / rect.width, sy = 900 / rect.height;
          ctx.drawImage(outgoingWave.element, outgoingWave.x * sx, outgoingWave.y * sy,
            outgoingWave.width * sx, outgoingWave.height * sy);
          strength = outgoingWave.opacity * (1 - p);
        }
      } else if (outgoingSea) {
        field.draw(ctx, incoming, now);
        strength = p;
      } else {
        field.draw(ctx, incoming, now, outgoing, p);
      }
      // The background stays clear behind cards even while their opacity changes.
      clearBehindMedia();
      stage.style.setProperty('--backdrop-mix', p);
      canvas.style.opacity = strength;
      frame = requestAnimationFrame(render);
    }
    deadline = setTimeout(finish, duration + 150);
    render(start);
  }
  reduced.addEventListener('change', finish);
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  return { enabled: () => !!ctx && !reduced.matches && !document.hidden, capture, play, finish };
}
