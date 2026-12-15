# Life Forge

[![CI](https://github.com/XYIAN/life-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/XYIAN/life-forge/actions/workflows/ci.yml)

A personal daily dashboard: water, mood, goals, focus timer, workouts, nutrition, sleep and more, in a themeable glass-style UI. Everything is stored in your browser's `localStorage`. There is no account, no backend and no tracking.

**Live demo: [life-forge.netlify.app](https://life-forge.netlify.app)**

| Home | Dashboard | Nutrition |
|---|---|---|
| ![Home page](docs/screenshots/home.png) | ![Dashboard overview](docs/screenshots/dashboard.png) | ![Nutrition page](docs/screenshots/nutrition.png) |

## What it does

- **Dashboard panels**: water tracker, mood tracker, daily goals, Pomodoro focus timer, quote orb (161 quotes), daily reflections, mini workouts and a few playful ones (tarot pull, mystery box).
- **Section pages**: goals, workouts, nutrition, sleep, meditation, social, analytics and settings, each on its own route under `/dashboard`.
- **Water sessions**: drinks logged less than two hours apart are grouped into one session.
- **Themes**: 12 PrimeReact themes with light and dark modes.
- **Your data stays local**: nothing leaves the browser; settings can be exported as JSON.

The full feature tour is in [docs/FEATURES.md](docs/FEATURES.md).

## Tech stack

| | |
|---|---|
| Framework | Next.js 16.5 (App Router, all routes statically prerendered), React 19.3 |
| Language | TypeScript 6.0, strict |
| UI | PrimeReact 10.9, PrimeFlex 4, PrimeIcons 7, Tailwind CSS 4.1 |
| Charts and animation | Chart.js 4 (through `primereact/chart`), anime.js 4 |
| Tests | Vitest 5 + React Testing Library, Playwright |
| Tooling | ESLint 10 (flat config), GitHub Actions, Dependabot |
| Hosting | Netlify (Next.js runtime), Node 26 |

## Run locally

Requires Node 26 (`.nvmrc`; 24 or newer works).

```bash
nvm use
npm ci
npm run dev
```

Open http://localhost:3000. No environment variables are needed.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest) |
| `npm run test:watch` | Unit tests in watch mode |
| `npm run test:e2e` | Playwright smoke tests against the production build (run `npm run build` first; first time: `npx playwright install chromium`) |

## Project layout

```
src/app            routes (home, about, dashboard and its sections)
src/components     dashboard panels, home sections, layout, common
src/hooks          analytics and animation hooks
src/lib/providers  theme, dashboard layout and data (localStorage) providers
e2e                Playwright smoke tests
docs               feature guide, developer guide, screenshots
```

## Known issues

- The entrance animations on six dashboard pages do not play: the animation hook targets the anime.js v3 API ([#17](https://github.com/XYIAN/life-forge/issues/17)).
- The React Compiler lint rules are reported as warnings until the effects are refactored ([#13](https://github.com/XYIAN/life-forge/issues/13)).

## More

- [Feature guide](docs/FEATURES.md)
- [Developer guide](docs/DEV.md)
- [Deployment](DEPLOYMENT.md)
- [Changelog](CHANGELOG.md)
- Dependency freezes and holds: [AGENTS.md](AGENTS.md)

## Author

Kyle Dilbeck · [github.com/XYIAN](https://github.com/XYIAN) · [linkedin.com/in/kxdilbeck](https://linkedin.com/in/kxdilbeck) · [kyledilbeck.com](https://kyledilbeck.com)

## License

[MIT](LICENSE)
