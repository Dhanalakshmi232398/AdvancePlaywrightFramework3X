$ErrorActionPreference = 'Stop'

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testDirectory = Join-Path $repositoryRoot 'src\tests\e2e-shard'
$specCount = @(Get-ChildItem -LiteralPath $testDirectory -Filter '*.spec.ts' -File).Count
if ($specCount -ne 12) {
    throw "Expected exactly 12 shard specs in '$testDirectory'; found $specCount."
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker CLI was not found on PATH. Install/start Docker Desktop, then rerun this script.'
}

& docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw 'Docker is installed but its daemon is not available. Start Docker Desktop and rerun.'
}

$playwrightImage = 'mcr.microsoft.com/playwright:v1.64.1-noble'
$runnerImage = 'tta-e2e-shard:playwright-1.64.1-noble'
$runId = Get-Date -Format 'yyyyMMdd-HHmmss'
$reportRoot = Join-Path $repositoryRoot "reports\e2e-shard-$runId"
$blobRoot = Join-Path $reportRoot 'blobs'
$htmlReportRoot = Join-Path $reportRoot 'html'
$jsonRoot = Join-Path $reportRoot 'json'
$customReportRoot = Join-Path $reportRoot 'custom'

New-Item -ItemType Directory -Path $reportRoot, $blobRoot, $htmlReportRoot, $jsonRoot, $customReportRoot -Force | Out-Null

Write-Host "Pulling $playwrightImage ..."
& docker pull $playwrightImage
if ($LASTEXITCODE -ne 0) {
    throw "Could not pull the Playwright image: $playwrightImage"
}

