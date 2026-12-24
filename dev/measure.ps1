# Measures the rules: runs dev/rules.html one after another (one headless Chrome each) and prints each output.
# dev\pairs.ps1 plays races against each other with it.
# Runs are separated by spaces. A run is "hash" or "NAME=value;NAME=value|hash" to try other numbers from data.js.
# "R {json}" lines are matches: they are summed up per group instead of printed (-Raw prints them, -Together puts all races in one group).
param([Parameter(Mandatory = $true)][string]$Hashes, [switch]$NoBuild, [switch]$Raw, [switch]$Curve, [switch]$Together, [int]$Max = 1, [int]$Timeout = 540, [string]$From)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
. "$root\dev\gentle.ps1"
Enter-Slot
$chrome = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$work = Join-Path "$root\dev\out" ('run-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
[void][IO.Directory]::CreateDirectory($work)
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8
if (-not $NoBuild) { powershell -NoProfile -ExecutionPolicy Bypass -File "$root\build.ps1" dev/rules.html dev/out/rules.html | Out-Null }
$html = [IO.File]::ReadAllText("$root\dev\out\rules.html", $utf8)
$clock = [Diagnostics.Stopwatch]::StartNew()
$specs = $Hashes.Split(' ')
$running = @()
if ($From) { $work = $From } # only sum up an earlier run
for ($k = 0; $k -lt $specs.Count -and -not $From; $k++) {
  $set = ''
  $hash = $specs[$k]
  if ($hash.Contains('|')) { $set, $hash = $hash.Split('|') }
  $name = "$work\{0:D3}" -f $k
  $page = $html
  foreach ($pair in ($set.Split(';') | Where-Object { $_ })) {
    $key, $value = $pair.Split('=')
    $pattern = [regex]"(?m)^(const $key = )[^;]*;"
    if (-not $pattern.IsMatch($page)) { throw "no constant $key" }
    $page = $pattern.Replace($page, "`${1}$value;", 1)
  }
  [IO.File]::WriteAllText("$name.html", $page, $utf8)
  while (@($running | Where-Object { -not $_.HasExited }).Count -ge $Max) { Start-Sleep -Milliseconds 100 }
  $running += Start-Process $chrome -PassThru -RedirectStandardOutput "$name.txt" -RedirectStandardError "$name.log" -ArgumentList @(
    '--headless=new', '--do-not-de-elevate', "--user-data-dir=$name", '--no-first-run', '--disable-extensions', '--disable-gpu',
    '--virtual-time-budget=1000', '--dump-dom', "$(([Uri]"$name.html").AbsoluteUri)#$hash")
}
$limit = [Diagnostics.Stopwatch]::StartNew()
while (@($running | Where-Object { -not $_.HasExited }).Count -and $limit.Elapsed.TotalSeconds -lt $Timeout) { Start-Sleep -Milliseconds 200 }
$running | Where-Object { -not $_.HasExited } | ForEach-Object { "gave up on one browser"; cmd /c "taskkill /T /F /PID $($_.Id) >nul 2>&1" }
# Chrome's helper processes can hold the output file for a moment after the browser exits
function Read-Output([string]$path) {
  for ($try = 0; $try -lt 20; $try++) {
    $stream = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
    $reader = New-Object IO.StreamReader($stream, $utf8)
    $text = $reader.ReadToEnd()
    $reader.Dispose()
    if ($text.Contains('</html>')) { return $text }
    Start-Sleep -Milliseconds 100
  }
  return ""
}
$rows = @()
for ($k = 0; $k -lt $specs.Count; $k++) {
  $set = ''
  if ($specs[$k].Contains('|')) { $set = $specs[$k].Split('|')[0] }
  $hash = $specs[$k].Split('|')[-1]
  $extra = ($hash.Split(',') | Where-Object { $_ -notmatch '^(test|seed|n|a|b|both|log)=' }) -join ','
  $dom = Read-Output ("$work\{0:D3}.txt" -f $k)
  $body = [regex]::Replace($dom, '(?s)<(script|style|title)\b.*?</\1>', '')
  $text = [Net.WebUtility]::HtmlDecode([regex]::Replace($body, '<[^>]+>', '')).Trim()
  $games = @($text.Split("`n") | Where-Object { $_.StartsWith('R ') })
  if ($Raw -or -not $games.Count) { $text; continue }
  foreach ($line in $games) {
    $r = $line.Substring(2) | ConvertFrom-Json
    $rows += [pscustomobject]@{
      Key = "$set $extra $(if (-not $Together) { "$($r.a) v $($r.b)" })".Trim(); A = [int]($r.winner -eq 0); B = [int]($r.winner -eq 1); None = [int]($r.winner -lt 0)
      Left = [int]($r.winner -eq $r.left); Gap = $r.gap; Minutes = $r.minutes; Breach = $r.breach; BuiltA = $r.built[0]; BuiltB = $r.built[1]
      Walls = $r.walls; Flown = $r.flown; Peak = $r.peak; Used = $(if ($r.used.Count) { $r.used[0] } else { $null }); Log = $r.log
    }
  }
}
function Get-Mean($values) { $v = @($values | Where-Object { $null -ne $_ }); if ($v.Count) { ($v | Measure-Object -Average).Average } else { 0 } }
function Get-Rank($values, $p) { $s = @($values | Sort-Object); $s[[Math]::Min($s.Count - 1, [Math]::Floor($p * $s.Count))] }
# wins of a - wins of b - unfinished, how far a's tower is ahead at the end, minutes (10%, median, 90%), first hole in a wall
foreach ($g in ($rows | Group-Object Key)) {
  $m = $g.Group.Minutes
  "{0} | {1}-{2}-{3} ({4:P0}) gap {5:N2} | min {6}/{7}/{8} | hole {9} | over12 {10:P0} | built {11:N0} v {12:N0} | peak {13} | cells {14:N0} | walls {15:N1} air {16:P0}" -f $g.Name,
    ($g.Group | Measure-Object A -Sum).Sum, ($g.Group | Measure-Object B -Sum).Sum, ($g.Group | Measure-Object None -Sum).Sum, (Get-Mean $g.Group.A),
    (Get-Mean $g.Group.Gap), (Get-Rank $m 0.1), (Get-Rank $m 0.5), (Get-Rank $m 0.9), (Get-Rank $g.Group.Breach 0.5),
    (@($m | Where-Object { $_ -gt 12 }).Count / $g.Count), (Get-Mean $g.Group.BuiltA), (Get-Mean $g.Group.BuiltB), (Get-Rank $g.Group.Peak 0.5), (Get-Mean $g.Group.Used), (Get-Mean $g.Group.Walls), (Get-Mean $g.Group.Flown)
}
if ($rows.Count) {
  "all: {0} matches, left wins {1:P0}, none {2}, median {3} min, over12 {4:P0} | tower fell behind 5/4/3 whole pieces {5:P0}/{6:P0}/{7:P0}, flyers did {8:P0} of the tower damage" -f $rows.Count,
    (Get-Mean $rows.Left), ($rows | Measure-Object None -Sum).Sum, (Get-Rank $rows.Minutes 0.5), (@($rows | Where-Object { $_.Minutes -gt 12 }).Count / $rows.Count),
    (@($rows | Where-Object Walls -eq 5).Count / $rows.Count), (@($rows | Where-Object Walls -eq 4).Count / $rows.Count), (@($rows | Where-Object Walls -eq 3).Count / $rows.Count), (Get-Mean $rows.Flown)
}
# With log=1: living units, both towers (%) and the holes in both walls, minute by minute (number of matches still going)
if ($Curve) {
  foreach ($g in ($rows | Group-Object Key)) {
    $line = foreach ($minute in 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16) {
      $on = @($g.Group | Where-Object { $_.Log.Count -ge $minute } | ForEach-Object { , $_.Log[$minute - 1] })
      if (-not $on.Count) { break }
      "{0}m {1:N0}v{2:N0} t{3:N0}/{4:N0} h{5:N1}/{6:N1} ({7})" -f $minute, (Get-Mean @($on | ForEach-Object { $_[0][0] })), (Get-Mean @($on | ForEach-Object { $_[0][1] })),
        (100 * (Get-Mean @($on | ForEach-Object { $_[1][0] }))), (100 * (Get-Mean @($on | ForEach-Object { $_[1][1] }))),
        (Get-Mean @($on | ForEach-Object { $_[2][0] })), (Get-Mean @($on | ForEach-Object { $_[2][1] })), $on.Count
    }
    "$($g.Name) | $($line -join ' | ')"
  }
}
"elapsed {0:N0}s" -f $clock.Elapsed.TotalSeconds
Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
Exit-Slot # without this, a PowerShell that calls this script again keeps the slot and ends up waiting for itself
