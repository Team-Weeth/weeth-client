import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarAttendeeListContent } from '@/components/calendar/CalendarAttendeeListContent';
import { useIsTablet } from '@/hooks/useIsTablet';
import type { AttendeeInfo } from '@/types/calendar';

jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: jest.fn() }));

function createAttendees(count: number): AttendeeInfo[] {
  return Array.from({ length: count }, (_, i) => ({
    clubMemberId: i + 1,
    name: `멤버${i + 1}`,
  }));
}

const originalObserver = window.IntersectionObserver;

/** 감지 요소가 계속 화면 안에 있는 상황. 실제 브라우저처럼 관찰을 시작할 때만 콜백 호출 */
class AlwaysVisibleObserver {
  constructor(private callback: IntersectionObserverCallback) {}
  observe() {
    queueMicrotask(() =>
      this.callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      ),
    );
  }
  disconnect() {}
}

describe('CalendarAttendeeListContent (모바일)', () => {
  beforeEach(() => {
    jest.mocked(useIsTablet).mockReturnValue(false);
    window.IntersectionObserver = AlwaysVisibleObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    window.IntersectionObserver = originalObserver;
  });

  it('화면이 길어 스크롤이 생기지 않아도 참석자를 끝까지 불러온다', async () => {
    await act(async () => {
      render(<CalendarAttendeeListContent attendees={createAttendees(120)} onBack={jest.fn()} />);
    });

    expect(await screen.findByText('멤버120')).toBeInTheDocument();
  });
});

describe('CalendarAttendeeListContent (태블릿 이상)', () => {
  it('100명이 넘어도 8명씩 나눠 보여주고, 마지막 페이지의 참석자를 누를 수 있다', async () => {
    jest.mocked(useIsTablet).mockReturnValue(true);
    const onMemberClick = jest.fn();
    const user = userEvent.setup();
    render(
      <CalendarAttendeeListContent
        attendees={createAttendees(120)}
        onBack={jest.fn()}
        onMemberClick={onMemberClick}
      />,
    );
    expect(screen.queryByText('멤버9')).not.toBeInTheDocument();

    for (const page of ['5', '7', '9', '11', '13', '15']) {
      await user.click(screen.getByText(page, { exact: true }));
    }
    await user.click(screen.getByText('멤버120'));

    expect(onMemberClick).toHaveBeenCalledWith(expect.objectContaining({ clubMemberId: 120 }));
  });
});
