// Small line chart (SVG), following the dataviz rules used in this project:
// one y-axis only, 2px lines, >=8px markers with a 2px surface ring, hairline gridlines,
// gaps where there is no data, a hover crosshair + tooltip, and a table view.
// Colours: categorical slots 1-2 from the reference palette (validated as an adjacent pair).
const CHART_COLORS = { blue: '#257de0', orange: '#f47230', gray: '#8a8a8a' };

function lineChart(root, { labels, series, yMin, yMax, yTicks, yFormat = (v) => v, height = 200, ariaLabel }) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = Math.max(300, Math.round(root.getBoundingClientRect().width) || 640);
  const longest = Math.max(...series.map((s) => s.name.length));
  const H = height, M = { top: 12, right: series.length > 1 ? Math.min(220, 18 + longest * 7) : 24, bottom: 28, left: 40 };
  const iw = W - M.left - M.right, ih = H - M.top - M.bottom;
  const x = (i) => M.left + (labels.length === 1 ? iw / 2 : (i * iw) / (labels.length - 1));
  const y = (v) => M.top + ih - ((v - yMin) / (yMax - yMin)) * ih;
  const mk = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };

  root.replaceChildren();
  root.classList.add('viz-root');
  const wrap = document.createElement('div');
  wrap.className = 'chart-wrap';
  const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel || '' });
  wrap.append(svg);
  root.append(wrap);

  // Gridlines + y ticks
  for (const t of yTicks) {
    svg.append(mk('line', { x1: M.left, x2: M.left + iw, y1: y(t), y2: y(t), class: 'grid' }));
    svg.append(mk('text', { x: M.left - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tick' }, yFormat(t)));
  }
  // x labels: thin out so they never collide
  // Every `step`-th label, plus the last one when there is room for it (>= 80px from the previous).
  // The first label is left-aligned and the last right-aligned, so neither is cut off at the edge.
  const step = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 90)));
  const last = labels.length - 1;
  const shown = labels.map((_, i) => i).filter((i) => i % step === 0);
  if (shown[shown.length - 1] !== last) {
    if (x(last) - x(shown[shown.length - 1]) >= 80) shown.push(last);
  }
  for (const i of shown) {
    const anchor = labels.length > 1 && i === 0 ? 'start' : labels.length > 1 && i === last ? 'end' : 'middle';
    const tx = anchor === 'start' ? x(i) - 4 : anchor === 'end' ? x(i) + 4 : x(i);
    svg.append(mk('text', { x: tx, y: H - 8, 'text-anchor': anchor, class: 'tick' }, labels[i]));
  }

  // End labels (2+ series): placed at each line's last point, then pushed apart if they collide.
  const ends = [];
  for (const s of series) {
    // Lines broken at missing values
    let d = '';
    s.values.forEach((v, i) => {
      if (v == null) return;
      d += `${i === 0 || s.values[i - 1] == null ? 'M' : 'L'}${x(i)},${y(v)}`;
    });
    svg.append(mk('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    s.values.forEach((v, i) => {
      if (v == null) return;
      svg.append(mk('circle', { cx: x(i), cy: y(v), r: 4, fill: s.color, stroke: '#fff', 'stroke-width': 2 }));
    });
    // Direct label at the end of each line when there is more than one series
    if (series.length > 1) {
      const lastPoint = s.values.map((v, i) => [v, i]).filter(([v]) => v != null).pop();
      if (lastPoint) ends.push({ name: s.name, x: x(lastPoint[1]) + 10, y: y(lastPoint[0]) + 4 });
    }
  }
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) {
    if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  }
  for (const e of ends) svg.append(mk('text', { x: e.x, y: e.y, class: 'end-label' }, e.name));

  // Hover: crosshair + tooltip on the nearest column
  const cross = mk('line', { y1: M.top, y2: M.top + ih, class: 'cross', visibility: 'hidden' });
  svg.append(cross);
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  wrap.append(tip);
  const hit = mk('rect', { x: M.left, y: M.top, width: iw, height: ih, fill: 'transparent' });
  svg.append(hit);
  const show = (i) => {
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren();
    const head = document.createElement('strong');
    head.textContent = labels[i];
    tip.append(head);
    for (const s of series) {
      const row = document.createElement('div');
      const key = document.createElement('span');
      key.className = 'key';
      key.style.background = s.color;
      row.append(key, document.createTextNode(` ${s.name}: ${s.values[i] == null ? 'no data' : yFormat(s.values[i])}`));
      tip.append(row);
    }
    tip.hidden = false;
    const left = (x(i) / W) * wrap.clientWidth;
    tip.style.left = `${Math.min(Math.max(left - 70, 0), wrap.clientWidth - 150)}px`;
  };
  hit.addEventListener('mousemove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = labels.length === 1 ? 0 : Math.round(((px - M.left) / iw) * (labels.length - 1));
    show(Math.max(0, Math.min(labels.length - 1, i)));
  });
  hit.addEventListener('mouseleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });

  // Legend for 2+ series (direct labels too, so identity is never colour alone)
  if (series.length > 1) {
    const legend = document.createElement('div');
    legend.className = 'legend';
    for (const s of series) {
      const item = document.createElement('span');
      const key = document.createElement('span');
      key.className = 'key';
      key.style.background = s.color;
      item.append(key, document.createTextNode(` ${s.name}`));
      legend.append(item);
    }
    root.prepend(legend);
  }

  // Table view
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'link-button';
  toggle.textContent = 'Show as table';
  const table = document.createElement('table');
  table.className = 'data-table';
  table.hidden = true;
  const hr = table.insertRow();
  for (const h of ['', ...series.map((s) => s.name)]) { const th = document.createElement('th'); th.textContent = h; hr.append(th); }
  labels.forEach((l, i) => {
    const r = table.insertRow();
    r.insertCell().textContent = l;
    for (const s of series) r.insertCell().textContent = s.values[i] == null ? '—' : yFormat(s.values[i]);
  });
  toggle.onclick = () => { table.hidden = !table.hidden; toggle.textContent = table.hidden ? 'Show as table' : 'Hide table'; };
  root.append(toggle, table);
}
