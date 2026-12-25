# 코드 구조와 약속

## 환경

- 이 PC에는 Node와 Python이 없다. PowerShell 5.1과 브라우저만 쓴다.
- 외부 라이브러리, 이미지, 모델 파일, 네트워크를 쓰지 않는다. 모든 것을 코드로 만든다.
- 빌드: `powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 [페이지] [결과]`
  - 기본은 `index.html` → `play.html`. 시험 페이지는 `dev/이름.html` → `dev/out/이름.html`로 만든다.
  - 페이지에는 `<script type="module" src="..."></script>`가 정확히 이 모양으로 하나 있어야 한다.
  - 모든 모듈을 한 파일로 이어 붙이므로 **파일 맨 바깥의 이름은 전체에서 하나뿐**이어야 한다. 겹치면 빌드가 멈춘다.
  - `import { a, b } from './x.js';`와 `export const/function/class`만 쓴다. default, `as`, `* as`, 재수출은 쓰지 않는다.
- 확인: `powershell -NoProfile -ExecutionPolicy Bypass -File dev/shot.ps1 dev/out/이름.html 결과.png -Hash 값 -Width 1600 -Height 900 -Wait 3000`
  - 화면 없이 Chrome을 띄워 PNG로 저장한다. `-Text`를 붙이면 페이지의 글자를 출력한다. 캡처한 그림은 스크래치패드에 둔다.
  - `Wait`는 가상 시간(ms)이다. 실제 속도(fps)는 이 방법으로 잴 수 없다. `performance.now()`로 함수 실행 시간을 직접 잰다.
- 앱 안의 브라우저 창은 여러 명이 함께 쓰고 크기도 작다. 꼭 필요할 때만 자기 탭을 새로 열어 쓰고 `tabId`를 항상 넘긴다.
- 주석과 화면 글자는 한국어로 쓴다. `.ps1` 파일은 영어로만 쓴다.

## 좌표

- 규칙의 (x, y)는 화면의 (x, 0, z = y)다. 위는 +y, 카메라는 +z 쪽 위에서 내려다본다.
- 0번 진영은 왼쪽, 1번 진영은 오른쪽이다. 내가 1번 진영이면 좌우를 뒤집어(x → −x) 보여 준다. 그래서 내 기지는 늘 왼쪽에 파란색으로 보인다.
- **기지와 전장은 따로 떨어져 있다.** 전장은 화면 아래쪽(높이 0), 두 기지는 화면 위쪽의 언덕(높이 `BASE_HEIGHT`) 위에 나란히 있고, 그 사이는 절벽이다.
  - 전장: x는 ±`EDGE`, y는 ±`HALF_DEPTH`. 앞뒤로 다섯 길(`laneY(row)`, 너비 `LANE_WIDTH`)로 나뉜다. 유닛은 자기 쪽 끝(x = ±`EDGE`)에서 들어와 우리 탑과 성벽을 지나 나아간다.
  - 성벽: 전장을 셋으로 나눈 자리(x = ±`WALL`)에 길마다 한 토막씩 선다. 체력도 토막마다 따로 있고(`match.sides[side].walls[row]`) 한번 무너지면 다시 서지 않는다. 성문은 늘 열려 있어서 우리 유닛은 길의 가운데에서 ±`GATE_HALF` 사이로 지나가고, 상대의 땅 유닛은 토막을 무너뜨려야 지나간다.
  - 탑: 성벽 뒤, 가운데 길(x = ±`TOWER_X`, y = 0)에 있고 스스로 쏜다. 체력은 `match.sides[side].hp`이고 먼저 무너지는 쪽이 진다.
  - 기지: 진영마다 5줄 × 13열 = 65칸. 줄은 유닛이 나갈 길을(0번 줄 → 맨 뒤 길), 열은 나가는 차례를 정한다(가운데에 가까운 0번 열이 먼저).
  - 규칙은 칸 번호만 안다. 칸이 보이는 자리 `cellX`, `cellY`, `cellAt`과 기지의 좌우 끝 `BASE_HALF`, 전장의 좌우 끝 `FIELD_HALF`는 `view/layout.js`에 있다.
