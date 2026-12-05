@echo off
rem One-time setup on the main PC (Lily room). Double-click; it asks for admin rights (UAC).
rem Registers the LeverReader task (auto start at Windows logon, restarts when it dies)
rem and puts a "lever start" shortcut on the desktop. Details: setup-main-pc.ps1.
rem Works from the repo's lever folder or as a copy anywhere else (e.g. the desktop):
rem it then looks for the lever folder in the usual repo locations.
setlocal
set "LEVER=%~dp0"
if exist "%LEVER%setup-main-pc.ps1" goto found
set "LEVER="
for %%D in (
  "%USERPROFILE%\2026F_Room_Website\lever"
  "%USERPROFILE%\Desktop\2026F_Room_Website\lever"
  "%USERPROFILE%\OneDrive\Desktop\2026F_Room_Website\lever"
  "%USERPROFILE%\Documents\2026F_Room_Website\lever"
  "%USERPROFILE%\Documents\GitHub\2026F_Room_Website\lever"
  "C:\2026F_Room_Website\lever"
  "D:\2026F_Room_Website\lever"
) do if not defined LEVER if exist "%%~D\setup-main-pc.ps1" set "LEVER=%%~D\"
if not defined LEVER (
  echo Lever folder not found. Run setup-main-pc.bat from 2026F_Room_Website\lever instead.
  pause
  exit /b 1
)
:found
rem The .ps1 asks for admin rights itself (UAC) and keeps its window open at the end.
powershell -NoProfile -ExecutionPolicy Bypass -File "%LEVER%setup-main-pc.ps1"
if errorlevel 1 pause
