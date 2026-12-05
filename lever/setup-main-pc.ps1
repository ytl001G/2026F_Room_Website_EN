﻿# 메인 PC(릴리의 방) 한 번만: 레버 리더 자동 실행. setup-main-pc.bat이 부르고, 관리자 권한은 스스로 받는다.
#  1) 예약 작업 LeverReader — Windows 로그인 때 run-forever.bat(꺼지면 3초 뒤 다시 켜는 레버 리더)을 띄운다.
#     이미 돌고 있으면 새로 띄우지 않는다(IgnoreNew).
#  2) 바탕화면 바로가기 「레버 켜기」 → start-lever.bat(작업을 실행 — 이미 돌고 있으면 그대로).
#  3) 예전 판이 만든 원격 설정(방화벽 RK-Lever-*, LocalAccountTokenFilterPolicy)을 지운다 — 원격 켜기는 쓰지 않는다.
$ErrorActionPreference = 'Stop'
# 관리자 권한이 없으면 스스로 관리자 창으로 다시 띄운다(바탕화면 복사본 등 경로에 공백이 있어도 되게 PowerShell에서 직접).
$me = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell -Verb RunAs -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  exit 0
}
try {
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$bat = Join-Path $dir 'run-forever.bat'
$start = Join-Path $dir 'start-lever.bat'
if (-not (Test-Path $bat)) { throw "run-forever.bat이 없습니다: $bat (git pull 했는지 확인)" }

# 화면에 로그인한 사람(관리자 권한을 다른 계정으로 받았어도 그 사람 화면에 창이 떠야 한다)
$user = (Get-CimInstance Win32_ComputerSystem).UserName
if (-not $user) { $user = "$env:USERDOMAIN\$env:USERNAME" }
Write-Host "레버 리더를 띄울 계정: $user"

# 1) 예약 작업
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$bat`"" -WorkingDirectory $dir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'LeverReader' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host '[1/3] 예약 작업 LeverReader 등록 — 로그인하면 레버 리더가 저절로 켜집니다.'

# 2) 바탕화면 바로가기(로그인한 사람의 바탕화면)
try {
  $sam = $user.Split('\')[-1]
  $prof = (Get-CimInstance Win32_UserProfile | Where-Object { $_.LocalPath -like "*\$sam" } | Select-Object -First 1).LocalPath
  $desk = if ($prof) { Join-Path $prof 'Desktop' } else { [Environment]::GetFolderPath('Desktop') }
  $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk '레버 켜기.lnk'))
  $lnk.TargetPath = $start
  $lnk.WorkingDirectory = $dir
  $lnk.Description = '레버 리더 켜기(이미 켜져 있으면 그대로)'
  $lnk.Save()
  Write-Host "[2/3] 바탕화면 바로가기 「레버 켜기」: $desk"
} catch { Write-Warning "바로가기를 만들지 못했습니다: $($_.Exception.Message) — $start 를 직접 더블클릭하면 됩니다." }

# 3) 예전 판의 원격 설정 되돌리기
Get-NetFirewallRule -Name 'RK-Lever-*' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
Remove-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' -Name LocalAccountTokenFilterPolicy -ErrorAction SilentlyContinue
Write-Host '[3/3] 원격 설정(있었다면) 지움.'

# 손으로 켜 둔 레버 리더(node reader.mjs)가 있으면 닫고 예약 작업으로 다시 켠다 — 두 개가 같이 돌면 안 된다.
$running = (Get-ScheduledTask -TaskName 'LeverReader').State -eq 'Running'
if (-not $running) {
  $old = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*reader.mjs*' }
  foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force; Write-Host "기존 레버 리더(node $($p.ProcessId))를 닫았습니다." }
  Start-ScheduledTask -TaskName 'LeverReader'
  Write-Host '레버 리더를 켰습니다(검은 창 "Lever reader - auto restart"). 이 창은 닫지 마세요.'
} else {
  Write-Host '레버 리더가 이미 예약 작업으로 돌고 있습니다.'
}
} catch {
  Write-Host ''
  Write-Host "실패: $($_.Exception.Message)" -ForegroundColor Red
} finally {
  Write-Host ''
  Read-Host '엔터를 누르면 창이 닫힙니다'
}
