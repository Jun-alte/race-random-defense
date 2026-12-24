# 화면 시험

게임을 보이지 않는 Chrome으로 열어, 사람처럼 누르고 끌면서 화면과 규칙이 맞는지 확인한다. 게임하는 데 방해되지 않게 한 번에 두 개씩만 느긋하게 돈다(`dev/gentle.ps1`).

- 모두 돌리기: `powershell -NoProfile -ExecutionPolicy Bypass -File dev\screens\check.ps1` (3분쯤)
- 일부만 돌리기: 끝에 `-Only local,play`처럼 이름의 앞부분을 적는다.
- 화면 찍기: `sync.ps1`을 먼저 돌리고 `cap.ps1 -Size 1568x705 -Only menu,late`. 그림은 `dev/out/screens`에 생긴다. 찍을 수 있는 장면은 `cap.ps1`의 `$states`에 있다.

| 이름 | 확인하는 것 |
|---|---|
| `play` | 진짜 게임으로 처음부터 끝까지 한 판. `window.PAIR`가 종족 짝을 고른다 |
| `local` | 컴퓨터와 하는 판의 버튼, 끌어 놓기, 안내 글, 글자 넘침 |
| `cards` | 건물 48채의 정보 창과 네 종족의 규칙 안내가 넘치지 않는지 |
| `four`, `foe` | 네 종족의 고유 규칙 표시, 상대 건물 보기와 확대 |
| `arms` | 업그레이드, 폭탄, 골드 상자의 규칙과 알림 |
| `online`, `duo` | 온라인 대전의 화면, 두 화면이 함께 하는 판 |
| `hot`, `old`, `save`, `same` | 새 판이 올라왔을 때 이어 하기, 옛 저장, 저장과 되살리기, 늘 같은 결과 |
| `many`, `rate` | 유닛이 많을 때, 화면이 144번씩 바뀔 때 |

`run.ps1`의 `-Size`는 브라우저 창의 크기라서, 게임이 보이는 안쪽은 가로 16, 세로 129만큼 작다. `cap.ps1`의 `-Size`는 찍히는 그림의 크기 그대로다.
