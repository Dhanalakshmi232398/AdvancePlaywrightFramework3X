# AI slop review

Treat AI-generated code as an unverified proposal. Review it against this
repository and the installed framework APIs before accepting it.

## Review checklist

- Verify every API, fixture, locator, import, option, and configuration key
  against existing code, package versions, or authoritative project types.
  Remove invented or unsupported APIs.
- Remove comments that merely repeat what the code already says, generic
  summaries, decorative section banners, and generated TODOs that do not
  represent a real follow-up. Keep comments that explain non-obvious
  constraints or decisions.
- Remove ad hoc helpers, wrappers, classes, interfaces, and abstractions that
  duplicate existing framework code or have no clear independent purpose.
- Remove duplicate methods, repeated setup, unnecessary logging, and
  try/catch blocks that only swallow errors or rethrow without useful context.
- Check that assertions verify the actual user or API behavior and would fail
  when that behavior is broken. Avoid superficial assertions that only prove
  the test reached the end.
- Check for brittle waits, forced interactions, hidden test-order dependencies,
  broad retries, and test data that makes the result nondeterministic.
- Confirm generated code uses the correct types and project aliases. Do not
  add dependencies or configuration just because generated code expects them.
- Review the complete diff for unrelated edits, generated artifacts, secrets,
  and accidental file changes. Keep the patch limited to the requested scope.
- Run relevant lint, type-check, and focused tests. Report any validation that
  was not run or that failed; do not describe an unverified change as working.

## Comments and error handling

- Add a comment only when it explains a non-obvious reason, invariant, or
  limitation. Do not add a comment to narrate a straightforward operation.
- Catch errors only when the code can recover, add useful context, or perform
  necessary cleanup. Preserve the original failure and make failures visible.
- Do not log credentials, tokens, private page content, or other sensitive
  values. Sanitize diagnostic data before attaching or sending it elsewhere.
