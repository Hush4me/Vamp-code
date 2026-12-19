Unicode True
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID zlib
!include "MUI2.nsh"
!include "x64.nsh"

!define APPID "io.vampcode.desktop"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"
!define HOME "$LOCALAPPDATA\Programs\Vampcode"
!if ! /FileExists "${PAYLOAD}\Vampcode.exe"
  !error "PAYLOAD must contain Vampcode.exe"
!endif

Name "Vampcode"
OutFile "${OUTPUT}"
InstallDir "${HOME}"
BrandingText "Vampcode  1.3.0"
VIProductVersion "1.3.0.0"
VIAddVersionKey "ProductName" "Vampcode"
VIAddVersionKey "FileDescription" "Vampcode for Windows Setup"
VIAddVersionKey "FileVersion" "1.3.0"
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
!define MUI_WELCOMEPAGE_TITLE "Install Vampcode"
!define MUI_WELCOMEPAGE_TEXT "Setup installs Vampcode for your Windows account and adds it to the Start menu.$\r$\n$\r$\nClose Vampcode before you continue. Your projects and settings stay where they are."
!define MUI_WELCOMEPAGE_TITLE_3LINES
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Vampcode is ready"
!define MUI_FINISHPAGE_TEXT "Open a project folder in Vampcode to start a session."
!define MUI_FINISHPAGE_RUN "$INSTDIR\app\Vampcode.exe"
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Create a desktop shortcut"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION DesktopShortcut
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes Vampcode and its shortcuts. Your projects, sessions and settings will stay on this computer."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP|MB_OK "Vampcode needs 64-bit Windows." /SD IDOK
    Abort
  ${EndIf}
  StrCpy $INSTDIR "${HOME}"
  SetRegView 64
FunctionEnd

Function DesktopShortcut
  ClearErrors
  CreateShortcut "$DESKTOP\Vampcode.lnk" "$INSTDIR\app\Vampcode.exe"
  ${IfNot} ${Errors}
    WriteRegDWORD HKCU "${KEY}" "DesktopShortcut" 1
  ${EndIf}
FunctionEnd

Section
  SetOutPath "$INSTDIR\app"
  File /r "${PAYLOAD}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Vampcode.lnk" "$INSTDIR\app\Vampcode.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Vampcode"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.3.0"
  WriteRegStr HKCU "${KEY}" "Publisher" "Vampcode"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\app\Vampcode.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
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
  Delete "$SMPROGRAMS\Vampcode.lnk"
  ReadRegDWORD $0 HKCU "${KEY}" "DesktopShortcut"
  ${If} $0 == 1
    Delete "$DESKTOP\Vampcode.lnk"
  ${EndIf}
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
