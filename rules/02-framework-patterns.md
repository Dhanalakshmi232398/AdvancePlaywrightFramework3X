# Framework patterns

## Required review gates

- Read the nearest relevant test, page object, fixture, or utility before
  changing that area. Follow established project patterns unless there is a
  concrete reason to improve them.
- Keep changes in the existing layers:
  - `src/tests/` for Playwright specs.
  - `src/pages/` for UI page objects.
  - `src/fixtures/` for reusable Playwright setup and application states.
  - `src/api/` for API clients and domain API types.
  - `src/utils/` for cross-cutting helpers used by multiple areas.
  - `src/config/` and `src/testdata/` for configuration and test data.
- Reuse existing page objects, fixtures, API helpers, environment readers,
  loggers, and reporter utilities. Do not duplicate their responsibilities in
  a spec.
- Use the path aliases defined in `tsconfig.json` where they match nearby code
  (for example `@fixtures/*`, `@pages/*`, and `@utils/*`).
- Preserve the existing naming and folder conventions. Playwright test files
  must remain discoverable as `*.spec.ts` under the configured test directory.

## Playwright tests and page objects

- Prefer the project's custom `test` and `expect` from
  `@fixtures/test-base` when a test uses the framework's page-object or state
  fixtures. Use Playwright's built-in fixtures directly where no custom
  fixture is needed, following nearby API-test patterns.
- Keep locators and UI actions in the relevant page object. Expose descriptive
  methods such as `open`, `checkout`, and `assertLoaded`; keep business-flow
  orchestration and outcome assertions in the spec.
- Extend `BasePage` and use existing shared helpers when they fit. Add a new
  base class, fixture, or helper only when it has a clear responsibility and
  meaningful reuse.
- Prefer accessible locators such as roles and labels. For TTACart, preserve
  the application's `data-test` selectors and the project's existing handling
  of that attribute; do not assume `data-testid`.
- Await asynchronous Playwright actions. Prefer auto-waiting locators and
  web-first assertions over fixed sleeps, forced actions, or manual polling.
- Assert observable user or API behavior: resulting state, URL, visible
  content, response status, or response data. Do not assert only that an action
  was called.
- Keep tests isolated and repeatable. Use existing setup fixtures instead of
  relying on state left by another test.
- Use `test.step` or the project's visual-step/report utilities when they add
  useful reporting context; do not wrap every line in a step.

## TypeScript, configuration, and validation

- Respect the strict TypeScript configuration. Prefer explicit domain types at
  API, fixture, and test-data boundaries; avoid `any`, unsafe casts, and
  duplicated type definitions.
- Reuse `playwright.config.ts`, `src/config/env.ts`, and existing credential
  configuration for environment and URL selection. Do not scatter environment
  selection logic or hard-coded environment URLs through tests.
- Keep error handling explicit. Propagate failures or add useful context;
  never turn a failed action into a success-shaped fallback.
- Run the smallest relevant checks, then broader checks when appropriate:
  `npm run lint`, `npm run typecheck`, and a targeted
  `npx playwright test <spec-path>`.
