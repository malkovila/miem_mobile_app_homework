param([switch]$Headless, [switch]$NoInstall)
$ErrorActionPreference = 'Stop'
$taskProject = Split-Path -Parent $PSScriptRoot
$taskSdk = 'D:\Android\Sdk'
$taskAvd = 'Orbit_Pixel_Android_16'
$taskSerial = 'emulator-5554'
$env:ANDROID_HOME = $taskSdk
$env:ANDROID_AVD_HOME = 'D:\Android\Avd'
$env:ANDROID_USER_HOME = 'D:\Android\User'
$env:ANDROID_EMULATOR_HOME = 'D:\Android\User'
$env:TEMP = 'D:\Android\Temp'
$env:TMP = $env:TEMP
$taskEmulator = Join-Path $taskSdk 'emulator\emulator.exe'
$taskAdb = Join-Path $taskSdk 'platform-tools\adb.exe'
if (-not (Test-Path -LiteralPath $taskEmulator)) { throw 'Android Emulator is not installed at D:\Android\Sdk.' }
$taskAcceleration = & $taskEmulator -accel-check 2>&1
if ($LASTEXITCODE -ne 0) { throw "Hardware acceleration is unavailable. Enable Windows Hypervisor Platform and restart Windows if requested. Details: $taskAcceleration" }
$taskDevices = & $taskAdb devices
if ($taskDevices -match '^emulator-5554\s+device') {
    $taskRunningAvd = (& $taskAdb -s $taskSerial emu avd name | Select-Object -First 1)
    if ($taskRunningAvd -ne $taskAvd) { throw "Port 5554 belongs to $taskRunningAvd. Close that emulator before starting Orbit." }
}
if (-not ($taskDevices -match '^emulator-5554\s+device')) {
    $taskArguments = @('-avd', $taskAvd, '-port', '5554', '-no-boot-anim', '-no-metrics', '-gpu', 'auto')
    if ($Headless) { $taskArguments += '-no-window' }
    $taskWindow = if ($Headless) { 'Hidden' } else { 'Normal' }
    $taskProcess = Start-Process -FilePath $taskEmulator -ArgumentList $taskArguments -PassThru -WindowStyle $taskWindow -RedirectStandardOutput 'D:\Android\Logs\emulator.stdout.log' -RedirectStandardError 'D:\Android\Logs\emulator.stderr.log'
    $taskProcess.Id | Set-Content -LiteralPath 'D:\Android\Logs\emulator.pid'
}
$taskDeadline = (Get-Date).AddMinutes(5)
do {
    try { $taskBoot = (& $taskAdb -s $taskSerial shell getprop sys.boot_completed 2>$null) } catch { $taskBoot = '' }
    if ($taskBoot -eq '1') { break }
    if ((Get-Date) -gt $taskDeadline) { throw 'Android did not finish booting. See D:\Android\Logs\emulator.stderr.log.' }
    Start-Sleep -Seconds 2
} while ($true)
& $taskAdb -s $taskSerial shell input keyevent 82 | Out-Null
if (-not $NoInstall) {
    $taskApk = Join-Path $taskProject 'deliverables\Orbit-Android.apk'
    if (-not (Test-Path -LiteralPath $taskApk)) { throw 'Orbit APK is missing. Run scripts/build-android.ps1 first.' }
    & $taskAdb -s $taskSerial install -r $taskApk
    if ($LASTEXITCODE -ne 0) { throw 'Orbit APK installation failed.' }
}
& $taskAdb -s $taskSerial shell am start -n 'space.orbit.focus/.MainActivity'
if ($LASTEXITCODE -ne 0) { throw 'Orbit did not start.' }
Write-Output 'Orbit is running on Android 16. Emulator and virtual disk are stored on D:.'
