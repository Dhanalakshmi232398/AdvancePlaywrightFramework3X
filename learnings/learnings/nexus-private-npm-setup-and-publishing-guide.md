# Private Nexus npm registry and `@tta/tta-cart-common` guide

This guide covers the example private npm package in this repository: running
Sonatype Nexus Repository Manager with Docker locally or on a cloud VM,
choosing package contents, publishing versions, and verifying them.

Commands are split by environment:

- **Windows PowerShell** commands are for local development in this repository.
- **Ubuntu shell** commands are for an AWS EC2 instance or DigitalOcean Droplet.
- Replace example hostnames, usernames, and URLs with values approved for your
  environment. Never put passwords or access tokens in this guide, source
  control, screenshots, or command output.

## 1. How the package and repositories fit together

Nexus npm repositories have three common formats:

| Repository format | Use | Example |
| --- | --- | --- |
| npm hosted | Store packages that your team publishes | `tta-npm` |
| npm proxy | Cache packages fetched from the public npm registry | `npm-proxy` |
| npm group | Provide one install URL combining hosted and proxy repositories | `npm-group` |

Publish to the **hosted** repository. Install from the **group** repository
when it is configured. A group repository is not a publish destination.

For this example, the hosted URL is
`http://127.0.0.1:4873/repository/tta-npm/`. It is only reachable on the same
machine as the local Nexus service. Cloud installations should use HTTPS and a
real DNS name, such as `https://nexus.example.com/repository/tta-npm/`.

## 2. Run Nexus locally with Docker Compose

### Prerequisites

- Docker Desktop with the Compose plugin installed and running on Windows.
- This repository checked out on your computer.

Open PowerShell at the repository root (the directory containing
`playwright.config.ts`) and start Nexus:

```powershell
Set-Location .\private-npm-nexus
docker compose up -d
docker compose ps
docker compose logs -f nexus
```

`docker compose logs -f nexus` streams logs; press **Ctrl+C** to stop following
them. It does not stop the container.

The Compose file pins the Nexus image version, binds its port to
`127.0.0.1:4873`, and stores data in the persistent `nexus-data` Docker
volume. Open `http://127.0.0.1:4873` in a browser and follow the first-run
setup. If Nexus asks for the initial administrator password, retrieve it with:

```powershell
docker compose exec nexus cat /nexus-data/admin.password
```

Complete the browser setup, set a new administrator password, and keep it
private. Nexus can take a few minutes to start the first time.

Common lifecycle and troubleshooting commands, from `private-npm-nexus/`:

```powershell
docker compose ps
docker compose logs --tail 100 nexus
docker compose restart nexus
docker compose stop
docker compose start
```

`docker compose down` removes the container and network but keeps the named
data volume. **Do not run `docker compose down -v`** unless you intentionally
want to delete the Nexus database and stored packages. Take a backup before
upgrading the Nexus image or changing storage.

### Create the npm repositories in the Nexus UI

Sign in to Nexus, then open the repository administration screen and create:

1. **`tta-npm`** — npm (hosted), for publishing `@tta/tta-cart-common`.
2. **`npm-proxy`** — npm (proxy), with remote storage
   `https://registry.npmjs.org/`, for public npm dependencies.
3. **`npm-group`** — npm (group), containing `tta-npm` and `npm-proxy`, for
   consumers to install both private and public packages.

Repository names are part of the URLs and must match exactly. In the Nexus
security realms settings, enable the npm authentication realm required by
your Nexus version and authentication method. For the setup used in this
example, **npm Bearer Token Realm** and **Local Authenticating Realm** were
active. Avoid changing realms unnecessarily if npm login and `npm whoami`
already work.

Create a separate least-privilege account for publishing and/or CI rather than
using the administrator account for routine work. Grant package publish rights
only to the hosted repository and read/browse rights to the group repository
as needed. Test access with the intended account.

## 3. Deploy Nexus on AWS or DigitalOcean

For a small team, a Dockerized Nexus on a dedicated Linux VM is a straightforward
starting point:

- **AWS:** an EC2 instance, a persistent EBS volume for `/nexus-data`, a
  security group, and a DNS name.
- **DigitalOcean:** a Droplet, a persistent Block Storage Volume for
  `/nexus-data`, a Cloud Firewall, and a DNS name.

Use an instance size and storage capacity that meet the current Nexus
requirements and your expected package/cache usage. Keep the Nexus data on
persistent storage that survives VM replacement. Configure provider snapshots
and Nexus-supported backup tasks, and test restoring a backup before relying
on the registry.