- **전장은 화면보다 넓다.** 기지와 언덕은 화면에 붙어 있고, 절벽(`CLIFF`) 앞에 있는 것만 좌우로 밀려 보인다. 민 만큼이 `camera.slide`(화면의 가운데에 온 전장의 x)다. 땅과 유닛을 옮기는 것은 렌더러의 셰이더(`SLIDE_GLSL`)와 `camera.ground`, `camera.toScreen`뿐이라, 장면과 규칙은 얼마나 밀었는지 모른다. 전장이 다 들어올 만큼 납작한 창에서는 움직이지 않는다(`camera.reach`가 0).
- 모델은 앞이 +z, 발바닥이 y = 0이다. 방향 angle은 `Math.atan2(dx, dz)`다.
- 1920×1080에서 1칸은 전장에서 약 16픽셀, 기지에서 약 14픽셀이다. 보통 병사는 키 2칸, 화면에서 19픽셀쯤이다.

## 파일

| 파일 | 내용 |
|---|---|
| `src/rules/*` | 게임 규칙. 화면과 브라우저 기능을 쓰지 않고, 같은 입력이면 항상 같은 결과가 나온다. |
| `src/view/layout.js` | 기지의 칸이 보이는 자리, 언덕과 절벽 |
| `src/view/matrix.js`, `camera.js` | 행렬 계산, 카메라. 기지는 그대로 두고 전장만 좌우로 민다 |
| `src/view/follow.js` | `Follow`: 화면이 싸움을 따라가게 전장을 민다 |
| `src/view/map.js` | `FieldMap`: 아래 상태 줄의 작은 지도 |
| `src/view/look.js` | 모델 보기 페이지와 렌더러가 함께 쓰는 셰이더 조각과 진영 색 |
| `src/view/shape.js` | 모델 조립 도구 |
| `src/view/models.js` | 필요한 모델 이름과 `buildModel(name)` |
| `src/view/models-undead.js`, `models-machine.js`, `models-kingdom.js`, `models-spirit.js` | 종족별 모델 |
| `src/view/renderer.js` | WebGL2 렌더러. **그래픽 API 호출은 이 파일에만 둔다.** 나중에 WebGPU로 바꿀 때 이 파일만 갈아 끼운다. |
| `src/view/scene.js` | 판의 상태를 렌더러 호출로 바꾼다. 유닛, 건물, 효과 |
| `src/view/fort.js` | 종족별 성벽과 탑의 모델. 부서진 정도마다 따로 있다 |
| `src/view/scenery.js` | 땅과 절벽, 낮춘 받침대. 장면에 나오는 모델은 모두 여기의 `buildScenery(name)`으로 만든다 |
| `src/view/sound.js` | 소리. 음원 파일 없이 WebAudio로 만든다. |
| `index.html`, `src/main.js`, `src/view/hud.js` | 메뉴, 조작, 글자와 버튼. 건물 카드, 정보 창, 탑과 성벽의 체력 |
| `src/view/report.js` | 결과 화면의 표, 그래프, 졌을 때의 한마디 |
| `src/game.js` | `LocalGame`: 컴퓨터와 하는 판을 이끈다. `Plan`: 보낸 조작까지 셈한 내 골드와 칸 |
| `src/story.js` | `Story`: 판이 흘러온 모습(유닛 수, 합친 횟수, 쓰러뜨린 적 등). 결과 화면이 쓴다. 규칙은 이것을 모른다 |
| `src/net/lobby.js`, `src/net/duel.js` | 온라인 대전. 상대를 찾고, 조작만 주고받으며 같은 판을 함께 계산한다. |
| `dev/*` | 시험 페이지와 도구 |
| `dev/screens/*` | 화면 시험. `dev/screens/check.ps1`이 규칙 시험까지 모두 돌린다 |
| `dev/pairs.ps1` | 종족끼리 붙여서 승률과 판의 길이를 잰다 |

