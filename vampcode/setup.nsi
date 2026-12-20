Unicode True
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID zlib
!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"

!define APPID "io.vampcode.desktop.safe-skills-preview"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"
!ifdef SETUP_QA
  !define HOME "$TEMP\Vampcode Setup UI QA"
!else
  !define HOME "$LOCALAPPDATA\Programs\Vampcode Safe Skills Preview"
!endif
!if ! /FileExists "${PAYLOAD}\Vampcode.exe"
  !error "PAYLOAD must contain Vampcode.exe"
!endif

!ifdef SETUP_QA
  Name "Vampcode Setup UI QA"
  Caption "Vampcode Setup UI QA"
!else
  Name "Vampcode Safe Skills Preview"
  Caption "Vampcode Safe Skills Preview Setup"
!endif
OutFile "${OUTPUT}"
InstallDir "${HOME}"
BrandingText "Vampcode by vice"
VIProductVersion "1.4.2.0"
VIAddVersionKey "ProductName" "Vampcode"
VIAddVersionKey "CompanyName" "vice and Vampcode contributors"
VIAddVersionKey "Comments" "Vampcode by vice | https://github.com/Hush4me/Vamp-code"
VIAddVersionKey "FileDescription" "Vampcode for Windows Setup"
VIAddVersionKey "FileVersion" "1.4.2"
VIAddVersionKey "LegalCopyright" "Vampcode and OpenCode contributors"
InstallColors F8F7F7 0D0D10
!define MUI_ICON "art\vampcode.ico"
!define MUI_UNICON "art\vampcode.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "art\header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "art\sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "art\sidebar.bmp"
!define MUI_BGCOLOR "0D0D10"
!define MUI_TEXTCOLOR "F8F7F7"
!ifndef MOTION
  !error "MOTION must point to the generated installer BMP frames"
!endif
!define MUI_INSTFILESPAGE_COLORS "F8F7F7 100E13"
Page custom VcWelcome VcStopMotion
!define MUI_PAGE_CUSTOMFUNCTION_SHOW VcProgress
!insertmacro MUI_PAGE_INSTFILES
Page custom VcFinish VcFinishLeave
!define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes Vampcode and its shortcuts. Your projects, sessions and settings will stay on this computer."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!define MUI_CUSTOMFUNCTION_GUIINIT VcGuiInit
!insertmacro MUI_LANGUAGE "English"
!include "installer-ui.nsh"

Function .onInit
  ${GetParameters} $0
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    Sleep 2500
  ${EndIf}
  ClearErrors
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP|MB_OK "Vampcode needs 64-bit Windows." /SD IDOK
    Abort
  ${EndIf}
  StrCpy $INSTDIR "${HOME}"
  SetRegView 64
  InitPluginsDir
  SetOutPath "$PLUGINSDIR\motion"
  File "${MOTION}\frame*.bmp"
  SetOutPath "$TEMP"
FunctionEnd

Function DesktopShortcut
  ClearErrors
  CreateShortcut "$DESKTOP\Vampcode Safe Skills Preview.lnk" "$INSTDIR\app\Vampcode.exe"
  ${IfNot} ${Errors}
    WriteRegDWORD HKCU "${KEY}" "DesktopShortcut" 1
  ${EndIf}
FunctionEnd

Section
  SetAutoClose true
  SetOutPath "$INSTDIR\app"
  !ifdef SETUP_QA
    Sleep 900
  !endif
  File /r "${PAYLOAD}\*"
  !ifdef SETUP_QA
    Sleep 1200
  !endif
  !ifndef SETUP_QA
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Vampcode Safe Skills Preview.lnk" "$INSTDIR\app\Vampcode.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Vampcode Safe Skills Preview"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.4.2"
  WriteRegStr HKCU "${KEY}" "Publisher" "vice and Vampcode contributors"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\app\Vampcode.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${GetParameters} $0
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\app\Vampcode.exe"'
  ${EndIf}
  ClearErrors
  !endif
SectionEnd

Section "Uninstall"
  SetRegView 64
  StrCpy $INSTDIR "${HOME}"
  ClearErrors
  Delete "$INSTDIR\app\Vampcode.exe"
  ${If} ${Errors}
    MessageBox MB_ICONSTOP|MB_OK "Close Vampcode and run the uninstaller again." /SD IDOK
    Abort
  ${EndIf}
  ; Generate the exact removal list at compile time. Leave foreign files and nonempty folders alone.
  !tempfile LIST
  !searchreplace SRC "${PAYLOAD}" "'" "''"
  !searchreplace DST "${LIST}" "'" "''"
  !system `powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; Set-Location -LiteralPath '${SRC}'; $base=(Get-Location).Path; Get-ChildItem -Recurse -Force | Sort-Object FullName -Descending | ForEach-Object { $rel=$_.FullName.Substring($base.Length); if($rel.Contains([char]36)){throw $rel}; $op=if($_.PSIsContainer){'RMDir'}else{'Delete'}; $op+' '+[char]34+[char]36+'INSTDIR\app'+$rel+[char]34 } | Set-Content -Encoding UTF8 -LiteralPath '${DST}'"` = 0
  !include "${LIST}"
  !delfile "${LIST}"
  RMDir "$INSTDIR\app"
  Delete "$SMPROGRAMS\Vampcode Safe Skills Preview.lnk"
  ReadRegDWORD $0 HKCU "${KEY}" "DesktopShortcut"
  ${If} $0 == 1
    Delete "$DESKTOP\Vampcode Safe Skills Preview.lnk"
  ${EndIf}
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd


