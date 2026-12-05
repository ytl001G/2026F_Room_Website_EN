@echo off
rem Start the lever reader on the main PC. Safe to double-click any time:
rem if the LeverReader task is already running, Windows does not start a second one.
rem Without the task (setup-main-pc.bat not run yet) it runs run-forever.bat directly.
rem Works from the lever folder or as a copy anywhere else (e.g. the desktop).
setlocal
schtasks /query /tn LeverReader >nul 2>&1
if errorlevel 1 goto direct
schtasks /run /tn LeverReader >nul
echo Lever reader started - or it was already running. Look for the "Lever reader - auto restart" window.
timeout /t 4 >nul
exit /b 0
:direct
set "LEVER=%~dp0"
if exist "%LEVER%run-forever.bat" goto run
set "LEVER="
for %%D in (
  "%USERPROFILE%\2026F_Room_Website\lever"
  "%USERPROFILE%\Desktop\2026F_Room_Website\lever"
  "%USERPROFILE%\OneDrive\Desktop\2026F_Room_Website\lever"
  "%USERPROFILE%\Documents\2026F_Room_Website\lever"
  "%USERPROFILE%\Documents\GitHub\2026F_Room_Website\lever"
  "C:\2026F_Room_Website\lever"
  "D:\2026F_Room_Website\lever"
) do if not defined LEVER if exist "%%~D\run-forever.bat" set "LEVER=%%~D\"
if not defined LEVER (
  echo Lever folder not found. Run start-lever.bat from 2026F_Room_Website\lever instead.
  pause
  exit /b 1
)
:run
echo LeverReader task not found - running the reader in this window. Do not close it.
call "%LEVER%run-forever.bat"