### Network and TLS requirements

Before starting the cloud service:

1. Assign a stable public IP or DNS target and point a DNS name (for example
   `nexus.example.com`) at it.
2. In the AWS security group or DigitalOcean Cloud Firewall, allow SSH only
   from trusted administrator IP addresses. Allow HTTPS (`443`) only from
   clients that need registry access; restrict it further to a VPN or trusted
   IP ranges if possible.
3. Do **not** expose Nexus ports `8081` or `4873` directly to the internet.
   The container below binds to loopback; a TLS reverse proxy receives HTTPS.
4. Use HTTPS for npm credentials and package traffic. Do not send credentials
   to an internet-facing plain-HTTP registry.
5. Keep the cloud provider firewall enabled. If configuring a host firewall,
   account for Docker's firewall rules as well; do not assume UFW alone blocks
   traffic published by containers.

Use your provider's persistent-volume instructions to attach and mount the
volume at `/opt/nexus-data`. Confirm it is mounted before starting Nexus, or
the database could be written to the VM's temporary/root disk instead.

### Install Docker Engine on an Ubuntu VM

Connect to the VM over SSH, then install Docker Engine and the Compose plugin
using Docker's Ubuntu repository:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io \
  docker-buildx-plugin docker-compose-plugin
sudo docker version
sudo docker compose version
```

Use Docker's current official installation instructions if the VM runs a
different supported Linux distribution or the commands have changed.

### Prepare persistent storage and start the cloud container

After mounting the persistent volume at `/opt/nexus-data`, prepare the Nexus
data directory and Compose project. The Nexus container needs write access to
its data directory; the image runs as UID/GID `200`:

```bash
sudo mkdir -p /opt/nexus-data /opt/nexus
sudo chown -R 200:200 /opt/nexus-data
sudo nano /opt/nexus/compose.yaml
```

Put this Compose configuration in `/opt/nexus/compose.yaml`. The loopback
binding is intentional: public traffic should come through the HTTPS reverse
proxy, not directly to Nexus.

```yaml
services:
  nexus:
    image: sonatype/nexus3:3.98.3-ubi
    restart: unless-stopped
    ports:
      - "127.0.0.1:4873:8081"
    volumes:
      - /opt/nexus-data:/nexus-data
    stop_grace_period: 2m
```

The image version matches the local example at the time this guide was written.
Before changing it, check Sonatype's supported upgrade path, back up Nexus,
and upgrade one supported version at a time when required. Do not use
`latest` for a registry that stores important packages.

Start and inspect the container:

```bash
cd /opt/nexus
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs --tail 100 nexus
```

Nexus initializes in the background. Complete its first-run setup after it is
reachable through the HTTPS reverse proxy. If you need the initial password
from the VM, avoid printing it into shared logs or chat:

```bash
sudo docker compose exec nexus cat /nexus-data/admin.password
```

### Configure HTTPS with Nginx and Let's Encrypt

Install Nginx and Certbot on the VM. Ensure DNS for `nexus.example.com` points
to the VM and inbound HTTPS is allowed before requesting the certificate:

```bash
sudo apt-get update
sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo nano /etc/nginx/sites-available/nexus
```

Use this initial HTTP reverse-proxy server block, replacing the example
hostname:

```nginx
server {
    listen 80;
    server_name nexus.example.com;

    client_max_body_size 1g;

    location / {
        proxy_pass http://127.0.0.1:4873;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300;
    }
}
```

Enable the site, check the config, and request a certificate:

```bash
sudo ln -s /etc/nginx/sites-available/nexus /etc/nginx/sites-enabled/nexus
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d nexus.example.com
```

Follow Certbot's prompts and select its HTTPS redirect option. Verify
`https://nexus.example.com` in a browser. Renewals should be scheduled by the
installed Certbot package; check them with:

```bash
sudo certbot renew --dry-run
```

If your organization already provides an approved TLS load balancer or
reverse-proxy service, use that instead and configure its upstream to the
private VM endpoint. Do not publish the Nexus admin interface without TLS and
access controls.

### Backups, maintenance, and recovery

- Schedule Nexus-supported backup/export tasks and provider volume snapshots.
- Keep backups separate from the VM and its attached data volume.
- Follow Sonatype guidance for consistent snapshots; coordinate application
  quiescence or a supported backup procedure rather than copying a live database
  directory blindly.
