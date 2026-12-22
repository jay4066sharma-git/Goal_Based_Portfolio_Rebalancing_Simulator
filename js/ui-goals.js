/* Goals tab: editing goals, budget and risk settings */
const fld = (label, html) => `<label class="fld"><span>${label}</span>${html}</label>`;
const optList = (obj, sel) => Object.keys(obj).map(k => `<option value="${k}" ${String(k) === String(sel) ? 'selected' : ''}>${typeof obj[k] === 'object' ? obj[k].n : obj[k]}</option>`).join('');

function goalRow(g) {
  return `<div class="grow" id="gr-${g.id}">
  <div class="gr-top"><span class="gic" id="gic-${g.id}">${CATS[g.cat].ic}</span>
    <input class="in name" aria-label="Goal name" value="${esc(g.name)}" oninput="gEdit('${g.id}','name',this.value)">
    <button class="x" title="Remove goal" aria-label="Remove goal" onclick="gDel('${g.id}')">✕</button></div>
  <div class="gr-grid">
    ${fld('Type', `<select class="in" onchange="gEdit('${g.id}','cat',this.value)">${optList(CATS, g.cat)}</select>`)}
    ${fld('Cost today (₹ lakh)', `<input class="in" type="number" min="0.1" step="0.5" value="${g.cost}" oninput="gEdit('${g.id}','cost',this.value)">`)}
    ${fld('Years away', `<input class="in" type="number" min="1" max="40" step="1" value="${g.years}" oninput="gEdit('${g.id}','years',this.value)">`)}
    ${fld('Already saved (₹ lakh)', `<input class="in" type="number" min="0" step="0.5" value="${g.saved}" oninput="gEdit('${g.id}','saved',this.value)">`)}
    ${fld('Inflation (% p.a.)', `<input class="in" id="gi-${g.id}" type="number" min="0" max="20" step="0.5" value="${g.infl}" oninput="gEdit('${g.id}','infl',this.value)">`)}
    ${fld('Priority', `<select class="in" onchange="gEdit('${g.id}','pri',this.value)">${PRI.map((p, i) => `<option value="${i}" ${+g.pri === i ? 'selected' : ''}>${p}</option>`).join('')}</select>`)}
    ${fld('Allocation', `<select class="in" onchange="gEdit('${g.id}','alloc',this.value)">${optList(ALLOC, g.alloc)}</select>`)}
  </div></div>`;
}
function renderGoals() {
  $('glist').innerHTML = ST.goals.length ? ST.goals.map(goalRow).join('') : '<div class="empty">No goals yet. Add one above or load the sample plan.</div>';
}
function gEdit(id, f, v) {
  const g = ST.goals.find(x => x.id === id); if (!g) return;
  if (f === 'name') g.name = v.slice(0, 40);
  else if (f === 'cat') { g.cat = v; g.infl = CATS[v].infl; const el = $('gi-' + id), ic = $('gic-' + id); if (el) el.value = g.infl; if (ic) ic.textContent = CATS[v].ic; }
  else if (f === 'alloc') g.alloc = v;
  else if (f === 'pri') g.pri = +v;
  else {
    let n = parseFloat(v); if (!isFinite(n)) return;
    if (f === 'years') n = clamp(Math.round(n), 1, 40);
    if (f === 'cost') n = clamp(n, 0.1, 100000);
    if (f === 'saved') n = clamp(n, 0, 100000);
    if (f === 'infl') n = clamp(n, 0, 20);
    g[f] = n;
  }
  save(); schedule();
}
function gAdd() { const g = newGoal($('gnew').value); ST.goals.push(g); ST.sel = g.id; save(); renderGoals(); schedule(); toast('Goal added'); }
function gDel(id) { ST.goals = ST.goals.filter(g => g.id !== id); if (ST.sel === id) ST.sel = null; save(); renderGoals(); schedule(); }
function gSample() { ST.goals = samplePlan(); ST.sel = null; save(); renderGoals(); schedule(); toast('Sample plan loaded'); }
function gClear() { if (!ST.goals.length || !confirm('Remove all goals?')) return; ST.goals = []; ST.sel = null; save(); renderGoals(); schedule(); }

function setA(k, v) { ST.A[k] = v; save(); syncLabels(); if (k === 'crashPct' || k === 'crashYear') { scenDirty = true; } schedule(); }
function newDraw() { ST.A.seed = Math.floor(Math.random() * 1e6); save(); syncLabels(); schedule(); }
function resetAll() { if (!confirm('Reset goals and settings to the defaults?')) return; try { localStorage.removeItem(KEY); } catch (e) { } location.reload(); }
function syncInputs() {
  const A = ST.A, set = (id, v) => { $(id).value = v; };
  set('sb', A.budget); set('ss', Math.round(A.step * 100)); set('sf', Math.round(A.conf * 100));
  $('sp').innerHTML = optList(PROFILES, A.profile); $('gnew').innerHTML = optList(CATS, 'retirement');
  set('am', A.eqMu * 100); set('as', A.eqSd * 100); set('dm', A.dbMu * 100); set('ds', A.dbSd * 100);
  set('cp', A.crashPct); set('cy', A.crashYear);
  syncLabels();
}
function syncLabels() {
  const A = ST.A, t = (id, s) => { $(id).textContent = s; };
  t('vsb', fmtSip(A.budget)); t('vss', Math.round(A.step * 100) + '%'); t('vsf', Math.round(A.conf * 100) + '%');
  t('vam', (A.eqMu * 100).toFixed(1) + '%'); t('vas', Math.round(A.eqSd * 100) + '%'); t('vdm', (A.dbMu * 100).toFixed(1) + '%'); t('vds', (A.dbSd * 100).toFixed(1) + '%');
  t('vcp', '−' + A.crashPct + '%'); t('vcy', 'Year ' + A.crashYear); t('seedn', 'Draw #' + A.seed);
}
function renderStrip() {
  const P = PLAN;
  if (!P) { $('gstrip').innerHTML = ''; return; }
  const gap = P.required - ST.A.budget;
  $('gstrip').innerHTML = `
    <div class="stat"><div class="slbl">SIP needed for ${pct(ST.A.conf)} confidence</div><div class="sval">${fmtSip(P.required)}</div><div class="ssub">All goals together</div></div>
    <div class="stat"><div class="slbl">Your monthly budget</div><div class="sval">${fmtSip(ST.A.budget)}</div><div class="ssub">${fmtSip(P.used)} allocated</div></div>
    <div class="stat"><div class="slbl">${gap > 0 ? 'Monthly shortfall' : 'Monthly surplus'}</div><div class="sval" style="color:${gap > 0 ? 'var(--re)' : 'var(--gr)'}">${fmtSip(Math.abs(gap))}</div><div class="ssub">${gap > 0 ? 'Lower-priority goals take the hit' : 'Budget covers every goal'}</div></div>
    <div class="stat"><div class="slbl">Goals expected to be met</div><div class="sval">${P.expected.toFixed(1)} of ${P.rows.length}</div><div class="ssub">Sum of success probabilities</div></div>`;
}
