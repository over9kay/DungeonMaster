; Removing the Table: sagas, settings and keys always stay. Speech and pictures (several GB) go only if the
; player says so; the answer defaults to keeping them. An update (a newer Setup.exe) never asks.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also remove speech and pictures that were installed for the Table? They can take several GB.$\r$\n$\r$\nYour sagas, settings and keys are kept either way." /SD IDNO IDNO lemuria_keep_addons
    RMDir /r "$LOCALAPPDATA\Lemuria Table\addons"
    lemuria_keep_addons:
  ${endIf}
!macroend