## 함수 약속

### Renderer (`renderer.js`)

```js
new Renderer(canvas)              // WebGL2를 쓸 수 없으면 Error
renderer.resize(width, height)    // CSS 픽셀. 화면 배율은 안에서 처리한다 (최대 2)
renderer.begin(camera, time, mirrored = false)   // 한 프레임 시작. time은 초. mirrored면 좌우를 뒤집어 그린다.
                                  // 절벽 앞에 그리는 것은 모두 camera.slide만큼 밀려 보인다. 아래의 x에는 밀지 않은 값을 넘긴다
renderer.soil(left, right)        // 양쪽 기지의 땅 색 [r, g, b]. 장면이 프레임마다 정한다
renderer.model(name, x, y, z, angle, scale, side, walk = 0, hit = 1, fall = 0, cold = 0)
  // walk 걸음(라디안), hit 공격 진행 0~1(1이면 쉬는 자세), fall 0 살아 있음, 0~1 쓰러지는 중, 음수면 하얗게 번쩍이는 정도
  // cold 0~1. 추위에 느려진 유닛이 푸르스름해지는 정도
renderer.cube(x, y, z, yaw, pitch, w, h, d, r, g, b, glow = 0)   // 작은 상자: 화살, 파편, 연결선. 가운데가 (x, y, z)
renderer.light(x, y, z, yaw, w, h, d, r, g, b, a)   // 솟아오르는 빛. (x, y, z)는 밑면의 가운데이고 위로 갈수록 옅어진다
renderer.mark(kind, x, z, w, d, r, g, b, a)   // 바닥에 그리는 표시. kind: 'cell' 둥근 네모, 'ring' 고리, 'disc' 부드러운 원, 'lane' 전장의 끝에서 뻗는 길 화살표(w가 음수면 -x쪽으로. 갈수록 옅어진다), 'zone' 같은 화살표인데 끝까지 고르게 칠하고 끝에 줄을 그은 것,
                                  // 'glow' 바닥이 아니라 유닛 위에 덧칠해 둘레를 밝힌다
renderer.end()                    // 모아 둔 것을 그린다
renderer.portrait(names, side, width, height, background)  // 모델 그림을 PNG data URL로 돌려준다. names는 배열, background는 [r, g, b]
renderer.size(name)               // { width, height, depth }
```

### Scene (`scene.js`)

```js
new Scene(renderer)
scene.reset()                     // 새 판을 시작할 때 효과를 비운다
scene.absorb(match)               // match.step()을 한 번 부를 때마다 부른다. match.battle.events를 효과로 바꾸고 비운다
scene.draw(match, camera, { time, part, ticks, look, me = 0 })
  // part 틱과 틱 사이의 진행 0~1, ticks 지난 프레임 뒤에 흐른 틱(소수 가능, 멈추면 0)
  // me 내 진영. 1이면 좌우를 뒤집어서(규칙의 (x, y) → 화면의 (-x, y)) 내 기지가 왼쪽에, 파란색으로 보인다
  // look { side, hover, selected, placing, lifted, foe, aiming } 칸 번호는 없으면 -1.
  //   placing: 놓으려는 건물 종류(광산은 MINE), 없으면 null. lifted: 끌고 있는 건물의 칸
  //   foe: 상대 기지(1 - side)에서 고른 칸. selected처럼 고리와 줄, 길을 표시하되 붉다(광산이면 고리만). 빼도 된다.
  //     그 칸이 비면(합성 재료로 쓰이면) 아무것도 표시하지 않는다
  //   aiming: 참이면 side의 폭탄이 닿는 곳을 붉게 칠한다
```

