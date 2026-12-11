$ErrorActionPreference = 'Stop'
$taskProject = Split-Path -Parent $PSScriptRoot
$taskOldJava = $env:JAVA_HOME
$taskOldAndroid = $env:ANDROID_HOME
$taskOldDebugKey = $env:ORBIT_DEBUG_KEYSTORE
$taskCache = Join-Path $env:USERPROFILE '.cache\orbit-tools'
try {
    $taskOriginalDebugKey = Join-Path $env:USERPROFILE '.android\debug.keystore'
    if (-not $env:ORBIT_DEBUG_KEYSTORE -and (Test-Path -LiteralPath $taskOriginalDebugKey)) {
        $env:ORBIT_DEBUG_KEYSTORE = $taskOriginalDebugKey
    }
    if (-not $env:JAVA_HOME -and (Test-Path -LiteralPath 'D:\Android\Java')) {
        $env:JAVA_HOME = (Get-ChildItem -LiteralPath 'D:\Android\Java' -Directory | Select-Object -First 1).FullName
    }
    if (-not $env:ANDROID_HOME -and (Test-Path -LiteralPath 'D:\Android\Sdk')) {
        $env:ANDROID_HOME = 'D:\Android\Sdk'
    }
    if (-not $env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $taskCache 'java'))) {
        $env:JAVA_HOME = (Get-ChildItem -LiteralPath (Join-Path $taskCache 'java') -Directory | Select-Object -First 1).FullName
    }
    if (-not $env:ANDROID_HOME -and (Test-Path -LiteralPath (Join-Path $taskCache 'sdk'))) {
        $env:ANDROID_HOME = Join-Path $taskCache 'sdk'
    }
    if (-not $env:JAVA_HOME) { throw 'Set JAVA_HOME to a JDK 21 installation.' }
    if (-not $env:ANDROID_HOME) { throw 'Set ANDROID_HOME to your Android SDK (Platform 36, Build Tools 36.0.0).' }
    Push-Location -LiteralPath $taskProject
    try {
        if (-not (Test-Path -LiteralPath 'node_modules')) {
            & npm.cmd ci
            if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
        }
        & npm.cmd run sync
        if ($LASTEXITCODE -ne 0) { throw 'Web build / native sync failed.' }
        $taskErrorPreference = $ErrorActionPreference
        try {
            # Windows PowerShell can turn native stderr warnings into terminating
            # errors when output is redirected. Gradle's exit code is authoritative.
            $ErrorActionPreference = 'Continue'
            & (Join-Path $taskProject 'android\gradlew.bat') -p (Join-Path $taskProject 'android') assembleDebug lintDebug --console=plain --no-daemon
            $taskGradleExit = $LASTEXITCODE
        } finally { $ErrorActionPreference = $taskErrorPreference }
        if ($taskGradleExit -ne 0) { throw 'Android build failed.' }
        $taskDelivery = Join-Path $taskProject 'deliverables'
        New-Item -ItemType Directory -Force -Path $taskDelivery | Out-Null
        Copy-Item -LiteralPath (Join-Path $taskProject 'android\app\build\outputs\apk\debug\app-debug.apk') -Destination (Join-Path $taskDelivery 'Orbit-Android.apk') -Force
        Write-Output "APK: $(Join-Path $taskDelivery 'Orbit-Android.apk')"
    } finally { Pop-Location }
} finally {
    $env:JAVA_HOME = $taskOldJava
    $env:ANDROID_HOME = $taskOldAndroid
    $env:ORBIT_DEBUG_KEYSTORE = $taskOldDebugKey
}
