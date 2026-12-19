; The frame artwork and the native controls use the same obsidian background.
!include "nsDialogs.nsh"
!define VC_BG "100E13"
!define VC_FG "F7F1F3"
!define VC_MUTED "C6B5BF"
!define VC_ACCENT "FF6587"
Var VcPage
Var VcArt
Var VcBitmap
Var VcMotionFrame
Var VcMotionTicks
Var VcTitleFont
Var VcChoiceLaunch
Var VcChoiceDesktop
Var VcLaunch

!macro VcLabel Y HEIGHT TEXT COLOR
  ${NSD_CreateLabel} 38% ${Y} 57% ${HEIGHT} "${TEXT}"
  Pop $0
  SetCtlColors $0 ${COLOR} ${VC_BG}
!macroend

Function VcStopMotion
  ${NSD_KillTimer} VcMotionTick
  ${If} $VcBitmap P<> 0
    ${NSD_ClearBitmap} $VcArt
    ${NSD_FreeBitmap} $VcBitmap
    StrCpy $VcBitmap 0
  ${EndIf}
FunctionEnd

Function VcDrawFrame
  IntFmt $1 "%02u" $VcMotionFrame
  StrCpy $2 $VcBitmap
  ${NSD_SetStretchedBitmap} $VcArt "$PLUGINSDIR\motion\frame$1.bmp" $VcBitmap
  ${NSD_FreeBitmap} $2
FunctionEnd

Function VcMotionTick
  IntOp $VcMotionFrame $VcMotionFrame + 1
  IntOp $VcMotionFrame $VcMotionFrame & 15
  Call VcDrawFrame
  IntOp $VcMotionTicks $VcMotionTicks + 1
  ${If} $VcMotionTicks >= 32
    ${NSD_KillTimer} VcMotionTick
  ${EndIf}
FunctionEnd

Function VcSurface
  nsDialogs::Create 1044
  Pop $VcPage
  ${If} $VcPage == error
    Abort
  ${EndIf}
  SetCtlColors $VcPage ${VC_FG} ${VC_BG}
  ${NSD_CreateBitmap} 0 0 33% 100% ""
  Pop $VcArt
  StrCpy $VcMotionFrame 0
  StrCpy $VcMotionTicks 0
  StrCpy $VcBitmap 0
  Call VcDrawFrame
  ; SPI_GETCLIENTAREAANIMATION respects Windows' "Animation effects" setting.
  System::Call 'user32::SystemParametersInfoW(i 0x1042, i 0, *i .r0, i 0)i.r1'
  !ifdef SETUP_QA_ANIMATE
    !ifndef SETUP_QA
      !error "SETUP_QA_ANIMATE is only available in a dummy setup build"
    !endif
    ${NSD_CreateTimer} VcMotionTick 115
  !else
    ${If} $1 != 0
    ${AndIf} $0 != 0
      ${NSD_CreateTimer} VcMotionTick 115
    ${EndIf}
  !endif
FunctionEnd

Function VcWelcome
  Call VcSurface
  GetDlgItem $1 $HWNDPARENT 1
  SendMessage $1 ${WM_SETTEXT} 0 "STR:Install"
  !insertmacro VcLabel 16% 29u "Install Vampcode" ${VC_FG}
  SendMessage $0 ${WM_SETFONT} $VcTitleFont 1
  !insertmacro VcLabel 39% 32u "The Preview installs next to your existing app. It leaves your projects, chats, and settings alone." ${VC_MUTED}
  !insertmacro VcLabel 70% 12u "OpenCode 2.6.4  /  Windows x64" ${VC_ACCENT}
  !insertmacro VcLabel 81% 22u "Setup adds Vampcode Preview to the Start menu." ${VC_MUTED}
  nsDialogs::Show
FunctionEnd