`match.battle.events = []`를 넣어야 사건이 쌓인다. 사건: `die {slot, type, side, x, y, bombed}`(`bombed`는 폭탄에 쓰러졌을 때만 있고, 폭탄을 쓴 진영이다), `burst {type, x, y}`, `rise {x, y}`, `wall {side, row, x, y}`(성벽 토막이 맞았다), `breach {side, row}`(성벽 토막이 무너졌다), `tower {side, x, y}`(탑이 맞았다), `merge {side, cell}`, `heal {side, x, y}`(둘레 `HEAL_RANGE` 안의 아군을 치료했다), `bomb {side}`(그 진영이 폭탄을 썼다. 쓰러진 적의 `die`가 뒤이어 쌓인다), `chest {side, x, y}`(그 진영이 골드 상자를 열었다).

### 성벽과 탑

- `match.sides[side].hp`는 탑의 체력이다. 0이 되면 진다. `match.sides[side].walls[row]`는 길마다 있는 성벽 토막의 체력이고, 0이 되면 무너져서 다시 서지 않는다.
- 상대의 땅 유닛은 그 길의 토막이 서 있으면 성벽에서 막힌다. 우리 유닛은 성문으로 지나고, 비행 유닛은 넘어간다. 성벽을 지난 유닛은 탑으로 간다. 비행 유닛은 탑에 피해를 `FLYER_SIEGE`배(절반)만 준다. 이 규칙이 없으면 성벽이 멀쩡한 채로 탑이 무너지는 판이 많아진다.
- `CRUMBLE_FROM`부터 두 탑이 저절로 조금씩 무너져서, 판이 끝없이 길어지지 않는다.
- 장면은 성벽과 탑의 모습을 사건이 아니라 체력을 보고 정한다. 그래서 저장한 판을 되살려도 제대로 보인다.

### 업그레이드, 폭탄, 골드 상자

- **업그레이드**: `me.upgrades[번호]`가 올린 단계다. 번호는 `UPGRADES`의 차례(0 공격력, 1 체력)다. `match.upgraded(side, 번호)`가 지금 곱하는 값이고, `match.step()`이 틱마다 `battle.arms`와 `battle.vigor`에 옮겨 적는다. 체력은 유닛의 `hp`를 바꾸지 않고 받는 피해를 나눈다. 그래서 전장에 나가 있는 유닛에게도 바로 듣고, 저장한 유닛의 값도 그대로다.
- **폭탄**: `match.canBomb(side)`가 참일 때, 곧 우리 성벽이 한 토막이라도 뚫렸거나 탑의 체력이 `BOMB_HP` 아래일 때 한 번만 쓸 수 있다. 명령은 `me.bombing`만 켜고, 터지는 것은 다음 `match.step()`이다. 온라인에서는 전장을 함께 쓰는 사본에도 명령을 해 보기 때문이다. `battle.reach(side)`는 지금 쓰면 쓰러질 적의 수다. `battle.reach(side, past)`는 `past`까지 들어온 적만 센다. 화면은 이것으로 성벽을 넘어온 적을 세어 폭탄을 권한다.
- **골드 상자**: `match.chest`는 상자가 놓인 길(없으면 -1)이다. `match.chestAt`은 상자가 없으면 다음 것이 나타나는 틱, 있으면 자물쇠가 풀리는 틱이다. 풀린 뒤 `CHEST_REACH` 안에 있는 유닛 가운데 가장 가까운 것의 진영이 `CHEST_GOLD`를 얻는다. 어느 길에 나타날지는 판의 시작값에서 정해져서 온라인에서도 같다. 컴퓨터는 `BOT_LEVELS`의 `fetches`만큼 센 건물을 그 줄로 옮긴다(`Bot.fetch()`, '어려움'만).

### 종족의 고유 규칙 (`rules/data.js`의 `RACES`)

| 종족 | 켜진 값 | 화면이 읽는 것 |
|---|---|---|
| 언데드 | `raises` | 사건 `rise` |
| 기계족 | `links` | `match.neighbors(side, cell)` |
| 왕국군 | `pays` | `match.income(side)`: 유닛이 나올 때 버는 골드. 살아 있는 유닛 `UNITS_PER_GOLD`명마다 1, 최대 `MOST_PAY`를 더 번다 |
| 정령족 | `gems` | 건물의 `gems`: 합성 재료에서 물려받은 속성. `ELEMENTS`의 `bit`를 더한 값이다 |

