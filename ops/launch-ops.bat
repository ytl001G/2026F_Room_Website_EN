@echo off
rem Total-NPC laptop launcher. Source: ops\launch-ops.bat in the game repo - copy it to the Desktop.
rem 1) Ends the open production session and creates a new one - ops\tools\new-session.mjs.
rem    If a team is playing - running or paused - it asks y/N first. The id goes to ops\shots\current-session.txt.
rem 2) Edge: closes every open Edge window, then opens one window with 2 tabs -
rem    Studio operation page for theme planet-escape + operator chat.
rem 3) Claude Code - Opus 5.5, effort high, auto mode - in the game repo.
rem    Old Claude Code windows are closed first (ops\tools\close-old.ps1, with old auto-report and launcher windows)
rem    and Claude is started fresh - same as /clear, one conversation per team.
rem    The AI runs the auto watch itself (ops\tools\watch.mjs --events under its Monitor, ops\CLAUDE.md, start of every conversation); it only reports, fixes when the operator says).
rem    ops\tools\split-windows.ps1 then puts Edge on the left half and Claude on the right half of the screen.
rem    ops\tools\auto-report.mjs runs in its own minimized window and writes the team summary into the ops log when the game ends.
rem 4) ops\tools\start-session.mjs: waits until the 8 devices are online, resets devices and starts the session.
rem    The game clock still waits for the Studio button - only the tutorial BGM starts.
rem    An already started session is left alone.

set "EDGE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "PROD=https://rk.dshs.app/themes/3a6556e8-9990-4749-b76c-8da97307410e/operation"
set "CHAT=https://rk.dshs.app/api/sites/6b22a7ff-4c06-4868-aa7d-f1b4633f3a35/?op=1"
set "DIR=C:\Users\ADOY\Desktop\2026F_Room_Website"
set "CLAUDE_CMD=claude --model claude-opus-5-5 --effort high --permission-mode auto"

cd /d "%DIR%"
node ops\tools\new-session.mjs
if errorlevel 1 goto session_failed
set "SID="
if exist ops\shots\current-session.txt set /p SID=<ops\shots\current-session.txt
goto edge

:session_failed
echo.
echo Could not make a new production session. Use Studio: production session button.
pause

:edge
rem Close what the last run left open: Claude windows, auto-report windows, older launcher windows - whole trees.
powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%\ops\tools\close-old.ps1" "%~nx0"
tasklist /FI "IMAGENAME eq msedge.exe" /NH | find /I "msedge.exe" >nul
if errorlevel 1 goto edge_open
echo Closing open Edge windows...
taskkill /IM msedge.exe /F >nul 2>nul
timeout /t 2 /nobreak >nul
:edge_open
start "" "%EDGE%" --new-window --hide-crash-restore-bubble "%PROD%" "%CHAT%"

rem Auto report window (separate from Claude): writes the team log when the game ends.
start "auto-report" /min /d "%DIR%" cmd /k node ops\tools\auto-report.mjs

:claude_launch
set "MSG=Launcher: start the auto watch Monitor (ops/CLAUDE.md, start of every conversation) and confirm in one short line. It finds the production session by itself."
if "%SID%"=="" set "MSG=Launcher: could not make a new production session. Start the auto watch Monitor (ops/CLAUDE.md, start of every conversation), check rk session list --active --json and tell the operator in one short line."
where wt >nul 2>nul
if errorlevel 1 goto claude_cmd
start "" wt -d "%DIR%" cmd /k %CLAUDE_CMD% "%MSG%"
goto start_session
:claude_cmd
start "Claude Code" /d "%DIR%" cmd /k %CLAUDE_CMD% "%MSG%"
goto start_session

:start_session
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%\ops\tools\split-windows.ps1"
if "%SID%"=="" goto done
node ops\tools\start-session.mjs "%SID%"
if errorlevel 1 pause

:done
echo Session: %SID%
timeout /t 5 >nul
