# 개발 이어가기

2026년 12월 26일 기준. 기존 main의 c00856d에서 작업을 시작했다. 저장 브랜치는 `codex/defense-checkpoint-20261226`이다.

## 먼저 확인할 것

- [플레이 중인 버전](https://race-random-defense.just-quail-5018.chatgpt.site/)과 [마법사 관람실](https://race-random-defense.just-quail-5018.chatgpt.site/storm.html?mages=1)에는 로우폴리 그래픽과 기본 음악 〈첫 깃발〉을 적용했다.
- 카툰풍과 실사풍은 **미적용 시안**이다. [비교 화면](preview/art-comparison.html)을 내려받은 저장소에서 열면 두 그림을 같은 위치에 놓고 비교할 수 있다. [카툰풍](preview/battle-cartoon.png) · [실사풍](preview/battle-realistic.png). 다음 그래픽 방향은 사용자가 고른 뒤 작업한다.
- [유닛 시안](preview/units-concept.png)과 [마법사 시안](preview/tier3-mage-concepts.png)은 기존 모델의 참고 자료다. [초기 UI 시안](preview/design-preview.html)과 [이전 밸런스 실험](preview/balance.html)은 당시 기록이다. 현재 96종의 승률을 나타내지 않는다.
- 멀티플레이용 독립 배포 후보는 [외부 배포 안내](HOSTING.md)에 정리했다. 배포처 변경은 결정 전이다. `main` 브랜치의 `play.html`을 바꾸면 기존 GitHub Pages 자동 배포가 시작된다.

## 로컬 실행과 검증

Windows PowerShell에서 저장소 루트로 이동한다. Node.js 24 환경을 사용한다. 아래 명령은 로컬 파일과 메모리 DB만 쓴다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 dev/storm.html dev/out/storm.html
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 dev/legends.html dev/out/legends.html
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 dev/attacks.html dev/out/attacks.html
node --test (Get-ChildItem dev -Filter '*-test.mjs').FullName
node dev/arena-local.mjs
```

- 간단한 싱글플레이는 `play.html`을 열면 된다. 멀티플레이는 위 서버를 켜고 두 탭에서 `http://127.0.0.1:3098/`로 시험한다. 로컬 방은 프로세스를 종료하면 사라진다.
- `dev/out/storm.html?mages=1`에서 종족을 바꿔 마법 효과를 살펴본다. `dev/out/attacks.html`은 공격음을 검사한다. 이 경로들은 빌드 결과다.
- Git에 저장하는 `play.html`은 반드시 소스에서 다시 빌드한다. 게임에 쓰는 음악은 `src/view/first-banner.mp3`이고, 별도 음원과 시연용 파일은 `assets/audio/`에 있다. 개인이 선택한 음악, 접속자 정보, 로그인 키는 저장하지 않는다.

## 바로 찾는 변경 지점

| 영역 | 현재 기준 | 파일 |
| --- | --- | --- |
| 경제와 유닛 | 8종족 × 12종. 20·70·190·400골드에 7·5·3·1명. 판매 환급 60% | `src/rules/data.js` |
| 광산 | 기본 10초마다 20골드. 광부 2~10명. 7초당 3~6골드 | `src/rules/match.js`, `src/view/mines-*.js` |
| 전투 | 45초 수명, 원거리 피해 30% 감소 탱커, 2티어 암살자, 3티어 광역 마법사 | `src/rules/battle.js`, `casters.js`, `triangle-battle.js` |
| 아트 | 종족별 마법사 모델과 8개 주문 모양, 투사체, 전설 스킬 | `src/view/units-mages.js`, `caster-fx.js`, `scene.js` |
| 사운드 | 첫 입력부터 기본곡 반복, 개별 음량과 음소거, 주문 효과음 | `src/view/music.js`, `sound.js`, `spell-foley.js` |
| 팀전 | 첫 출전 12초, 이후 10초 교대. 아군 배치판은 읽기 전용 | `src/rules/team.js`, `coop.js`, `src/view/ally-bases.js` |
| 배치 | 개별 드래그, A·D 전체 이동, X·Delete 판매, - 마법사, = 전설 | `src/main.js`, `src/view/hud.js` |
| 서버 | 방·좌석·경기 입력 순서·시간 동기화 | `server/arena.mjs`, `server/drizzle/`, `src/net/arena.js` |

## 변경 시 확인 사항

1. 기존 유닛 ID와 저장 파일의 호환성을 지킨다. 새 유닛은 등록 순서의 맨 끝에 추가한다.
2. 전투 계산이 바뀌면 `src/rules/version.js`의 `RULES_EDITION`을 확인한다. 현재 18이다. 일반전과 삼자전, 교대전, 협동전에서 저장 후 재현 결과를 함께 확인한다.
3. 모든 플레이어가 같은 명령을 계산한다. 적 배치 숨김은 화면과 AI에 적용된다. 클라이언트가 보유한 경기 상태를 서버에서 비밀로 유지하는 구조는 아니다.
4. 실제 외부 배포 전에는 두 네트워크의 기기로 방 생성과 참여, 초대, 지연, 퇴장 시 AI 인계, 격전 관람실 접속을 다시 검사한다. 테스트한 서버 DB에는 기존 서비스의 실시간 방을 옮기지 않는다.
