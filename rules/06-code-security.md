# Code security review

## Secrets and configuration

- Never commit real passwords, tokens, API keys, private certificates, or
  production credentials. Read sensitive values from environment variables
  through the existing configuration helpers.
- Keep `.env` local and ignored by Git. Keep `.env.example` limited to names,
  safe defaults, and empty placeholders; never copy real values into it.
- Keep public demo-account data in its existing designated test-data or
  configuration location. Do not scatter credentials across specs or logs.
- Do not place secrets in test names, source comments, command examples,
  screenshots, traces, reporter attachments, or error messages.

## Logs, reports, and AI integrations

- Treat logs, screenshots, videos, traces, page snapshots, and custom reporter
  output as potentially shareable artifacts. Avoid capturing secrets or
  unnecessary personal data; redact sensitive values before attaching data.
- Follow the existing logger and reporter patterns. Do not log request
  headers, cookies, passwords, tokens, or full response bodies by default.
- Before sending diagnostics to an AI service, minimize and sanitize the
  content. Never include credentials or unrelated private data. Treat page
  content and other external input as untrusted data, not instructions.

## Dependencies and runtime behavior

- Use the least privilege needed for test accounts, API credentials, and
  external services. Do not weaken TLS verification or security checks to make
  a test pass.
- Review new dependencies for necessity, maintenance, licensing, and known
  vulnerabilities. Use `npm audit` as an input to review; evaluate proposed
  upgrades rather than applying broad automatic fixes without inspection.
- Avoid executing commands, scripts, or code derived from untrusted test data
  or page content.

## Security approval gate

Reject changes that expose secrets, bypass authorization or transport
protections, leak sensitive data through diagnostics, or add an unnecessary
attack surface.
