/* Run with: node tests/engine.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const code = ['state.js', 'engine.js'].map(f => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n') +
  '\n;globalThis.__api={ST,DEFAULT_A,newGoal,samplePlan,makeScenario,probGoal,solveSip,buildPlan,runScenario,targetOf,weights,NP};';
const ctx = vm.createContext({ console, Math, Date, Float32Array, Float64Array, Uint8Array, Map, JSON, Array, Object, String, isFinite });
vm.runInContext(code, ctx);
const E = ctx.__api;

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const A = Object.assign({}, E.DEFAULT_A);
const sc = E.makeScenario(A);
const home = E.newGoal('home', { saved: 2 });

// 1. success probability never falls as the SIP rises
let prev = -1, mono = true;
[0, 5000, 10000, 20000, 40000, 80000].forEach(s => { const p = E.probGoal(home, s, sc); if (p < prev) mono = false; prev = p; });
ok(mono, 'probability is non-decreasing in SIP');

// 2. solved SIP reaches the confidence level, and a clearly lower SIP does not
const req = E.solveSip(home, sc, 0.8);
ok(E.probGoal(home, req, sc) >= 0.8, 'solved SIP reaches 80% confidence (' + req + ')');
ok(req === 0 || E.probGoal(home, req * 0.8, sc) < 0.8, '20% less SIP misses the target');

// 3. same seed gives identical results
ok(E.probGoal(home, 15000, sc) === E.probGoal(home, 15000, E.makeScenario(A)), 'deterministic for a fixed seed');

// 4. higher inflation lowers probability
const hi = E.makeScenario(A, { infAdd: 3 });
ok(E.probGoal(home, req, hi) < E.probGoal(home, req, sc), 'higher inflation lowers success probability');

// 5. an already-saved-enough goal needs no SIP
const rich = E.newGoal('travel', { cost: 1, years: 3, saved: 50 });
ok(E.solveSip(rich, sc, 0.8) === 0, 'fully pre-funded goal requires zero SIP');

// 6. priority funding order when the budget is tight
const goals = [E.newGoal('travel', { name: 'Trip', pri: 2 }), E.newGoal('emergency', { name: 'Emergency', pri: 0 }), E.newGoal('home', { name: 'Home', pri: 1 })];
const plan = E.buildPlan(goals, Object.assign({}, A, { budget: 20000 }));
const by = n => plan.rows.find(r => r.g.name === n);
ok(by('Emergency').alloc === Math.min(by('Emergency').req, 20000), 'essential goal gets first claim on the budget');
ok(by('Trip').alloc <= by('Home').alloc || by('Trip').alloc === 0, 'aspirational goal is funded last');
ok(plan.used <= 20000 + 1e-6, 'allocation never exceeds the budget');
ok(plan.all <= Math.min(...plan.rows.map(r => r.prob)) + 1e-9, 'all-goals probability <= weakest goal');

// 7. crash scenario hurts
const crash = E.runScenario(E.buildPlan([E.newGoal('retirement', { cost: 100, years: 10, saved: 5 })], Object.assign({}, A, { budget: 100000 })), { crash: { m: 18, c: 0.4 } });
const base = E.runScenario(E.buildPlan([E.newGoal('retirement', { cost: 100, years: 10, saved: 5 })], Object.assign({}, A, { budget: 100000 })), {});
ok(crash.expected <= base.expected, 'a 40% crash does not improve outcomes');

console.log(fails ? '\n' + fails + ' test(s) failed' : '\nAll tests passed');
process.exit(fails ? 1 : 0);
