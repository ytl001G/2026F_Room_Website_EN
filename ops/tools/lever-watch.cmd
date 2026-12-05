@echo off
chcp 65001 >nul
title 레버 감시
cd /d "%~dp0..\.."
node ops\tools\lever-watch.mjs %*
pause
