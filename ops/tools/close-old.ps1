# Ops laptop: before a fresh start, close everything the previous launcher run left open -
# Claude Code windows (terminal, claude, its watch.mjs), auto-report windows, older launcher windows
# (and their start-session.mjs). Whole process trees are killed, so no orphan node or empty window stays.
# The launcher window running this script and its ancestors are kept.
# Usage (from ops\launch-ops.bat): powershell -NoProfile -ExecutionPolicy Bypass -File ops\tools\close-old.ps1 "%~nx0"
param([string]$Bat = 'launch-ops.bat', [switch]$DryRun)

$all = @(Get-CimInstance Win32_Process)
$byId = @{}
foreach ($p in $all) { $byId[[int]$p.ProcessId] = $p }

$keep = @{}
$id = [int]$PID
while ($id -and $byId.ContainsKey($id) -and -not $keep.ContainsKey($id)) {
  $keep[$id] = $true
  $id = [int]$byId[$id].ParentProcessId
}

function IsOld($p) {
  $c = [string]$p.CommandLine
  if ($p.Name -eq 'claude.exe' -and [string]$p.ExecutablePath -like '*ClaudeCode*') { return $true }
  if ($c -match 'claude --model') { return $true }          # cmd /k claude ... and the wt window hosting it
  if ($c -match 'auto-report\.mjs') { return $true }        # cmd /k node ops\tools\auto-report.mjs and the node
  if ($c -match 'ops[\\/]tools[\\/]watch\.mjs') { return $true }   # old Claude's auto watch
  if ($c -match 'start-session\.mjs') { return $true }      # old launcher still waiting for devices
  if ($p.Name -eq 'cmd.exe' -and ($c.Contains($Bat) -or $c -match 'launch-ops\.bat')) { return $true }  # old launcher windows
  return $false
}

$n = 0
foreach ($p in $all) {
  $pid2 = [int]$p.ProcessId
  if ($keep.ContainsKey($pid2) -or -not (IsOld $p)) { continue }
  $n++
  if ($DryRun) { Write-Output ("would close {0} {1}: {2}" -f $pid2, $p.Name, ([string]$p.CommandLine).Substring(0, [Math]::Min(90, ([string]$p.CommandLine).Length))); continue }
  & taskkill.exe /PID $pid2 /T /F 2>$null | Out-Null
}
if ($n -gt 0 -and -not $DryRun) { Write-Output "Closed $n old window/process(es)."; Start-Sleep -Seconds 2 }
