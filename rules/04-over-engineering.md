# Over-engineering review

Build only what the current requirement needs. Prefer the simplest design that
is correct, testable, secure, and consistent with this framework.

## Avoid

- Adding speculative features, configuration switches, extension points, or
  future-proofing that no current use case requires.
- Creating a generic framework, wrapper, factory, inheritance hierarchy, or
  service for a single straightforward operation.
- Introducing new interfaces or classes that only mirror an existing type or
  pass data through without adding a clear responsibility.
- Adding a dependency when the existing TypeScript, Playwright, or project
  utilities already provide the needed capability.
- Duplicating existing page-object actions, fixtures, API helpers, or
  environment configuration under a new name.
- Splitting simple, cohesive logic across extra files or layers without
  improving reuse, clarity, or testing.
- Adding broad retries, fallback behavior, defensive checks, logs, comments,
  or error handling that do not address a real failure mode.

## Prefer

- Reusing the existing POM, fixtures, API helpers, and utilities.
- Keeping one-off behavior close to its caller when that is clearer than
  creating a shared abstraction.
- Extracting shared behavior when it has a stable purpose, meaningful reuse,
  and a clear owner in the existing framework structure.
- Making configuration explicit only when users or environments genuinely
  need to vary it.
- The smallest focused diff that preserves behavior and adds the necessary
  assertions and tests.

## Review gate

Before approving added complexity, identify the concrete requirement it
serves, why existing framework code is insufficient, and how the design will
be validated. Simplicity must not remove necessary coverage, type safety,
security controls, or useful failure information.
