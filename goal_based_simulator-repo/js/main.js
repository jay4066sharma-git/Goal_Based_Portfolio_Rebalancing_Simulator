/* Bootstrap, tab navigation and recompute scheduling */
const AUTHOR = 'Jay Sharma'; // set to '' to hide the byline in the footer
let activeTab = 'goals', tmr = null;
const TABS = ['goals', 'plan', 'scen', 'assump'];
function gt(t) {
  activeTab = t;
  document.querySelectorAll('.nb').forEach((b, i) => b.classList.toggle('on', TABS[i] === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('on'));
  $('p-' + t).classList.add('on');
  if (t === 'scen') renderScen();
  window.scrollTo({ top: 0 });
}
let toastT;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
function schedule() { $('hchip').textContent = 'Simulating…'; clearTimeout(tmr); tmr = setTimeout(recompute, 140); }
function recompute() {
  if (ST.goals.length) { PLAN = buildPlan(ST.goals, ST.A); if (!PLAN.rows.find(r => r.g.id === ST.sel)) ST.sel = PLAN.rows.reduce((a, r) => r.g.years > a.g.years ? r : a).g.id; }
  else PLAN = null;
  scenDirty = true;
  renderStrip(); renderPlan();
  if (activeTab === 'scen') renderScen();
  $('hchip').textContent = PLAN ? `${PLAN.expected.toFixed(1)} of ${PLAN.rows.length} goals expected · ${pct(PLAN.all)} all met` : 'No goals yet';
}
if (typeof AUTHOR !== 'undefined' && AUTHOR) $('byline').textContent = ' Built by ' + AUTHOR + '.';
syncInputs(); renderGoals(); recompute();
