{
  const { bounds: [left, bottom, right, top], grid, origin, step, museum, collector, routes, entrances, presets } = amurRouteData;
  const map = document.querySelector('#map');
  const profile = document.querySelector('#profile');
  const summary = document.querySelector('#summary');
  const mapInk = map.getContext('2d');
  const graphInk = profile.getContext('2d');
  const warning = '#d84626';
  const routeColor = '#176058';
  const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  let [start, end] = presets[0];

  function project([x, y]) {
    return [(x - left) * map.width / (right - left), (top - y) * map.height / (top - bottom)];
  }

  function trace(ink, points, stroke, width, fill) {
    ink.beginPath();
    ink.moveTo(...points[0]);
    points.slice(1).forEach(point => ink.lineTo(...point));
    if (fill) {
      ink.closePath();
      ink.fillStyle = fill;
      ink.fill();
    }
    ink.lineWidth = width;
    ink.strokeStyle = stroke;
    ink.stroke();
  }

  function height([x, y]) {
    const u = (x - origin[0]) / step;
    const v = (y - origin[1]) / step;
    const i = Math.floor(u), j = Math.floor(v);
    const dx = u - i, dy = v - j;
    const lower = grid[j][i] * (1 - dx) + grid[j][i + 1] * dx;
    const upper = grid[j + 1][i] * (1 - dx) + grid[j + 1][i + 1] * dx;
    return lower * (1 - dy) + upper * dy;
  }

  const difference = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const along = t => start.map((value, i) => value + t * (end[i] - value));

  function inside([x, y]) {
    let contained = false;
    for (let i = 1; i < collector.length; i++) {
      const [ax, ay] = collector[i - 1], [bx, by] = collector[i];
      if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) contained = !contained;
    }
    return contained;
  }

  function intersection() {
    const cuts = [0, 1];
    const direction = difference(end, start);
    for (let i = 1; i < collector.length; i++) {
      const edge = difference(collector[i], collector[i - 1]);
      const denominator = cross(direction, edge);
      if (Math.abs(denominator) < 1e-8) continue;
      const offset = difference(collector[i - 1], start);
      const t = cross(offset, edge) / denominator;
      const u = cross(offset, direction) / denominator;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
    }
    cuts.sort((a, b) => a - b);
    return cuts.slice(1).map((t, i) => [cuts[i], t]).filter(([a, b]) => b > a && inside(along((a + b) / 2)));
  }

  function drawMap(intervals) {
    mapInk.fillStyle = '#edf0e5';
    mapInk.fillRect(0, 0, map.width, map.height);
    for (let x = 490; x < right; x += 10) trace(mapInk, [project([x, bottom]), project([x, top])], '#d8e0d7', 1);
    for (let y = 230; y < top; y += 10) trace(mapInk, [project([left, y]), project([right, y])], '#d8e0d7', 1);
    trace(mapInk, collector.map(project), '#5a92aa', 2, '#b9dbe8');
    trace(mapInk, museum.map(project), '#4a785e', 2.5, '#a7cbb4');
    routes.forEach(route => trace(mapInk, route.map(project), '#7a857a', 2));
    mapInk.font = '650 18px Inter, Arial, sans-serif';
    mapInk.fillStyle = '#27382b';
    mapInk.fillText('ЦЭА', ...project([526, 294]));
    mapInk.fillText('↑ С', map.width - 54, 29);
    for (const [label, point] of Object.entries(entrances)) {
      const [x, y] = project(point);
      mapInk.fillRect(x - 2, y - 2, 4, 4);
      mapInk.fillText(label.replace('N', 'Н'), x + 5, y - 4);
    }
    if (end) {
      trace(mapInk, [start, end].map(project), routeColor, 5);
      intervals.forEach(pair => trace(mapInk, pair.map(t => project(along(t))), warning, 8));
    }
    [start, end].filter(Boolean).forEach(point => {
      mapInk.beginPath();
      mapInk.arc(...project(point), 7, 0, 2 * Math.PI);
      mapInk.fillStyle = routeColor;
      mapInk.fill();
    });
  }

  function render() {
    const length = end ? Math.hypot(...difference(end, start)) : 0;
    const intervals = length >= 1 ? intersection() : [];
    drawMap(intervals);
    graphInk.fillStyle = '#edf0e5';
    graphInk.fillRect(0, 0, profile.width, profile.height);
    graphInk.font = '18px Inter, Arial, sans-serif';
    graphInk.fillStyle = '#27382b';
    if (length < 1) {
      const message = end ? 'Выберите две точки на расстоянии от 1 м.' : 'Теперь отметьте конец линии.';
      graphInk.fillText(message, 25, 55);
      summary.textContent = message;
      return;
    }
    const datum = height(start);
    const samples = Array.from({ length: 121 }, (_, i) => height(along(i / 120)) - datum);
    const low = Math.min(-.5, Math.floor(Math.min(...samples)));
    const high = Math.max(.5, Math.ceil(Math.max(...samples)));
    const plot = (t, z) => [67 + t * 485, 232 - (z - low) * 195 / (high - low)];
    for (const [a, b] of intervals) {
      graphInk.fillStyle = '#f3bdac';
      graphInk.fillRect(plot(a, high)[0], 37, (b - a) * 485, 195);
    }
    for (const z of [low, 0, high]) {
      trace(graphInk, [plot(0, z), plot(1, z)], '#a0b0a5', 1);
      graphInk.fillStyle = '#27382b';
      graphInk.fillText(format.format(z), 12, plot(0, z)[1] + 6);
    }
    trace(graphInk, samples.map((z, i) => plot(i / 120, z)), routeColor, 4);
    graphInk.fillStyle = '#27382b';
    graphInk.fillText('ΔZ, ед. DXF', 12, 24);
    graphInk.fillText('0 м', 67, 262);
    graphInk.textAlign = 'right';
    graphInk.fillText(format.format(length) + ' м', 552, 262);
    graphInk.textAlign = 'left';
    const overlap = intervals.reduce((sum, [a, b]) => sum + (b - a) * length, 0);
    summary.textContent = `${format.format(length)} м в плане · ${overlap > .05 ? format.format(overlap) + ' м в зоне коллектора' : 'вне зоны коллектора'}`;
  }

  map.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = map.getBoundingClientRect();
    const point = [left + (event.clientX - rect.left) * (right - left) / rect.width,
      top - (event.clientY - rect.top) * (top - bottom) / rect.height];
    if (end) {
      start = point;
      end = null;
    } else {
      end = point;
    }
    render();
  });
  document.querySelectorAll('[data-route]').forEach(button => button.addEventListener('click', () => {
    [start, end] = presets[Number(button.dataset.route)];
    render();
  }));
  render();
}
