# Starts the exe, waits until its page is open, then watches every TCP connection of the exe and of the
# browser window it opened. Any connection to another computer fails the build.
param([Parameter(Mandatory)][string]$Exe, [int]$Seconds = 40)
$ErrorActionPreference = 'Stop'
$app = Start-Process -FilePath (Resolve-Path $Exe) -PassThru
$local = @('127.0.0.1', '::1', '0.0.0.0', '::'); $outside = @{}; $opened = $false
$end = (Get-Date).AddSeconds($Seconds)
while ((Get-Date) -lt $end) {
  $ids = @($app.Id) + @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*PDF-Editor*window*' } | ForEach-Object ProcessId)
  foreach ($c in Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess }) {
    if ($c.RemoteAddress -eq '127.0.0.1' -and $c.RemotePort -ge 47613 -and $c.RemotePort -le 47620 -and $c.State -eq 'Established') { $opened = $true }
    if ($local -notcontains $c.RemoteAddress) { $outside["$($c.RemoteAddress):$($c.RemotePort) $((Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue).Name)"] = 1 }
  }
  Start-Sleep -Milliseconds 250
}
if ($app.HasExited) { Write-Error "The program ended early with code $($app.ExitCode)" }
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*PDF-Editor*window*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
$app | Stop-Process -Force -ErrorAction SilentlyContinue
if (-not $opened) { Write-Error 'The editor window never opened its page, so nothing was proven.' }
if ($outside.Count) { Write-Error "Connections to other computers: $($outside.Keys -join ', ')" }
Write-Host "Watched for $Seconds seconds. Only this computer was contacted."
