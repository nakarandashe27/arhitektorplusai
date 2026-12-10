(() => {
  const canvas = document.querySelector('.cover-title');
  const caption = document.querySelector('.cover-name');
  const font = '900 200px Unbounded';
  const colors = getComputedStyle(canvas);
  const color = name => colors.getPropertyValue(name).trim();

  function surface(width, height) {
    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;
    return result;
  }

  function setWord(ctx, word, x, y, width, height, ink) {
    ctx.save();
    ctx.font = font;
    ctx.letterSpacing = '8px';
    const box = ctx.measureText(word);
    const scaleX = width / (box.actualBoundingBoxLeft + box.actualBoundingBoxRight);
    const scaleY = height / (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent);
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    ctx.fillStyle = ink;
    ctx.fillText(word, box.actualBoundingBoxLeft, box.actualBoundingBoxAscent);
    ctx.restore();
  }

  function printWord(word, width, height, ink) {
    const mask = surface(width, height).getContext('2d', { willReadFrequently: true });
    const stamp = surface(width, height);
    const ctx = stamp.getContext('2d');
    setWord(mask, word, 5, 6, width - 10, height - 12, ink);
    const pixels = mask.getImageData(0, 0, width, height).data;

    // Keep the letter silhouette visible even when individual glyphs are too small to resolve.
    ctx.globalAlpha = .26;
    ctx.drawImage(mask.canvas, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink;
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const alphabet = '#@M%';
    for (let y = 6; y < height; y += 9) {
      for (let x = 6; x < width; x += 7) {
        if (pixels[(y * width + x) * 4 + 3] < 145) continue;
        const tone = .5 + .5 * Math.sin(x * .021 + y * .039 + 1.7 * Math.sin(x * .009));
        ctx.fillText(alphabet[Math.min(alphabet.length - 1, Math.floor(tone * alphabet.length))], x, y);
      }
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask.canvas, 0, 0);
    return stamp;
  }

  function drawFold(ctx) {
    const creases = [0, -22, 18, -26, 14, -12];
    const pane = 190;
    const height = 204;
    const printed = surface(pane * 5, height);
    printed.getContext('2d').drawImage(printWord('ЭЙАЙ', 892, 163, color('--fold-ink')), 29, 20);
    ctx.save();
    ctx.translate(425, 237);
    ctx.beginPath();
    for (let i = 0; i < creases.length; i++) ctx.lineTo(i * pane, creases[i]);
    for (let i = creases.length - 1; i >= 0; i--) ctx.lineTo(i * pane, creases[i] + height);
    ctx.fillStyle = color('--fold-orange');
    ctx.fill();
    // Apply the same shear to the paper and the print on each face.
    for (let i = 0; i < creases.length - 1; i++) {
      ctx.save();
      ctx.transform(1, (creases[i + 1] - creases[i]) / pane, 0, 1, i * pane, creases[i]);
      if (i % 2) {
        ctx.fillStyle = color('--fold-shadow');
        ctx.fillRect(0, 0, pane, height);
      }
      ctx.drawImage(printed, i * pane, 0, pane, height, 0, 0, pane, height);
      ctx.restore();
    }
    ctx.restore();
  }

  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    const faces = await document.fonts.load(font, caption.textContent);
    if (!faces.length) return;
    const ctx = canvas.getContext('2d');
    const white = color('--type-light');
    ctx.drawImage(printWord('АРХИТЕКТОР', 1600, 199, white), 0, 0);
    ctx.drawImage(printWord('И', 167, 162, white), 225, 253);
    drawFold(ctx);
    canvas.hidden = false;
    caption.classList.add('visually-hidden');
  });
  observer.observe(canvas.closest('.cover'));
})();
