---
name: prd2qa-setup
description: prd2qa-kit(고객사 QA 보드)을 Bun/Turborepo 기반 Next.js + NestJS + Prisma 프로젝트에 설치한다. 웹 기능·라우트, 서버 모듈, Prisma 모델, 스크립트, 내용 템플릿, Stop 훅을 복사하고 host.ts 연결점을 그 프로젝트에 맞추고, 첫 관리자를 만들고, 검사를 통과시킨다. "QA 보드 설치해", "prd2qa 붙여", "이 프로젝트에 검수 보드 만들어"라고 할 때 사용. Use when installing the prd2qa QA board kit into a project.
---

# QA 보드 설치 (prd2qa-setup)

키트 위치는 `$PRD2QA_KIT`(없으면 이 스킬 폴더의 두 단계 위). 순서와 세부는 키트의 `README.md` "설치" 절이 정본이다. 이 스킬은 순서만 잡는다.

1. **맞는 프로젝트인지 본다.** Next.js App Router 웹, NestJS API, Prisma(MySQL·MariaDB, 다른 DB면 마이그레이션을 새로 만든다), shadcn/ui, React Query, axios. 다르면 무엇이 다른지 사용자에게 알리고 멈춘다.
2. **복사한다.** README의 표대로 `web/` → 웹 앱, `server/` → API, `templates/docs/` → 저장소 `docs/`, `hooks/` → `.claude/hooks/`. 이미 같은 경로가 있으면 덮어쓰지 말고 묻는다.
3. **연결점을 맞춘다.**
   - 서버 `src/modules/prd2qa/host.ts`: 각 export를 그 프로젝트의 Prisma 서비스, `@Public()`, 현재 사용자, 역할, 파일 저장소, 메일 전송으로 바꾼다. 없는 것은 작은 구현을 host.ts에 쓴다.
   - 웹 `features/prd2qa/host.ts`: API 응답 타입, 프록시 서명(필요 없으면 null 반환).
   - `AppModule`에 `Prd2qaModule`을 넣는다. 스키마에 `prd2qa.prisma` 모델을 넣고 마이그레이션을 만든다.
   - 웹 `next.config`의 `outputFileTracingIncludes`에 `docs/prd2qa`와 `docs/srs`를 넣는다(배포에서 내용 파일을 읽게).
   - 루트 `package.json`에 `prd2qa:check`, `prd2qa:shoot` 스크립트를 넣는다.
4. **내용을 바꾼다.** `docs/prd2qa/project.yaml`의 `key`와 이름, `AGENTS.md`의 `<...>` 값, `guide.*.md`의 주소. 샘플 화면은 지우고 실제 화면을 `prd2qa-content` 스킬로 채운다. SRS가 없으면 srs-kit으로 먼저 만들거나 샘플 SRS 형식대로 규칙 표를 쓴다.
5. **환경 변수를 넣는다.** README "설정" 표. `.env.example`에는 키 이름만.
6. **첫 관리자.** `bun src/modules/prd2qa/seeds/seed-prd2qa-admin.ts --email <주소> --name <이름>` 또는 관리자 앱으로 로그인한 최고 관리자가 보드 로그인 화면의 '<서비스> 관리자로 시작하기'.
7. **확인.** `bun run prd2qa:check` 오류 0, 웹 type-check, API 기동 후 `/prd2qa/login`에서 코드 로그인, 글 하나 쓰고 상태 바꾸기.
8. **결과를 알린다.** 바꾼 파일, 남은 일(메일 전송 연결, 첫 관리자, 실제 화면), 확인하지 못한 것.
