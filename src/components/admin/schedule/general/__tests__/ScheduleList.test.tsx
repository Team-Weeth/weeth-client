import { render, screen } from '@testing-library/react';
import { ScheduleList } from '@/components/admin/schedule/general/ScheduleList';

describe('ScheduleList', () => {
  it.each([
    ['', '아직 등록된 일정이 없어요'],
    ['   ', '아직 등록된 일정이 없어요'],
    ['없는 일정', '검색 결과가 없어요'],
  ])('목록이 비었고 검색어가 "%s"이면 "%s"를 표시한다', (searchValue, message) => {
    render(<ScheduleList schedules={[]} searchValue={searchValue} />);
    expect(screen.getByText(message)).toBeInTheDocument();
  });
});
