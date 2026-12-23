import { useState } from 'react';

/**
 * 일정 모아보기에서 접은 반복 세션 그룹. 기본값이 펼침이라 접은 그룹만 기억.
 * 월 이동·탭 전환으로 목록이 사라졌다 나타나도 유지되도록 목록보다 위에서 사용
 */
function useCollapsedSessionGroups() {
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<number | null>>(
    () => new Set(),
  );

  const toggleGroup = (groupId: number | null) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  return { collapsedGroups, toggleGroup };
}

export { useCollapsedSessionGroups };
