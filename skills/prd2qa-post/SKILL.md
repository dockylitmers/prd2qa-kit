---
name: prd2qa-post
description: 고객사 QA 보드(prd2qa)의 글(버그·의견·질문, 코드 `<KEY>-<n>`)을 맡아 처리한다. 글을 읽고 상태를 '확인됨/검토 중'으로 옮기고, 이슈를 만들어 글에 연결하고, 작업을 시작할 때 '수정 중/구현 중'으로 옮기고, 고객사가 테스트하는 곳에 배포된 뒤에만 '재검증 대기'로 옮기며 고객사가 읽을 댓글을 남긴다. 화면이 바뀌었으면 보드 화면 사진도 새로 찍는다. "QA-12 처리해", "QA 보드 글 맡아", "보드 버그 고쳐", "재검증 대기로 옮겨", "보드에 댓글 달아"처럼 보드 글을 다룰 때 사용. Use when working a client QA board post end to end (take it, open an issue, status flow, re-shoot, retest comment).
---

# QA 보드 글 처리 (prd2qa-post)

보드 글 하나를 맡아서 닫힐 때까지 끌고 가는 순서다. 규칙의 정본은 프로젝트의 `docs/prd2qa/AGENTS.md`(규칙 1~3)다. 먼저 그 파일을 읽고, 이 스킬과 다르면 그 파일을 따른다.

## 준비

- API 주소: `PRD2QA_API`(예: `https://api.example.com/api/v1`). 보드 주소: `PRD2QA_BOARD`(예: `https://app.example.com/prd2qa`).
- 토큰: 이메일 코드로 받는다. 토큰은 내 컴퓨터에만 둔다. 커밋·붙여넣기·로그 출력 금지.

```bash
curl -s -X POST "$PRD2QA_API/prd2qa/auth/code" -H 'Content-Type: application/json' -d '{"email":"<내 보드 이메일>"}'
# 메일로 온 6자리 코드
curl -s -X POST "$PRD2QA_API/prd2qa/auth/verify" -H 'Content-Type: application/json' \
  -d '{"email":"<내 보드 이메일>","verificationCode":"<코드>"}' | jq -r .data.token > ~/.prd2qa-token
chmod 600 ~/.prd2qa-token
H="Authorization: Bearer $(cat ~/.prd2qa-token)"
```

자주 쓰는 호출:

| 할 일 | 호출 |
|---|---|
| 글 읽기(본문·댓글·이력·연결 이슈) | `GET /prd2qa/posts/<code>` |
| 열린 글 목록 | `GET /prd2qa/posts?state=open` (`&screenId=cart`, `&type=bug`) |
| 상태 바꾸기 | `PATCH /prd2qa/posts/<code>` `{"status":"fixing"}` |
| 이슈 연결 | `PATCH /prd2qa/posts/<code>` `{"addIssue":"<이슈 URL>"}` |
| 닫기 | `PATCH /prd2qa/posts/<code>` `{"status":"closed","resolution":"fixed"}` |
| 댓글 | `POST /prd2qa/posts/<code>/comments` `{"text":"..."}` |

닫는 이유(`resolution`)는 종류별로 정해져 있다. 버그 `fixed`·`cannot_reproduce`·`intended`·`merged`, 의견 `implemented`·`handled_by_data`·`declined`·`merged`, 질문 `answered`·`merged`·`not_needed`.

## 순서

1. **글을 읽는다.** `GET /prd2qa/posts/<code>`. 종류, 화면(`screenId`), 가리킨 화면 요소(`EL-<n>`)와 TC, 첨부, 댓글, 담당자, 연결 이슈를 본다. 담당자나 연결 이슈가 이미 있으면 그 사람과 먼저 맞춘다(한 글, 한 담당).
2. **판정한다.** 화면 파일(`docs/prd2qa/screens/<screenId>.yaml`)의 요구사항 ID로 SRS를 찾아 본다. 기준과 다르면 버그, 기준에 없으면 변경 요청(의견)이다. 종류가 틀렸으면 보드 관리자가 종류를 바꾼다.
3. **확인됨으로 옮긴다.** 버그는 `triaged`, 의견은 `reviewing`. 질문이면 답을 댓글로 달고 `answered`로 옮긴 뒤 6단계로 간다.
4. **이슈를 만들고 연결한다.** 이슈에는 글 주소(`$PRD2QA_BOARD/discussions?post=<code>`), 기대 동작, 인수 조건을 쓴다. `addIssue`로 글에 연결한다. 이 PR이 이슈를 끝내면 PR 본문에 `Closes #<이슈>`, 일부만이면 `Refs #<이슈>`.
5. **코드를 쓰기 전에 수정 중으로 옮긴다.** 버그 `fixing`, 의견 `implementing`. 작업 중인 글을 `new`에 두지 않는다.
6. **화면이 바뀌면 같은 PR에서 사진을 새로 찍는다.** `prd2qa-content` 스킬의 "사진 새로 찍기"를 따른다. 보이는 것이 안 바뀌었으면 `bun run prd2qa:shoot --none "<이유>"`.
7. **배포된 뒤에만 재검증 대기로 옮긴다.** 머지나 개발 완료로는 안 된다. 고객사가 테스트하는 서버·웹·앱에 실제로 올라간 뒤 `retest`로 옮긴다. 의견은 고객사가 볼 필요가 없으면 `closed` + `implemented`로 닫아도 된다.
8. **고객사가 읽을 댓글을 단다.** 무엇이 바뀌었고 어디서 확인하면 되는지 한두 문장. 일부가 나중에 나가면(앱 업데이트 등) 어느 부분이 언제 따라오는지 쓴다.
9. **고객사 판정을 기다린다.** 재검증 실패면 글이 `fixing`으로 돌아온다. 5단계부터 다시 한다.

## 고객사에 쓰는 말

- 보드의 댓글·상태는 고객사가 본다. 쉬운 한국어로 짧게 쓴다.
- 코드, 파일 이름, 내부 논의, 다른 고객사 이야기는 쓰지 않는다. 기술 내용은 연결한 이슈에 둔다.
- 예: "결제 버튼이 선택한 상품이 없을 때 눌리지 않도록 고쳤습니다. 테스트 웹 장바구니에서 확인해 주세요."

## 하지 않는 것

- 배포 전에 `retest`로 옮기지 않는다.
- 다른 사람이 맡은 글의 상태를 말없이 바꾸지 않는다.
- 토큰을 저장소·이슈·댓글·로그에 남기지 않는다.
- 요소 번호(`EL-<n>`)를 다시 매기지 않는다. 글이 그 번호로 연결돼 있다.