- Test restore to a separate instance before upgrades or production use.
- Monitor free disk space, memory, CPU, container health, and certificate
  expiry.
- Apply Nexus and OS updates after reviewing compatibility and taking a
  recoverable backup.
- Restrict administrative access and use unique credentials. Do not expose
  Docker's remote API.

## 4. Decide what belongs in `@tta/tta-cart-common`

The package should contain reusable, application-specific Playwright helpers
that multiple consumer test repositories can use. The current source layout is:

```text
private-npm-nexus/tta-cart-common/
  src/
    index.ts
    test-fixtures.ts
    pages/
      BasePage.ts
      LoginPage.ts
      InventoryPage.ts
      CartPage.ts
    utils/
      logger.ts
      UtilElementLocator.ts
  package.json
  tsconfig.json
  README.md
```

The current public API exports the shared page objects, utilities, and
Playwright `test`/`expect` fixtures. Put code here when it is reusable across
the package's consumers and does not depend on one consumer's test data,
reporter, CI pipeline, credentials, or environment-specific configuration.
Keep consumer-only specs, secrets, `.env` files, reports, and `node_modules`
out of the package.

Check these files before adding or removing package content:

- `package.json` defines the package name/version, entry points, peer
  dependencies, scripts, and the `files` allowlist.
- `tsconfig.json` compiles `src/**/*.ts` into `dist/` and declaration files.
- `src/index.ts` defines the public exports consumers can import.
- `README.md` documents the package API and usage.

The `files` allowlist in `package.json` currently publishes only `dist` and
`README.md`. TypeScript source is compiled into `dist/`; it is not necessary to
publish tests or local configuration. Before publishing, use
`npm pack --dry-run` to inspect the exact contents. If consumers need a new
runtime dependency, declare it intentionally; `@playwright/test` is currently
a peer dependency so each consumer controls its own Playwright version.

## 5. Build, inspect, and update the package

In PowerShell, move to the package directory:

```powershell
Set-Location .\private-npm-nexus\tta-cart-common
```

If starting from another directory, use the full repository path instead.
Install dependencies and build:

```powershell
npm install
npm run build
npm pack --dry-run
```

Review the dry-run listing. It should include `package.json`, `README.md`,
compiled JavaScript, and TypeScript declaration files under `dist/`. It should
not include `.npmrc`, credentials, `.env`, `node_modules`, or test output.

Edit package source under `src/`, update `src/index.ts` if adding a public
export, and update `README.md` when the consumer API changes. Then run the
build and pack checks again before publishing.

### Bump the package version

Registries reject overwriting an already published version. Use a new version
for every publish:

- **Patch** (`1.0.0` to `1.0.1`): backward-compatible fixes.
- **Minor** (`1.0.0` to `1.1.0`): backward-compatible features.
- **Major** (`1.0.0` to `2.0.0`): breaking API changes.

For example, to increment the patch version and update package metadata without
creating a Git tag:

```powershell
npm version patch --no-git-tag-version
```

Use `npm version minor --no-git-tag-version` or
`npm version major --no-git-tag-version` when appropriate. Review the
`package.json` and `package-lock.json` changes before publishing.

## 6. Log in and publish to Nexus

### Local Nexus

Make sure the `tta-npm` hosted repository exists, Nexus is running, and the
local package `.npmrc` points the `@tta` scope to it:

```ini
@tta:registry=http://127.0.0.1:4873/repository/tta-npm/
```

The real package `.npmrc` is ignored by Git. Never add credentials to it. In
PowerShell, verify the registry and log in:

```powershell
npm config get '@tta:registry'
npm login --registry=http://127.0.0.1:4873/repository/tta-npm/ --auth-type=legacy
npm whoami --registry=http://127.0.0.1:4873/repository/tta-npm/
```

Enter your Nexus username and password only at the interactive prompts. No
characters may appear while typing the password; that is normal. Continue
only if login succeeds and `npm whoami` prints the expected username. Then
build, inspect, and publish:

```powershell
npm run build
npm pack --dry-run
npm publish --registry=http://127.0.0.1:4873/repository/tta-npm/
```

The `prepack` lifecycle automatically runs the build during `npm publish`.
The explicit build and dry-run are useful checks before uploading.

### AWS or DigitalOcean Nexus

Use the HTTPS hosted endpoint from the cloud deployment and an approved
publisher account:

