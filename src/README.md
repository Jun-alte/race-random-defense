# 코드 구조와 약속

## 환경

- 윈도우에서는 PowerShell 5.1과 브라우저로 빌드하고 실행할 수 있다. 로컬 대전 서버와 자동 테스트에는 Node 24를 쓴다.
- 혼자 하기는 네트워크 없이 실행된다. 3D 모델과 전장은 코드로 만들고 효과음 일부는 샘플로 포함한다. 친구 대전은 PeerJS, 대전 로비는 별도 서버를 이용한다.
- 빌드: `powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 [페이지] [결과]`
  - 기본은 `index.html` → `play.html`. 시험 페이지는 `dev/이름.html` → `dev/out/이름.html`로 만든다.
  - 난전 관람용 빌드는 `powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 dev/storm.html dev/out/storm.html`로 만든다. `dev/out/storm.html`을 열면 전설 포함 여부, 재생 속도(0.35배·1배), 일시 정지와 확대를 조작할 수 있다.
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
- 일반 전장의 0번 진영은 왼쪽, 1번 진영은 오른쪽이다. 내가 1번 진영이면 좌우를 뒤집어(x → −x) 보여 준다. 그래서 내 기지는 늘 왼쪽에 파란색으로 보인다.
- **기지와 전장은 별도 화면이다.** camera.view는 home(내 배치), foe(상대 기지), battle(전투) 중 하나다. 기지는 높이 BASE_HEIGHT, 전장은 높이 0에 있다.
  - 일반 전장의 크기는 324 × 74.4다. x는 ±162(`EDGE`), y는 ±37.2(`HALF_DEPTH`)이다. 앞뒤로 다섯 길(`laneY(row)`, 너비 `LANE_WIDTH`)로 나뉜다. 유닛은 자기 쪽 끝(x = ±`EDGE`)에서 들어와 우리 탑과 성벽을 지나 나아간다.
  - 성벽: 전장을 셋으로 나눈 자리(x = ±54, `WALL`)에 길마다 한 토막씩 선다. 체력도 토막마다 따로 있고(`match.sides[side].walls[row]`) 한번 무너지면 다시 서지 않는다. 성문은 늘 열려 있어서 우리 유닛은 길의 가운데에서 ±`GATE_HALF` 사이로 지나가고, 상대의 모든 유닛은 토막을 무너뜨려야 지나간다.
  - 진영당 수호자 한 마리가 성벽과 탑 사이에 있다. `match.sides[side].guardianHp`가 0이 될 때까지 직접 공격, 주변 공성 피해, 자연 붕괴로부터 탑을 보호한다.
  - 탑은 성벽 뒤, 가운데 길(x = ±124.8, `TOWER_X`, y = 0)에 있고 스스로 쏜다. 체력은 `match.sides[side].hp`이고 먼저 무너지는 쪽이 진다.
  - 3인 전장은 `rules/triangle-map.js`에서 정의한다. 가로 110.4(`TRI_X`의 2배), 세로 72(`TRI_Z`의 2배)이고 세 탑(`TRI_BASES`)은 중앙에서 반경 33.6에 정삼각형으로 놓인다. `triWall(side, row)`는 탑에서 중앙으로 9만큼 나아간 곳에 4 간격으로 다섯 성벽 구간을 놓는다.
  - 기지는 진영마다 10행 × 16열로 160칸이다. 두 행이 한 길로 이어진다. `buildingLane`이 건물 중심을 기준으로 길을 정하고 앞 열부터 0.4초 간격으로 출전한다.
  - `rules/board.js`가 1×1 일반, 2×2 탱커, 3×3 전설의 면적과 충돌을 검사한다. `cells`에는 각 건물의 오른쪽 위 칸에만 객체를 둔다. 빈칸 판정은 `occupants`와 `fitsAt`으로 한다.
  - 규칙은 칸 번호만 안다. 칸이 보이는 자리 `cellX`, `cellY`, `cellAt`과 기지의 좌우 끝 `BASE_HALF`, 전장의 좌우 끝 `FIELD_HALF`는 `view/layout.js`에 있다.
