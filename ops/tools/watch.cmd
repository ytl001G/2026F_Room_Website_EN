@echo off
chcp 65001 >nul
title auto-watch 자동 감시
cd /d "%~dp0..\.."
node ops\tools\watch.mjs %*
pause
