# Comments

Comments are written in Korean. A comment explains **why** or a constraint the code
cannot show; it never restates what the code does.

## 문장 형태 — 명사형 종결

End every comment with a noun form (명사형/개조식), not a sentence ending (`~다`, `~요`).

```ts
// Good
// 서버가 start/end를 함께 받아야 하므로 둘 다 전달
// 출석 시작 10분 전부터 OPEN 상태로 판정
/** 어드민 일정 상세 응답을 화면용 모델로 변환 */

// Bad
// 서버가 start/end를 함께 받아야 하므로 둘 다 전달한다.
// 여기서 상태를 판정합니다
```

- No trailing period.
- Identifiers, API paths and error codes stay as code: `` `sessionStatus` ``, `20310`.

## TODO — 남은 작업 표시

Format: `// TODO: [태그] <내용> (<WTH-번호>)` — tag and issue number are required when
they exist. The content also ends in a noun form and states the condition for resolving it.

| Tag | When | Example |
|-----|------|---------|
| `[API]` | Server API change/confirmation needed: missing endpoint, unconfirmed response field, error code meaning, client-side workaround for server behavior | `// TODO: [API] 휴지통 조회 API 정상화 후 목록 복원 (WTH-123)` |
| `[디자인]` | Figma/spec unconfirmed or awaiting designer decision | `// TODO: [디자인] 빈 상태 문구 확정 필요` |
| `[기획]` | Product policy unconfirmed | `// TODO: [기획] 취소된 정기모임 표시 여부 확인` |
| `[리팩터]` | Known debt to clean up later (shared component extraction, etc.) | `// TODO: [리팩터] 공용 Spinner 컴포넌트로 교체` |

- Leave a `[API]` TODO **whenever** code depends on an unconfirmed server contract or
  works around server behavior on the client (date-based guesses, merged requests, etc.).
  Remove it in the same change that applies the real API.
- Existing `TODO: [백엔드]` is equivalent to `[API]`; convert it when touching that line.
  Do not mass-rewrite untouched files.
- No `FIXME`/`XXX`/`HACK` — a bug gets a Linear issue; a deliberate workaround gets a
  normal comment explaining why plus a TODO if it should be removed later.
- Do not leave a TODO for work you are doing in the current task; finish it or record it
  in the task file.
- `[API]` / `[디자인]` / `[기획]` TODOs pair with an entry in the task file's
  `## 외부 확인 사항` (`.claude/rules/verification.md`) when a task file is active.

## 주석 처리된 코드

Commented-out code is allowed for temporarily hidden features (e.g. waiting on an API or
a feature launch). Put a TODO directly above the block stating the restore condition:

```tsx
{/* TODO: [API] 휴지통 조회 API 정상화 후 복원 (WTH-123) */}
{/* <TrashBoardModal ... /> */}
```

- A commented-out block without a TODO explaining when to restore it is not allowed.
- Remove leftover debug code (`console.log`, scratch experiments) instead of commenting it out.

## JSDoc

- Use `/** ... */` only for exported utilities, hooks, mappers and API functions whose
  behavior is non-obvious (units, ranges, side effects, error codes thrown).
- Do not repeat TypeScript types in JSDoc (`@param {string}` etc.).
- Components: document only props whose meaning is not obvious from the name.

## 금지

- Comments that restate the code (`// 상태 업데이트`, `// 버튼 클릭 핸들러`)
- Change history / author / date comments — that belongs in git and Linear
- ASCII section dividers (`// ─────`) — split the file or use clear function names
