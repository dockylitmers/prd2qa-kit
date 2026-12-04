# prd2qa-kit

고객사 검수(QA)를 **화면 단위 보드**에서 진행하기 위한 키트다. 고객사는 보드에서 화면 사진, 화면 요소(EL), 요구사항, 테스트 항목(TC)을 보고, 화면마다 버그·의견·질문 글을 올리고 TC를 통과·실패로 표시한다. 개발팀과 코딩 에이전트는 같은 보드에서 글을 맡아 이슈로 옮기고, 배포 뒤 재검증을 요청한다.

키트는 네 부분이다.

1. **보드 코드**: Next.js 웹 기능과 라우트(`web/`), NestJS API 모듈과 Prisma 모델(`server/`), 내용 검사·화면 촬영 스크립트
2. **내용 템플릿**: 보드에 올라가는 yaml·안내 문서와 SRS 형식 샘플(`templates/docs/`). 데이터는 모두 가상의 "샘플 쇼핑몰"이다
3. **에이전트 스킬**: 보드를 쓰는 Claude Code 스킬 3개(`skills/`)
4. **Stop 훅**: 화면 코드를 바꾸고 보드 사진을 갱신하지 않으면 에이전트 턴을 막는 훅(`hooks/`)

> 한 프로젝트에서 실제 검수에 쓰던 보드를 떼어 낸 것이다. 아직 다른 프로젝트에 설치해 본 적은 없다. 아래 "한계"를 먼저 읽는다.

## 무엇을 하나

| 대상 | 보드에서 하는 일 |
|---|---|
| 고객사 검수자 | 이메일 코드로 로그인, 화면별 사진·요소·요구사항·TC 보기, 버그·의견·질문 올리기(기기, 재현·기대·실제, 첨부, 요소·TC 지정), TC 통과·실패, 재검증 통과·실패, @멘션과 알림 |
| PM(보드 관리자) | 사람 초대(관리자·개발자·검수자), 글 종류·담당자 정리, 화면 상태(기획 → 개발중 → 구현 완료 → 검수중 → 검수완료), 핵심 사용자 스토리 편집 |
| 개발자·에이전트 | 글을 이슈로 옮기고 상태 관리, 화면이 바뀌면 사진·요소 갱신, 내용 검사 |

보드의 **내용**(화면, 사진, 요소, 요구사항 ID, TC, 안내)은 저장소의 `docs/prd2qa/`에 파일로 있고 웹 배포와 함께 나간다. **활동**(글, 댓글, 상태, 이슈 연결, TC 확인)은 API의 DB에 있다. 요구사항 문장은 보드에 복사하지 않고 SRS(`docs/srs/`, srs-kit 형식)에서 ID로 읽는다.

## 자주 쓰는 방식

- **검수 시작**: SRS 기능 페이지에서 화면별 요구사항·예시를 고르고, 화면을 찍어 `screens/*.yaml`을 만든 뒤 고객사 검수자를 초대한다. 고객사는 '안내' 탭과 화면별 TC부터 본다.
- **글 하나 처리(에이전트)**: "QA-12 처리해" → `prd2qa-post` 스킬이 글을 읽고 확인됨으로 옮기고, 이슈를 만들어 연결하고, 수정 중으로 옮긴 뒤 코드를 고친다. 배포 뒤에만 재검증 대기로 옮기고 고객사가 읽을 댓글을 단다.
- **화면이 바뀐 PR**: Stop 훅이 막으면 `prd2qa-content` 스킬로 `bun run prd2qa:shoot <화면> --state <상태>` → 오버레이로 요소 박스 확인 → `bun run prd2qa:check`.
- **판정 기준**: 확인된 SRS와 다르면 버그, SRS에 없으면 변경 요청(의견). 보드의 요구사항 탭이 그 근거를 바로 보여 준다.
- **검수완료 판정**: 화면의 TC를 고객사가 모두 통과시키고 열린 버그가 없을 때만 그 화면을 검수완료로 둘 수 있다.

## 들어 있는 것

