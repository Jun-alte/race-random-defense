# Puts the built play.html on the public game page: https://jun-alte.github.io/race-defense/
#   powershell -NoProfile -ExecutionPolicy Bypass -File dev\pages.ps1 -Message C:\path\message.txt
# This repository is private. Only the branch "pages" goes to the public repository, and it holds four files:
# index.html (= play.html), README.md (= dev\pages.md), preview.jpg (= dev\preview.jpg, shown with the link) and .nojekyll. The branch is built without touching the working folder.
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
$last = & $git -C $root rev-parse --verify --quiet refs/heads/pages
if ($last -and (Invoke-Git rev-parse "$last^{tree}") -eq $tree) { "already the same: $last" } else {
  $commit = if ($last) { Invoke-Git commit-tree $tree -p $last -F $Message } else { Invoke-Git commit-tree $tree -F $Message }
  Invoke-Git update-ref refs/heads/pages $commit
  "new commit: $commit"
}
Invoke-Git push pages pages:main
