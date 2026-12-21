import { findScheduleMember } from '@/utils/admin/findScheduleMember';
import type { Member } from '@/types/admin/member';

function createMember(overrides: Partial<Member>): Member {
  return {
    id: '1',
    clubMemberId: 1,
    name: '김위드',
    email: '',
    department: '컴퓨터공학과',
    cardinal: '1',
    phone: '',
    studentId: '',
    position: '부원',
    positionOption: null,
    memberRole: 'USER',
    attendance: 0,
    absence: 0,
    attendanceRate: 0,
    penaltyCount: 0,
    status: 'ACTIVE',
    profileImageUrl: null,
    bio: null,
    joinedAt: null,
    ...overrides,
  };
}

describe('findScheduleMember', () => {
  it('검색 결과 중 이름이 정확히 같은 멤버만 고른다', () => {
    const member = createMember({ clubMemberId: 2 });

    expect(
      findScheduleMember({ name: '김위드' }, [createMember({ name: '김위드래곤' }), member]),
    ).toEqual({ status: 'found', member });
  });

  it('이름이 같아도 학과가 다르면 다른 사람으로 본다', () => {
    expect(
      findScheduleMember({ name: '김위드', department: '경영학과' }, [createMember({})]),
    ).toEqual({ status: 'notFound' });
  });

  it('멤버의 학과 정보가 없으면 같은 사람으로 단정하지 않는다', () => {
    expect(
      findScheduleMember({ name: '김위드', department: '경영학과' }, [
        createMember({ department: '' }),
      ]),
    ).toEqual({ status: 'notFound' });
  });

  it('일정 응답에 학과가 없으면 이름만으로 대조한다', () => {
    const member = createMember({});

    expect(findScheduleMember({ name: '김위드' }, [member])).toEqual({ status: 'found', member });
  });

  it('동명이인은 학과로 구분한다', () => {
    const member = createMember({ clubMemberId: 2, department: '경영학과' });

    expect(
      findScheduleMember({ name: '김위드', department: '경영학과' }, [createMember({}), member]),
    ).toEqual({ status: 'found', member });
  });

  it('이름과 학과가 모두 같으면 프로필 사진으로 구분한다', () => {
    const member = createMember({ clubMemberId: 2, profileImageUrl: 'b.png' });

    expect(
      findScheduleMember({ name: '김위드', department: '컴퓨터공학과', imageUrl: 'b.png' }, [
        createMember({ profileImageUrl: 'a.png' }),
        member,
      ]),
    ).toEqual({ status: 'found', member });
  });

  it('한 명으로 좁혀지지 않으면 아무도 고르지 않는다', () => {
    expect(
      findScheduleMember({ name: '김위드' }, [createMember({}), createMember({ clubMemberId: 2 })]),
    ).toEqual({ status: 'ambiguous' });
  });
});
