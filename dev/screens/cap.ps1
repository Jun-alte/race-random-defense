# Captures screens of the game into dev\out\screens\<state>-<size>.png. Run sync.ps1 first. Each state is a hash plus a script that runs 900 ms after loading, using kit.js.
param([string]$Size = '1600x900', [string[]]$Only = @('menu'), [string]$Page = 'fake')
$ErrorActionPreference = 'Continue'
$root = Split-Path (Split-Path $PSScriptRoot)
$work = "$root\dev\out\screens"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$width, $height = $Size.Split('x')
$share = 'for(const el of document.querySelectorAll("claude-share"))el.hidden=false;'
# The same busy middle game for every race: three of a kind to merge, two of another, a mine with miners.
$busy = 'const busy=(name,gold=170)=>{const k=kindsOf(name);stand(me(),[[at(2,0),k[0][0],8],[at(2,1),k[0][0],4],[at(3,1),k[0][0]],[at(1,0),k[1][1],3],[at(1,1),k[1][2],8],[at(1,2),k[2][0],15],[at(2,2),k[0][1]],[at(3,0),k[0][2]],[at(3,2),k[0][2],1],[at(4,3),LAYOUT.MINE,0,3]]);me().built=12;me().gold=gold;return k};'
$foes = 'const enemy=(name)=>{const k=kindsOf(name);stand(foe(),[[at(2,0),k[0][0],1],[at(2,1),k[2][2],15],[at(1,2),k[1][1],3],[at(3,1),k[0][2]],[at(4,0),LAYOUT.MINE,0,3],[at(0,3),k[0][3]]]);return k};'
$quiet = 'if(d.game().bot)d.game().bot=null;'
$whole = 'const whole=(slow)=>{const m=d.match(),bot=d.game().bot,ours=new bot.constructor(m,side());for(let i=0;m.winner<0;i++){if(i%slow===0)ours.step();bot.step();m.step();d.story().note(m);m.battle.events.length=0;}};'
$states = @{
  menu = @('', '')
  cover = @('late-undead', "const css=document.createElement('style');css.textContent='#tray,#status,#tip,#lesson,#meter,#sound{display:none!important}#cover{position:fixed;left:0;right:0;bottom:0;padding:15px 0 19px;background:var(--felt);font-size:72px;font-weight:800;line-height:1.1;letter-spacing:-.03em;text-align:center}';document.head.append(css);const t=document.createElement('footer');t.id='cover';t.textContent='\uC885\uC871 \uB79C\uB364 \uB514\uD39C\uC2A4';document.body.append(t);Object.defineProperty(document.getElementById('status'),'offsetHeight',{value:t.offsetHeight});dispatchEvent(new Event('resize'));await frames(4);")
  saved = @('', "$share press(race('undead'));await frames(20);press(card(kindsOf('undead')[0][0]));for(const c of [at(2,0),at(1,0),at(3,0),at(2,1)]){tapCell(c);await frames(1);}d.match().tick=7440;d.match().spawnAt=7600;rightClick();key('Escape');await frames(2);press(`$('quit'));")
  records = @('', "if(!localStorage.getItem('defense-record')){localStorage.setItem('defense-record',JSON.stringify({'undead 1':{wins:12,losses:10,fastest:7940},'machine 1':{wins:0,losses:3},'spirit 1':{wins:2,losses:1,fastest:9000}}));location.reload();}")
  online = @('', "$share window.__lobby.set(3,1);press(rivalInput(3));")
  seek = @('', "$share window.__lobby.set(3,0);press(rivalInput(3));press(race('undead'));")
  codex = @('', 'press($("menuCodex"));')
  codexSpirit = @('', 'press($("menuCodex"));press($("codexTabs").children[3]);')
  rules = @('', 'press($("menuRules"));')
  pause = @('late-undead', 'key("Escape");')
  start = @('undead', 'await frames(20);')
  lesson = @('spirit', 'await frames(20);')
  late = @('late-undead', '')
  win = @('late-undead', 'd.match().winner=0;await wait(1200);')
  winBox = @('undead', 'd.match().winner=0;')
  # Two bots play a whole match before the picture; ours is slower in the lost one.
  won = @('undead', "$whole whole(1);d.match().winner=side();")
  lost = @('kingdom', "$whole whole(9);await wait(2300);const p=`$('plot').getBoundingClientRect();move(p.left+p.width*.6,p.top+60);")
  undead = @('undead', "$busy $quiet press(`$('lessonClose'));const k=busy('undead');await frames(20);press(card(k[0][2]));move(...spot(at(2,4)));")
  machine = @('machine', "$busy $quiet press(`$('lessonClose'));const k=busy('machine',90);await frames(20);tapCell(at(2,1),1);")
  link = @('machine', "$busy $quiet press(`$('lessonClose'));const k=busy('machine',90);await frames(20);press(card(k[0][2]));move(...spot(at(4,1)));")
  lift = @('machine', "$busy $quiet press(`$('lessonClose'));busy('machine',90);await frames(20);const [a,b]=[spot(at(2,2),1),spot(at(0,1))];down(...a);move((a[0]+b[0])/2,(a[1]+b[1])/2);await frames(2);move(...b);")
  kingdom = @('kingdom', "$busy $quiet press(`$('lessonClose'));const k=busy('kingdom',1170);for(let i=0;i<260;i++)d.match().battle.spawn(k[0][i%3],side(),-38+Math.floor(i/20)*1.7,-13+(i%20)*1.3);await frames(20);move(...centre(card(k[2][2])));")
  spirit = @('spirit', "$busy $quiet press(`$('lessonClose'));const k=busy('spirit');await frames(20);tapCell(at(2,1),1);")
  gems = @('spirit', "$busy $quiet press(`$('lessonClose'));const k=busy('spirit');await frames(20);tapCell(at(1,2),1);")
  clicks = @('undead', "$quiet press(`$('lessonClose'));const k=kindsOf('undead');await frames(20);me().gold=260;press(card(k[0][0]));tapCell(at(2,0));tapCell(at(2,1));key('Digit3');tapCell(at(1,0));press(card(k[1][1]));tapCell(at(3,0));await frames(2);move(...spot(at(2,2)));")
  short = @('kingdom', "$busy $quiet press(`$('lessonClose'));const k=busy('kingdom');await frames(20);press(card(k[3][0]));tapCell(at(2,4));")
  foe = @('', "$busy $foes press(rivalInput(1));await startAgainst('undead','spirit');press(`$('lessonClose'));$quiet busy('undead');enemy('spirit');await frames(20);tapFoe(at(2,1));")
  walls = @('undead', "$busy $quiet press(`$('lessonClose'));busy('undead',63);d.match().tick=3900;d.match().spawnAt=4010;me().hp*=.874;foe().hp*=.41;const w=LAYOUT.WALL_HP;await frames(20);me().walls=[w,w*.62,w*.2,w,w*.9];foe().walls=[0,w*.3,w,w*.55,w];await frames(3);foe().walls[2]=0;")
  flip = @('', "$busy $foes window.__lobby.set(3,0);press(rivalInput(3));press(race('spirit'));await frames(2);window.__lobby.pair(1,8);await frames(3);press(`$('lessonClose'));d.game().bot={step(){}};enemy('machine');busy('spirit');await frames(20);tapFoe(at(2,1));")
  duel = @('', "$busy window.__lobby.set(3,0);press(rivalInput(3));press(race('undead'));await frames(2);window.__lobby.pair(1,400);await frames(2);press(`$('lessonClose'));const k=busy('undead');await frames(20);press(card(k[0][3]));tapCell(at(2,4));await frames(1);tapCell(at(3,4));")
  # Upgrades bought, a locked chest, and the pointer on the bomb with the enemy on our half. The next one stops the picture while the bomb goes off.
  bomb = @('undead', "$busy $quiet press(`$('lessonClose'));const k=busy('undead',150);me().upgrades=[2,3];foe().upgrades=[1,0];me().walls[1]=foe().walls[2]=0;const m=d.match();m.chest=3;m.chestAt=m.tick+400;const f=kindsOf(foe().race)[0];for(let i=0;i<170;i++)m.battle.spawn(f[i%3],1-side(),-34+Math.floor(i/17)*3.4,-13+(i%17)*1.6);for(let i=0;i<60;i++)m.battle.spawn(k[0][i%3],side(),-40+Math.floor(i/20)*1.7,-13+(i%20)*1.3);await frames(20);move(...centre(`$('bomb')));`$('bomb').dispatchEvent(new PointerEvent('pointerenter'));await frames(6);")
  blast = @('undead', "$busy $quiet press(`$('lessonClose'));const k=busy('undead',150);me().walls[1]=0;const m=d.match();m.chest=1;m.chestAt=m.tick+5;const f=kindsOf(foe().race)[0];for(let i=0;i<170;i++)m.battle.spawn(f[i%3],1-side(),-34+Math.floor(i/17)*3.4,-13+(i%17)*1.6);await frames(20);press(`$('bomb'));await frames(16);d.game().advance=()=>0;")
  band = @('', "window.__lobby.set(3,0);press(rivalInput(3));press(race('undead'));await frames(2);const g=window.__lobby.pair(1,8);await frames(20);press(`$('leave'));g.state='wait';")
}
. "$PSScriptRoot\layout-kit.ps1"
$kit = (Get-LayoutKit) + [IO.File]::ReadAllText("$PSScriptRoot\kit.js", $utf8)
$html = [IO.File]::ReadAllText("$work\$Page.html", $utf8)
foreach ($name in $Only) {
  if (-not $states.ContainsKey($name)) { throw "Unknown state $name" }
  $hash, $script = $states[$name]
  $room = if ($name -in 'online', 'seek', 'duel', 'band', 'saved', 'flip') { 'window.claude={use:async(n)=>n==="room"?{connected:()=>true,onConnection:()=>()=>{}}:null};' } else { '' }
  $head = '<meta charset="utf-8"><script>window.__errors=[];{const real=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>performance.now()<3800?setTimeout(()=>f(performance.now()),16):real(f)}' + $room + '</script>'
  $tail = "<script type=`"module`">$kit`nawait wait(900);`n$script`n</script></body>"
  $copy = "$work\state-$name.html"
  [IO.File]::WriteAllText($copy, $html.Replace('<meta charset="utf-8">', $head).Replace('</body>', $tail), $utf8)
  $image = "$work\$name-$Size.png"
  Remove-Item $image -ErrorAction SilentlyContinue
  $more = @{}
  if ($hash) { $more.Hash = $hash }
  $clock = [Diagnostics.Stopwatch]::StartNew()
  & "$root\dev\shot.ps1" $copy $image -Width $width -Height $height -Wait 4500 @more | Out-Null
  '{0} {1:N1} s' -f $image, $clock.Elapsed.TotalSeconds
}
exit 0
