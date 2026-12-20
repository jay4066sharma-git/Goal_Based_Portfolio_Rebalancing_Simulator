/* Simulation engine: Monte Carlo paths, glide paths, SIP solver, priority allocation.
   No DOM access, so it can be unit-tested in Node. */
const NP = 1000;          // simulated market paths
const TMAX = 480;         // 40 years of months
const PROF = { conservative: [0.5, 0.1], moderate: [0.7, 0.1], aggressive: [0.9, 0.1] }; // [max equity, equity at goal date]

function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const Zc = { seed: null, ZE: null, ZD: null };
const gcache = new Map();
function ensureZ(seed) {
  if (Zc.seed === seed) return;
  const r = mulberry(seed), n = NP * TMAX;
  const ZE = new Float32Array(n), ZD = new Float32Array(n);
  const norm = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  for (let k = 0; k < n; k++) { ZE[k] = norm(); ZD[k] = norm(); }
  Zc.seed = seed; Zc.ZE = ZE; Zc.ZD = ZD; gcache.clear();
}
/* Monthly gross returns for every path and month (cached per assumption set). */
function gross(kind, mu, sd) {
  const key = kind + '|' + mu + '|' + sd;
  if (gcache.has(key)) return gcache.get(key);
  const Z = kind === 'e' ? Zc.ZE : Zc.ZD, n = NP * TMAX, G = new Float32Array(n);
  const m = (Math.log(1 + mu) - sd * sd / 2) / 12, s = sd / Math.sqrt(12);
  for (let k = 0; k < n; k++) G[k] = Math.exp(m + s * Z[k]);
  if (gcache.size > 10) gcache.delete(gcache.keys().next().value);
  gcache.set(key, G);
  return G;
}
function makeScenario(A, o) {
  o = o || {};
  ensureZ(A.seed);
  return {
    GE: gross('e', o.eqMu !== undefined ? o.eqMu : A.eqMu, A.eqSd),
    GD: gross('d', A.dbMu, A.dbSd),
    infAdd: o.infAdd || 0, crash: o.crash || null, profile: A.profile, step: A.step
  };
}
const targetOf = (g, infAdd) => g.cost * 1e5 * Math.pow(1 + (g.infl + (infAdd || 0)) / 100, g.years);

/* Equity weight for each month of a goal: auto glide path or fixed. */
function weights(g, profile) {
  const T = g.years * 12, w = new Float64Array(T);
  const [mx, mn] = PROF[profile] || PROF.moderate;
  for (let t = 0; t < T; t++) {
    if (g.alloc === 'glide') { const yl = (T - t) / 12; w[t] = yl >= 10 ? mx : mn + (mx - mn) * yl / 10; }
    else w[t] = (+g.alloc) / 100;
  }
  return w;
}
/* Run every path for one goal. Returns final values (and yearly values when keep=true). */
function simGoal(g, sip0, sc, keep) {
  const T = g.years * 12, w = weights(g, sc.profile), GE = sc.GE, GD = sc.GD, up = 1 + sc.step, s0 = g.saved * 1e5;
  const fin = new Float64Array(NP), rec = keep ? [] : null;
  if (keep) { for (let y = 0; y <= g.years; y++) rec.push(new Float64Array(NP)); rec[0].fill(s0); }
  const cm = sc.crash ? sc.crash.m : -1, cg = sc.crash ? 1 - sc.crash.c : 0;
  for (let i = 0; i < NP; i++) {
    let v = s0, sip = sip0; const b = i * TMAX;
    for (let t = 0; t < T; t++) {
      if (t > 0 && t % 12 === 0) sip *= up;
      v += sip;
      const ge = t === cm ? cg : GE[b + t];
      v *= w[t] * ge + (1 - w[t]) * GD[b + t];
      if (keep && (t + 1) % 12 === 0) rec[(t + 1) / 12][i] = v;
    }
    fin[i] = v;
  }
  return { fin, rec, target: targetOf(g, sc.infAdd), w };
}
function probGoal(g, sip0, sc) {
  const T = g.years * 12, w = weights(g, sc.profile), GE = sc.GE, GD = sc.GD, up = 1 + sc.step, s0 = g.saved * 1e5, tg = targetOf(g, sc.infAdd);
  let ok = 0;
  for (let i = 0; i < NP; i++) {
    let v = s0, sip = sip0; const b = i * TMAX;
    for (let t = 0; t < T; t++) {
      if (t > 0 && t % 12 === 0) sip *= up;
      v += sip; v *= w[t] * GE[b + t] + (1 - w[t]) * GD[b + t];
    }
    if (v >= tg) ok++;
  }
  return ok / NP;
}
/* Smallest starting monthly SIP (rounded up to ₹100) that reaches the confidence level. */
function solveSip(g, sc, conf) {
  if (probGoal(g, 0, sc) >= conf) return 0;
  let lo = 0, hi = Math.max(1000, targetOf(g, sc.infAdd) / (g.years * 12)), n = 0;
  while (probGoal(g, hi, sc) < conf && n++ < 14) { lo = hi; hi *= 2; }
  for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (probGoal(g, mid, sc) >= conf) hi = mid; else lo = mid; }
  return Math.ceil(hi / 100) * 100;
}
function quant(arr, f) { const a = Float64Array.from(arr).sort(); return a[Math.min(a.length - 1, Math.floor(f * a.length))]; }