```powershell
$env:NEXUS_NPM_HOSTED_URL = 'https://nexus.example.com/repository/tta-npm/'
npm login --registry=$env:NEXUS_NPM_HOSTED_URL --auth-type=legacy
npm whoami --registry=$env:NEXUS_NPM_HOSTED_URL
npm publish --registry=$env:NEXUS_NPM_HOSTED_URL
```

Do not save a real token in PowerShell history or commit it. For automated
publishing, inject a short-lived/rotatable secret from the CI secret store and
use the authentication format documented for the Nexus version. A redacted
npm config can refer to an environment variable, for example:

```ini
//nexus.example.com/repository/tta-npm/:_authToken=${NEXUS_NPM_TOKEN}
```

The token's host and path must match the hosted endpoint. Do not assume this
configuration works until Nexus has been configured to issue the token and a
test `npm whoami` succeeds. In CI, never print the token or enable shell
tracing while it is available.

## 7. Check the published package and version

After publish, npm should report a success line similar to:

```text
+ @tta/tta-cart-common@1.0.1
```

Query the hosted registry for the latest version and all published versions:

```powershell
npm view @tta/tta-cart-common version --registry=http://127.0.0.1:4873/repository/tta-npm/
npm view @tta/tta-cart-common versions --json --registry=http://127.0.0.1:4873/repository/tta-npm/
```

For cloud Nexus, replace the registry URL with the HTTPS hosted URL. You can
also query a specific version:

```powershell
npm view @tta/tta-cart-common@1.0.1 version --registry=http://127.0.0.1:4873/repository/tta-npm/
```

In the Nexus UI, open **Browse → `tta-npm`** and expand
`@tta → tta-cart-common`. The package archive should appear as
`tta-cart-common-<version>.tgz`. The component/details view shows repository,
size, upload date, and uploader.

To confirm what a package version contains without installing it, download it
to the current directory:

```powershell
npm pack @tta/tta-cart-common@1.0.1 --registry=http://127.0.0.1:4873/repository/tta-npm/
```

This creates a `.tgz` file in the current directory. Inspect it only in a
trusted workspace and remove it when finished; this repository ignores
generated `.tgz` files.

## 8. Install or update it in a consumer repository

Consumers should install from `npm-group` so public dependencies can also be
resolved. Configure the consumer's `.npmrc` to use the Nexus group URL (and
the approved authentication mechanism), then run these commands from the
consumer directory:

```powershell
npm view @tta/tta-cart-common versions --json
npm install @tta/tta-cart-common@1.0.1
```

To install the latest published version allowed by the consumer's version
range:

```powershell
npm update @tta/tta-cart-common
```

Review and commit the consumer's `package.json` and `package-lock.json`
changes. In CI, use `npm ci` with the committed lockfile and credentials
provided through the CI secret store. If the consumer's declared version range
does not include the new version, update that range explicitly.

## 9. Troubleshooting checklist

- **`npm publish` says it is publishing to `npm-group`:** publishing is
  targeting the wrong repository. Specify the `tta-npm` hosted URL with
  `--registry`; never publish to the group.
- **`E401` / unable to authenticate:** confirm the target URL, that the npm
  authentication realm is active, then run `npm login` for the exact hosted
  URL and verify with `npm whoami`. Never share a password or token.
- **`E429 Too Many Requests`:** stop retrying and wait before another login
  attempt. Repeated attempts can extend rate limits.
- **`npm publish` says the version already exists:** bump the package version,
  rebuild, and publish the new version; do not try to overwrite the old one.
- **Package does not appear in Browse:** confirm the publish command returned
  success, refresh the `tta-npm` Browse view, and check the hosted repository
  and exact version.
- **`npm install` cannot find a private package:** verify the consumer points
  to the configured group, that the group includes `tta-npm`, and that the
  package/version is present in the hosted repository.
- **Nexus is not reachable locally:** from `private-npm-nexus/`, check
  `docker compose ps` and `docker compose logs --tail 100 nexus`. Confirm port
  `4873` is not already in use.

## Related project files

- [`private-npm-nexus/README.md`](../../private-npm-nexus/README.md) — project
  overview and shorter workflow notes.
- [`private-npm-nexus/compose.yaml`](../../private-npm-nexus/compose.yaml) —
  local Docker Compose service and persistent volume.
- [`private-npm-nexus/tta-cart-common/package.json`](../../private-npm-nexus/tta-cart-common/package.json) —
  package metadata, export entry points, and published file allowlist.
- [`private-npm-nexus/tta-cart-common/src/index.ts`](../../private-npm-nexus/tta-cart-common/src/index.ts) —
  package public exports.
