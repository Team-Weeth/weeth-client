import type { Member } from '@/types/admin/member';
import { moveBannedToEnd } from '@/utils/admin/memberPageUtils';

it('추방된 멤버를 맨 뒤로 보내고 나머지 순서는 유지한다', () => {
  const members = [
    { id: '1', status: 'BANNED' },
    { id: '2', status: 'ACTIVE' },
    { id: '3', status: 'BANNED' },
    { id: '4', status: 'ACTIVE' },
  ] as Member[];

  expect(moveBannedToEnd(members).map(({ id }) => id)).toEqual(['2', '4', '1', '3']);
});
