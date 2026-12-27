# Bundles a page and the ES modules it loads into one HTML file that opens without a server.
#   .\build.ps1                                          index.html -> play.html
#   .\build.ps1 dev/battle.html dev/out/battle.html      any other page
param([string]$Page = 'index.html', [string]$Out = 'play.html')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$pagePath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $Page))
$outPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $Out))
$done = @{}
$names = New-Object System.Collections.Hashtable ([StringComparer]::Ordinal)
$parts = New-Object System.Collections.ArrayList
$importLine = "(?m)^import\s[^;]*?from\s+'([^']+)';[ \t]*\r?\n?"
$topLevel = '(?m)^(?:export\s+)?(?:const|let|class|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)'

function Add-Module([string]$path) {
  if ($done.ContainsKey($path)) { return }
  $done[$path] = $true
  $code = [IO.File]::ReadAllText($path, $utf8)
  # Keep the development MP3 separate and embed it for offline and single-file builds.
  $audioRefs = [regex]::Matches($code, "new URL\('([^']+\.mp3)', import\.meta\.url\)\.href")
  foreach ($ref in $audioRefs) {
    $track = Join-Path (Split-Path -Parent $path) $ref.Groups[1].Value
    $encoded = [Convert]::ToBase64String([IO.File]::ReadAllBytes($track))
    $code = $code.Replace($ref.Value, "'data:audio/mpeg;base64," + $encoded + "'")
  }
  foreach ($found in [regex]::Matches($code, $importLine)) {
    Add-Module ([IO.Path]::GetFullPath((Join-Path (Split-Path -Parent $path) $found.Groups[1].Value)))
  }
  foreach ($found in [regex]::Matches($code, $topLevel)) {
    $id = $found.Groups[1].Value
    if ($names.ContainsKey($id)) { throw "Top-level name '$id' is used in both $($names[$id]) and $path" }
    $names[$id] = $path
  }
  $code = [regex]::Replace($code, $importLine, '')
  $code = [regex]::Replace($code, '(?m)^export\s+', '')
  [void]$parts.Add($code.Trim())
}

$html = [IO.File]::ReadAllText($pagePath, $utf8)
$tag = [regex]::Match($html, '<script type="module" src="([^"]+)"></script>')
if (-not $tag.Success) { throw "No module script tag in $Page" }
Add-Module ([IO.Path]::GetFullPath((Join-Path (Split-Path -Parent $pagePath) $tag.Groups[1].Value)))
$bundle = "<script type=`"module`">`n" + ($parts -join "`n`n") + "`n</script>"
$html = $html.Substring(0, $tag.Index) + $bundle + $html.Substring($tag.Index + $tag.Length)
[void][IO.Directory]::CreateDirectory((Split-Path -Parent $outPath))
[IO.File]::WriteAllText($outPath, $html, $utf8)
'{0} ({1:N0} KB)' -f $outPath, ((Get-Item $outPath).Length / 1KB)
