/* Plan tab */
let PLAN = null;
const STATUS = { funded: ['bg', 'Funded'], partial: ['ba', 'Partly funded'], unfunded: ['br', 'Unfunded'] };
const probCol = p => p >= ST.A.conf ? '#15803D' : p >= ST.A.conf - 0.25 ? '#B45309' : '#B91C1C';

function selRow() { return PLAN && (PLAN.rows.find(r => r.g.id === ST.sel) || PLAN.rows[0]); }
function selGoal(id) { ST.sel = id; save(); renderPlan(); }
function renderPlan() {
  const P = PLAN;
  if (!P || !P.rows.length) {
    $('pstrip').innerHTML = ''; $('pins').style.display = 'none'; $('pcards').innerHTML = '<div class="empty" style="grid-column:1/-1">Add a goal in the first tab to see your plan.</div>';
    $('pdetail').style.display = 'none'; $('ptable').innerHTML = ''; return;
  }
  $('pins').style.display = ''; $('pdetail').style.display = '';
  $('pstrip').innerHTML = `
    <div class="stat"><div class="slbl">Chance all goals are met</div><div class="sval">${pct(P.all)}</div><div class="ssub">Same market, every goal</div></div>
    <div class="stat"><div class="slbl">Goals expected to be met</div><div class="sval">${P.expected.toFixed(1)} of ${P.rows.length}</div><div class="ssub">Sum of probabilities</div></div>
    <div class="stat"><div class="slbl">Monthly SIP allocated</div><div class="sval">${fmtSip(P.used)}</div><div class="ssub">of ${fmtSip(ST.A.budget)} budget</div></div>
    <div class="stat"><div class="slbl">Needed for full funding</div><div class="sval">${fmtSip(P.required)}</div><div class="ssub">At ${pct(ST.A.conf)} confidence</div></div>`;
  $('pins').innerHTML = planInsights(P);
  const sel = selRow();
  $('pcards').innerHTML = P.rows.map(r => {
    const g = r.g, st = STATUS[r.status], c = CATS[g.cat];
    return `<div class="gcard ${r === sel ? 'sel' : ''}" onclick="selGoal('${g.id}')" tabindex="0" onkeydown="if(event.key==='Enter')selGoal('${g.id}')">
      <div class="top"><span style="font-size:18px">${c.ic}</span><b>${esc(g.name)}</b><span class="badge bn">${PRI[g.pri]}</span><span class="badge ${st[0]}" style="margin-left:auto">${st[1]}</span></div>
      <div class="note">${fmtR(g.cost * 1e5)} today → <b>${fmtR(r.target)}</b> in ${g.years} yr (${g.infl}% inflation)</div>
      <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:12px"><span>Chance of reaching target</span><b style="color:${probCol(r.prob)}">${pct(r.prob)}</b></div>
      <div class="gwrap"><div class="gfill" style="width:${r.prob * 100}%;background:${probCol(r.prob)}"></div></div>
      <div class="kv"><div><div class="l">SIP needed</div><div class="v">${fmtSip(r.req)}</div></div><div><div class="l">SIP allocated</div><div class="v">${fmtSip(r.alloc)}</div></div>
      <div><div class="l">Median outcome</div><div class="v">${fmtR(r.p50)}</div></div><div><div class="l">Bad case (10th pct)</div><div class="v">${fmtR(r.p10)}</div></div></div>
    </div>`;
  }).join('');
  const lv = (sel.status !== 'funded') ? levers(sel, P) : null;
  $('pdetail').innerHTML = `<div class="ctitle">📈 ${esc(sel.g.name)}: projected value and equity share</div>
    <div class="g2"><div>${fanSVG(sel)}<div class="note" style="margin-top:4px"><span class="dot" style="background:#0F766E"></span>Median &nbsp;<span class="dot" style="background:#0F766E;opacity:.3"></span>10th–90th percentile &nbsp;<span class="dot" style="background:#B45309"></span>Inflation-adjusted target</div></div>
    <div><div class="note" style="margin-bottom:4px"><b>Equity share over time</b> (${sel.g.alloc === 'glide' ? 'auto glide path' : 'fixed ' + sel.g.alloc + '%'})</div>${glideSVG(sel)}</div></div>
    ${lv ? `<div class="ins"><strong>To close the gap on ${esc(sel.g.name)}:</strong> add about <b>${fmtSip(lv.extra)}</b> a month, or move the goal two years later and it needs <b>${fmtSip(lv.extendedSip)}</b> a month instead of ${fmtSip(sel.req)}.</div>` : '<div class="ins"><strong>On track.</strong> This goal reaches its target in at least ' + pct(ST.A.conf) + ' of simulated markets.</div>'}`;
  $('ptable').innerHTML = `<table class="t"><tr><th>Goal</th><th>Priority</th><th>Years</th><th>Future cost</th><th>SIP needed</th><th>SIP allocated</th><th>Chance</th><th>Status</th></tr>${P.rows.map(r => `<tr><td><b>${esc(r.g.name)}</b></td><td>${PRI[r.g.pri]}</td><td>${r.g.years}</td><td>${fmtR(r.target)}</td><td>${fmtSip(r.req)}</td><td>${fmtSip(r.alloc)}</td><td><div class="sbar"><i style="width:${r.prob * 100}%;background:${probCol(r.prob)}"></i></div> <b>${pct(r.prob)}</b></td><td><span class="badge ${STATUS[r.status][0]}">${STATUS[r.status][1]}</span></td></tr>`).join('')}</table>`;
}
function planInsights(P) {
  const short = P.rows.filter(r => r.status !== 'funded'), A = ST.A;
  if (!short.length) return `<strong>Your budget covers every goal</strong> at ${pct(A.conf)} confidence${P.leftover > 0 ? `, with ${fmtSip(P.leftover)} to spare. You could raise a goal's confidence or add a new goal.` : '.'}`;
  const gap = P.required - A.budget;
  const names = short.map(r => `<li><b>${esc(r.g.name)}</b>: ${pct(r.prob)} chance (${STATUS[r.status][1].toLowerCase()}, ${PRI[r.g.pri].toLowerCase()})</li>`).join('');
  return `<strong>Budget gap: ${fmtSip(gap)}.</strong> Essential goals are funded first, so these are the ones at risk:<ul>${names}</ul>You can raise the monthly budget, increase the annual step-up, lower the target confidence, or push these goals further out.`;
}
function exportCsv() {
  if (!PLAN) return;
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = [['Goal', 'Type', 'Priority', 'Years', 'Cost today (INR)', 'Future cost (INR)', 'SIP needed (INR/mo)', 'SIP allocated (INR/mo)', 'Success probability', 'Median outcome', '10th percentile', '90th percentile']];
  PLAN.rows.forEach(r => rows.push([q(r.g.name), CATS[r.g.cat].n, PRI[r.g.pri], r.g.years, Math.round(r.g.cost * 1e5), Math.round(r.target), r.req, Math.round(r.alloc), (r.prob * 100).toFixed(1) + '%', Math.round(r.p50), Math.round(r.p10), Math.round(r.p90)]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'goalpath-plan.csv'; a.click();
}
