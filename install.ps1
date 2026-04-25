# zed-models-sync installer for Windows.
# Usage (PowerShell):
#   irm https://raw.githubusercontent.com/sash0l/zed-models-sync/main/install.ps1 | iex
#
# Optional env vars:
#   $env:ZMS_INSTALL_DIR   target dir (default: %LOCALAPPDATA%\Programs\zed-models-sync)
#   $env:ZMS_VERSION       release tag (default: latest). Example: v0.1.0

$ErrorActionPreference = "Stop"

$repo = "sash0l/zed-models-sync"

$installDir = if ($env:ZMS_INSTALL_DIR) {
    $env:ZMS_INSTALL_DIR
} else {
    Join-Path $env:LOCALAPPDATA "Programs\zed-models-sync"
}

$version = if ($env:ZMS_VERSION) { $env:ZMS_VERSION } else { "latest" }

$asset = "zed-models-sync-windows-x64.exe"
$url = if ($version -eq "latest") {
    "https://github.com/$repo/releases/latest/download/$asset"
} else {
    "https://github.com/$repo/releases/download/$version/$asset"
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$dest = Join-Path $installDir "zed-models-sync.exe"

Write-Host "Downloading $url"
Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing

Write-Host ""
Write-Host "Installed: $dest"
Write-Host ""

# Add to user PATH if missing.
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$pathParts = if ($userPath) { $userPath -split ";" } else { @() }
if ($pathParts -notcontains $installDir) {
    $newPath = if ($userPath) { "$userPath;$installDir" } else { $installDir }
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "Added $installDir to your user PATH."
    Write-Host "Restart your terminal (or open a new one) to pick it up."
} else {
    Write-Host "$installDir is already in your user PATH."
}

Write-Host ""
Write-Host "Next step:"
Write-Host "    zed-models-sync init"
