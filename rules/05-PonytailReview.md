# Ponytail review

The Ponytail review asks for the smallest clear change that correctly solves
the requested problem without weakening behavior, security, readability, or
test coverage.

For detailed guidance on unnecessary complexity, see
[Over-engineering review](./04-over-engineering.md).

## Review questions

1. Does every changed line directly support the requested behavior or a
   necessary validation?
2. Can an existing page object, fixture, API client, or utility do this
   already?
3. Is a new helper or abstraction genuinely reusable or cohesive, or is it
   only moving a few lines elsewhere?
4. Can duplicated code be removed without hiding important test intent?
5. Are dependencies, configuration options, error handling, comments, and logs
   all necessary?
6. Would removing any proposed code preserve the required behavior and
   meaningful test coverage?
7. Is the resulting diff focused, understandable, and consistent with
   neighboring files?

## Baseline

- Prefer a small, direct implementation over speculative extensibility.
- Apply KISS, DRY, and YAGNI thoughtfully. Do not introduce inheritance,
  factories, generic frameworks, or a new dependency without a demonstrated
  need.
- Reuse existing functionality rather than creating duplicate methods or
  parallel ways to perform the same action.
- Keep tests explicit enough to show the scenario and assert its outcome.
  Shortening a test is not an improvement if it removes meaningful coverage.
- Preserve type safety, useful failure information, accessibility, and
  security. Minimal code must still be correct and maintainable.
- Avoid unrelated cleanup and formatting changes. If a necessary change has
  broader impact, explain why.

## Approval gate

Approve only when the change solves the stated need, follows the framework,
has proportionate tests, and contains no unnecessary complexity or unrelated
scope.
