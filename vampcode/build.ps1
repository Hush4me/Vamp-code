param(
  [string]$SevenZip = "$env:ProgramFiles\7-Zip\7z.exe",
  [string]$NSIS = "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
)
$ErrorActionPreference = 'Stop'
function Assert-ExitCode([string]$step) {
  if ($LASTEXITCODE -ne 0) { throw "$step exited with $LASTEXITCODE" }
}
$build = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("vampcode-" + [guid]::NewGuid()))
$repo = Split-Path $PSScriptRoot
$installer = Join-Path $repo 'Vampcode-Setup-1.0.0-x64.exe'
$url = 'https://github.com/anomalyco/opencode/releases/download/v1.19.6/opencode-desktop-win-x64.exe'
$expected = '13da6af6d1db8b067378b1183c5d2de1433915dd5124482d94e5e348ec667735'
Push-Location $repo
try {
  Write-Host "Staging in $build"
  Invoke-WebRequest -UseBasicParsing $url -OutFile "$build\upstream.exe"
  if ((Get-FileHash "$build\upstream.exe").Hash -ne $expected) { throw 'OpenCode checksum mismatch' }
  & $SevenZip x "$build\upstream.exe" "-o$build\archive" '$PLUGINSDIR\app-64.7z' -y
  Assert-ExitCode 'Extract installer'
  & $SevenZip x "$build\archive\`$PLUGINSDIR\app-64.7z" "-o$build\base" -y
  Assert-ExitCode 'Extract desktop'
  bun install --ignore-scripts --frozen-lockfile --filter '@opencode-ai/desktop'
  Assert-ExitCode 'Desktop dependencies'
  Set-Location "$repo\packages\desktop"
  $env:VAMPCODE_SIDECAR = 'prebuilt'
  $env:OPENCODE_CHANNEL = 'prod'
  bun run electron-vite build
  Assert-ExitCode 'Build desktop'
  Set-Location $PSScriptRoot
  npm.cmd ci --ignore-scripts --no-audit --no-fund
  Assert-ExitCode 'Packaging dependencies'
  node package.mjs "$build\base" "$build\stage"
  Assert-ExitCode 'Assemble desktop'
  & $NSIS /V2 "/DPAYLOAD=$build\stage\app" "/DOUTPUT=$installer" "$PSScriptRoot\setup.nsi"
  Assert-ExitCode 'Build installer'
  Get-FileHash $installer
} finally {
  Pop-Location
}
