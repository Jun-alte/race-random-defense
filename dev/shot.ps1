# Opens a built page in headless Chrome or Edge, then saves a screenshot or prints the page text.
#   .\dev\shot.ps1 dev/out/models.html C:\temp\a.png -Hash machine -Width 1600 -Height 900 -Wait 3000
#   .\dev\shot.ps1 dev/out/rules.html -Text -Wait 60000
# Wait is virtual time in ms: timers and animation frames run as fast as they can until it is used up.
param(
  [Parameter(Mandatory = $true)][string]$Page,
  [string]$Image = 'shot.png',
  [string]$Hash = '',
  [int]$Width = 1600,
  [int]$Height = 900,
  [int]$Wait = 3000,
  [switch]$Text
)
$ErrorActionPreference = 'Stop'
$browser = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw 'Chrome or Edge is required' }
$url = ([Uri](Resolve-Path $Page).Path).AbsoluteUri
if ($Hash) { $url += '#' + $Hash }
$folder = Join-Path $env:TEMP ('shot-' + [Guid]::NewGuid().ToString('N'))
$flags = @(
  '--headless=new', '--do-not-de-elevate', "--user-data-dir=$folder", '--no-first-run', '--disable-extensions', '--hide-scrollbars',
  '--force-device-scale-factor=1', "--window-size=$Width,$Height", "--virtual-time-budget=$Wait"
)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'gentle.ps1')
Enter-Slot
try {
  if ($Text) {
    $dom = & $browser @flags '--dump-dom' $url | Out-String # without a pipe PowerShell does not wait for the browser
    $body = [regex]::Replace($dom, '(?s)<(script|style)\b.*?</\1>', '')
    [Net.WebUtility]::HtmlDecode([regex]::Replace($body, '<[^>]+>', '')).Trim()
  } else {
    $target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Image)
    & $browser @flags "--screenshot=$target" $url | Out-Null
    if (-not (Test-Path $target)) { throw 'No screenshot was saved' }
    $target
  }
} finally {
  Exit-Slot
  Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
}