| 경로 | 내용 |
|---|---|
| `web/features/prd2qa/` | 보드 UI(스토리보드, 화면 상세, PRD, 논의, 알림, 사람, 안내), API 클라이언트, 내용 로더·검사 |
| `web/features/prd2qa/scripts/` | `prd2qa-check.ts`(내용 검사), `prd2qa-shoot.ts`(Playwright로 화면 촬영, WebP 100KB 이하, 요소 오버레이) |
| `web/features/prd2qa/host.ts` | 웹이 호스트 앱에서 가져오는 것(API 응답 타입, 프록시 서명, 관리자 앱이 없는 호스트) |
| `web/app/prd2qa/` | `/prd2qa` 라우트(로그인, 보드 화면, 같은 출처 API 전달, 로그인 뒤에만 주는 사진) |
| `server/modules/prd2qa/` | `/api/v1/prd2qa/*` NestJS 모듈(이메일 코드 로그인, 사람, 화면 상태, TC, 글, 첨부, 스토리, 알림, 첫 관리자) |
| `server/modules/prd2qa/host.ts` | 서버가 호스트 앱에서 가져오는 것(Prisma, `@Public()`, 현재 사용자, 역할, 파일 저장소, 메일) |
| `server/prisma/prd2qa.prisma` | Prisma 모델 14개(`prd2qa_*` 테이블). 호스트 테이블과 관계 없음 |
| `server/prisma/migrations/` | MySQL·MariaDB 마이그레이션 4개(참고용, 순서대로) |
| `templates/docs/prd2qa/` | 내용 템플릿: `project.yaml`, `prd.yaml`, `storyboard.yaml`, `screens/` 4개, 와이어프레임 사진, 안내(ko·en), 작업 규칙 `AGENTS.md` |
| `templates/docs/srs/` | 샘플 화면이 가리키는 SRS 페이지 4개(규칙 표·예시 표 형식) |
| `skills/` | 에이전트 스킬 3개(아래) |
| `hooks/prd2qa_shots_guard.py` | Claude Code Stop 훅 |

## 에이전트 스킬

| 스킬 | 언제 | 하는 일 |
|---|---|---|
| `prd2qa-post` | "QA-12 처리해", "보드 버그 고쳐" | 글 읽기 → 확인됨 → 이슈 만들고 연결 → 수정 중 → (화면 바뀌면 재촬영) → 배포 뒤 재검증 대기 → 고객사용 댓글. API 호출 예시 포함 |
| `prd2qa-content` | "보드에 화면 추가해", "사진 다시 찍어", Stop 훅이 막을 때 | 내용 파일 구조, 화면 추가, 요소·요구사항·TC 붙이기, `shoot`·`check` |
| `prd2qa-setup` | "이 프로젝트에 QA 보드 설치해" | 아래 설치 순서를 에이전트가 따라 하게 함 |

스킬 설치(사용자 전역):

```bash
for s in prd2qa-post prd2qa-content prd2qa-setup; do
  ln -s ~/prd2qa-kit/skills/$s ~/.claude/skills/$s
done
```

프로젝트에만 두려면 `.claude/skills/`에 복사한다. 작업 규칙의 정본은 각 프로젝트의 `docs/prd2qa/AGENTS.md`이고, 스킬은 그 파일을 먼저 읽게 되어 있다.

## 설치

전제: Bun 워크스페이스(Turborepo) 모노레포, Next.js App Router 웹(shadcn/ui, React Query, axios), NestJS API(JWT, `@nestjs/throttler`, Swagger), Prisma(MySQL·MariaDB), 파일 저장소(S3 등), 메일 전송. 경로 예시는 `apps/web`, `apps/server` 기준이다.

**Claude Code로**: 키트를 받은 뒤 설치할 프로젝트에서 "prd2qa-kit을 이 프로젝트에 설치해"라고 하면 `prd2qa-setup` 스킬이 아래 순서를 따른다.

**직접**:

```bash
git clone <이 저장소> ~/prd2qa-kit
K=~/prd2qa-kit
cp -R $K/web/features/prd2qa apps/web/features/prd2qa
cp -R $K/web/app/prd2qa      apps/web/app/prd2qa
cp -R $K/server/modules/prd2qa apps/server/src/modules/prd2qa
cp -R $K/templates/docs/prd2qa docs/prd2qa
cp -R $K/templates/docs/srs    docs/srs        # SRS가 이미 있으면 건너뛴다
mkdir -p .claude/hooks && cp $K/hooks/prd2qa_shots_guard.py .claude/hooks/
```

