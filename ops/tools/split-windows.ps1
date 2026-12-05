# Ops laptop: Edge on the left half, Claude Code (terminal) on the right half of the main screen.
# Started by ops\launch-ops.bat in the background; waits up to 40 s for both windows.
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
}
"@
[W]::SetProcessDPIAware() | Out-Null
Add-Type -AssemblyName System.Windows.Forms
$a = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$half = [int]($a.Width / 2)

function Win($names, $title) {
  Get-Process -Name $names -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne 0 -and (-not $title -or $_.MainWindowTitle -match $title) } |
    Sort-Object StartTime -Descending | Select-Object -First 1
}
function Place($p, $x) {
  [W]::ShowWindow($p.MainWindowHandle, 9) | Out-Null   # restore if maximized
  [W]::SetWindowPos($p.MainWindowHandle, [IntPtr]::Zero, $a.X + $x, $a.Y, $half, $a.Height, 0x0040) | Out-Null
}

$edge = $null; $term = $null
for ($i = 0; $i -lt 40 -and -not ($edge -and $term); $i++) {
  Start-Sleep -Seconds 1
  if (-not $edge) { $edge = Win 'msedge' '' }
  if (-not $term) { $term = Win 'WindowsTerminal' ''; if (-not $term) { $term = Win @('cmd', 'conhost') 'Claude|claude' } }
}
Start-Sleep -Seconds 2   # let both finish their own first resize
if ($edge) { Place $edge 0 }
if ($term) { Place $term $half }
