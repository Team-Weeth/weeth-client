import { act, renderHook } from '@testing-library/react';
import { useAttendanceCard } from '@/components/admin/attendance/useAttendanceCard';
import type { AttendanceMember } from '@/types/admin/attendance';

const createMember = (id: number, name: string): AttendanceMember => ({
  id,
  name,
  department: '컴퓨터공학과',
  studentId: `2026000${id}`,
  status: 'PENDING',
});

const MEMBERS = [
  createMember(1, '김 민지'),
  createMember(2, '박서준'.normalize('NFD')),
  createMember(3, '이알찬'),
];

describe('useAttendanceCard 검색', () => {
  it.each([
    ['이름 속 공백을 무시한다', '김민지', [1]],
    ['분해된 한글로 저장된 이름을 찾는다', '박서준', [2]],
    ['받침을 입력하기 전에도 찾는다', '이아', [3]],
    ['분해된 한글로 저장된 이름도 받침을 입력하기 전에 찾는다', '박서주', [2]],
    ['학번으로 찾는다', '20260003', [3]],
    ['빈 검색어는 모두 보여준다', ' ', [1, 2, 3]],
    ['일치하는 멤버가 없으면 비운다', '최', []],
  ])('%s', (_, query, expectedIds) => {
    const { result } = renderHook(() => useAttendanceCard({ members: MEMBERS }));

    act(() => result.current.setSearchQuery(query));

    expect(result.current.filteredMembers.map((member) => member.id)).toEqual(expectedIds);
  });
});
