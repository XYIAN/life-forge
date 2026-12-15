# Notes for agents and maintainers

## Frozen dependencies (deliberate, do not "fix")

| Package | Pinned at | Why |
|---|---|---|
| `primereact` | `10.9.9` (exact) | v11 is under the PrimeUI licence (no longer MIT) and is an unstyled-primitives rewrite. 10.9.9 is the last MIT release. |
| `primeicons` | `7.0.0` (exact) | v8 is under the PrimeUI licence. |

Dependabot ignores both packages (`.github/dependabot.yml`). Tracking issue with the re-evaluation triggers: https://github.com/XYIAN/life-forge/issues/16

## Held versions (upgrade deliberately)

| Package | Held at | Why |
|---|---|---|
| `tailwindcss`, `@tailwindcss/postcss` | `~4.1` | Move to 4.3 only with a page-by-page visual check. |
| `typescript` | `~6.0` | `eslint-config-next` 16.5 and typescript-eslint do not support TypeScript 7. |

## Runtime

Node 26 is pinned in `.nvmrc`, `netlify.toml` and CI; `engines.node` accepts 24 or newer.