- **전장은 화면보다 넓다.** 기지와 언덕은 화면에 붙어 있고, 절벽(`CLIFF`) 앞에 있는 것만 좌우로 밀려 보인다. 민 만큼이 `camera.slide`(화면의 가운데에 온 전장의 x)다. 땅과 유닛을 옮기는 것은 렌더러의 셰이더(`SLIDE_GLSL`)와 `camera.ground`, `camera.toScreen`뿐이라, 장면과 규칙은 얼마나 밀었는지 모른다. 전장이 다 들어올 만큼 납작한 창에서는 움직이지 않는다(`camera.reach`가 0).
- 모델은 앞이 +z, 발바닥이 y = 0이다. 방향 angle은 `Math.atan2(dx, dz)`다.
- 화면에서 보이는 유닛 크기는 창의 비율과 확대 단계에 따라 달라진다.

## 파일

| 파일 | 내용 |
|---|---|
| `src/rules/*` | 게임 규칙. 화면과 브라우저 기능을 쓰지 않고, 같은 입력이면 항상 같은 결과가 나온다. |
| `src/view/layout.js` | 기지의 칸이 보이는 자리, 언덕과 절벽 |
| `src/view/matrix.js`, `camera.js` | 행렬 계산, 카메라. 기지는 그대로 두고 전장만 좌우로 민다 |
| `src/view/follow.js` | `Follow`: 화면이 싸움을 따라가게 전장을 민다 |
| `src/view/map.js` | `FieldMap`: 아래 상태 줄의 작은 지도 |
| `src/view/look.js` | 모델 보기 페이지와 렌더러가 공유하는 조명, 진영 색, 관절과 깃발의 움직임 |
| `src/view/field-art.js` | 전장 잔디와 석재 포장, 황동 나침반, 이동하는 구름 그림자를 그리는 GLSL 함수 |
| `src/view/starship.js` | 우주 전함 외부 갑판, 난간과 도킹 해치, 원경의 행성. 전투 상단의 전장 버튼으로 함선과 숲을 전환한다. 배치와 전투 규칙은 공통이다. |
| `src/starship-duel.js` | URL 끝에 `#starship`을 붙이면 기계족과 언데드의 첫 교전으로 시작한다. 저장 및 전적에 반영되지 않는 샌드박스다. |
| `src/view/bastion.js` | 배치판 테두리, 군기, 화로, 방어 수정과 수풀. 수호자가 살아 있는 동안만 탑 주위에 수정 기둥을 그린다. |
| `src/view/shape.js` | 모델 조립 도구 |
| `src/view/models.js` | 필요한 모델 이름과 `buildModel(name)` |
| `src/view/models-undead.js`, `models-machine.js`, `models-kingdom.js`, `models-grove.js`, `models-frontier.js` | 종족별 모델 |
| `src/view/units-deep.js`, `units-dragon.js`, `units-assassins.js` | 심해족, 용족, 기존 여섯 종족의 암살자 모델 |
| `src/view/renderer.js` | WebGL2 렌더러. **그래픽 API 호출은 이 파일에만 둔다.** 나중에 WebGPU로 바꿀 때 이 파일만 갈아 끼운다. |
| `src/view/scene.js` | 판의 상태를 렌더러 호출로 바꾼다. 유닛, 건물, 효과 |
| `src/view/missiles.js`, `orbs.js`, `rays.js`, `volley-fx.js` | 투사체와 광선 모형, 일반 공격의 잔상·섬광 |
| `src/view/melee.js`, `legend-melee.js`, `legends.js` | 근접 공격과 전설 유닛 전용 동작·효과 |
| `src/view/fort.js` | 종족별 성벽과 탑의 모델. 부서진 정도마다 따로 있다 |
| `src/view/scenery.js` | 땅과 절벽, 낮춘 받침대. 장면에 나오는 모델은 모두 여기의 `buildScenery(name)`으로 만든다 |
| `src/view/sound.js` | Web Audio로 재생한다. `foley.js`에 담긴 공격음 샘플과 나머지 유닛의 합성음을 함께 지원한다. |
| `index.html`, `src/main.js`, `src/view/hud.js` | 메뉴, 조작, 글자와 버튼. 건물 카드, 정보 창, 탑과 성벽의 체력 |
| `src/view/report.js` | 결과 화면의 표, 그래프, 졌을 때의 한마디 |
| `src/game.js` | `LocalGame`: 컴퓨터와 하는 판을 이끈다. `Plan`: 보낸 조작까지 셈한 내 골드와 칸 |
| `src/story.js` | `Story`: 판이 흘러온 모습(유닛 수, 광부 수, 쓰러뜨린 적 등). 결과 화면이 쓴다. 규칙은 이것을 모른다 |
| `src/net/lobby.js`, `src/net/duel.js` | 온라인 대전. 상대를 찾고, 조작만 주고받으며 같은 판을 함께 계산한다. |
| `src/net/arena.js`, `server/arena.mjs` | 2~4인 대전 방과 틱별 명령 동기화 |
| `src/rules/fronts.js`, `triangle-match.js`, `triangle-battle.js` | 2·4인전의 전선 관리와 3인전의 공동 전장 |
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
renderer.model(name, x, y, z, angle, scale, side, walk = 0, hit = 1, fall = 0, cold = 0, tiltX = 0, tiltZ = 0)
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
scene.draw(match, camera, { time, part, ticks, look, me = 0, mineSound = null })
  // part 틱과 틱 사이의 진행 0~1, ticks 지난 프레임 뒤에 흐른 틱(소수 가능, 멈추면 0)
  // me 내 진영. 1이면 좌우를 뒤집어서(규칙의 (x, y) → 화면의 (-x, y)) 내 기지가 왼쪽에, 파란색으로 보인다
  // look { side, hover, selected, placing, lifted, foe, aiming } 칸 번호는 없으면 -1.
  //   placing: 놓으려는 건물 종류, 없으면 null. lifted: 끌고 있는 건물의 칸
  //   foe: 상대 기지(1 - side)에서 고른 칸. selected처럼 고리와 줄, 길을 표시하되 붉다. 빼도 된다.
  //     그 칸이 비면 아무것도 표시하지 않는다
  //   aiming: 참이면 side의 폭탄이 닿는 곳을 붉게 칠한다
