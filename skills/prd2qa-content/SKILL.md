---
name: prd2qa-content
description: 고객사 QA 보드(prd2qa)의 내용 파일(docs/prd2qa의 project·prd·storyboard yaml, screens/*.yaml, shots/*.webp, guide)을 새로 쓰거나 고친다. 화면 추가, 화면 사진 새로 찍기(bun run prd2qa:shoot), 화면 요소(EL) 박스 맞추기, 요구사항·TC 연결, PRD·스토리보드 갱신, 검사(bun run prd2qa:check)를 다룬다. "보드에 화면 추가해", "보드 사진 다시 찍어", "prd2qa:shoot", "요소 박스 맞춰", "TC 붙여", "보드 내용 검사", Stop 훅이 보드 사진 갱신을 요구할 때 사용. Use when authoring or refreshing QA board content (screens, shots, elements, requirements, TCs, shoot/check).
---

# QA 보드 내용 쓰기 (prd2qa-content)

보드의 내용(화면, 사진, 요소, 요구사항, TC, 안내)은 저장소의 `docs/prd2qa/`에 있고 웹 배포와 함께 보드에 나간다. 글·댓글·상태 같은 활동은 서버 DB에 있다(그쪽은 `prd2qa-post`). 규칙의 정본은 `docs/prd2qa/AGENTS.md` 규칙 3이다.

## 파일

| 파일 | 내용 |
|---|---|
| `project.yaml` | 글 코드 접두어 `key`, 서비스 이름, 영역(`customer`, `admin` 등) |
| `prd.yaml` | PRD 탭: 개요, 사용자 스토리, 기능(FUN-xx)과 그 화면. 범위 밖 기능은 `oos: true` |
| `storyboard.yaml` | 영역별 화면 묶음(groups)과 핵심 흐름(stories). 화면은 한 영역에 한 번만 |
| `screens/<id>.yaml` | 화면 하나: 경로, 사진(shots), 요소(elements), 요구사항(requirements), TC(tcs) |
| `shots/<id>/<state>.webp` | 화면 사진. 모바일 390×844(2배), 데스크톱 1440×900(1배), 장당 100KB 이하 |
| `guide.ko.md` / `guide.en.md` | 보드의 '안내' 탭. 비밀번호·토큰은 쓰지 않는다 |

요구사항 문장은 여기에 쓰지 않는다. `ref: FR-1.3-001`처럼 ID만 쓰고 문장은 SRS(`docs/srs/**/*.mdx`의 규칙 표)에서 읽는다. TC는 SRS 예시 행(`srs: {page, example}`)을 가리키거나, SRS에 예시가 없으면 `added: {given, when, then}`로 쓴다. 개발팀이 이미 확인했으면 `dev: {by, at, src}`, 아직 만드는 중이면 `wip: {src}`.

## 화면 추가

1. `screens/<id>.yaml`을 만든다. id는 소문자와 하이픈(`order-detail`). `path`는 앱의 실제 경로.
2. `storyboard.yaml`의 알맞은 묶음에 id를 넣는다. 핵심 흐름에 들면 stories의 steps에도 넣는다. 기능에 속하면 `prd.yaml` 기능의 `screens`에도 넣는다.
3. 사진을 찍는다(아래). 아직 찍을 수 없으면 `missingReason: {ko, en}`을 쓴다.
4. 요소를 붙인다. `no`는 화면 안에서 1부터. `kind`는 `act`(누르면 이 화면에서 무언가 함), `nav`(`to:`의 화면으로 감), `tab`(`tabs:`의 사진 상태를 바꿈). 위치는 `box: [left, top, width, height]` 또는 `pt: [x, y]`, 사진 대비 %.
5. 요구사항을 주제(topic)로 묶어 붙이고, 이 화면에서 하지 않는 것은 `oos: {ko, en}`으로 적는다.
6. TC를 붙인다.
7. `bun run prd2qa:check` → 오류 0.

## 사진 새로 찍기

화면 코드가 바뀌어 보이는 것이 달라지면 같은 PR에서 한다. Stop 훅이 막으면 이것을 하라는 뜻이다.

1. 웹 앱을 띄운다(기본 주소 `http://localhost:3400`, 다르면 `PRD2QA_SHOOT_BASE` 또는 `--base`).
2. `bun run prd2qa:shoot --list`로 화면 id, 경로, 사진 상태를 본다.
3. 바뀐 상태마다 찍는다: `bun run prd2qa:shoot <screen> --state <state>`
   - 눌러야 나오는 상태: `--click "<selector>"`(여러 번 가능)
   - 경로에 `[param]`이 있으면: `--url <실제 경로>`
   - 로그인 뒤 화면: `--storage <Playwright storage state 파일>`
   - 새 상태: `--new "<한국어>|<English>"`
4. 명령이 알려 준 오버레이 이미지를 연다. 상자가 가리키는 것에서 벗어났으면 화면 파일의 `box`/`pt`를 고친다.
5. `bun run prd2qa:check` → 오류 0.
6. 화면 코드는 바꿨지만 보드 화면에 보이는 것이 같으면: `bun run prd2qa:shoot --none "<이유>"`.

## 지킬 것

- **요소 번호를 유지한다.** 글이 `EL-<n>`으로 연결돼 있다. 없어진 요소는 지우고 번호를 비워 둔다. 새 요소는 다음 빈 번호.
- 상태 이름이 바뀌면(탭 이름 변경 등) 사진 파일 이름과 탭 요소의 `tabs`를 같이 고친다.
- 모든 글자는 한국어·영어 둘 다(`{ko, en}`).
- 사진에 실제 개인정보가 보이면 테스트 데이터로 다시 찍는다.
- 검사(`prd2qa:check`)가 오류를 내면 커밋하지 않는다. 경고는 읽고 판단한다.
