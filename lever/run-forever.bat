@echo off
rem Lever reader that restarts itself. Started by the LeverReader scheduled task (setup-main-pc.bat)
rem at Windows logon, or remotely from the operator laptop (ops\tools\lever-restart.mjs).
rem Closing this window stops the reader - the laptop can start it again remotely.
title Lever reader - auto restart - do not close
cd /d "%~dp0"
:loop
echo.
echo [%date% %time%] starting lever reader
node reader.mjs lever
echo [%date% %time%] lever reader stopped - restarting in 3 seconds
timeout /t 3 /nobreak >nul
goto loop