```

`match.battle.events = []`를 넣어야 사건이 쌓인다. 사건: `die {slot, type, side, x, y, bombed}`(`bombed`는 폭탄에 쓰러졌을 때만 있고, 폭탄을 쓴 진영이다), `burst {type, x, y}`, `rise {x, y}`, `wall {side, row, x, y}`(성벽 토막이 맞았다), `breach {side, row}`(성벽 토막이 무너졌다), `tower {side, x, y}`(탑이 맞았다), `heal {side, x, y}`(둘레 `HEAL_RANGE` 안의 아군을 치료했다), `bomb {side}`(그 진영이 폭탄을 썼다. 쓰러진 적의 `die`가 뒤이어 쌓인다), `chest {side, x, y}`(그 진영이 골드 상자를 열었다).

암살자의 `blink`는 출발점 `fromX, fromY`와 도착점 `x, y`를 함께 전달한다. `Story.damage`는 진영별로 실제 깎은 체력을 유닛 이름에 따라 `units`와 `structures`로 나눠 기록한다. 전투 효과는 V로 최대·표준·절제 세 단계를 전환한다. 일반 공격의 `drawVolleyFx`와 `drawRayFx`는 `detail`이 2·1·0일 때 각각 21·11·5개 도형을 더 그린다. `FIELD_UNITS`는 전설 유닛의 표시 크기만 1.32배로 조정한다. 연출 강도는 전투 계산과 별개다.

### 성벽과 탑

- `match.sides[side].hp`는 탑의 체력이다. 0이 되면 진다. `match.sides[side].walls[row]`는 길마다 있는 성벽 토막의 체력이고, 0이 되면 무너져서 다시 서지 않는다.
- 지상과 공중 유닛 모두 아군 성문이나 무너진 구간으로만 통과한다. 공중에 떠 있는 유닛은 탑에 절반의 피해를 준다.
- 근접은 지상만, 요격기는 공중만, 다른 원거리는 지상과 공중 모두를 노린다. 암살자의 은신과 공중 탐지 범위는 진영별로 판정한다. 살아 있는 각 성벽 구간은 WALL_ATTACK 설정에 따라 1초마다 적 하나를 공격한다.
- `CRUMBLE_FROM`부터 각 탑이 저절로 조금씩 무너져서, 판이 끝없이 길어지지 않는다.
- 장면은 성벽과 탑의 모습을 사건이 아니라 체력을 보고 정한다. 그래서 저장한 판을 되살려도 제대로 보인다.

건물 한 채의 실제 출전 인원은 `UNITS[kind].squadSize`에서 읽는다. `UNITS_PER_BUILDING`의 기본값은 1레벨부터 전설까지 7명, 5명, 3명, 1명이다. 20골드 원거리 딜러만 `BASIC_SHOOTER_COUNT`를 적용해 3명이다. 이 유닛이 3티어 이상을 공격하면 상성 보너스를 더한 뒤 `BASIC_SHOOTER_ELITE_DAMAGE`를 곱하고 방어력을 적용한다. 건설 비용은 `BUILD_COST`에서 같은 순서로 20골드, 70골드, 190골드, 400골드로 정한다.

20골드 사수 조합은 `node dev/shooter-balance.mjs`로 점검한다. 양쪽이 2티어를 연 상태에서 건설비를 280골드로 맞춘다. 같은 종족의 사수 14채와 전열 2채·사수 5채·암살자 2채가 한 차례 출전한 뒤 27초 시점의 생존자 수를 비교한다. 8종족이 좌우를 바꿔 모두 16회 진행한다.

### 업그레이드, 폭탄, 골드 상자

- **업그레이드**: `me.upgrades[번호]`가 올린 단계다. 번호는 `UPGRADES`의 차례(0 공격력, 1 체력)다. `match.upgraded(side, 번호)`가 지금 곱하는 값이고, `match.step()`이 틱마다 `battle.arms`와 `battle.vigor`에 옮겨 적는다. 체력은 유닛의 `hp`를 바꾸지 않고 받는 피해를 나눈다. 그래서 전장에 나가 있는 유닛에게도 바로 듣고, 저장한 유닛의 값도 그대로다.
- **폭탄**: `match.canBomb(side)`가 참일 때, 곧 우리 성벽이 한 토막이라도 뚫렸거나 탑의 체력이 `BOMB_HP` 아래일 때 한 번만 쓸 수 있다. 명령은 `me.bombing`만 켜고, 터지는 것은 다음 `match.step()`이다. 온라인에서는 전장을 함께 쓰는 사본에도 명령을 해 보기 때문이다. `battle.reach(side)`는 지금 쓰면 쓰러질 적의 수다. `battle.reach(side, past)`는 `past`까지 들어온 적만 센다. 3인전에서는 `past`와 관계없이 해당 탑의 반경 17 안에 있는 두 적 진영의 병력을 센다. 일반 전장 화면은 이것으로 성벽을 넘어온 적을 세어 폭탄을 권한다.
- **골드 상자**: `match.chest`는 상자가 놓인 길(없으면 -1)이다. `match.chestAt`은 상자가 없으면 다음 것이 나타나는 틱, 있으면 자물쇠가 풀리는 틱이다. 풀린 뒤 `CHEST_REACH` 안에 있는 유닛 가운데 가장 가까운 것의 진영이 `CHEST_GOLD`를 얻는다. 어느 길에 나타날지는 판의 시작값에서 정해져서 온라인에서도 같다. 3인전에서는 항상 `chest = 2`로 중앙에 나타난다. 컴퓨터는 `BOT_LEVELS`의 `fetches`만큼 센 건물을 그 줄로 옮긴다(`Bot.fetch()`, '어려움'만).

### 종족의 고유 규칙 (`rules/data.js`의 `RACES`)

| 종족 | 켜진 값 | 화면이 읽는 것 |
|---|---|---|
| 언데드 | `raises` | 사건 `rise` |
| 기계족 | `links` | `match.neighbors(side, cell)` |
| 왕국군 | `pays` | `match.musterBonus(side)`: 유닛이 나올 때 버는 골드. 살아 있는 유닛 `UNITS_PER_GOLD`명마다 1, 최대 `MOST_PAY`를 더 번다 |
| 식물족 | `bonus.hp` | 체력 +12% |
| 몬스터족 | `bonus.atk` | 공격력 +10% |
| 외계인족 | `bonus.haste` | 이동·공격 속도 +10% |
| 심해족 | `tide` | 같은 길에 역할이 둘 이상이면 `match.power()`가 `tide: true`를 돌려준다. 출전한 유닛이 처음 피해를 받을 때 `battle.tide[i]`를 소진하고 피해를 50% 줄인다. |
| 용족 | 유닛의 `landing` | 비룡과 흑룡은 진군 중 비행하다가 전투 시 착지한다. `battle.airborne[i]`가 0이면 근접 공격을 받는다. |

종족별 보정은 `data.js`의 `RACE_POWER`로 맞춘다. 체력과 공격력에 함께 곱하며, 1~3레벨과 전설에 별도 값을 쓴다. 변경 전후를 비교할 때는 `dev/rules.html`에서 같은 시작값으로 양 진영을 바꿔 가며 보통(`#test=match,both=1`)과 어려움(`#test=match,la=2,lb=2,both=1`)을 모두 시험한다. 마지막에는 별도 시작값으로 확인한다.

