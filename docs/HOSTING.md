# 외부 멀티플레이 배포 후보

현재 배포는 유지한다. 여기에는 독립 호스팅으로 옮길 때 쓸 설정 예제와 로컬 검사 방법이 있다. 외부 계정, 데이터베이스, 도메인은 연결하지 않았다.

## 추천 경로

**Cloudflare Workers + Static Assets + D1**을 우선 검토한다. 한 도메인에서 게임, 관람실, 방 API를 함께 제공한다. 이미 서버가 `env.DB.prepare()`와 `DB.batch()`를 쓰며 브라우저는 같은 출처의 `/api/rooms`에 요청한다. 방 코드를 다시 작성할 필요가 없다.

| 후보 | 적합한 용도 | 고려할 작업 |
| --- | --- | --- |
| Workers + D1 | 기존 로비와 협동전을 그대로 시험 | 신규 D1과 Worker 연결, 두 SQL 마이그레이션 적용, 요청량 관찰 |
| [Render 웹 서비스](https://render.com/docs/web-services) + Node.js | 서버 프로세스와 배포 지역을 직접 관리 | 로컬 테스트 서버를 운영용으로 전환하고 영속 DB를 연결. [기본 디스크는 임시 저장](https://render.com/docs/disks) |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) | 싱글플레이와 정적 소개 | 방 API는 별도 서버가 필요. 현재 자동 배포에는 멀티플레이 서버가 포함되지 않음 |

## 로컬 준비

Node.js 24와 Windows PowerShell에서 저장소 루트를 기준으로 실행한다. 앞의 네 명령은 외부 환경을 변경하지 않는다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 dev/storm.html dev/out/storm.html
node dev/prepare-cloudflare.mjs
node --test dev/cloudflare-test.mjs
```

정적 파일은 `.cf-public/`의 `index.html`, `storm.html`, `_headers`다. 서버 진입점은 `server/cloudflare.mjs`다. 마이그레이션은 `server/drizzle/`의 0000, 0001 순서다. 개발 폴더나 저장소 전체를 정적 사이트 루트로 사용하지 않는다.

## 배포를 결정한 경우

새 테스트 서비스 기준 예시다. 기존 사이트의 내역과 방 데이터는 옮기지 않는다. 사용하려는 계정과 요금제를 먼저 확인한다. Wrangler 명령은 Node와 npm이 설치된 환경에서 실행한다.

1. `npx wrangler@4 login` 후 `npx wrangler@4 whoami`로 계정을 확인한다.
2. `npx wrangler@4 d1 create race-defense-test-rooms`를 실행한다. 새 DB ID를 기록하고 `wrangler.example.toml`을 `wrangler.toml`로 복사해 `database_id` 자리에 넣는다. 바인딩 이름은 `DB`다. 기존 DB에는 초기 SQL을 중복 적용하지 않는다.
3. `npx wrangler@4 d1 migrations apply race-defense-test-rooms --local` 후 `npx wrangler@4 dev`로 같은 브라우저의 두 탭에서 방 목록, 참가, 입력, 협동전을 확인한다.
4. 실제 공개를 선택하면 `npx wrangler@4 d1 migrations apply race-defense-test-rooms --remote` 후 `npx wrangler@4 deploy`로 배포한다. 반환된 도메인에서 메인과 `/storm.html?mages=1`을 열고 서로 다른 기기에서 방을 테스트한다. `wrangler.toml`과 로컬 인증 정보는 Git에서 제외한다.
5. 테스트를 마친 뒤 새 링크를 공유한다. 새 도메인으로 이동하면 브라우저의 저장 데이터와 개인 음악도 별개다. 진행 중인 방은 원래 주소에서 끝내도록 한다.

## 트래픽과 비용

`src/net/arena.js`는 정상 동기화 시 약 125ms 간격으로 조회한다. 사람 2명이 15분간 플레이하면 네트워크 지연이 작을 때 기본 조회만 약 14,400회다. 조작 전송·대기실·재시도 등은 별도로 발생한다. CPU 플레이어는 브라우저에서 시뮬레이션한다. 무료 플랜의 Worker 일일 요청 한도와 D1 행 읽기·쓰기 한도는 따로 계산하므로 많은 방을 운영하기 전 실측한다. 접속이 늘면 폴링 간격과 입력 일괄 전송을 점검하고 실시간 연결 방식을 검토한다.

- [정적 파일 라우팅](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) · [헤더](https://developers.cloudflare.com/workers/static-assets/headers/)
- [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/) · [마이그레이션](https://developers.cloudflare.com/d1/reference/migrations/)
- [Workers 제한](https://developers.cloudflare.com/workers/platform/limits/) · [D1 요금](https://developers.cloudflare.com/d1/platform/pricing/) · [GitHub 연동 빌드](https://developers.cloudflare.com/workers/ci-cd/builds/)
