# Returns script text that gives the tests the real cell positions and constants, taken from data.js and layout.js. The caller sets $work.
function Get-LayoutKit {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  $code = [IO.File]::ReadAllText("$work\src\rules\data.js", $utf8) + "`n" + [IO.File]::ReadAllText("$work\src\view\layout.js", $utf8)
  $code = [regex]::Replace($code, '(?m)^import [^;]*;', '')
  $code = [regex]::Replace($code, '(?m)^export ', '')
  $names = 'COLS, ROWS, CELLS, EDGE, WALL, TOWER_X, HALF_DEPTH, BASE_HALF, FIELD_HALF, CLIFF, BASE_HEIGHT, BASE_FRONT, BASE_BACK, cellX, cellY, RACES, UNITS, ELEMENTS, LEVEL_NAMES, UNITS_PER_BUILDING, BUILD_COST, START_GOLD, SPAWN_INCOME, SPAWN_EVERY, FIRST_SPAWN, TICK_RATE, LINK_BONUS, MINE, MINE_COST, MINER_COST, MINERS_PER_MINE, TOWER_HP, WALL_HP, CRUMBLE_FROM, UPGRADES, UPGRADE_COST, UPGRADE_POWER, BOMB_PAST, BOMB_HP, CHEST_WAIT, CHEST_EVERY, CHEST_GOLD, RISEN, laneY'
  "const LAYOUT = (() => {`n$code`nreturn { $names };`n})();`n"
}