종족끼리의 세기는 `data.js`의 `RACE_POWER`로 맞춘다. 체력과 공격력에 함께 곱하는 값이고, 1~3레벨과 전설에 따로 있다. 둘 다 0.05만 올려도 승률이 10%쯤 오르므로, 바꾸면 `dev/rules.html`로 다시 잰다. '보통'끼리(`#test=match,both=1`)와 '어려움'끼리(`#test=match,la=2,lb=2,both=1`)를 모두 본다. 5분이 되면 병력의 값에서 전설이 차지하는 몫이 '보통'은 5분의 1, '어려움'은 절반이라, 한쪽만 맞추면 다른 쪽이 기운다. 고친 뒤에는 고칠 때 쓰지 않은 시작값(`seed`)으로 확인한다. 같은 시작값으로 다시 재면 우연에 맞춘 것도 좋아 보인다. 상자, 업그레이드, 광산의 숫자를 바꿔도 종족끼리의 세기가 달라진다. 첫 상자를 1분 늦추자 왕국군의 승률이 10%쯤 올랐다. 전장의 길이와 걸음도 그렇다. 전장을 1.5배로 넓히고 `WALK`를 1.2에서 2로 올리자, '어려움'끼리 언데드의 승률이 12% 오르고 기계족은 25% 내렸다.

```js
match.power(side, cell)      // 그 건물에서 나오는 유닛이 더 받는 힘 { hp, atk, haste, chill }. 앞의 셋은 곱하는 값, chill은 맞은 적을 느리게 하는지
match.materials(side, cell, first)  // canMerge가 참일 때만 부른다. 그 칸에서 합성할 때 쓰는 다른 재료 둘과 남을 속성 { cells: 칸 번호들, gems: 새 건물에 남을 속성 }
                             // first는 가장 먼저 쓸 재료의 칸이다. 같은 건물이 넷 이상일 때, 끌어다 놓은 건물이 쓰이게 한다. 빼면 칸 번호가 작은 것부터 쓴다
ELEMENTS                     // { fire: { bit, name: '불', gem: 'gemFire', effect: '공격력 +12%' }, ice, wind, earth }
UNITS[kind].element          // 'fire' | 'ice' | 'wind' | 'earth' | null. 정령족 건물의 타고난 속성. 자기 유닛은 강하게 하지 않고, 합성하면 새 건물에 남는다
UNITS[kind].heal             // 공격할 때마다 둘레의 아군이 되찾는 체력. 치료하지 않으면 0. 한 유닛은 HEAL_EVERY(1초)에 한 번만 치료받는다
battle.coldUntil[i] > match.tick   // 얼음에 맞아 느려진 유닛
```

### 판을 이끄는 것 (`game.js`의 LocalGame, `net/duel.js`의 Duel)

`main.js`는 혼자 하는 판과 온라인 대전을 똑같이 다룬다. 둘 다 아래 모양을 지킨다.

```js
game.match                  // Match
game.me                     // 내 진영 번호 (혼자 하는 판은 0)
game.command(action, a, b)  // 내 조작. LocalGame은 바로 적용하고 됐는지를 돌려준다.
                            // Duel은 상대에게 보내고, 보냈으면 true. 0.2~0.5초 뒤 양쪽에서 같은 틱에 적용된다
                            // 'build' 건물 종류·칸, 'move' 칸·칸, 'merge' 칸·먼저 쓸 재료의 칸, 'mine' 칸, 'hire' 칸, 'upgrade' 번호, 'bomb'
                            // 새 조작을 만들면 net/duel.js의 DUEL_ACTIONS 맨 끝에도 적는다
game.busy                   // 보냈지만 아직 적용되지 않은 내 조작의 수 (LocalGame은 늘 0)
game.advance(want, each)    // 최대 want틱을 계산하고 실제로 계산한 틱 수를 돌려준다. 한 틱마다 each()를 부른다
game.state                  // 'play' 진행 중, 'wait' 상대의 신호를 기다림, 'left' 상대가 나감, 'broken' 두 화면의 계산이 어긋남
game.close()                // 판을 떠난다
```