Write-Host 'Building the isolated shard-runner image ...'
& docker build `
    --file (Join-Path $repositoryRoot 'docker\playwright.Dockerfile') `
    --tag $runnerImage `
    $repositoryRoot
if ($LASTEXITCODE -ne 0) {
    throw 'Docker failed to build the shard-runner image.'
}

$shardJobs = [System.Collections.Generic.List[object]]::new()
$shardResults = [System.Collections.Generic.List[object]]::new()

try {
    Write-Host 'Running shards sequentially to limit load on the shared demo site.'
    for ($shard = 1; $shard -le 4; $shard++) {
        $containerName = "tta-e2e-shard-$runId-$shard"
        $shardRoot = Join-Path $reportRoot "shard-$shard"
        $shardBlobRoot = Join-Path $shardRoot 'blob'
        $shardJsonRoot = Join-Path $shardRoot 'json'
        $shardCustomRoot = Join-Path $shardRoot 'custom'
        New-Item -ItemType Directory -Path $shardBlobRoot, $shardJsonRoot, $shardCustomRoot -Force | Out-Null

        $dockerArguments = @(
            'run'
            '--detach'
            '--init'
            '--ipc=host'
            '--name'
            $containerName
            '--mount'
            "type=bind,source=$($shardRoot),target=/results"
            '--env'
            'PLAYWRIGHT_BLOB_OUTPUT_DIR=/results/blob'
            '--env'
            'PLAYWRIGHT_JSON_OUTPUT_NAME=/results/json/report.json'
            '--env'
            'TTA_REPORT_DIR=/results/custom'
            '--env'
            'BASE_URL=https://app.thetestingacademy.com'
            '--env'
            'CI=1'
            $runnerImage
            'npx'
            'playwright'
            'test'
            'src/tests/e2e-shard'
            '--workers=1'
            '--retries=0'
            '--timeout=120000'
            "--shard=$shard/4"
            '--reporter=blob,json,./src/utils/CustomerReporter.ts'
        )

        Write-Host "Starting container $containerName (shard $shard/4, workers=1) ..."
        $containerId = & docker @dockerArguments
        if ($LASTEXITCODE -ne 0) {
            throw "Could not start shard container $containerName."
        }

        [void]$shardJobs.Add([pscustomobject]@{
            Container = $containerName
            Shard     = $shard
            Directory = $shardRoot
            BlobDir   = $shardBlobRoot
        })

        Write-Host "`nWaiting for $containerName ..."
        $waitOutput = & docker wait $containerName
        if ($LASTEXITCODE -ne 0) {
            throw "Could not collect the exit status for $containerName."
        }

        $containerExitCode = [int]($waitOutput | Select-Object -Last 1)
        Write-Host "--- Output from $containerName ---"
        $containerLogs = & $env:ComSpec /d /c "docker logs $containerName 2>&1"
        if ($LASTEXITCODE -ne 0) {
            throw "Could not collect the logs for $containerName."
        }

        $containerLogs | Set-Content -LiteralPath (Join-Path $shardRoot 'run.log') -Encoding UTF8
        $containerLogs | ForEach-Object { Write-Host $_ }

        [void]$shardResults.Add([pscustomobject]@{
            Shard     = $shard
            Container = $containerName
            ExitCode  = $containerExitCode
        })

        $shardBlobFiles = @(Get-ChildItem -LiteralPath $shardBlobRoot -Filter '*.zip' -File)
        if ($shardBlobFiles.Count -eq 0) {
            throw "Shard $shard did not create a Playwright blob report."
        }

        $blobIndex = 1
        foreach ($blobFile in $shardBlobFiles) {
            $destinationName = "report-$shard-$blobIndex.zip"
            Copy-Item -LiteralPath $blobFile.FullName -Destination (Join-Path $blobRoot $destinationName)
            $blobIndex++
        }

        $shardJsonFiles = @(Get-ChildItem -LiteralPath $shardJsonRoot -Filter '*.json' -File)
        if ($shardJsonFiles.Count -eq 0) {
            throw "Shard $shard did not create a Playwright JSON report."
        }
        foreach ($jsonFile in $shardJsonFiles) {
            Copy-Item -LiteralPath $jsonFile.FullName -Destination (Join-Path $jsonRoot "report-$shard.json")
        }

        $shardCustomIndex = Join-Path $shardCustomRoot 'index.html'
        if (-not (Test-Path -LiteralPath $shardCustomIndex)) {
            throw "Shard $shard did not create a custom TTA report."
        }
    }

    $mergeContainerName = "tta-e2e-merge-$runId"
    $mergeArguments = @(
        'run'
        '--rm'
        '--init'
        '--ipc=host'
        '--name'
        $mergeContainerName
        '--mount'
        "type=bind,source=$($reportRoot),target=/reports"
        '--env'
        'PLAYWRIGHT_HTML_OUTPUT_DIR=/reports/html'
        $runnerImage
        'npx'
        'playwright'
        'merge-reports'
        '--reporter=html'
        '/reports/blobs'
    )

    Write-Host "`nMerging shard reports in temporary container $mergeContainerName ..."
    & docker @mergeArguments
    $mergeExitCode = $LASTEXITCODE
    if ($mergeExitCode -ne 0) {
        throw 'The report-merge container could not merge the shard blob reports.'
    }

    $customMergeContainerName = "tta-e2e-custom-$runId"
    $customMergeArguments = @(
        'run'
        '--rm'
        '--init'
        '--ipc=host'
        '--name'
        $customMergeContainerName
        '--mount'
        "type=bind,source=$($reportRoot),target=/reports"
        $runnerImage
        'npx'
        'tsx'
        '/work/scripts/merge-custom-report.ts'
        '--json-dir'
        '/reports/json'
        '--output-dir'
        '/reports/custom'
        '--run-id'
        $runId
    )

    Write-Host "`nBuilding the merged custom TTA report ..."
    & docker @customMergeArguments
    $customMergeExitCode = $LASTEXITCODE
    if ($customMergeExitCode -ne 0) {
        throw 'The custom TTA report merge container failed.'
    }

    $htmlReport = Join-Path $htmlReportRoot 'index.html'
    if (-not (Test-Path -LiteralPath $htmlReport)) {
        throw "Merged HTML report was not found at '$htmlReport'."
    }

    $customReport = Join-Path $customReportRoot 'index.html'
    if (-not (Test-Path -LiteralPath $customReport)) {
        throw "Merged custom TTA report was not found at '$customReport'."
    }

    Write-Host "`nShard results:"
    $shardResults | Format-Table -AutoSize
    Write-Host "Merged HTML report: $htmlReport"
    Write-Host "Merged custom TTA report: $customReport"
    Start-Process $customReport

    $failedShards = @($shardResults | Where-Object { $_.ExitCode -ne 0 })
    if ($failedShards.Count -gt 0) {
        throw "$($failedShards.Count) shard container(s) failed. See the merged report and container output above."
    }
}
finally {
    foreach ($shardJob in $shardJobs) {
        & docker rm --force $shardJob.Container *> $null
    }
}
