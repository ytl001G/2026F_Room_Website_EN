@echo off
rem ASCII only: cmd misreads UTF-8 Korean in .bat lines after chcp 65001.
rem Rebuilds html + docx from the md sources, then opens the three guides (build-guides.mjs --open).
chcp 65001 >nul
cd /d "%~dp0"
for /d %%d in (*) do if exist "%%d\build-guides.mjs" node "%%d\build-guides.mjs" --open
echo.
pause
