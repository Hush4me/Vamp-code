param(
  [string]$SevenZip = "$env:ProgramFiles\7-Zip\7z.exe",
  [string]$NSIS = "${env:ProgramFiles(x86)}\NSIS\makensis.exe",
  [string]$EngineArchive,
  [string]$DesktopInstaller,
  [string]$Output,
  [switch]$Offline
)
$ErrorActionPreference = 'Stop'
if ($Offline -and (!$DesktopInstaller -or !$EngineArchive)) { throw 'Offline builds require both local archives' }
function Assert-ExitCode([string]$step) {
  if ($LASTEXITCODE -ne 0) { throw "$step exited with $LASTEXITCODE" }
}
$build = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("vampcode-" + [guid]::NewGuid()))
$repo = Split-Path $PSScriptRoot
$installer = if ($Output) {
  $path = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
  if (Test-Path -LiteralPath $path) { throw 'The requested output already exists' }
  $path
} else {
  Join-Path $repo 'Vampcode-Nocturne-2.6.6-Safe-Skills-Preview-x64.exe'
}
if ($DesktopInstaller) { $DesktopInstaller = (Resolve-Path -LiteralPath $DesktopInstaller).Path }
if ($EngineArchive) { $EngineArchive = (Resolve-Path -LiteralPath $EngineArchive).Path }
$url = 'https://github.com/anomalyco/opencode/releases/download/v1.19.6/opencode-desktop-win-x64.exe'
$expected = '13da6af6d1db8b067378b1183c5d2de1433915dd5124482d94e5e348ec667735'
Push-Location $repo
try {
  Write-Host "Staging in $build"
  if ($DesktopInstaller) {
    Copy-Item -LiteralPath $DesktopInstaller -Destination "$build\upstream.exe"
  } else {
    Invoke-WebRequest -UseBasicParsing $url -OutFile "$build\upstream.exe"
  }
  if ((Get-FileHash "$build\upstream.exe").Hash -ne $expected) { throw 'OpenCode checksum mismatch' }
  & $SevenZip x "$build\upstream.exe" "-o$build\archive" '$PLUGINSDIR\app-64.7z' -y
  Assert-ExitCode 'Extract installer'
  & $SevenZip x "$build\archive\`$PLUGINSDIR\app-64.7z" "-o$build\base" -y
  Assert-ExitCode 'Extract desktop'
  if (!$Offline) {
    bun install --ignore-scripts --frozen-lockfile --filter '@opencode-ai/desktop'
    Assert-ExitCode 'Desktop dependencies'
  }
  Set-Location "$repo\packages\desktop"
  $env:VAMPCODE_SIDECAR = 'prebuilt'
  $env:OPENCODE_CHANNEL = 'prod'
  $env:VAMPCODE_ENGINE_PREVIEW = '1'
  bun run electron-vite build
  Assert-ExitCode 'Build desktop'
  Set-Location $PSScriptRoot
  if (!$Offline) {
    npm.cmd ci --ignore-scripts --no-audit --no-fund
    Assert-ExitCode 'Packaging dependencies'
  }
  node package.mjs "$build\base" "$build\stage"
  Assert-ExitCode 'Assemble desktop'
  $engineZip = Join-Path $build 'opencode-engine.zip'
  if ($EngineArchive) {
    Copy-Item -LiteralPath (Resolve-Path -LiteralPath $EngineArchive).Path -Destination $engineZip
  } else {
    Invoke-WebRequest -UseBasicParsing 'https://github.com/anomalyco/opencode/releases/download/v2.6.6/opencode-windows-x64-baseline.zip' -OutFile $engineZip
  }
  $engineSha = '54bb4740b05b2be103e7dfaea15add8069a36eeffd4c3fbb940a69c2f1a0fa15'
  if ((Get-FileHash -LiteralPath $engineZip -Algorithm SHA256).Hash -ne $engineSha) {
    throw 'OpenCode 2.6.6 engine checksum mismatch'
  }
  $engine = Join-Path $build 'engine'
  Expand-Archive -LiteralPath $engineZip -DestinationPath $engine
  Copy-Item -LiteralPath (Join-Path $engine 'opencode.exe') -Destination (Join-Path $build 'stage\app\resources\opencode-cli.exe') -Force
  $motion = Join-Path $build 'installer-motion'
  & "$PSScriptRoot\art\render-installer-motion.ps1" -OutputDirectory $motion
  & $NSIS /V2 "/DPAYLOAD=$build\stage\app" "/DMOTION=$motion" "/DOUTPUT=$installer" "$PSScriptRoot\setup.nsi"
  Assert-ExitCode 'Build installer'
  Write-Host "Staged executable: $build\stage\app\Vampcode.exe"
  Get-FileHash -LiteralPath $installer
} finally {
  Pop-Location
}

