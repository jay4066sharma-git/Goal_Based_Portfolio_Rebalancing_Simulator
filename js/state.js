/* State, persistence, formatting helpers */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CATS = {
  retirement: { n: 'Retirement', ic: '🏖️', infl: 6, d: { cost: 300, years: 25, pri: 0 } },
  education: { n: 'Education', ic: '🎓', infl: 10, d: { cost: 30, years: 12, pri: 0 } },
  home: { n: 'Home down payment', ic: '🏠', infl: 7, d: { cost: 25, years: 7, pri: 1 } },
  emergency: { n: 'Emergency fund', ic: '🛟', infl: 6, d: { cost: 4, years: 1, pri: 0 } },
  wedding: { n: 'Wedding', ic: '💍', infl: 8, d: { cost: 15, years: 8, pri: 1 } },
  travel: { n: 'Travel', ic: '✈️', infl: 6, d: { cost: 3, years: 3, pri: 2 } },
  vehicle: { n: 'Vehicle', ic: '🚗', infl: 5, d: { cost: 10, years: 4, pri: 2 } },
  other: { n: 'Other', ic: '🎯', infl: 6, d: { cost: 5, years: 5, pri: 1 } }
};
const PRI = ['Essential', 'Important', 'Aspirational'];
const ALLOC = { glide: 'Auto glide path', '30': 'Debt-heavy (30% equity)', '60': 'Balanced (60% equity)', '80': 'Equity-heavy (80% equity)' };
const PROFILES = { conservative: 'Conservative (max 50% equity)', moderate: 'Moderate (max 70% equity)', aggressive: 'Aggressive (max 90% equity)' };

const DEFAULT_A = { eqMu: 0.11, eqSd: 0.16, dbMu: 0.065, dbSd: 0.015, conf: 0.8, profile: 'moderate', step: 0.05, budget: 120000, seed: 42, crashPct: 30, crashYear: 3 };

let _uid = 0;
const uid = () => 'g' + Date.now().toString(36) + (_uid++).toString(36);
function newGoal(cat, over) {
  const c = CATS[cat], d = c.d;
  return Object.assign({ id: uid(), name: c.n, cat, cost: d.cost, years: d.years, saved: 0, infl: c.infl, pri: d.pri, alloc: 'glide' }, over || {});
}
function samplePlan() {
  return [
    newGoal('emergency', { name: 'Emergency fund', cost: 3, years: 1, saved: 1, pri: 0 }),
    newGoal('education', { name: 'Higher education', cost: 20, years: 12, saved: 2, pri: 0 }),
    newGoal('home', { name: 'Home down payment', cost: 20, years: 7, saved: 3, pri: 1 }),
    newGoal('retirement', { name: 'Retirement corpus', cost: 150, years: 25, saved: 8, pri: 0 }),
    newGoal('travel', { name: 'Europe trip', cost: 2, years: 3, saved: 0, pri: 2 })
  ];
}

const KEY = 'goalpath_state_v1';
function loadSaved() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
const _sv = loadSaved();
const ST = { goals: Array.isArray(_sv.goals) ? _sv.goals : samplePlan(), A: Object.assign({}, DEFAULT_A, _sv.A || {}), sel: _sv.sel || null };
function save() { try { localStorage.setItem(KEY, JSON.stringify({ goals: ST.goals, A: ST.A, sel: ST.sel })); } catch (e) { } }

/* Indian-style money formatting */
function fmtR(v) {
  if (!isFinite(v)) return '—';
  if (v >= 1e7) return '₹' + (v / 1e7).toFixed(2) + ' Cr';
  if (v >= 1e5) return '₹' + (v / 1e5).toFixed(1) + ' L';
  return '₹' + Math.round(v).toLocaleString('en-IN');
}
const fmtSip = v => '₹' + Math.round(v).toLocaleString('en-IN') + '/mo';
const pct = v => Math.round(v * 100) + '%';