```js
match.power(side, cell)      // 출전 효과. hp, atk, haste는 배율이고 tide는 밀물 보호막 여부다
UNITS[kind].assassin         // 지상 원거리 적에게 거리 8 이내에서 순간이동한다. 재사용 시간 6초
UNITS[kind].landing          // 강하 유닛. 재이륙 가능 시점은 battle.landUntil[i]에 저장한다
UNITS[kind].heal             // 공격할 때마다 둘레의 아군이 되찾는 체력. 치료하지 않으면 0. 한 유닛은 HEAL_EVERY(1초)에 한 번만 치료받는다
battle.coldUntil[i] > match.tick   // 둔화가 적용된 유닛
```

### 판을 이끄는 것 (`game.js`의 LocalGame, `net/duel.js`의 Duel)

`main.js`는 혼자 하는 판과 온라인 대전을 똑같이 다룬다. 둘 다 아래 모양을 지킨다.

```js
game.match                  // Match
game.me                     // 내 진영 번호 (혼자 하는 판은 0)
game.command(action, a, b)  // 내 조작. LocalGame은 바로 적용하고 됐는지를 돌려준다.
                            // Duel은 상대에게 보내고, 보냈으면 true. 0.2~0.5초 뒤 양쪽에서 같은 틱에 적용된다
                            // 'build' 건물 종류·칸, 'move' 칸·칸, 'sell' 칸, 'tier' 티어 승급, 'deepen' 광산 강화, 'hire' 광부 고용, 'upgrade' 번호, 'bomb'
                            // 새 조작을 만들면 net/duel.js의 DUEL_ACTIONS 맨 끝과 server/arena.mjs의 actions에도 적는다
game.busy                   // 보냈지만 아직 적용되지 않은 내 조작의 수 (LocalGame은 늘 0)
game.advance(want, each)    // 최대 want틱을 계산하고 실제로 계산한 틱 수를 돌려준다. 한 틱마다 each()를 부른다
game.state                  // 'play' 진행 중, 'wait' 상대의 신호를 기다림, 'left' 상대가 나감, 'broken' 두 화면의 계산이 어긋남
game.close()                // 판을 떠난다
```