### 조작 (`main.js`)

- 위쪽 판에 내 종족의 건물 12채가 레벨 순서로 카드가 되어 늘 놓여 있다. 카드를 누르거나 자판 1~9, 0, -, =(`CARD_KEYS`)를 누르면 골라지고(`ui.placing`), 빈칸을 누를 때마다 한 채씩 짓는다. 같은 카드, 오른쪽 클릭, Esc로 내려놓는다. 카드를 칸으로 끌어다 놓으면 한 채를 짓고 카드는 내려놓는다.
- 광산도 카드다(M). `ui.placing`에 건물 종류 대신 `MINE`이 들어간다.
- 골드가 모자란 카드도 고를 수 있다. 칸을 누르면 얼마가 모자라는지 알려 주고 카드는 그대로 둔다.
- 카드에 마우스를 올리면 고르지 않아도 정보가 보인다. 카드의 점은 기지에 있는 같은 건물의 수다.
- 카드를 들고 내 건물을 누르면 카드를 내려놓고 그 건물을 고른다. 상대 건물을 누르면 그 건물의 정보가 보인다(`ui.foe`).
- E는 광부를 더 뽑을 수 있는 광산을 골라 두었으면 광부를 뽑고, 아니면 합칠 수 있는 건물을 합친다. 합칠 것이 여럿이면 속성이 많이 남는 곳, 그다음은 컴퓨터가 고르는 곳(`Bot.rateMerge`)이다. 칸 번호대로 고르면 센 건물이 모두 맨 윗줄에 모인다.
- 전장은 화면보다 넓어서 좌우로 옮겨 본다. 전장을 끌거나(절벽 앞에서 시작한 끌기만), A와 D(또는 좌우 화살표, `SIDE_KEYS`)를 누르고 있거나, 포인터를 전장의 좌우 끝(`RIM`)에 잠깐 대고 있거나, 옆으로 굴리거나, 아래의 작은 지도를 누른다. 하나라도 하면 `follow.on`이 꺼져서 화면이 싸움을 따라가지 않는다. S나 화면 끝에 뜨는 단추(`#toFight`)를 누르면 확대를 풀고 다시 따라간다. 그렇게 돌아온 뒤나 끌던 것을 창의 끝에서 놓은 뒤에는, 포인터가 끝을 한 번 벗어났다가 와야 다시 밀린다.
- 건물을 끌면 옮기고, 같은 건물 위에 놓으면 합친다. 누른 채로 조금 미끄러진 것(20픽셀, 작은 창에서는 칸의 절반)은 끈 것이 아니라 누른 것으로 본다.
- Q와 W(`ARM_KEYS`)는 업그레이드, B는 폭탄이다. 업그레이드 단추는 정보 창이 비어 있을 때 그 자리에 보인다. 고른 카드로 하나를 지은 뒤에는(`ui.proven`) 카드를 들고 있어도 정보 창을 비워서 단추가 보이게 한다.
- 폭탄은 한 번뿐이라, 쓰러뜨릴 적이 없으면(`battle.reach`가 0) 눌러도 쓰지 않는다. 폭탄 단추를 가리키면 닿는 곳이 전장에 보인다.
- 조작은 모두 `game.command`로 보내고, 할 수 있는지는 `Plan`에 묻는다. 온라인에서는 적용될 때까지 그 칸에 기다리는 표시가 뜨고, 소리는 적용된 뒤에 난다. 그동안 그 칸에는 다른 조작을 할 수 없지만, 광부는 이어서 뽑을 수 있다.
- 성벽이 곧 무너질 것과 무너진 것, 탑이 다친 것, 폭탄을 쓸 수 있게 된 것, 상대의 업그레이드와 전설 건물, 새로 놓인 골드 상자, `CRUMBLE_FROM`이 다가오고 지난 것은 화면이 앞 프레임의 상태와 견주어 알아낸다. 사건을 쓰지 않으므로 이어하기와 온라인에서도 똑같다. 폭탄에 쓰러진 수와 상자를 연 진영만 `hud.hear`가 틱마다 사건에서 읽는다. 그래서 사건을 비우는 `scene.absorb`보다 먼저 부른다.
- 소식은 하나씩 차례로 뜬다. 기다리는 동안 거짓이 될 수 있는 소식은 글 대신 함수로 줄을 세워서, 떠 있는 동안 줄곧 다시 묻고 거짓이 되면 거둔다. 띄워 두는 시간은 판을 멈추면 함께 멈춘다.

