/* SVG charts (no libraries) */
const tickFmt = v => v >= 1e7 ? (v / 1e7).toFixed(1) + ' Cr' : v >= 1e5 ? Math.round(v / 1e5) + ' L' : Math.round(v / 1e3) + 'k';

function yearBands(row) {
  if (row._bands) return row._bands;
  const b = { p10: [], p50: [], p90: [] };
  row.rec.forEach(col => { b.p10.push(quant(col, .1)); b.p50.push(quant(col, .5)); b.p90.push(quant(col, .9)); });
  return (row._bands = b);
}
function fanSVG(row) {
  const b = yearBands(row), Y = row.g.years, tg = row.target;
  const W = 640, H = 280, m = { l: 54, r: 12, t: 12, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const ymax = Math.max(b.p90[Y], tg) * 1.08;
  const X = y => m.l + iw * y / Y, V = v => m.t + ih * (1 - v / ymax);
  let d = '';
  for (let y = 0; y <= Y; y++) d += (y ? 'L' : 'M') + X(y).toFixed(1) + ' ' + V(b.p90[y]).toFixed(1);
  for (let y = Y; y >= 0; y--) d += 'L' + X(y).toFixed(1) + ' ' + V(b.p10[y]).toFixed(1);
  let med = '';
  for (let y = 0; y <= Y; y++) med += (y ? 'L' : 'M') + X(y).toFixed(1) + ' ' + V(b.p50[y]).toFixed(1);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = ymax * i / 4, yy = V(v); g += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="#EDF0F3"/><text x="${m.l - 6}" y="${yy + 4}" text-anchor="end" font-size="10" fill="#5A6872">${tickFmt(v)}</text>`; }
  const step = Math.max(1, Math.ceil(Y / 8));
  for (let y = 0; y <= Y; y += step) g += `<text x="${X(y)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#5A6872">${y}</text>`;
  g += `<text x="${W / 2}" y="${H - 1}" text-anchor="middle" font-size="9" fill="#8895a0">years from today</text>`;
  const ty = V(tg);
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${ty}" y2="${ty}" stroke="#B45309" stroke-dasharray="5 4"/><text x="${m.l + 6}" y="${ty - 5}" font-size="10" fill="#B45309">target ${fmtR(tg)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Projected value of the goal portfolio"><path d="${d}Z" fill="#0F766E" opacity=".14"/><path d="${med}" fill="none" stroke="#0F766E" stroke-width="2.4"/>${g}</svg>`;
}
function glideSVG(row) {
  const w = row.w, Y = row.g.years, W = 640, H = 280, m = { l: 54, r: 12, t: 12, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const X = y => m.l + iw * y / Y, V = e => m.t + ih * (1 - e);
  let top = '', bot = '';
  for (let y = 0; y <= Y; y++) { const e = w[Math.min(w.length - 1, y * 12)]; top += (y ? 'L' : 'M') + X(y).toFixed(1) + ' ' + V(e).toFixed(1); }
  let area = top + `L${X(Y)} ${V(0)}L${X(0)} ${V(0)}Z`;
  let g = '';
  [0, .25, .5, .75, 1].forEach(e => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${V(e)}" y2="${V(e)}" stroke="#EDF0F3"/><text x="${m.l - 5}" y="${V(e) + 4}" text-anchor="end" font-size="10" fill="#5A6872">${Math.round(e * 100)}%</text>`; });
  const step = Math.max(1, Math.ceil(Y / 6));
  for (let y = 0; y <= Y; y += step) g += `<text x="${X(y)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#5A6872">${y}</text>`;
  g += `<text x="${W / 2}" y="${H - 1}" text-anchor="middle" font-size="9" fill="#8895a0">years from today</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Equity share over time"><path d="${area}" fill="#1D4ED8" opacity=".15"/><path d="${top}" fill="none" stroke="#1D4ED8" stroke-width="2.2"/>${g}</svg>`;
}
