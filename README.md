# GoalPath: Goal-Based Portfolio Simulator

Plan several financial goals on one monthly budget. GoalPath simulates 1,000 market futures, works out the SIP each goal needs, funds goals in priority order and shows how the plan holds up when markets or inflation turn against you.

**Live demo:** https://goalbasedsimulator-repo.vercel.app

![GoalPath plan screen](goal_based_simulator-repo/assets/screenshot.png)

## Features

| Tab | What it does |
|---|---|
| **Goals & Budget** | Add goals (retirement, education, home, emergency fund and more) in today's money. Set priority, horizon, inflation and allocation for each, then choose a monthly budget, annual SIP step-up, target confidence and risk profile. |
| **Plan** | Shows each goal's inflation-adjusted target, the SIP needed for your confidence level, the SIP actually allocated, the probability of success and median and bad-case outcomes. Also gives the chance that all goals are met together, a projected-value fan chart, the equity glide path and a downloadable CSV. |
| **Scenarios** | Re-runs the same plan under lower returns, higher returns, a lost decade, faster inflation and a market crash, and shows which goal suffers most. |
| **Assumptions** | Adjust equity and debt return and volatility, draw a new random sample, and read how the model works. |

## How it works

- **Monte Carlo.** 1,000 market paths, monthly steps, up to 40 years. Equity and debt returns are log-normal. A seeded generator keeps results stable.
- **Glide paths.** Equity starts at the profile maximum (50%, 70% or 90%) and falls to 10% over the last 10 years before a goal. Goals can also use a fixed equity share.
- **Required SIP.** A bisection search finds the smallest monthly SIP that reaches the target confidence, with the SIP rising each year.
- **Priority allocation.** The budget funds Essential goals first, then Important, then Aspirational, shortest horizon first.
- **Joint probability.** All goals share the same market paths, so "chance all goals are met" is measured directly instead of multiplied from separate probabilities.

## Project structure

```
.
├── index.html            # App shell
├── css/styles.css        # Styling
├── js/
│   ├── state.js          # State, persistence, formatting
│   ├── engine.js         # Simulation, SIP solver, allocation (no DOM)
│   ├── charts.js         # SVG charts
│   ├── ui-goals.js       # Goals tab
│   ├── ui-plan.js        # Plan tab
│   ├── ui-scenarios.js   # Scenarios tab
│   └── main.js           # Bootstrap
├── tests/engine.test.js  # Unit tests for the engine
├── assets/screenshot.png
├── .github/workflows/test.yml
├── package.json  LICENSE  .nojekyll  .gitignore
└── README.md
```

## Run locally

No build step and no dependencies. Open `index.html`, or serve the folder:

```bash
python -m http.server 8000
```

## Tests

```bash
npm test
```

The tests check that success probability never falls as the SIP rises, that the solved SIP reaches the target confidence, that results are deterministic for a fixed seed, that Essential goals are funded first and that the budget is never exceeded.

## Deploy

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Limitations

Costs, taxes, fees and income risk are ignored. Returns are assumptions, not forecasts. Equity and debt are treated as uncorrelated, and a log-normal model understates real-world tail risk. Progress is saved in your browser's `localStorage`. Educational use only, not investment advice.

## License

MIT. See [LICENSE](LICENSE).
