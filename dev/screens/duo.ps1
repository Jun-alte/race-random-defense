# Two copies of the real game in iframes, joined by dev/fake-room.js. Prints the log of duo.js.
param([int]$Wait = 400000)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path (Split-Path $PSScriptRoot)
$work = "$root\dev\out\screens"
$page = [IO.File]::ReadAllText("$work\play.html", $utf8)
. "$PSScriptRoot\layout-kit.ps1"
$kit = (Get-LayoutKit) + [IO.File]::ReadAllText("$PSScriptRoot\kit.js", $utf8)
$head = '<script>window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),50);window.__errors=[];addEventListener("error",e=>__errors.push(e.message+" @"+e.lineno));addEventListener("unhandledrejection",e=>__errors.push(String(e.reason?.stack??e.reason)));for(const k of ["error","warn"]){const f=console[k];console[k]=(...a)=>{__errors.push(k+": "+a.join(" "));f(...a)}}window.claude=parent.claudeFor(frameElement.id);</script>'
$page = $page.Replace('<meta charset="utf-8">', '<meta charset="utf-8">' + $head)
$page = $page.Replace('</body>', "<script type=`"module`">`n$kit`nwindow.kit={GOOD,d,`$,side,me,foe,mergeCell,cellAt,card,kindsOf,LAYOUT,tap,press,tapCell,rightClick,drag,key,cards,spot,race,rivalInput,shown,flat,problems};`n</script></body>")
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = 50000000
$text = $json.Serialize($page).Replace('</', '<\/')
$room = [IO.File]::ReadAllText("$root\dev\fake-room.js", $utf8).Replace('</', '<\/')
$duo = [IO.File]::ReadAllText("$PSScriptRoot\duo.js", $utf8)
$html = "<!doctype html><meta charset=`"utf-8`"><body><script>addEventListener('error',e=>{const p=document.createElement('pre');p.id='testlog';p.textContent='@@BEGIN '+e.message+' line '+e.lineno+':'+e.colno+' @@END';document.body.append(p)});</script><script>$room</script><script>window.PAGE=$text;</script><script type=`"module`">$duo</script></body>"
$copy = "$work\run-duo.html"
[IO.File]::WriteAllText($copy, $html, $utf8)
$clock = [Diagnostics.Stopwatch]::StartNew()
. "$root\dev\gentle.ps1"
Enter-Slot
$folder = Join-Path $env:TEMP ('hudtest-' + [Guid]::NewGuid().ToString('N'))
$browser = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$url = ([Uri]$copy).AbsoluteUri
$out = & $browser '--headless=new' '--do-not-de-elevate' "--user-data-dir=$folder" '--no-first-run' '--disable-extensions' '--allow-file-access-from-files' '--window-size=1900,1400' "--virtual-time-budget=$Wait" '--dump-dom' $url | Out-String
Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
$found = [regex]::Match($out, '(?s)<pre id="testlog"[^>]*>@@BEGIN\s*(.*?)@@END')
if ($found.Success) { [Net.WebUtility]::HtmlDecode($found.Groups[1].Value).Trim() } else { "NO LOG, length $($out.Length)" }
"real time: $([int]$clock.Elapsed.TotalSeconds) s"
exit 0
