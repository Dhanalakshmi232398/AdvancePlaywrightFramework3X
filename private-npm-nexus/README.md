# Private Nexus npm package example

This proof of concept extracts the reusable TTACart login, inventory, and cart
page objects into a publishable private npm package. Two independent Playwright
consumer projects install that package and keep their own test specs.

```text
private-npm-nexus/
  compose.yaml      Local Nexus Repository Manager
  .local/           Local package test notes
  tta-cart-common/  Shared package published to Nexus
  repository-1/     Consumer project one
  repository-2/     Consumer project two
  scripts/          Nexus publishing helper
```

For the full local/cloud setup and package publishing steps, see the
[Nexus setup and publishing guide](../learnings/learnings/nexus-private-npm-setup-and-publishing-guide.md)
and the [workflow flowchart](../learnings/learnings/nexus-private-npm-workflow-flowchart.md).

These are separate project folders inside this framework repository, not
nested Git repositories. They can be split into separate company repositories
after the package API and Nexus details are agreed.

## What is shared

`@tta/tta-cart-common` exports:

- `LoginPage`, `InventoryPage`, `CartPage`, and their shared `BasePage`
- `UtilElementLocator` and a small scoped console logger
- `test` and `expect`, with those page objects provided as Playwright fixtures

The package intentionally does not import this framework's AI agents, custom
reporter, checkout flow, API utilities, or MySQL/data-reader dependencies.
Consumers retain their own specs, Playwright config, reporting, and test data.
Its source layout follows the framework's `src/pages` and `src/utils`
conventions.

The package name uses the example npm scope `@tta`. Replace it consistently
with the scope approved by your company before the first publish if needed.

## Nexus repositories and endpoints

### Start a local Nexus for development

The supplied Compose file matches the tutor's local setup: Nexus Repository
Manager is exposed only on the current machine at `http://127.0.0.1:4873`.
Start it from `private-npm-nexus/`:

```powershell
docker compose up -d
docker compose ps
docker compose logs -f nexus
```

Open `http://127.0.0.1:4873` and complete Nexus first-run setup. To retrieve
the initial administrator password:

```powershell
docker compose exec nexus cat /nexus-data/admin.password
```

Review the Sonatype Community Edition terms and any telemetry choice yourself
in the Nexus setup UI. This setup does not automatically agree to those terms
or enable telemetry.

Nexus data persists in the `nexus-data` volume across container restarts.
`docker compose down` stops the service and keeps its data. Do not run
`docker compose down -v` unless you intend to permanently delete the local
Nexus configuration and stored packages.

The port is deliberately bound to loopback for local development. Jenkins
agents on other machines cannot access a service bound to `127.0.0.1` on this
host. For a shared team/CI registry, deploy Nexus on an approved reachable
server, use its DNS/TLS endpoint, and restrict access with firewall and Nexus
permissions; do not simply expose the unauthenticated local port to the
network.

### Repositories and endpoints

Publish `@tta/tta-cart-common` to an npm **hosted** repository. For the setup
completed in this project, the hosted repository is named `tta-npm`:

```text
Local hosted: http://127.0.0.1:4873/repository/tta-npm/
Cloud hosted: https://nexus.example.com/repository/tta-npm/
```

An npm **proxy** for `https://registry.npmjs.org/` and an npm **group**
containing the hosted and proxy repositories are useful when consumers need
one URL for both private and public packages. Create these as `npm-proxy` and
`npm-group` if needed; they are separate Nexus repositories and do not exist
until configured in the Nexus UI. Consumers install from the group, while
publishers publish to the hosted repository.

Configure Nexus npm authentication for the chosen method. In the local setup
verified here, **npm Bearer Token Realm** and **Local Authenticating Realm**
were active. The successful interactive login used `--auth-type=legacy`, and
`npm whoami` confirmed the account before publishing. Use a least-privilege
publisher account for routine work rather than the administrator account.

Example endpoints (the group URL applies only after creating that repository):

```text
Local hosted example: http://127.0.0.1:4873/repository/tta-npm/
Local group example:  http://127.0.0.1:4873/repository/npm-group/
Team hosted example:  https://nexus.example.com/repository/tta-npm/
Team group example:   https://nexus.example.com/repository/npm-group/
```

Repository names must match the npm hosted/group repositories created in the
Nexus UI. Do not commit credentials or a populated `.npmrc`. The nested
`.gitignore` excludes `.npmrc`, `.env`, dependency folders, and build outputs.
Store CI tokens in a secret manager, never in source control or command history.

## Build and inspect the shared package

From `private-npm-nexus/tta-cart-common`:

```powershell
npm install
npm run build
npm pack --dry-run
```

`npm pack --dry-run` should include the package metadata, README, and compiled
`dist/` JavaScript/type declarations. `npm publish` invokes `prepack`, which
builds the package before packing.

## Publish from a trusted developer or CI environment

