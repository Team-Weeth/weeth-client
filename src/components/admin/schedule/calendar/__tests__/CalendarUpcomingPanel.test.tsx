import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CalendarUpcomingPanel } from '@/components/admin/schedule/calendar/CalendarUpcomingPanel';
import { TooltipProvider } from '@/components/ui/Tooltip';
import type { ScheduleDetail } from '@/types/calendar';

const LOCATION = '가천대학교 체육관';

const schedule = {
  id: 1,
  title: '정기 모임',
  start: '2026-11-11T20:00:00',
  end: '2026-11-11T22:00:00',
  location: LOCATION,
  type: 'SESSION',
} as ScheduleDetail;

function renderPanel(onScheduleClick = jest.fn()) {
  render(
    <TooltipProvider>
      <CalendarUpcomingPanel schedules={[schedule]} onScheduleClick={onScheduleClick} />
    </TooltipProvider>,
  );
  return onScheduleClick;
}

// jsdom은 레이아웃을 계산하지 않아 말줄임 여부를 직접 지정
function mockTagWidth(scrollWidth: number, clientWidth: number) {
  jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
  jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
}

describe('CalendarUpcomingPanel', () => {
  afterEach(() => jest.restoreAllMocks());

  it('날짜·요일·시간을 표시한다', () => {
    renderPanel();

    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('WED')).toBeInTheDocument();
    expect(screen.getByText('오후 8:00')).toBeInTheDocument();
  });

  it('잘린 장소에 마우스를 올리면 전문을 툴팁으로 표시한다', async () => {
    mockTagWidth(120, 70);
    renderPanel();

    await userEvent.setup().hover(screen.getByText(LOCATION));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(LOCATION);
  });

  it('잘리지 않은 장소는 툴팁을 표시하지 않는다', async () => {
    mockTagWidth(60, 60);
    renderPanel();

    await userEvent.setup().hover(screen.getByText(LOCATION));

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it.each([
    [{ isError: true }, '일정을 불러오지 못했습니다.'],
    [{}, '일정이 없습니다.'],
  ])('표시할 일정이 없을 때 조회 상태(%o)에 맞는 문구를 표시한다', (status, message) => {
    render(<CalendarUpcomingPanel schedules={[]} {...status} />);

    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('조회 중에는 빈 상태 문구 대신 스켈레톤을 표시한다', () => {
    render(<CalendarUpcomingPanel schedules={[]} isPending />);

    expect(screen.getByRole('status', { name: '다가오는 일정을 불러오는 중' })).toBeInTheDocument();
    expect(screen.queryByText('일정이 없습니다.')).not.toBeInTheDocument();
  });

  it('장소 태그를 눌러도 일정이 열린다', async () => {
    const onScheduleClick = renderPanel();

    await userEvent.setup().click(screen.getByText(LOCATION));

    expect(onScheduleClick).toHaveBeenCalledWith(schedule);
  });
});