1. **서버 연결점** `apps/server/src/modules/prd2qa/host.ts`: 각 export를 프로젝트의 코드로 바꾼다. 주석에 무엇이 필요한지 적혀 있다. 메일은 `createPrd2qaMailTransport()` 본문을 그 프로젝트의 전송(SES, SMTP 등)으로 바꾼다.
2. **모듈 등록**: `AppModule`의 `imports`에 `Prd2qaModule`. 앱에 전역 JWT 가드가 있으면 보드 라우트는 `@Public()`으로 그 가드를 건너뛰고 자체 토큰 가드(`Prd2qaAuthGuard`)를 쓴다. `ThrottlerModule`이 설정돼 있어야 한다.
3. **DB**: `prd2qa.prisma`의 모델을 스키마에 넣고(`prismaSchemaFolder`면 파일째) `bunx prisma migrate dev --name add_prd2qa_board`. MySQL·MariaDB면 `server/prisma/migrations/`의 SQL과 같아야 한다.
4. **웹 연결점** `apps/web/features/prd2qa/host.ts`: `ApiResponse` 타입과 `signClientIpHeaders`(필요 없으면 `null`을 돌려주는 함수). 컴포넌트는 shadcn/ui의 `alert-dialog`, `dropdown-menu`, `popover`와 `@/lib/utils`의 `cn`을 쓴다.
5. **웹 배포 설정** `next.config.ts`: 요청 때 내용 파일을 읽으므로 함께 묶는다.

   ```ts
   outputFileTracingIncludes: {
     "/prd2qa/**": ["../../docs/prd2qa/**/*", "../../docs/srs/**/*.mdx"],
   },
   ```

6. **스크립트** 루트 `package.json`:

   ```json
   "prd2qa:check": "bun ./apps/web/features/prd2qa/scripts/prd2qa-check.ts",
   "prd2qa:shoot": "bun ./apps/web/features/prd2qa/scripts/prd2qa-shoot.ts"
   ```

7. **Stop 훅** `.claude/settings.json`의 `hooks.Stop`에 `python3 -I $CLAUDE_PROJECT_DIR/.claude/hooks/prd2qa_shots_guard.py`. 화면 폴더가 `apps/web/app/`, `apps/web/features/`가 아니면 `PRD2QA_SCREEN_DIRS`로 지정한다.
8. **내용 바꾸기**: `project.yaml`의 `key`·이름, `AGENTS.md`의 `<BOARD_URL>`·`<TEST_WEB_URL>`·`<KEY>`, `guide.*.md`의 주소. 샘플 화면·사진·SRS를 지우고 실제 것으로 채운다. 안내 문서에 비밀번호를 쓰지 않는다.
9. **첫 관리자**: `bun apps/server/src/modules/prd2qa/seeds/seed-prd2qa-admin.ts --email <주소> --name <이름>`. 또는 관리자 앱에 로그인한 최고 관리자가 `/prd2qa/login`의 '<서비스> 관리자로 시작하기'.
10. **확인**: `bun run prd2qa:check` 오류 0 → `bun run type-check` → API를 띄우고 `/prd2qa/login`에서 코드 로그인 → 글 하나 쓰고 상태 바꾸기.

API 주소를 설정하지 않은 로컬 개발에서는 웹이 샘플 응답(`lib/mock-api.ts`)으로 동작한다. 아무 이메일, 코드 `000000`으로 로그인된다.

## 설정

