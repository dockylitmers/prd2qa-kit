# QA board (prd2qa) working rules

Read this before you work from a QA board post (code `<KEY>-<n>`, the `key` in `project.yaml`) or change the board's content in this folder. It applies to people and to coding agents alike.

Replace the `<...>` values when you install the board: `<BOARD_URL>` (where the client opens the board), `<TEST_WEB_URL>` (the web the client tests), `<KEY>` (the post code prefix).

## The board

- The client's QA happens on the board at `<BOARD_URL>/prd2qa` (sign-in required). A post is a bug, an opinion or a question. It belongs to a screen and may point at screen elements (`EL-<n>`) and test cases.
- **Content** (screens, shots, elements, requirements, test cases, the guide) lives in this folder and reaches the board with the web release.
- **Activity** (posts, comments, statuses, issue links, test case checks) lives in the server database. Module: `src/modules/prd2qa` in the API, routes `/api/v1/prd2qa/*`.
- A post's address is `<BOARD_URL>/prd2qa/discussions?post=<KEY>-<n>`.
- API sign-in sends a one-time code by email (`POST /prd2qa/auth/code`, then `POST /prd2qa/auth/verify`) and returns a bearer token valid for 14 days. Keep the token on your machine. Never commit it, paste it or log it.

Statuses, as the board shows them:

| Type | Flow |
|---|---|
| Bug | 접수 `new` → 확인됨 `triaged` → 수정 중 `fixing` → 재검증 대기 `retest` → 닫힘 `closed` |
| Opinion | 접수 `new` → 검토 중 `reviewing` → 검토 완료/구현 대기 `reviewed` → 구현 중 `implementing` → 재검증 대기 `retest` → 닫힘 `closed` |
| Question | 접수 `new` → 답변 완료 `answered` → 닫힘 `closed` |

A post of any type can also be put on hold: 보류 `pending`. A post on hold stays open, so a bug on hold still keeps its screen from 검수완료.

Anyone on the board (admin, developer or client) can move a post to any status of its type and choose why it is closed. Only a board admin changes a post's type or assignee, or takes an issue off it. A comment can be deleted for good by its author or a board admin. The source of truth is `post-rules.ts` in the server module.

A screen's status (기획 → 개발중 → 구현 완료 → 검수중 → 검수완료) is set by a board admin or developer; clients see it but cannot change it. 검수완료 still needs every listed TC passed by the client and no open bug on the screen.

## Rule 1: when you take a post

1. **Mark it confirmed.** Move a bug to 확인됨 or an opinion to 검토 중.
2. **Open an issue and link it to the post.**
   - Write the issue with the post's address, the expected behavior and acceptance criteria.
   - Link it on the post with the board's issue field, or with `PATCH /prd2qa/posts/<KEY>-<n>` and `{"addIssue": "<issue url>"}`.
   - In the PR that completes it, write `Closes #<issue>`. Use `Refs #<issue>` for partial work.
3. **Mark the work as started the moment you start.** Move a bug to 수정 중 or an opinion to 구현 중 before you write code. Never leave a post at 접수 while it is being worked on.

## Rule 2: update the board once it is deployed

Update the post when the fix is live where the client tests. Finishing development or merging is not enough.

| Change | Live when |
|---|---|
| Server | The merge has been deployed to the test server. |
| Web | The release is live on the test web (`<TEST_WEB_URL>`). |
| App | The OTA update or the new build has reached the testers. |

Then:
- Move a bug to 재검증 대기. The client passes or fails the retest.
- Move an opinion to 재검증 대기 when the client should check the change, or close it as 구현 완료 (`implemented`).
- Add a comment that says what changed and where to check it. If part of the fix ships later, say which part and that it follows.

## Rule 3: refresh the screen when a deploy changes it

When a change makes a screen look different, update that screen's file in `screens/` in the same PR. This holds for every screen on the board, whether or not it came from a board post. The Stop hook (`prd2qa_shots_guard.py`) blocks a coding agent's turn until it is done.

1. Run the web app locally.
2. Find the screen: `bun run prd2qa:shoot --list` prints each screen's ID, path and shot states.
3. Shoot each state that changed:
   - `bun run prd2qa:shoot <screen> --state <state>`.
   - A state reached by a tap: add `--click "<selector>"`, which can repeat.
   - A path with a `[param]`: add `--url <path>`.
   - A screen behind a sign-in: add `--storage <Playwright storage state>`.
   - A new state: add `--new "<ko>|<en>"`.
   - The command saves the WebP, sets `capturedAt`, and prints where it wrote an overlay of the elements on the new shot.
4. Open the overlay. Fix `box`/`pt` in the screen file wherever a box no longer sits on what it names.
5. `bun run prd2qa:check` must report 0 errors.

When a change touches screen code but nothing on any board screen looks different, record that with `bun run prd2qa:shoot --none "<why>"`.

- **Shots**: `shots/<screen id>/<state>.webp`. Mobile 390 × 844 at 2×, desktop 1440 × 900 at 1×, each at most 100 KB.
- **Elements**: `box` is `[left, top, width, height]` and `pt` is `[x, y]`, in percent of the shot.
  - **Keep existing element numbers.** Posts link to `EL-<n>`; renumbering breaks those links.
  - Remove an element that is gone, and leave its number unused. Give a new element the next free number.

## Writing to the client

- Comments and statuses on the board are seen by the client. Write comments in plain Korean, briefly. Leave out code, file names and internal discussion; the linked issue carries the technical detail.
- One post, one owner: if someone else is already on the post (assignee or a linked issue), coordinate with them before you change its status.
