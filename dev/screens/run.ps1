# Runs one scenario (t-<Name>.js) inside a copy of a built page and prints its log.
#   run.ps1 -Name local -Size 1600x900 -Page fake
# -Font shows the page in another font. Most Windows PCs lack the first ones of index.html and use Malgun Gothic, which is wider.
param([string]$Name = 'local', [string]$Size = '1600x900', [string]$Page = 'fake', [int]$Wait = 600000, [string]$Before = '', [string]$Font = '', [switch]$Room, [switch]$Quiet)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path (Split-Path $PSScriptRoot)
$work = "$root\dev\out\screens"
$width, $height = $Size.Split('x')
$html = [IO.File]::ReadAllText("$work\$Page.html", $utf8)
. "$PSScriptRoot\layout-kit.ps1"
$kit = (Get-LayoutKit) + [IO.File]::ReadAllText("$PSScriptRoot\kit.js", $utf8)
$steps = [IO.File]::ReadAllText("$PSScriptRoot\t-$Name.js", $utf8)
if ($Room) { $Before += 'window.claude={use:async(n)=>n==="room"?{connected:()=>true,onConnection:()=>()=>{}}:null};' }
$catch = '<script>window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),16);window.__errors=[];addEventListener("error",e=>{const t=e.message+" @"+(e.error?.stack??"").split("\n").slice(1,6).map(s=>s.replace(/\(?file:.*\/run-[^:]*:/,"")).join(" < ");if(!__errors.includes(t))__errors.push(t)});addEventListener("unhandledrejection",e=>__errors.push(String(e.reason?.stack??e.reason)));for(const k of ["error","warn"]){const f=console[k];console[k]=(...a)=>{__errors.push(k+": "+a.join(" "));f(...a)}}' + $Before + '</script>'
$html = $html.Replace('<meta charset="utf-8">', '<meta charset="utf-8">' + $catch)
if ($Font) { $html = $html.Replace('</head>', "<style>body { font-family: '$Font', sans-serif; }</style></head>") }
$html = $html.Replace('</body>', "<script type=`"module`">`n$kit`n$steps`nrunScenario();`n</script></body>")
$copy = "$work\run-$Name-$Size$($Font.Replace(' ', '')).html"
[IO.File]::WriteAllText($copy, $html, $utf8)
$clock = [Diagnostics.Stopwatch]::StartNew()
. "$root\dev\gentle.ps1"
Enter-Slot
$folder = Join-Path $env:TEMP ('hudtest-' + [Guid]::NewGuid().ToString('N'))
$browser = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$url = ([Uri]$copy).AbsoluteUri
$text = & $browser '--headless=new' '--do-not-de-elevate' "--user-data-dir=$folder" '--no-first-run' '--disable-extensions' '--hide-scrollbars' '--force-device-scale-factor=1' "--window-size=$width,$height" "--virtual-time-budget=$Wait" '--dump-dom' $url | Out-String
Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
$found = [regex]::Match($text, '(?s)<pre id="testlog"[^>]*>@@BEGIN\s*(.*?)@@END')
if ($found.Success) {
  $log = [Net.WebUtility]::HtmlDecode($found.Groups[1].Value).Trim() -split "`n"
  if ($Quiet) { $log = @($log | Where-Object { $_ -notmatch '^PASS' }); }
  "== $Name $Size"
  $log -join "`n"
} else { "NO LOG for $Name $Size, length $($text.Length)" }
"real time: $([int]$clock.Elapsed.TotalSeconds) s"
exit 0