### 조작 (`main.js`)

- 위쪽 판에는 종족별 건물 카드 11장이 등급 순으로 놓여 있다. 열린 카드를 누르거나 해당 키(`CARD_KEYS`의 1~9, 0, -)를 누르면 골라지고(`ui.placing`), 빈칸을 누를 때마다 한 채씩 짓는다. 같은 카드, 오른쪽 클릭, Esc로 내려놓는다. 카드를 칸으로 끌어다 놓으면 한 채를 짓고 카드는 내려놓는다.
- 광산 왼쪽 전당에서 T로 승급한다. `tier`는 0~3이고 화면에는 1~4티어로 표시한다. `TIER_COST`는 100·200·300골드다. 건설 시 `requiredTier(kind)`를 확인하고 건설비 `BUILD_COST`를 별도로 차감한다.
- 8개 종족은 각각 전용 광부·광산·금 보관소 모델을 쓴다. 배치판 위의 광산은 시작부터 설치되어 있다. 각 진영의 `workers`에는 광부별 고용 틱을 기록한다. 고용 후 7초마다 현재 `mineLevel`에 따라 3~6골드를 지급한다. 기본 수입은 별도로 10초마다 20골드다.
- 골드가 모자란 카드도 고를 수 있다. 칸을 누르면 얼마가 모자라는지 알려 주고 카드는 그대로 둔다.
- 카드에 마우스를 올리면 고르지 않아도 정보가 보인다. 카드의 점은 기지에 있는 같은 건물의 수다.
- 카드를 들고 내 건물을 누르면 카드를 내려놓고 그 건물을 고른다. 상대 건물을 누르면 그 건물의 정보가 보인다(`ui.foe`).
- E로 광부를 고용한다(시작 2명, 최대 10명, 1명당 20골드). M으로 광산을 세 번 강화할 수 있다(60·120·240골드).
- 전장은 화면보다 넓어서 좌우로 옮겨 본다. 전장을 끌거나(절벽 앞에서 시작한 끌기만), A와 D(또는 좌우 화살표, `SIDE_KEYS`)를 누르고 있거나, 포인터를 전장의 좌우 끝(`RIM`)에 잠깐 대고 있거나, 옆으로 굴리거나, 아래의 작은 지도를 누른다. 하나라도 하면 `follow.on`이 꺼져서 화면이 싸움을 따라가지 않는다. S나 화면 끝에 뜨는 단추(`#toFight`)를 누르면 확대를 풀고 다시 따라간다. 그렇게 돌아온 뒤나 끌던 것을 창의 끝에서 놓은 뒤에는, 포인터가 끝을 한 번 벗어났다가 와야 다시 밀린다.
- 건물을 끌면 옮기고, 건물이 있는 칸에 놓으면 서로 위치를 바꾼다. 판매하면 건설비의 60%를 받고 남은 출전 대기 병력은 사라진다. 누른 채로 조금 미끄러진 것(20픽셀, 작은 창에서는 칸의 절반)은 끈 것이 아니라 누른 것으로 본다.
- Q와 W(`ARM_KEYS`)는 업그레이드, B는 폭탄이다. 업그레이드 단추는 정보 창이 비어 있을 때 그 자리에 보인다. 고른 카드로 하나를 지은 뒤에는(`ui.proven`) 카드를 들고 있어도 정보 창을 비워서 단추가 보이게 한다.
- 폭탄은 한 번뿐이라, 쓰러뜨릴 적이 없으면(`battle.reach`가 0) 눌러도 쓰지 않는다. 폭탄 단추를 가리키면 닿는 곳이 전장에 보인다.
- 조작은 모두 `game.command`로 보내고, 할 수 있는지는 `Plan`에 묻는다. 온라인에서는 적용될 때까지 그 칸에 기다리는 표시가 뜨고, 소리는 적용된 뒤에 난다. 그동안 그 칸에는 다른 조작을 할 수 없지만, 광부는 이어서 뽑을 수 있다.
- 성벽이 곧 무너질 것과 무너진 것, 탑이 다친 것, 폭탄을 쓸 수 있게 된 것, 상대의 업그레이드와 전설 건물, 새로 놓인 골드 상자, `CRUMBLE_FROM`이 다가오고 지난 것은 화면이 앞 프레임의 상태와 견주어 알아낸다. 사건을 쓰지 않으므로 이어하기와 온라인에서도 똑같다. 폭탄에 쓰러진 수와 상자를 연 진영만 `hud.hear`가 틱마다 사건에서 읽는다. 그래서 사건을 비우는 `scene.absorb`보다 먼저 부른다.
- 소식은 하나씩 차례로 뜬다. 기다리는 동안 거짓이 될 수 있는 소식은 글 대신 함수로 줄을 세워서, 떠 있는 동안 줄곧 다시 묻고 거짓이 되면 거둔다. 띄워 두는 시간은 판을 멈추면 함께 멈춘다.

