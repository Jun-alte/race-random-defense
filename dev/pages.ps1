# Puts the built play.html on the public game page by hand: https://jun-alte.github.io/race-defense/
#   powershell -NoProfile -ExecutionPolicy Bypass -File dev\pages.ps1 -Message C:\path\message.txt
# Merging into main does the same by itself (.github/workflows/pages.yml). Both must put up the same files, so change them together.
# This repository is private. Only four files go to the public repository:
# index.html (= play.html), README.md (= dev\pages.md), preview.jpg (= dev\preview.jpg, shown with the link) and .nojekyll. The commit is built without touching the working folder.
param([Parameter(Mandatory = $true)][string]$Message)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $git) { $git = "$env:ProgramFiles\Git\cmd\git.exe" }
function Invoke-Git { $out = & $git -C $root @args; if ($LASTEXITCODE) { throw "git $($args -join ' ') failed" }; $out }

$public = 'https://github.com/Jun-alte/race-defense.git'
if (-not ((& $git -C $root remote) -contains 'pages')) { Invoke-Git remote add pages $public }

$empty = [IO.Path]::GetTempFileName()
$game = Invoke-Git hash-object -w --no-filters "$root\play.html"
$about = Invoke-Git hash-object -w --no-filters "$root\dev\pages.md"
$cover = Invoke-Git hash-object -w --no-filters "$root\dev\preview.jpg"
$plain = Invoke-Git hash-object -w --no-filters $empty # without this file GitHub runs the page through Jekyll first
Remove-Item $empty
$env:GIT_INDEX_FILE = Join-Path $env:TEMP ('pages-' + [Guid]::NewGuid().ToString('N'))
try {
  Invoke-Git update-index --add --cacheinfo "100644,$game,index.html"
  Invoke-Git update-index --add --cacheinfo "100644,$about,README.md"
  Invoke-Git update-index --add --cacheinfo "100644,$cover,preview.jpg"
  Invoke-Git update-index --add --cacheinfo "100644,$plain,.nojekyll"
  $tree = Invoke-Git write-tree
} finally {
  Remove-Item $env:GIT_INDEX_FILE -ErrorAction SilentlyContinue
  Remove-Item Env:\GIT_INDEX_FILE
}
# Go on from what the page has now, whoever put it there
Invoke-Git fetch --quiet --no-tags pages main
$last = Invoke-Git rev-parse FETCH_HEAD
if ((Invoke-Git rev-parse "$last^{tree}") -eq $tree) { "already the same: $last"; return }
$commit = Invoke-Git commit-tree $tree -p $last -F $Message
Invoke-Git push pages "${commit}:refs/heads/main"
"new commit: $commit"
