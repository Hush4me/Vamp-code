[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Exe,
  [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ExpectedSha,
  [string]$Screenshots,
  [string]$ScratchTemp,
  [switch]$FlipFinish,
  [switch]$CancelWelcome,
  [switch]$ShowDetails
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$QaTitle = 'Vampcode Setup UI QA'
$Exe = (Resolve-Path -LiteralPath $Exe).Path
if ([IO.Path]::GetFileName($Exe) -notmatch '(?i)vampcode.*qa.*\.exe$') { throw 'Refusing an executable that is not named Vampcode QA.' }
$ActualSha = (Get-FileHash -LiteralPath $Exe -Algorithm SHA256).Hash
if ($ActualSha -ne $ExpectedSha) { throw "Refusing installer SHA mismatch: $ActualSha" }
$TempRoot = [IO.Path]::GetFullPath($env:TEMP)
if ($ScratchTemp) {
  $TempRoot = [IO.Path]::GetFullPath($ScratchTemp)
  if (Test-Path -LiteralPath $TempRoot) { throw "QA scratch temp must be a fresh directory: $TempRoot" }
  [void][IO.Directory]::CreateDirectory($TempRoot)
}
$QaDir = Join-Path $TempRoot $QaTitle
if (Test-Path -LiteralPath $QaDir) { throw "QA directory already exists: $QaDir. Do not reuse it blindly." }

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class VampcodeSetupSmokeWin32 {
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint action, uint param, out int value, uint flags);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hwnd, StringBuilder name, int count);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool RedrawWindow(IntPtr hwnd, IntPtr rc, IntPtr rgn, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
}
'@
function Wait-For([string]$Description, [scriptblock]$Probe, [int]$TimeoutMs=20000) {
  $poll = [Diagnostics.Stopwatch]::StartNew()
  while ($poll.ElapsedMilliseconds -lt $TimeoutMs) {
    $result = & $Probe
    if ($null -ne $result -and $result -ne $false) { return $result }
    Start-Sleep -Milliseconds 80
  }
  throw "Timed out waiting for $Description."
}
function Native-Class($Element) {
  if (!$Element.Current.NativeWindowHandle) { return '' }
  $name = [Text.StringBuilder]::new(128)
  [void][VampcodeSetupSmokeWin32]::GetClassName([IntPtr]$Element.Current.NativeWindowHandle, $name, $name.Capacity)
  return $name.ToString()
}
function Matches-Control($Element,[string]$Type) {
  if (!$Type -or $Element.Current.ControlType.ProgrammaticName -eq "ControlType.$Type") { return $true }
  # Win32 NSIS can be exposed as Pane in the isolated runner.
  $class = Native-Class $Element
  if ($Type -in @('Button','CheckBox')) { return $class -ieq 'Button' }
  if ($Type -eq 'ProgressBar') { return $class -ieq 'msctls_progress32' }
  if ($Type -eq 'List') { return $class -ieq 'SysListView32' -or $class -ieq 'ListBox' }
  return $false
}
function Find-Uia($Window, [string]$Caption, [string]$Type) {
  $normalized = $Caption.Replace('&','').Trim()
  $descendants = $Window.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  foreach ($element in $descendants) {
    try {
      if (!$element.Current.IsOffscreen -and $element.Current.IsEnabled -and
          (Matches-Control $element $Type) -and
          (!$normalized -or ([string]$element.Current.Name).Replace('&','').Trim() -eq $normalized)) { return $element }
    } catch [System.Windows.Automation.ElementNotAvailableException] {}
  }
}
function Invoke-Uia($Element) {
  $pattern = $null
  if ($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
    $pattern.Invoke()
  } else {
    if ($Element.Current.NativeWindowHandle -eq 0) { throw "No invocation path for $($Element.Current.Name)" }
    [void][VampcodeSetupSmokeWin32]::SendMessage([IntPtr]$Element.Current.NativeWindowHandle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)
  }
}
function Toggle-Uia($Element) {
  $pattern = $null
  if ($Element.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pattern)) {
    $pattern.Toggle()
  } else {
    Invoke-Uia $Element
  }
}
function Get-Toggle($Element) {
  $pattern = $null
  if ($Element.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pattern)) { return $pattern.Current.ToggleState.ToString() }
  if ($Element.Current.NativeWindowHandle -ne 0) {
    switch ([VampcodeSetupSmokeWin32]::SendMessage([IntPtr]$Element.Current.NativeWindowHandle, 0x00F0, [IntPtr]::Zero, [IntPtr]::Zero).ToInt32()) {
      0 { return 'Off' }; 1 { return 'On' }; 2 { return 'Indeterminate' }
    }
  }
  throw "No toggle state implementation for $($Element.Current.Name)."
}
function Save-UiaWindow($Window, [string]$Page) {
  if (!$Screenshots) { return }
  $bounds = $Window.Current.BoundingRectangle
  if ($bounds.Width -lt 100 -or $bounds.Height -lt 100) { throw 'Window has no usable capture bounds.' }
  $bmp = New-Object Drawing.Bitmap([int]$bounds.Width, [int]$bounds.Height)
  $graphics = [Drawing.Graphics]::FromImage($bmp)
  try {
    $hdc = $graphics.GetHdc()
    try {
      $captured = [VampcodeSetupSmokeWin32]::PrintWindow([IntPtr]$Window.Current.NativeWindowHandle, $hdc, 2)
    } finally { $graphics.ReleaseHdc($hdc) }
    if (!$captured) { throw "PrintWindow failed for $Page; no screen-wide fallback is used." }
    $bmp.Save((Join-Path $Screenshots "$Page.png"), [Drawing.Imaging.ImageFormat]::Png)
  } finally { $graphics.Dispose(); $bmp.Dispose() }
}
function Compare-WelcomeMotion {
  if (!$Screenshots) { return }
  $one = [Drawing.Bitmap]::FromFile((Join-Path $Screenshots 'welcome-before.png'))
  $two = [Drawing.Bitmap]::FromFile((Join-Path $Screenshots 'welcome-after.png'))
  try {
    if ($one.Width -ne $two.Width -or $one.Height -ne $two.Height) { throw 'Welcome capture resized between frames.' }
    $changed = 0; $count = 0
    for ($x=10; $x -lt [Math]::Floor($one.Width*0.31); $x+=3) {
      for ($y=42; $y -lt $one.Height-40; $y+=3) {
        $count++
        if ($one.GetPixel($x,$y).ToArgb() -ne $two.GetPixel($x,$y).ToArgb()) { $changed++ }
      }
    }
    Write-Output "Welcome left column frame sample: $changed/$count changed pixels."
  } finally { $one.Dispose(); $two.Dispose() }
}
function Describe-Window($Window) {
  try {
    return ($Window.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) |
      ForEach-Object { if (!$_.Current.IsOffscreen) { "$($_.Current.ControlType.ProgrammaticName)/$(Native-Class $_):$($_.Current.Name)" } }) -join ' / '
  } catch { return '' }
}
if ($Screenshots) {
  $Screenshots = [IO.Path]::GetFullPath($Screenshots)
  [void][IO.Directory]::CreateDirectory($Screenshots)
}
$psi = [Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $Exe
$psi.WorkingDirectory = [IO.Path]::GetDirectoryName($Exe)
$psi.UseShellExecute = $false
if ($ScratchTemp) {
  $psi.EnvironmentVariables["TEMP"] = $TempRoot
  $psi.EnvironmentVariables["TMP"] = $TempRoot
}
$process = [Diagnostics.Process]::Start($psi)
$window = $null
try {
  $window = Wait-For 'QA-only installer wizard' {
    $process.Refresh()
    if ($process.HasExited) { throw "Installer exited before UI appeared: $($process.ExitCode)" }
    if ($process.MainWindowHandle -ne [IntPtr]::Zero) {
      $candidate = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
      if ($candidate.Current.Name -like "*$QaTitle*") { return $candidate }
    }
  }
  Write-Output "QA window: $($window.Current.Name)"
  $motionEnabled = 0
  $motionKnown = [VampcodeSetupSmokeWin32]::SystemParametersInfo(0x1042, 0, [ref]$motionEnabled, 0)
  Write-Output "Windows client-area animation flag: $motionEnabled (read ok: $motionKnown)"
  $install = Wait-For 'welcome Install button' { Find-Uia $window 'Install' 'Button' }
  Save-UiaWindow $window 'welcome-before'
  if ($Screenshots) { Start-Sleep -Milliseconds 570; Save-UiaWindow $window 'welcome-after'; Compare-WelcomeMotion }
  if ($CancelWelcome) {
    $cancel = Wait-For 'initial Cancel button' { Find-Uia $window 'Cancel' 'Button' }
    Invoke-Uia $cancel
    $confirmed = $false
    [void](Wait-For 'QA wizard to close on cancellation' {
      $process.Refresh()
      if ($process.HasExited) { return $true }
      if (!$script:confirmed) {
        $desktop = [System.Windows.Automation.AutomationElement]::RootElement
        $pidFilter = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty, $process.Id)
        $owned = $desktop.FindAll([System.Windows.Automation.TreeScope]::Children, $pidFilter)
        foreach ($ownedWindow in $owned) {
          $yes = Find-Uia $ownedWindow 'Yes' 'Button'
          if ($yes) {
            $script:confirmed = $true
            Invoke-Uia $yes
            break
          }
        }
      }
    } 8000)
    if (Test-Path -LiteralPath $QaDir) { throw 'Cancelled wizard created a QA extraction path.' }
    if (@(Get-ChildItem -LiteralPath $TempRoot -Force).Count) { throw 'Cancelled wizard did not leave its private temporary directory empty.' }
    Write-Output "PASS initial Cancel, exit=$($process.ExitCode), isolated temp empty (no extracted fixture or options record)."
    return
  }
  Invoke-Uia $install
  $progress = Wait-For 'visible native progress bar' { Find-Uia $window '' 'ProgressBar' } 8000
  Save-UiaWindow $window 'progress'
  Write-Output 'Observed progress page native bar.'
  if ($ShowDetails) {
    $detail = Wait-For 'progress Show details button' { Find-Uia $window 'Show details' 'Button' } 1000
    Invoke-Uia $detail
    $nativeLog = Wait-For 'visible native installation details list' { Find-Uia $window '' 'List' } 1200
    Save-UiaWindow $window 'details'
    Write-Output "Observed expanded native installation log: $(Native-Class $nativeLog)."
  }
  $nextClicked = $false
  $launch = Wait-For 'Launch Vampcode Preview checkbox' {
    $existing = Find-Uia $window 'Launch Vampcode Preview' 'CheckBox'
    if ($existing) { return $existing }
    if (!$script:nextClicked) {
      $next = Find-Uia $window 'Next >' 'Button'
      if ($next) {
        $script:nextClicked = $true
        Write-Host 'Observed enabled Next after native progress.'
        Invoke-Uia $next
      }
    }
  }
  $desktop = Wait-For 'Create a desktop shortcut checkbox' { Find-Uia $window 'Create a desktop shortcut' 'CheckBox' }
  $launchDefault = Get-Toggle $launch
  $desktopDefault = Get-Toggle $desktop
  if ($launchDefault -ne 'On' -or $desktopDefault -ne 'Off') { throw "Wrong finish defaults: launch=$launchDefault desktop=$desktopDefault." }
  Write-Output "Observed final defaults: launch=$launchDefault; desktop=$desktopDefault."
  Save-UiaWindow $window 'finish'
  $expectedLaunch = 1
  $expectedDesktop = 0
  if ($FlipFinish) {
    Toggle-Uia $launch
    Toggle-Uia $desktop
    [void](Wait-For 'changed finish checkbox states' { (Get-Toggle $launch) -eq 'Off' -and (Get-Toggle $desktop) -eq 'On' } 5000)
    Write-Output 'Observed switched finish choices: launch=Off; desktop=On.'
    $expectedLaunch = 0
    $expectedDesktop = 1
    Save-UiaWindow $window 'finish-switched'
  }
  $finish = Wait-For 'wizard Finish button' { Find-Uia $window 'Finish' 'Button' }
  Invoke-Uia $finish
  if (!$process.WaitForExit(15000)) { throw 'Finish did not close the installer.' }
  if ($process.ExitCode -ne 0) { throw "Non-zero setup exit code: $($process.ExitCode)." }
  $record = Join-Path $QaDir 'qa-choices.ini'
  $fixture = Join-Path $QaDir 'app\Vampcode.exe'
  if (!(Test-Path -LiteralPath $fixture -PathType Leaf)) { throw 'QA payload fixture missing.' }
  if (!(Test-Path -LiteralPath $record -PathType Leaf)) { throw 'QA finish options log missing.' }
  $ini = Get-Content -LiteralPath $record -Raw
  if ($ini -notmatch '(?mi)^\[choices\]\s*$' -or $ini -notmatch "(?mi)^launch=$expectedLaunch\s*$" -or $ini -notmatch "(?mi)^desktop=$expectedDesktop\s*$") { throw 'QA finish choices were not recorded as selected.' }
  Write-Output "QA INI recorded launch=$expectedLaunch desktop=$expectedDesktop."
  Write-Output "PASS wizard welcome, installation, and completion; no production installer used. QA root: $QaDir"
} catch {
  if ($null -ne $window) { Write-Output "Visible QA controls at failure: $(Describe-Window $window)" }
  throw
} finally {
  if (!$process.HasExited) { $process.Kill(); $process.WaitForExit() }
  $process.Dispose()
}