### 화면을 그리는 때와 새 판이 올라올 때 (`main.js`)

- 모니터가 빠르면 건너뛰며 그린다. 보고 있을 때는 1초에 120장면(`ENOUGH_FPS`), 다른 창을 쓰는 동안에는 60장면(`AWAY_FPS`), 멈춰 두었을 때는 30장면(`STILL_FPS`) 으로 각각 제한한다. 게임의 시간은 그대로 흐른다.
- 창이 가려지면 브라우저가 그림을 멈추고 `setInterval`도 1분에 한 번으로 줄인다. 온라인에서는 상대가 기다리므로, 상대를 찾기 시작할 때부터 줄지 않는 Worker의 시계로 판의 계산과 상대 찾기를 이어 간다(`keepPulse`). Worker는 Blob으로 만들고, 막아 둔 곳에서는 `setInterval`만 쓴다.
- 그래픽 드라이버가 멈추면 WebGL의 그림이 모두 사라진다. 되살아나면 렌더러가 모두 새로 올리고(`Renderer.prepare`), 그동안 그리지 못한 건물 그림은 `hud.repaint()`가 그린다.
- 컴퓨터와 한 판의 전적은 종족과 난이도마다 `defense-record`에 쌓는다. 결과 창을 기다리지 않고 승패가 나자마자 적고, 여러 창에서 함께 쌓을 수 있게 적기 전에 다시 읽는다.
- 판은 브라우저의 `defense-save`에 저장한다. claude.ai에 새 판을 올리면 열려 있던 페이지가 저절로 새로 열리는데, 그때 컴퓨터와 하던 판이 있으면 멈춘 채로 다시 연다(`window.claude.hot`).

