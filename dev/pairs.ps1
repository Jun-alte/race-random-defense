# Plays races against each other (-N seeds, each seed from both sides) and sums the results up.
#   pairs.ps1 -Pairs 'kingdom,undead', 'spirit,machine' -N 4 -Set 'WALL_HP=30000;TOWER_HP=90000'
#   pairs.ps1 -Same -N 2 -More 'pa=swarm', 'pa=row' -Together    single-minded players against the normal bot of the same race
param([string[]]$Pairs = @('kingdom,undead', 'kingdom,machine', 'kingdom,spirit', 'spirit,undead', 'spirit,machine', 'undead,machine'),
  [int]$N = 4, [int]$Seed = 1, [string]$Set = '', [string[]]$More = @(''), [switch]$Same, [switch]$NoBuild, [switch]$Curve, [switch]$Together)
if ($Same) { $Pairs = @('undead,undead', 'machine,machine', 'kingdom,kingdom', 'spirit,spirit') }
$list = foreach ($extra in $More) {
  if ($extra) { $extra = ",$extra" }
  if ($Curve) { $extra += ',log=1' }
  foreach ($pair in $Pairs) {
    $a, $b = $pair.Split(',')
    "$Set|test=match,seed=$Seed,n=$N,both=1,a=$a,b=$b$extra"
  }
}
& "$PSScriptRoot\measure.ps1" ($list -join ' ') -NoBuild:$NoBuild -Curve:$Curve -Together:$Together