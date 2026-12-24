# Builds two copies of the game for the screen tests in dev\out\screens:
# play.html is the real game, fake.html has a pretend lobby (fake-lobby.js) that the tests control.
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot)
$work = "$root\dev\out\screens"
Remove-Item "$work\src" -Recurse -Force -ErrorAction SilentlyContinue
[void][IO.Directory]::CreateDirectory($work)
Copy-Item "$root\src" "$work\src" -Recurse -Force
foreach ($name in 'index.html', 'build.ps1') { Copy-Item "$root\$name" "$work\$name" -Force }
& "$work\build.ps1" index.html play.html
Copy-Item "$PSScriptRoot\fake-lobby.js" "$work\src\net\lobby.js" -Force
& "$work\build.ps1" index.html fake.html