### 2~4인 대전 로비

`server/arena.mjs`가 좌석과 시작 시각, 틱별 명령 순서를 저장한다. `src/net/arena.js`의 `ArenaGame`은 기권을 포함한 명령을 순서대로 재생한다.

- 2·4인전은 `Fronts`를 사용한다. 두 진영이 만나는 전선마다 `Match`가 하나씩 있다. 기지, 경제와 탑 체력은 공유하고 전투와 성벽 체력은 전선마다 처리한다.
- 3인전은 `TriangleArena`가 `TriangleMatch` 하나를 관리한다. 세 진영이 같은 `TriangleBattle`에 한 번씩 출전한다. `view(p, q)`로 내 기지와 선택한 상대를 비교할 수 있고, 전체 전장과 전투 사건은 `match.trio`에서 읽는다.

Node 24에서 `node --test dev/arena-test.mjs dev/arena-game-test.mjs dev/fronts-test.mjs dev/triangle-test.mjs dev/triangle-battle-test.mjs`로 검증한다. 심해족과 용족은 `node --test dev/new-races-test.mjs dev/new-races-view-test.mjs`로 규칙과 모델을 함께 확인한다.

### 친구와 대전 (`net/friend.js`)

HTTPS에서 친구 대전을 고르면 PeerJS 라이브러리를 불러와 초대 링크를 만든다. 초대받은 쪽은 URL 조각에서 방 번호를 읽고 접속한다. 두 브라우저가 규칙 버전과 종족, 시작값을 확인하면 신호 서버와의 연결을 끊고 FriendRoom을 통해 Duel을 실행한다. 방을 만든 사람이 0번, 초대받은 사람이 1번이다.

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

`view/attacks.js`의 `UNIT_ATTACKS`와 `view/foley.js`의 `FOLEY`가 모델 이름별로 112종의 공격음을 정의한다. `dev/attacks.html`을 `dev/out/attacks.html`로 빌드해 열면 무음과 클리핑을 검사한다. 유닛 이름을 누르면 `sound.previewAttack(model)`로 해당 공격음만 들을 수 있다.

```js
new Sound()                 // 소리는 아직 나지 않는다
sound.unlock()              // 첫 클릭이나 키 입력에서 부른다. 여러 번 불러도 된다
sound.muted                 // 읽고 쓸 수 있다
sound.play(name)            // 'pick' 'place' 'move' 'mine' 'hire' 'upgrade' 'deny' 'start' 'win' 'lose', 'rare'(3레벨 건물이 생김) 'legend'(전설 건물이 생김)
sound.absorb(match)         // 한 틱마다 scene.absorb보다 먼저 부른다. 사건을 읽기만 하고 비우지 않는다
sound.update({ match, mode, speed = 1, me = 0, slide = 0 })   // 프레임마다. 싸움의 크기에 맞춰 배경 소리를 바꾸고, 판이 끝나면 탑이 쓰러지는 소리를 낸다
                            // slide는 camera.slide. 소리는 화면에 보이는 쪽에서 난다
```

### Camera (`camera.js`)와 Follow (`follow.js`)

```js
camera.fit(width, height, top, bottom)   // CSS 픽셀. top, bottom은 글자와 버튼이 가리는 높이. 현재 기지 전체 또는 전장 다섯 길을 맞춘다
camera.slide                             // 화면의 가운데에 온 전장의 x. 화면에서 본 것이라 +면 오른쪽(상대 쪽)이다
camera.reach                             // slide는 ±reach 안에서만 움직인다
camera.slideTo(x)
camera.drag(fromX, fromY, toX, toY)      // 전장을 잡고 끈다. 잡은 땅이 포인터를 따라오고, 끝까지 밀었으면 확대한 화면이 따라온다
camera.nudge(dx)                         // 픽셀만큼 옆으로. camera.center(x)는 전장의 x를 화면의 가운데에 둔다
camera.corners()                         // 지금 보이는 전장의 네 귀퉁이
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

## 출전 대열 검증

출전 시점의 위치를 launchCell에 보관한다. COLUMN_DELAY는 열별 지연이며 각 건물은 틱마다 최대 한 명을 내보낸다. dev/rules.html의 #test=formation으로 양 진영의 출전 시점과 저장 복원을 확인한다.
