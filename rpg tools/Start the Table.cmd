@echo off
title The Lemuria Table
cd /d "%~dp0table-app"
echo Starting the Lemuria Table. Your browser opens by itself in a moment.
echo Keep this window open while you play. Close it to stop the Table.
echo.
set "QUITFLAG=%APPDATA%\Lemuria Table\quit.flag"
if exist "%QUITFLAG%" del "%QUITFLAG%"
call npm start
rem Quit was pressed in the window: close this window too.
if exist "%QUITFLAG%" (
  del "%QUITFLAG%"
  exit
)
echo.
echo The Table has stopped.
pause