| 위치 | 키 | 뜻 |
|---|---|---|
| 웹 | `API_PROXY_TARGET` / `NEXT_PUBLIC_API_URL` | 보드가 부르는 API 주소(앞의 것 우선) |
| 웹 | `NEXT_PUBLIC_PRD2QA_PUBLIC_ORIGIN` | 보드가 공개되는 주소(안내 문서 속 보드 링크를 같은 탭으로 연다) |
| 웹 | `NEXT_PUBLIC_PRD2QA_HOST_ADMIN_LOGIN_PATH` | 호스트 관리자 로그인 경로(기본 `/admin/login`) |
| 웹 | `PRD2QA_HOST_ADMIN_COOKIE` | 호스트 관리자 세션 쿠키 이름(기본 `access_token`) |
| 웹 | `PRD2QA_NO_ADMIN_APP_HOSTS` | 관리자 앱이 없는 호스트(쉼표 구분). 거기서는 '<서비스> 관리자로 시작하기' 버튼을 숨긴다 |
| 웹 | `PRD2QA_CONTENT_DIR` / `PRD2QA_SRS_DIR` | 내용·SRS 폴더(기본 `docs/prd2qa`, `docs/srs`) |
| 스크립트 | `PRD2QA_SHOOT_BASE` | 촬영할 웹 주소(기본 `http://localhost:3400`) |
| 서버 | `PRD2QA_PROJECT_KEY` | 글 코드 접두어. `project.yaml`의 `key`와 같아야 한다(기본 `QA`) |
| 서버 | `JWT_SECRET` | 보드 토큰 서명과 로그인 코드 암호화 키의 바탕 |
| 서버 | `PRD2QA_API_URL` | 첨부 업로드가 향하는 API의 공개 https 주소(없으면 `APP_URL`) |
| 서버 | `PRD2QA_SERVICE_NAME_KO` / `_EN` | 메일 제목·본문의 서비스 이름 |
| 훅 | `PRD2QA_SCREEN_DIRS`, `SKIP_PRD2QA_SHOTS_GUARD=1` | 화면 폴더, 훅 끄기 |

## 내용 파일 요약

```yaml
# docs/prd2qa/screens/cart.yaml
id: cart
area: customer
path: /cart
name: {ko: "장바구니", en: "Cart"}
initialStatus: dev            # plan | dev | built | review | done
shots:
  - {state: empty, name: {ko: "빈 장바구니", en: "Empty"}, file: /prd2qa/shots/cart/empty.webp, capturedAt: "2026-01-01 10:00", viewport: [390, 844]}
elements:                     # 번호는 바꾸지 않는다(글이 EL-<n>으로 연결)
  - {no: 3, label: {ko: "결제하기", en: "Check out"}, kind: act, box: [4.1, 88.0, 91.8, 6.5]}
requirements:
  - topic: {ko: "수량", en: "Quantity"}
    items:
      - {ref: FR-1.3-001}     # 문장은 docs/srs에서 읽는다
      - {oos: {ko: "장바구니에서 쿠폰 적용", en: "Applying coupons in the cart"}}
tcs:
  - {id: TC-1.3-E1, ref: FR-1.3-001, srs: {page: 03-functional-specs/cart, example: E1}}
```

자세한 규칙은 `skills/prd2qa-content/SKILL.md`와 `templates/docs/prd2qa/AGENTS.md`.

## 한계

- **한 프로젝트에서 떼어 냈고, 다른 프로젝트에 설치해 본 적이 없다.** 키트의 웹·서버 코드는 원래 프로젝트의 타입 위에서 type-check를 통과했고(웹 88개, 서버 모듈 38개 파일), 내용 검사는 샘플 내용으로 오류 0을 냈다. 새 프로젝트에서 띄워 본 것은 아니다.
- 서버는 호스트 앱의 인증·파일 저장소·메일·RBAC에 기대므로 `host.ts`를 그 프로젝트에 맞게 고쳐야 한다. 그대로는 컴파일되지 않는다.
- 마이그레이션은 MySQL·MariaDB용이다. PostgreSQL이면 `prisma migrate dev`로 새로 만든다.
- 원래 프로젝트의 테스트(Vitest·Jest)와 Storybook 스토리는 넣지 않았다. 프로젝트 데이터를 담고 있어서다.
- YAML 읽기에 `fumadocs-core`의 frontmatter 파서를 쓴다. 없는 프로젝트는 `lib/yaml.ts`를 `js-yaml`로 바꾸면 된다.
- 촬영 스크립트는 `/admin`, `/partners-admin` 경로를 데스크톱(1440×900)으로, 나머지를 모바일(390×844)로 찍는다. 다르면 `prd2qa-shoot.ts`의 `defaultViewport`를 고친다.
- UI 문구는 한국어·영어 두 가지다.
