param([string]$Name, [string]$Size = '1280x720')
$utf8 = New-Object System.Text.UTF8Encoding($false)
$before = ''
if ($Name -eq 'old') { $before = [IO.File]::ReadAllText("$PSScriptRoot\before-old.js", $utf8) }
if ($Name -eq 'hot') { $before = [IO.File]::ReadAllText("$PSScriptRoot\before-hot.js", $utf8) }
if ($Name -eq 'rate') { $before = 'window.GAP=1000/144;window.WANT=1;window.STILL=5;{const at=f=>setTimeout(()=>f(performance.now()),window.GAP);window.requestAnimationFrame=at}' }
$page = if ($Name -eq 'many') { 'fake' } else { 'play' }
& "$PSScriptRoot\run.ps1" -Name $Name -Size $Size -Page $page -Before $before -Room:($Name -eq 'many')