Function VcFinish
  Call VcSurface
  GetDlgItem $1 $HWNDPARENT 1
  SendMessage $1 ${WM_SETTEXT} 0 "STR:Finish"
  !insertmacro VcLabel 16% 29u "Vampcode is ready" ${VC_FG}
  SendMessage $0 ${WM_SETFONT} $VcTitleFont 1
  !insertmacro VcLabel 39% 25u "Open a project folder in Vampcode Preview to start a session." ${VC_MUTED}
  ${NSD_CreateCheckbox} 38% 62% 57% 16u "Launch Vampcode Preview"
  Pop $VcChoiceLaunch
  ; Un-themed native checkboxes honor the requested foreground; their labels remain real and focusable.
  System::Call 'uxtheme::SetWindowTheme(p $VcChoiceLaunch,w " ",w " ")'
  SetCtlColors $VcChoiceLaunch ${VC_FG} ${VC_BG}
  ${NSD_Check} $VcChoiceLaunch
  ${NSD_CreateCheckbox} 38% 75% 57% 16u "Create a desktop shortcut"
  Pop $VcChoiceDesktop
  System::Call 'uxtheme::SetWindowTheme(p $VcChoiceDesktop,w " ",w " ")'
  SetCtlColors $VcChoiceDesktop ${VC_FG} ${VC_BG}
  ${NSD_Uncheck} $VcChoiceDesktop
  nsDialogs::Show
FunctionEnd

Function VcFinishLeave
  ${NSD_GetState} $VcChoiceLaunch $VcLaunch
  ${NSD_GetState} $VcChoiceDesktop $0
  !ifdef SETUP_QA
    WriteINIStr "$INSTDIR\qa-choices.ini" "choices" "launch" "$VcLaunch"
    WriteINIStr "$INSTDIR\qa-choices.ini" "choices" "desktop" "$0"
  !else
    ${If} $0 == ${BST_CHECKED}
      Call DesktopShortcut
    ${EndIf}
    ${If} $VcLaunch == ${BST_CHECKED}
      ExecShell "open" "$INSTDIR\app\Vampcode.exe" "" SW_SHOWNORMAL
    ${EndIf}
  !endif
  Call VcStopMotion
FunctionEnd

Function VcProgress
  !insertmacro MUI_HEADER_TEXT "Installing Vampcode Preview" "Setting up the app and OpenCode 2.6.4."
  SetCtlColors $mui.Header.Text ${VC_FG} ${VC_BG}
  SetCtlColors $mui.Header.SubText ${VC_MUTED} ${VC_BG}
  SetCtlColors $mui.Header.Background ${VC_FG} ${VC_BG}
  SetDetailsPrint listonly
  SendMessage $mui.InstFilesPage.Text ${WM_SETTEXT} 0 "STR:Copying application files..."
  SetCtlColors $mui.InstFilesPage ${VC_FG} ${VC_BG}
  SetCtlColors $mui.InstFilesPage.Text ${VC_FG} ${VC_BG}
  ; The native bar reports real extraction progress. Use custom colors without animating the number.
  System::Call 'uxtheme::SetWindowTheme(p $mui.InstFilesPage.ProgressBar,w " ",w " ")'
  SendMessage $mui.InstFilesPage.ProgressBar 0x0409 0 0x00623AFF
  SendMessage $mui.InstFilesPage.ProgressBar 0x2001 0 0x002F242B
FunctionEnd

Function VcGuiInit
  SetCtlColors $HWNDPARENT ${VC_FG} ${VC_BG}
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT,i 20,*i 1,i 4)'
  System::Call 'gdi32::CreateFontW(i -28,i 0,i 0,i 0,i 700,i 0,i 0,i 0,i 1,i 0,i 0,i 5,i 0,w "Segoe UI")p.s'
  Pop $VcTitleFont
FunctionEnd

Function .onGUIEnd
  ${If} $VcTitleFont P<> 0
    System::Call 'gdi32::DeleteObject(p $VcTitleFont)'
  ${EndIf}
FunctionEnd
