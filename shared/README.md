# Shared code

Plain JavaScript modules (no dependency) used by both the API and the web application,
so that a business rule is written once.

| File                 | Content                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `password-policy.js` | Password rule RG-15: rules with a French label (forms) and an English message (API errors) |

- The API imports them with a relative path (`../../shared/...`).
- The web application imports them through `web/src/lib/` (`turbopack.root` in `web/next.config.js` allows
  files outside `web/`).
- Linted and formatted with the API (`npm run lint` and `npm run format` in `api/`), tested in `api/tests/`.