Use the hosted repository URL provided by the Nexus administrator. Authenticate
using your configured Nexus npm auth mechanism; a typical token-based `.npmrc`
entry is scoped to the exact Nexus repository path:

```ini
@tta:registry=https://nexus.example/repository/npm-group/
//nexus.example/repository/npm-private/:_authToken=${NEXUS_NPM_TOKEN}
always-auth=true
```

The host and paths above are placeholders. Match the auth path to the exact
hosted endpoint and the install registry to the exact group endpoint. Keep the
actual `.npmrc` local or create it ephemerally in CI; only commit a redacted
example. If the Nexus server uses user tokens or a different auth mode, follow
the administrator's setup instructions instead of assuming `_authToken`.

For the verified local setup, run the following from
`private-npm-nexus/tta-cart-common`. Enter credentials only at npm's prompt:

```powershell
npm login --registry=http://127.0.0.1:4873/repository/tta-npm/ --auth-type=legacy
npm whoami --registry=http://127.0.0.1:4873/repository/tta-npm/
npm publish --registry=http://127.0.0.1:4873/repository/tta-npm/
```

Verify that `npm whoami` returns the expected Nexus user before publishing.
The successful publish in this setup returned
`+ @tta/tta-cart-common@1.0.0`. Nexus rejects republishing the same version;
increment `version` in `tta-cart-common/package.json` for each release. For
cloud, use the HTTPS hosted endpoint and approved credentials.

If login returns `E429 Too Many Requests`, stop retrying and wait before trying
again. For `E401`, check the hosted URL, active npm realm, account, and
permissions, then verify with `npm whoami`. Publishing to `npm-group` is
incorrect; publish to `tta-npm`.

The package was verified in Nexus **Browse → `tta-npm`** at
`@tta/tta-cart-common/tta-cart-common-1.0.0.tgz`.

## Workflow diagram

The following Mermaid diagram is rendered visually by GitHub and compatible
Markdown viewers. The standalone
[flowchart source](../learnings/learnings/nexus-private-npm-workflow-flowchart.md)
can also be opened in VS Code's Markdown preview.

```mermaid
flowchart TD
    A([Start]) --> B{Nexus environment?}
    B -->|Local| C[Docker Compose]
    C --> C1[Persistent volume and loopback port]
    B -->|AWS / DigitalOcean| D[VM and persistent data volume]
    D --> D1[Docker bound to loopback]
    D1 --> D2[DNS, HTTPS proxy, restricted firewall]
    C1 --> E[Configure Nexus hosted repository: tta-npm]
    D2 --> E
    E --> F[Edit reusable package source]
    F --> G[Bump version, build, inspect npm pack]
    G --> H[Login to hosted URL and verify npm whoami]
    H --> I[Publish to tta-npm]
    I --> J[Verify package/version in npm view and Nexus Browse]
    J --> K[Consumer installs through npm-group when configured]
    K --> L([Done])
```

## Install in the two consumer projects

Copy that consumer's `.npmrc.example` to `.npmrc` and ensure it points at the
Nexus **group** repository. Configure Nexus authentication using the approved
method. Then, from each consumer folder:

```powershell
npm install
npx playwright install chromium
npm test
```

The consumers declare `@tta/tta-cart-common` at version `1.0.0`. Generate and
commit each consumer's `package-lock.json` after the first version is published
and resolvable from Nexus; until then, `npm install` cannot resolve that private
package. CI should then use `npm ci`.

The tests use demo defaults `standard_user` / `tta_secret` when environment
variables are absent. Override with `TTA_USERNAME`, `TTA_PASSWORD`, and
`BASE_URL` in the CI job when appropriate. Do not use production credentials
for this demo application.

## CI flow

For Jenkins:

1. Checkout one consumer repository.
2. Bind Nexus read credentials using Jenkins Credentials.
3. Create a temporary `.npmrc` pointing at the `@tta` group registry and
   configure the appropriate auth path/token through Jenkins credentials.
4. Run `npm ci` and `npx playwright install chromium`.
5. Run `npm test` and archive `playwright-report/` and `test-results/`.
6. Remove the temporary npm config in a `finally`/post-always step.

For publishing, use a protected pipeline for `tta-cart-common`: checkout,
`npm ci`, `npm test`/typecheck, `npm publish --registry=$NEXUS_NPM_HOSTED_URL`.
Never print the token or enable shell tracing while credentials are in scope.

## Current status

The local Nexus instance has the `tta-npm` hosted repository, and
`@tta/tta-cart-common@1.0.0` was successfully published and confirmed in Browse.
The `npm-proxy` and `npm-group` repositories are optional follow-up setup for
consumers that need a combined private/public install endpoint. No cloud Nexus
instance or team hostname is configured by this example. See the learning
guide for cloud deployment instructions, backups, TLS, versioning, and
consumer-install steps.
