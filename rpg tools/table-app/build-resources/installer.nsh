; Removing the Table: sagas, settings and keys always stay. Speech and pictures (several GB, with their models)
; go only if the player says so; the answer defaults to keeping them. An update (a newer Setup.exe) and a
; silent removal (/S) never ask and keep them.
!ifdef BUILD_UNINSTALLER
  Var /GLOBAL lemuriaRemoveAddons

  ; The one-click uninstaller turns silent before the removal starts, so the question is asked here, at its start.
  !macro customUnInit
    StrCpy $lemuriaRemoveAddons "no"
    ${ifNot} ${isUpdated}
      ${GetParameters} $R0
      ClearErrors
      ${GetOptions} $R0 "/S" $R1
      ${If} ${Errors}
        SetSilent normal
        MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also remove speech and pictures that were installed for the Table? They can take several GB.$\r$\n$\r$\nYour sagas, settings and keys are kept either way." IDNO +2
        StrCpy $lemuriaRemoveAddons "yes"
        SetSilent silent
      ${EndIf}
    ${endIf}
  !macroend

  !macro customUnInstall
    ${If} $lemuriaRemoveAddons == "yes"
      RMDir /r "$LOCALAPPDATA\Lemuria Table\addons"
    ${EndIf}
  !macroend
!endif
