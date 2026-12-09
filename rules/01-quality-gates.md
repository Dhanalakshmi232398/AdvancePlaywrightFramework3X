# Mandatory quality gates

Use this checklist for every code change. A change is ready only when it meets
the relevant gates below; a smaller diff or a passing lint command does not
replace correctness, security, or meaningful test coverage.

## 1. Requirement and scope

- Confirm the requested behavior and the files directly involved.
- Inspect nearby implementations and reuse the framework's established
  patterns before adding a new helper, layer, dependency, or design pattern.
- Keep the diff focused. Do not include unrelated cleanup, generated reports,
  or changes the request does not need.

## 2. Framework consistency

- Follow the existing Page Object Model, fixtures, API helpers, utilities,
  aliases, folder structure, and naming conventions.
- Keep locators and UI actions in page objects; keep flow orchestration and
  behavior assertions in specs.
- Use environment configuration for URLs and credentials. Do not duplicate
  environment selection or framework setup.
- See [Framework patterns](./02-framework-patterns.md).

## 3. Correctness and tests

- Verify that assertions check observable application or API behavior and
  would fail if the required behavior were broken.
- Keep tests isolated, deterministic, and representative of the intended
  scenario. Avoid fixed sleeps, forced actions, and hidden test-order
  dependencies.
- Add or update focused tests for behavior changed by the implementation.
  Preserve existing behavior and meaningful coverage.
- Run the smallest relevant test, then broaden validation when risk or
  integration warrants it.

## 4. Type safety and maintainability

- Preserve strict TypeScript checks; avoid `any`, unsafe casts, silent
  fallbacks, and unnecessary abstractions.
- Surface failures clearly. Catch errors only when recovery, cleanup, or
  additional context is needed.
- Review comments, helpers, classes, dependencies, and configuration for
  necessity. See [AI slop review](./03-ai-slop.md),
  [Over-engineering review](./04-over-engineering.md), and
  [Ponytail review](./05-PonytailReview.md).

## 5. Security and privacy

- Do not commit credentials, tokens, API keys, or private data.
- Keep secrets out of logs, reports, screenshots, traces, and AI-service
  requests. Redact diagnostic data before attaching or sharing it.
- Do not weaken authorization, TLS, or other security controls to make tests
  pass.
- See [Code security](./06-code-security.md).

## 6. Required validation

For TypeScript code changes, run:

```powershell
npm run lint
npm run typecheck
```

Run the relevant Playwright spec when behavior changes, for example:

```powershell
npx playwright test src/tests/e2e/example.spec.ts
```

The configured pre-push hook runs `npm run lint`. Do not bypass a failing
check; fix issues caused by the change and clearly report unrelated existing
failures.

## Review outcome

Approve only when the change satisfies the applicable gates, its diff is
focused, and validation results are reported accurately. Record any unmet
gate or remaining risk rather than implying it passed.