/* Fund goals in priority order (Essential first, then shortest horizon) until the budget runs out. */
function allocate(rows, budget) {
  const order = rows.slice().sort((a, b) => a.g.pri - b.g.pri || a.g.years - b.g.years);
  let rem = budget;
  order.forEach(r => { r.alloc = Math.min(r.req, rem); rem -= r.alloc; });
  return Math.max(0, rem);
}
function evalRows(rows, sc, keep) {
  const alive = new Uint8Array(NP).fill(1); let exp = 0;
  rows.forEach(r => {
    const s = simGoal(r.g, r.alloc, sc, keep);
    let ok = 0;
    for (let i = 0; i < NP; i++) { if (s.fin[i] >= s.target) ok++; else alive[i] = 0; }
    r.prob = ok / NP; r.target = s.target; r.w = s.w;
    if (keep) { r.rec = s.rec; r.p10 = quant(s.fin, .1); r.p50 = quant(s.fin, .5); r.p90 = quant(s.fin, .9); }
    exp += r.prob;
  });
  let all = 0; for (let i = 0; i < NP; i++) all += alive[i];
  return { expected: exp, all: rows.length ? all / NP : 0 };
}
function buildPlan(goals, A) {
  const sc = makeScenario(A);
  const rows = goals.map(g => ({ g, req: solveSip(g, sc, A.conf) }));
  const leftover = allocate(rows, A.budget);
  const res = evalRows(rows, sc, true);
  rows.forEach(r => { r.status = r.alloc >= r.req ? 'funded' : r.alloc > 0 ? 'partial' : 'unfunded'; });
  const required = rows.reduce((a, r) => a + r.req, 0), used = rows.reduce((a, r) => a + r.alloc, 0);
  return { rows, sc, leftover, required, used, expected: res.expected, all: res.all, A };
}
/* Re-run the same allocation under a different market/inflation scenario. */
function runScenario(plan, o) {
  const sc = makeScenario(plan.A, o);
  const clones = plan.rows.map(r => ({ g: r.g, alloc: r.alloc, req: r.req }));
  const res = evalRows(clones, sc, false);
  return { rows: clones, expected: res.expected, all: res.all };
}
/* What it would take to fix a goal: extra monthly SIP, or two extra years. */
function levers(row, plan) {
  const g2 = Object.assign({}, row.g, { years: Math.min(40, row.g.years + 2) });
  return { extra: Math.max(0, row.req - row.alloc), extendedSip: solveSip(g2, plan.sc, plan.A.conf) };
}
