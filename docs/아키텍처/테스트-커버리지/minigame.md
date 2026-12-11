# Test Coverage — Minigame Domain

Records unit/integration test coverage for files under `src/components/minigame/`.

---

## 왁뿌볼 랭킹 배지·모달 (`src/components/minigame/wax/WaxRankingHud.tsx`)

**Measured**: 2026-11-29
**Test file**: `src/components/minigame/wax/__tests__/WaxRankingHud.integration.test.tsx`
**Total tests**: 10

### Coverage by file

| File | Statements | Branches | Functions | Lines |
|------|-----------|---------|---------|-------|
| `WaxRankingHud.tsx` | 100% | 93.33% | 100% | 100% |
| **Overall average** | 100% | 93.33% | 100% | 100% |

### Test composition

#### `WaxRankingHud.integration.test.tsx` (10 tests)

RTL + MSW로 배지 → 오늘 랭킹 모달 흐름과 `GET /minigame/wax/rankings` 응답별 화면을 검증한다.

| Case | What is verified |
|------|-----------------|
| 초기 렌더 | 배지 버튼(`aria-haspopup="dialog"`)만 있고 모달은 닫혀 있다 |
| 지연 요청 | 모달을 열기 전에는 랭킹 API를 호출하지 않는다 |
| 상위 3명 | 응답이 4명이어도 3명만 순서대로 이름·개수를 보여준다 |
| 요청 파라미터 | `period=DAILY`와 `X-Wax-Token` 헤더로 요청한다 |
| 내 기록 | `brokenNow`를 "내가 몰래 깬 왁뿌볼"에 보여준다 |
| 로딩 | 응답 전 "불러오는 중…"을 보여준다 |
| 빈 기록 | 첫 기록 안내를 보여주고 목록은 없다 |
| 실패 | 500 응답에 오류 문구를 보여준다 |
| 닫기 | 닫기 버튼으로 모달이 닫힌다 |
| ESC | ESC로 모달이 닫힌다 |

### Uncovered branches

| Line | Content | Reason |
|------|---------|--------|
| 94 | `brokenNow > 0 ? AFTER_BREAK_MS : 0` | 깬 직후 재요청 지연은 타이머 의존이라 통합 테스트에서 다루지 않음 |
| 127 | `document.pointerLockElement` 해제 | jsdom에 Pointer Lock 상태가 없음 |