### 화면을 그리는 때와 새 판이 올라올 때 (`main.js`)

- 모니터가 빠르면 건너뛰며 그린다. 보고 있을 때는 1초에 120장면(`ENOUGH_FPS`), 다른 창을 쓰는 동안에는 60장면(`AWAY_FPS`), 멈춰 두었을 때는 30장면(`STILL_FPS`) 아래로는 내려가지 않는다. 게임의 시간은 그대로 흐른다.
- 창이 가려지면 브라우저가 그림을 멈추고 `setInterval`도 1분에 한 번으로 줄인다. 온라인에서는 상대가 기다리므로, 상대를 찾기 시작할 때부터 줄지 않는 Worker의 시계로 판의 계산과 상대 찾기를 이어 간다(`keepPulse`). Worker는 Blob으로 만들고, 막아 둔 곳에서는 `setInterval`만 쓴다.
- 그래픽 드라이버가 멈추면 WebGL의 그림이 모두 사라진다. 되살아나면 렌더러가 모두 새로 올리고(`Renderer.prepare`), 그동안 그리지 못한 건물 그림은 `hud.repaint()`가 그린다.
- 컴퓨터와 한 판의 전적은 종족과 난이도마다 `defense-record`에 쌓는다. 결과 창을 기다리지 않고 승패가 나자마자 적고, 여러 창에서 함께 쌓을 수 있게 적기 전에 다시 읽는다.
- 판은 브라우저의 `defense-save`에 저장한다. claude.ai에 새 판을 올리면 열려 있던 페이지가 저절로 새로 열리는데, 그때 컴퓨터와 하던 판이 있으면 멈춘 채로 다시 연다(`window.claude.hot`).

### Lobby (`net/lobby.js`)

```js
new Lobby(room, { onChange, onDuel })  // room은 claude.use('room')이 준 것
lobby.here                  // 나 말고 지금 이 페이지를 열어 둔 창의 수
lobby.waiting               // 나 말고 상대를 기다리는 창의 수
lobby.seek(race)            // 상대를 기다린다. 짝이 맞으면 onDuel(duel)을 부른다. duel은 바로 시작할 수 있는 상태다
lobby.cancel()              // 그만 기다린다
```

### Bot과 저장 (`rules/bot.js`, `rules/match.js`)

```js
BOT_LEVELS                  // [{ name: '쉬움', ... }, { name: '보통', ... }, { name: '어려움', ... }]. 항목의 뜻은 bot.js에 적혀 있다
new Bot(match, side, BOT_LEVELS[k])    // Bot은 상태를 갖지 않는다. 판의 상태와 틱만 보고 정한다
match.save()                // JSON으로 바꿀 수 있는 객체. 이어하기에 쓴다
Match.restore(data)         // 저장한 판을 되살린다. 그사이 숫자가 바뀌었으면 남은 판은 지금 숫자로 이어 간다. 형식이 맞지 않으면 null
                            // 저장하는 값의 종류를 바꾸면 match.js의 SAVE_SHAPE를 올린다. 유닛 이름을 바꾸면 그 유닛이 있는 판은 이어할 수 없다
RULES_VERSION               // version.js. 규칙의 숫자로 만든 값이다. 이것이 다른 창끼리는 온라인에서 짝이 되지 않는다
                            // 숫자는 그대로 두고 battle.js나 match.js의 계산만 바꿨으면 version.js의 RULES_EDITION을 올린다
```

