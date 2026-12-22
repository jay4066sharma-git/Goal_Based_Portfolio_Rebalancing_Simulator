/* Scenarios tab */
let scenDirty = true, SCEN = null;
function scenList() {
  const A = ST.A;
  return [
    { n: 'Base case', d: 'Your assumptions', o: {} },
    { n: 'Lower returns', d: 'Equity return 3 points lower', o: { eqMu: A.eqMu - 0.03 } },
    { n: 'Higher returns', d: 'Equity return 2 points higher', o: { eqMu: A.eqMu + 0.02 } },
    { n: 'Lost decade', d: 'Equities return only 4% a year', o: { eqMu: 0.04 } },
    { n: 'Higher inflation', d: 'Every goal inflates 2 points faster', o: { infAdd: 2 } },
    { n: 'Market crash', d: `−${A.crashPct}% equity shock in year ${A.crashYear}`, o: { crash: { m: (A.crashYear - 1) * 12 + 6, c: A.crashPct / 100 } } }
  ];
}
function renderScen() {
  if (!PLAN || !PLAN.rows.length) { $('stable').innerHTML = '<div class="empty">Add a goal to run scenarios.</div>'; $('sins').innerHTML = ''; return; }
  if (scenDirty || !SCEN) { SCEN = scenList().map(s => Object.assign({ res: runScenario(PLAN, s.o) }, s)); scenDirty = false; }
  const base = SCEN[0].res;
  $('stable').innerHTML = `<table class="t"><tr><th>Scenario</th><th>Chance all goals met</th><th>Goals met (expected)</th>${PLAN.rows.map(r => `<th>${esc(r.g.name)}</th>`).join('')}</tr>${SCEN.map(s => `<tr><td><b>${s.n}</b><div class="note">${s.d}</div></td>
    <td><div class="sbar"><i style="width:${s.res.all * 100}%;background:${probCol(s.res.all)}"></i></div> <b>${pct(s.res.all)}</b></td>
    <td><b>${s.res.expected.toFixed(1)}</b> of ${PLAN.rows.length}</td>${s.res.rows.map(r => `<td><span class="badge ${r.prob >= ST.A.conf ? 'bg' : r.prob >= ST.A.conf - 0.25 ? 'ba' : 'br'}">${pct(r.prob)}</span></td>`).join('')}</tr>`).join('')}</table>`;
  const worst = SCEN.slice(1).reduce((a, b) => b.res.all < a.res.all ? b : a);
  const hit = worst.res.rows.map((r, i) => ({ r, b: SCEN[0].res.rows[i] })).sort((a, b) => (b.b.prob - b.r.prob) - (a.b.prob - a.r.prob))[0];
  $('sins').innerHTML = `<div class="ins" style="margin:0"><strong>Biggest threat: ${worst.n.toLowerCase()}.</strong> The chance of meeting every goal moves from ${pct(base.all)} to ${pct(worst.res.all)}. The goal that suffers most is <b>${esc(hit.r.g.name)}</b> (${pct(hit.b.prob)} → ${pct(hit.r.prob)}).<br><br>Use this to decide where to keep a buffer. Short-horizon goals barely care about equity returns, while long ones react strongly.</div>`;
}
