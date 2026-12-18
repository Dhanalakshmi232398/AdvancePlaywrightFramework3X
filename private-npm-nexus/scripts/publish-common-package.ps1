$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:NEXUS_NPM_HOSTED_URL)) {
    throw 'Set NEXUS_NPM_HOSTED_URL to the Nexus npm hosted repository URL.'
}

$packageDirectory = Join-Path $PSScriptRoot '..\tta-cart-common'
Push-Location $packageDirectory
try {
    npm publish --registry $env:NEXUS_NPM_HOSTED_URL
    if ($LASTEXITCODE -ne 0) {
        throw 'Publishing @tta/tta-cart-common to Nexus failed.'
    }
}
finally {
    Pop-Location
}