### Sound (`view/sound.js`)

```js
new Sound()                 // 소리는 아직 나지 않는다
sound.unlock()              // 첫 클릭이나 키 입력에서 부른다. 여러 번 불러도 된다
sound.muted                 // 읽고 쓸 수 있다
sound.play(name)            // 'pick' 'place' 'move' 'merge' 'mine' 'hire' 'upgrade' 'deny' 'start' 'win' 'lose', 'rare'(3레벨 건물이 생김) 'legend'(전설 건물이 생김)
sound.absorb(match)         // 한 틱마다 scene.absorb보다 먼저 부른다. 사건을 읽기만 하고 비우지 않는다
sound.update({ match, mode, speed = 1, me = 0, slide = 0 })   // 프레임마다. 싸움의 크기에 맞춰 배경 소리를 바꾸고, 판이 끝나면 탑이 쓰러지는 소리를 낸다
                            // slide는 camera.slide. 소리는 화면에 보이는 쪽에서 난다
```

### Camera (`camera.js`)와 Follow (`follow.js`)

```js
camera.fit(width, height, top, bottom)   // CSS 픽셀. top, bottom은 글자와 버튼이 가리는 높이. 두 기지가 다 들어오는 가장 가까운 거리에 선다
camera.slide                             // 화면의 가운데에 온 전장의 x. 화면에서 본 것이라 +면 오른쪽(상대 쪽)이다
camera.reach                             // slide는 ±reach 안에서만 움직인다
camera.slideTo(x)
camera.drag(fromX, fromY, toX, toY)      // 전장을 잡고 끈다. 잡은 땅이 포인터를 따라오고, 끝까지 밀었으면 확대한 화면이 따라온다
camera.nudge(dx)                         // 픽셀만큼 옆으로. camera.center(x)는 전장의 x를 화면의 가운데에 둔다
camera.corners()                         // 지금 보이는 전장의 네 귀퉁이
camera.onField(px, py)                   // 절벽 앞을 가리키는지
camera.zoomAt(factor, px, py)            // 포인터를 중심으로 확대 (1~5배)
camera.pan(dx, dy)                       // 확대한 화면을 옮긴다
camera.ground(px, py, height = 0)        // 그 자리의 바닥 { x, y }. 기지의 칸을 찾을 때는 BASE_HEIGHT를 넘긴다
                                         // cellAt(side, x, y)에 넘기면 칸 번호가 나온다. 내가 1번 진영이면 x의 부호를 바꾼다
camera.toScreen(x, y, height = 0)        // 화면 위치 { x, y } (CSS 픽셀)
camera.matrix                            // slide는 들어 있지 않다

follow.step(camera, match, me, seconds)  // 화면을 그릴 때마다. 싸우는 유닛의 한가운데를 천천히 따라간다. 확대했거나 on이 거짓이면 움직이지 않는다
follow.spot                              // 싸움이 벌어지는 자리 (화면에서 본 x)
follow.on, follow.reset()                // 새 판을 시작하면 우리 탑에서 다시 따라간다
```

### 모델 (`models.js`)

`buildModel(name)` → `{ vertices, indices, width, height, depth }`. 꼭짓점 하나는 실수 14개다: 위치 3, 법선 3, 색 3, 칠 1(0~1 진영 색, 2 빛남), 회전축 3, 관절 번호 1.
관절을 움직이는 셰이더 `JOINT_GLSL`과 색을 정하는 `SHADE_GLSL`은 `look.js`에 있다. 렌더러도 그대로 가져다 쓴다.
`PLINTH[level]`은 건물 받침대의 높이다. 건물은 받침대 모델(`undead0`~`3`처럼 종족 이름과 레벨) 위에 그 건물이 내보내는 유닛을 동상처럼 크게 세워서 그린다.
성벽과 탑의 모델 이름은 `fort.js` 맨 위에 있다. `dev/models.html`에 `-Hash 'undead:wall-undead-0,tower-undead-0'`처럼 넘기면 하나씩 크게 볼 수 있다.
