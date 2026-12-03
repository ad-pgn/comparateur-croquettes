# Contributing guidelines

## Languages

- Code, commit messages, branch names, pull requests and technical documentation: **English**.
- Issues and functional documentation (`docs/expression-des-besoins.md`, `docs/journal-de-projet.md`): **French**.
- Labels and milestones: **English**.

## Branching model (GitHub Flow)

- `main` is always stable and never receives direct commits.
- Each issue is developed on a short-lived branch created from an up-to-date `main`.
- Branch naming: `<type>/<issue-number>-<short-description>`, e.g. `feature/12-product-search`.
- Allowed types: `feature`, `fix`, `docs`, `refactor`, `test`, `chore`.

## Commit messages (Conventional Commits)

Format: `<type>(<optional scope>): <description>`

| Type | Usage |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `style` | Formatting, no code change |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `test` | Adding or updating tests |
| `chore` | Maintenance, configuration, dependencies |
| `build` / `ci` | Build system or continuous integration |
| `perf` | Performance improvement |

Rules: imperative mood, lowercase, no trailing period, 72 characters maximum.

Examples:
- `feat(api): add product search endpoint`
- `fix(front): keep selected filters after page reload`
- `test(db): cover price-per-kg calculation`

## Code style

`api/` and `web/` share the same tools and rules.

- **Prettier** formats the code. The configuration is shared at the root (`.prettierrc.json`, `.prettierignore`):
  single quotes, semicolons, trailing commas, 120 characters per line, LF line endings.
- **ESLint** (flat config, `eslint.config.js` in each folder) detects errors and enforces the conventions:
  - `api/`: recommended JavaScript rules and Node.js rules (`eslint-plugin-n`);
  - `web/`: Next.js rules (React, hooks, accessibility with `jsx-a11y`, Core Web Vitals);
  - both: `eslint-config-prettier` turns off the rules that would conflict with Prettier.
- **JSDoc**: every exported function, class and method has a JSDoc comment, **in English** (enforced by
  `eslint-plugin-jsdoc`; the language is checked in review). Parameter names must match the code.
- Warnings are treated as errors (`--max-warnings 0`).
- `shared/` is linted, formatted and tested with the API (`npm run lint`, `npm run format` and `npm test` in `api/`).

Commands, from `api/` or `web/`:

| Command | Effect |
|---|---|
| `npm run lint` | Reports errors and warnings (must report none) |
| `npm run lint:fix` | Fixes what ESLint can fix automatically |
| `npm run format` | Formats every file with Prettier |
| `npm run format:check` | Lists the files that are not formatted (used by the continuous integration) |

In VS Code, install the recommended extensions (`.vscode/extensions.json`) and enable *Format On Save* with Prettier
as the default formatter.


## Pull requests

- One pull request per issue; the title follows the Conventional Commits format.
- Link the issue in the description with `Closes #<issue-number>`.
- Fill in the pull request template and review your own diff before merging.
- All checks must pass: the CI workflow (`.github/workflows/ci.yml`) runs three required jobs on every pull request:
  - **API**: lint, formatting, unit tests;
  - **Databases**: MySQL schema and privilege checks, MongoDB checks, API integration tests (Docker Compose);
  - **Web**: lint, formatting, unit tests, production build.
- Merge with **Squash and merge**; the branch is deleted automatically.

## Definition of done

An issue is done when:
- its acceptance criteria are met;
- tests are written and passing;
- the linter reports no errors and the code is formatted (`npm run lint`, `npm run format:check`);
- documentation is up to date;
- the project journal is updated for significant changes.