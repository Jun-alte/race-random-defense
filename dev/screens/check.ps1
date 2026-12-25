# Runs every check of the game and prints one line per check: how many passed, and what failed.
# Each one waits for one of the two test slots by itself (dev/gentle.ps1), so all of them can be started at once.
#   powershell -NoProfile -ExecutionPolicy Bypass -File dev\screens\check.ps1 [-Only local,play]
param([string[]]$Only = @())
$ErrorActionPreference = 'Stop'
$Only = @($Only | ForEach-Object { $_.Split(',') })
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8
$c = Split-Path (Split-Path $PSScriptRoot)
$k = $PSScriptRoot
$clock = [Diagnostics.Stopwatch]::StartNew()
& powershell -NoProfile -ExecutionPolicy Bypass -File "$k\sync.ps1" | Out-Null
foreach ($name in 'save', 'rules') { & powershell -NoProfile -ExecutionPolicy Bypass -File "$c\build.ps1" "dev/$name.html" "dev/out/$name.html" | Out-Null }
$jobs = [ordered]@{
  'play-01'   = "& '$k\run.ps1' -Name play -Size 1280x720 -Page play -Before 'window.PAIR=0;'"
  'play-1'    = "& '$k\run.ps1' -Name play -Size 1366x768 -Page play -Before 'window.PAIR=1;'"
  'play-2'    = "& '$k\run.ps1' -Name play -Size 1600x900 -Page play -Before 'window.PAIR=2;'"
  'play-3'    = "& '$k\run.ps1' -Name play -Size 1568x705 -Page play -Before 'window.PAIR=3;'"
  'duo'       = "& '$k\duo.ps1'"
  'online'    = "& '$k\run.ps1' -Name online -Size 1568x705 -Page fake -Room"
  'local-a'   = "& '$k\run.ps1' -Name local -Size 1568x705 -Page fake"
  'local-b'   = "& '$k\run.ps1' -Name local -Size 1366x768 -Page fake"
  'four'      = "& '$k\run.ps1' -Name four -Size 1600x900 -Page fake -Room"
  'foe'       = "& '$k\run.ps1' -Name foe -Size 1280x720 -Page fake -Room"
  'cards-a'   = "& '$k\run.ps1' -Name cards -Size 1024x680 -Page fake"
  'cards-b'   = "& '$k\run.ps1' -Name cards -Size 1366x768 -Page fake"
  'arms-a'    = "& '$k\run.ps1' -Name arms -Size 1024x680 -Page fake"
  'arms-b'    = "& '$k\run.ps1' -Name arms -Size 1366x768 -Page fake"
  'wide-local' = "& '$k\run.ps1' -Name local -Size 1024x680 -Page fake -Font 'Malgun Gothic'"
  'wide-arms' = "& '$k\run.ps1' -Name arms -Size 1024x680 -Page fake -Font 'Malgun Gothic'"
  'wide-cards' = "& '$k\run.ps1' -Name cards -Size 1024x680 -Page fake -Font 'Malgun Gothic'"
  'wide-online' = "& '$k\run.ps1' -Name online -Size 1366x768 -Page fake -Font 'Malgun Gothic' -Room"
  'wide-field' = "& '$k\run.ps1' -Name field -Size 1024x680 -Page fake -Font 'Malgun Gothic' -Room"
  'field-a'   = "& '$k\run.ps1' -Name field -Size 1600x900 -Page fake -Room"
  'field-b'   = "& '$k\run.ps1' -Name field -Size 1024x680 -Page fake -Room"
  'field-c'   = "& '$k\run.ps1' -Name field -Size 1568x705 -Page fake -Room"
  'mishap'    = "& '$k\run.ps1' -Name mishap -Size 1366x768 -Page fake -Room"
  'monkey-a'  = "& '$k\run.ps1' -Name monkey -Size 1366x768 -Page fake -Before 'window.SEED=1;' -Room"
  'monkey-b'  = "& '$k\run.ps1' -Name monkey -Size 1024x680 -Page fake -Before 'window.SEED=2;' -Room"
  'small'     = "& '$k\run.ps1' -Name local -Size 1024x680 -Page fake"
  'many'      = "& '$k\small.ps1' -Name many"
  'rate'      = "& '$k\small.ps1' -Name rate"
  'hot'       = "& '$k\small.ps1' -Name hot -Size 1568x705"
  'old'       = "& '$k\small.ps1' -Name old"
  'save-0'    = "& '$c\dev\shot.ps1' '$c\dev\out\save.html' -Hash 0 -Text"
  'save-1'    = "& '$c\dev\shot.ps1' '$c\dev\out\save.html' -Hash 1 -Text"
  'save-2'    = "& '$c\dev\shot.ps1' '$c\dev\out\save.html' -Hash 2 -Text"
  'save-3'    = "& '$c\dev\shot.ps1' '$c\dev\out\save.html' -Hash 3 -Text"
  'save-rest' = "& '$c\dev\shot.ps1' '$c\dev\out\save.html' -Hash rest -Text"
  'same'      = "& '$c\dev\shot.ps1' '$c\dev\out\rules.html' -Hash test=same -Text"
}
$logs = "$c\dev\out\screens\log"
[void][IO.Directory]::CreateDirectory($logs)
$running = [ordered]@{}
foreach ($name in $jobs.Keys) {
  if ($Only.Count -and -not ($Only | Where-Object { $name -like "$_*" })) { continue }
  $script = "$logs\$name.ps1"
  [IO.File]::WriteAllText($script, $jobs[$name], (New-Object System.Text.UTF8Encoding($true)))
  $running[$name] = Start-Process powershell -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $script -RedirectStandardOutput "$logs\$name.txt" -RedirectStandardError "$logs\$name.err"
}
foreach ($name in $running.Keys) {
  if (-not $running[$name].WaitForExit([Math]::Max(1000, 560000 - $clock.ElapsedMilliseconds))) { "$name : not finished"; continue }
  $text = [IO.File]::ReadAllText("$logs\$name.txt", $utf8)
  $error1 = [IO.File]::ReadAllText("$logs\$name.err", $utf8).Trim()
  $lines = @($text.Split("`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  $passed = @($lines | Where-Object { $_ -match '^PASS' }).Count
  $rest = @($lines | Where-Object { $_ -notmatch '^PASS' -and $_ -notmatch '^== ' })
  "[$name] PASS $passed | $($rest -join ' | ')"
  if ($error1) { "  error: $($error1.Substring(0, [Math]::Min(400, $error1.Length)))" }
}
"total $([int]$clock.Elapsed.TotalSeconds) s"
