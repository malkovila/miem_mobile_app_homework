$ErrorActionPreference = 'Stop'
$taskIdentity = [Security.Principal.WindowsIdentity]::GetCurrent()
$taskPrincipal = [Security.Principal.WindowsPrincipal]::new($taskIdentity)
if (-not $taskPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this script from PowerShell as Administrator.'
}
$taskResult = Enable-WindowsOptionalFeature -Online -FeatureName HypervisorPlatform -All -NoRestart
$taskReport = [ordered]@{
    Feature = 'HypervisorPlatform'
    RestartNeeded = [bool]$taskResult.RestartNeeded
    CompletedAt = (Get-Date).ToString('o')
}
$taskReport | ConvertTo-Json | Set-Content -LiteralPath 'D:\Android\Logs\hypervisor-setup.json' -Encoding UTF8
Write-Output ($taskReport | ConvertTo-Json)
