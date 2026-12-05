---
name: verify-implementation
description: Verify completed implementation work via the implementation-evaluator subagent before reporting done. Use after finishing any task that has an active task file (.claude/tasks/current-task.md with a populated 수용 기준 section), or when asked to "검증해줘"/"평가해줘". Do NOT auto-invoke for trivial work without a task file (docs, config values, typo/single-line fixes, formatting) — those are covered by typecheck + lint + Jest + CI.
---

# Verify Implementation

Completion gate: the builder (main session) never declares PASS on its own work.
A clean-context, read-only evaluator grades the diff against the task file.

## Step 1: Confirm an active task file

An **active** task file is `.claude/tasks/current-task.md` that exists AND has a
`## 수용 기준` section with at least one written checklist item (`- [ ]` / `- [x]`).
Template placeholders (items containing `<...>` or only `...`), the bare template, and
finished tasks moved to `.claude/tasks/done/` do NOT count — they must not trigger evaluation.

- Auto-invoked path: the active task file already exists (it gated this skill).
- Manually invoked without one: copy `template.md` to `current-task.md`, quote the user's
  original request verbatim, derive criteria from that request only (not from the
  implementation), add `작성 시점: 사후 (수동 평가)` under the title, then proceed
  (`.claude/rules/verification.md` → Role Contract 1).

## Step 2: Fix the diff baseline and record pre-spawn hashes

Decide the baseline (commit where this work started — usually `HEAD` if uncommitted,
or the branch point against the PR base, e.g. `git merge-base HEAD <base>`). Then record:

```bash
git diff <baseline> | sha256sum
git status --porcelain | sha256sum
# untracked 파일 내용 + 작업 파일 (위 두 해시로는 내용 변경이 잡히지 않음)
git ls-files --others --exclude-standard -z | xargs -0 -r sha256sum | sha256sum
sha256sum .claude/tasks/current-task.md
```

Also list the untracked files (`git ls-files --others --exclude-standard`) — new files that
belong to the implementation are part of the evaluation scope.

## Step 3: Spawn the evaluator

Spawn `implementation-evaluator` via the Agent tool. Pass ONLY:

- the diff baseline (commit/branch)
- the task file path
- the list of untracked files from Step 2 (paths only — no description of their content)

Do NOT pass a requirements summary or any claim about what was implemented — the task
file is the sole source of requirements. On re-evaluation rounds, additionally pass the
previous findings labeled as "이전 라운드 미비점 — 고쳐졌는지 특히 확인".

## Step 4: Re-check hashes after the evaluator returns

Re-run all hash commands from Step 2. **Any mismatch = the evaluator touched the
tree = the verdict is VOID.** Report this to the user instead of using the verdict.
(Jest/tsc do not write tracked files; a `coverage/` or `.next/` change would only appear
if gitignore is missing it — investigate before voiding.)

## Step 5: Handle the verdict

- `PASS` → go to Step 6.
- `NEEDS_WORK` → apply the findings, then re-run from Step 2 with a **freshly spawned
  evaluator that re-grades all criteria** (fixes can regress other criteria; previous
  findings are an appendix, not the scope). Maximum 2 retries — after the 3rd
  NEEDS_WORK, record Step 7 (`final_verdict: "NEEDS_WORK"`), then stop and escalate to the
  user with the full findings history.

## Step 6: Report completion

Quote the evaluator's verdict and per-criterion evidence in the completion report.
Never paraphrase a NEEDS_WORK into "mostly done". Then move the task file to
`.claude/tasks/done/` (`.claude/rules/verification.md` → Role Contract 3).

## Step 7: Append the metrics log

```bash
mkdir -p .claude/metrics
echo '{"date":"YYYY-MM-DD","task":"<task slug>","tier":"evaluated","first_verdict":"PASS|NEEDS_WORK","final_verdict":"PASS|NEEDS_WORK","failed_criteria":[...],"retry_count":N}' >> .claude/metrics/eval-log.jsonl
```

Use the same `task` slug as the `done/` file name. When human PR review later finds an issue
the evaluator missed, append a review record with that slug so escape rate can be computed:

```bash
echo '{"date":"YYYY-MM-DD","task":"<task slug>","tier":"review","pr":<PR 번호>,"escaped":["<놓친 지적 한 줄>"]}' >> .claude/metrics/eval-log.jsonl
```

This log decides later, with data instead of anecdotes: first-PASS rate (criteria too
loose/strict) and escape rate (issues the evaluator missed but human PR review caught).
