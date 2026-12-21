#!/bin/bash
# UserPromptSubmit hook — 프롬프트 키워드 기반 스킬 자동 제안

input=$(cat)
prompt=$(echo "$input" | jq -r '.prompt // ""' | tr '[:upper:]' '[:lower:]')

suggestions=()

# /code-review
if echo "$prompt" | grep -qE "코드 리뷰|리뷰|pr|풀 리퀘|pull request|review|diff|변경사항 확인"; then
  suggestions+=("  → /code-review   PR/커밋 코드 리뷰")
fi

# /write-tests
if echo "$prompt" | grep -qE "테스트|test|jest|rtl|testing library|단위 테스트|검증"; then
  suggestions+=("  → /write-tests   Jest + RTL 테스트 코드 작성")
fi

# /commit
if echo "$prompt" | grep -qE "커밋|commit|staged|스테이징|변경 저장"; then
  suggestions+=("  → /commit        Conventional Commits 커밋 메시지 작성")
fi

# /figma-to-component
if echo "$prompt" | grep -qE "figma|피그마|디자인|컴포넌트 변환|ui 구현|화면 구현"; then
  suggestions+=("  → /figma-to-component   Figma → React 컴포넌트 변환")
fi

# /figma-verify
if echo "$prompt" | grep -qE "디자인 차이|디자인 검증|피그마랑|figma랑|피그마와|figma와|ui 검증|화면 검증|대조"; then
  suggestions+=("  → /figma-verify   Figma 대비 구현 화면 수치 검증")
fi

# /figma-responsive
if echo "$prompt" | grep -qE "반응형|모바일 ui|모바일 시안|모바일 대응|모바일 화면|responsive"; then
  suggestions+=("  → /figma-responsive   기존 화면에 모바일/태블릿 시안 반응형 추가 + 뷰포트별 검증")
fi

# /ui-motion
if echo "$prompt" | grep -qE "애니메이션|모션|트랜지션|전환 효과|부드럽게|animation|transition"; then
  suggestions+=("  → /ui-motion   인터랙션에 맞는 애니메이션 추천 + 추가")
fi

# /pr-writer
if echo "$prompt" | grep -qE "pr 작성|pr 내용|풀리퀘 설명|pr description|pr body"; then
  suggestions+=("  → /pr-writer     PR 본문 자동 작성")
fi

# /vercel-react-best-practices
if echo "$prompt" | grep -qE "성능|performance|최적화|번들|렌더링|data fetching|서버 컴포넌트|server component|next.js|nextjs"; then
  suggestions+=("  → /vercel-react-best-practices   React/Next.js 성능 최적화 패턴")
fi

# /vercel-composition-patterns
if echo "$prompt" | grep -qE "컴포넌트 설계|합성|composition|compound|render prop|리팩토링|props 정리|boolean prop"; then
  suggestions+=("  → /vercel-composition-patterns   컴포넌트 합성 패턴 (React 19)")
fi

# /feature-tour
if echo "$prompt" | grep -qE "투어|온보딩|코치마크|스포트라이트|기능 소개|기능 안내|신규 기능|joyride|coachmark|product tour|워크스루"; then
  suggestions+=("  → /feature-tour   기능 스포트라이트 투어(코치마크) 추가")
fi


# 매칭된 스킬이 있을 때만 출력
if [ ${#suggestions[@]} -gt 0 ]; then
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "💡 관련 스킬 제안"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  for s in "${suggestions[@]}"; do
    echo "$s"
  done
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
fi

exit 0
