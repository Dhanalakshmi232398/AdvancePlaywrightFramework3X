# Run the TTACart login tests in four Docker shards

**Date:** December 4, 2026  
**Test folder:** `src/tests/e2e-shard/`  
**Test count:** 12 independent Playwright specs  
**Container count:** 4  
**Workers per container:** 1  
**Playwright image:** `mcr.microsoft.com/playwright:v1.64.1-noble`

## What this setup does

The runner builds one local image from the official Playwright 1.64.1 Noble
image, then starts four containers concurrently. Each container runs the same
TTACart login test folder with a different Playwright shard:

| Container | Shard argument | Workers |
| --- | --- | --- |
| 1 | `--shard=1/4` | `--workers=1` |
| 2 | `--shard=2/4` | `--workers=1` |
| 3 | `--shard=3/4` | `--workers=1` |
| 4 | `--shard=4/4` | `--workers=1` |

Playwright distributes the 12 tests among the four shard groups. The verified
assignment is three independent tests per shard. Playwright orders these
numbered filenames lexicographically:

| Shard | Tests listed by Playwright |
| --- | --- |
| `1/4` | `login-spec-1`, `login-spec-10`, `login-spec-11` |
| `2/4` | `login-spec-12`, `login-spec-2`, `login-spec-3` |
| `3/4` | `login-spec-4`, `login-spec-5`, `login-spec-6` |
| `4/4` | `login-spec-7`, `login-spec-8`, `login-spec-9` |

Each container writes its own `run.log` and blob archive to a bind-mounted
shard directory. Once all four test containers finish, the script copies the
four archives to `blobs/` and starts one short-lived merge container to create
the HTML report.

The Docker build excludes `.env`, host `node_modules`, Git data, and generated
reports through `.dockerignore`. The tests use the repository's existing
TTACart page object and demo login data.

## Prerequisites

- Docker Desktop installed and running; `docker` must be available on `PATH`.
- The Docker image builds the project dependencies and runs report merging;
  Node.js/npm on the host are not required by the shard script.
- The project is at Playwright `1.64.1`. The image tag is therefore
  `v1.64.1-noble`.
- Network access to pull the image and reach
  `https://app.thetestingacademy.com/playwright/ttacart/`.
- Run commands from the repository root in PowerShell.

Check the prerequisites:

```powershell
docker --version
docker info
npx playwright --version
npm ls @playwright/test --depth=0
```

## Run all four containers

From the repository root:

```powershell
.\scripts\run-e2e-shards.ps1
```

The script verifies there are exactly 12 `*.spec.ts` files, pulls the official
image, builds `tta-e2e-shard:playwright-1.64.1-noble`, and runs each shard
container to completion before starting the next. It saves each container's
output as `run.log`, collects the blob archives, and starts a short-lived
container to merge them. Shards run sequentially to reduce contention on the
shared demo site.

The HTML report, per-shard logs, and blob archives are written under a
timestamped, git-ignored path:

```text
reports/e2e-shard-<run-id>/
  shard-1/run.log
  shard-1/blob/
  ...
  shard-4/run.log
  shard-4/blob/
  blobs/report-1.zip ... report-4.zip
  html/index.html
```

To find the newest report:

```powershell
Get-ChildItem .\reports -Filter index.html -File -Recurse |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1 FullName, LastWriteTime
```

To open that report after a run:

```powershell
$report = Get-ChildItem .\reports -Filter index.html -File -Recurse |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
Start-Process $report.FullName
```

## Commands used by the runner

The runner performs these operations (the run ID and shard number are filled
in at runtime):

```powershell
docker pull mcr.microsoft.com/playwright:v1.64.1-noble
docker build --file .\docker\playwright.Dockerfile --tag tta-e2e-shard:playwright-1.64.1-noble .
docker run --detach --init --ipc=host --name <run-id>-<shard> --mount type=bind,source=<shard-report-dir>,target=/results --env PLAYWRIGHT_BLOB_OUTPUT_DIR=/results/blob tta-e2e-shard:playwright-1.64.1-noble npx playwright test src/tests/e2e-shard --workers=1 --retries=0 --timeout=120000 --shard=<shard>/4 --reporter=blob
docker wait <container-name>
docker logs <container-name>
docker run --rm --init --ipc=host --name <merge-container> --mount type=bind,source=<report-root>,target=/reports --env PLAYWRIGHT_HTML_OUTPUT_DIR=/reports/html tta-e2e-shard:playwright-1.64.1-noble npx playwright merge-reports --reporter=html /reports/blobs
```

The script starts and waits for each test container before starting the next,
so only one shard targets the shared demo site at a time. `--workers=1` keeps
each shard to one Playwright worker. The merge container starts after all four
shards finish.

## Commands executed while preparing this setup

On December 4, 2026, the following checks were run:

```powershell
npx playwright --version
npm ls @playwright/test --depth=0
npx playwright test src/tests/e2e-shard --list --shard=1/4 --reporter=list
npx playwright test src/tests/e2e-shard --list --shard=2/4 --reporter=list
npx playwright test src/tests/e2e-shard --list --shard=3/4 --reporter=list
npx playwright test src/tests/e2e-shard --list --shard=4/4 --reporter=list
docker --version
docker info --format '{{.ServerVersion}}'
.\scripts\run-e2e-shards.ps1
```

The installed project version was `1.64.1`, and Playwright's `--list`
confirmed three tests per shard. Docker could not be run in this environment:
the `docker` command was not found, and Docker Desktop was not present at the
standard Windows installation paths. The PowerShell script stopped at its
Docker preflight. Therefore, the image was not pulled, the four test
containers and merge container were not started, and no merged HTML report
was generated here. Install/start Docker Desktop and run
`.\scripts\run-e2e-shards.ps1` to execute the documented container workflow.

## Follow-up readiness check

On December 5, 2026, the Docker executable path was supplied and used directly.
The Docker CLI ran, but `docker info --format '{{.ServerVersion}}'` did not
return within 120 seconds. Docker Desktop showed that the Windows **Virtual
Machine Platform** feature was not enabled. The shard script therefore did
not reach the image pull or container startup, and this attempt generated no
report. Enable the Windows feature in an Administrator PowerShell session,
restart Windows, and confirm Docker Desktop's engine is running before
rerunning the script.
