import { useState, type ReactElement } from 'react';
import { act, configure, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';

import { MobileScheduleEditPage } from '@/components/admin/schedule/general/MobileScheduleEditPage';
import { MobileSessionEditPage } from '@/components/admin/schedule/general/MobileSessionEditPage';
import { EditScheduleModal } from '@/components/admin/schedule/modal/EditScheduleModal';
import { EditSessionModal } from '@/components/admin/schedule/modal/EditSessionModal';
import { ScheduleEditBoundary } from '@/components/admin/schedule/modal/ScheduleEditBoundary';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { useAdminScheduleDetail } from '@/hooks/queries/admin/useAdminScheduleQueries';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { AdminSession } from '@/types/admin/session';

jest.mock('@/stores', () => ({
  ...jest.requireActual('@/stores'),
  useClubId: () => 'club-1',
}));

// 수정 폼 전체를 렌더링해, 여러 테스트가 동시에 돌면 기본 대기 시간 1초를 넘기는 경우가 있음
configure({ asyncUtilTimeout: 5000 });

const DETAIL = {
  id: 3,
  title: '제목',
  start: '2026-06-01T10:00:00',
  end: '2026-06-01T12:00:00',
  location: '장소',
  description: '설명',
  creatorName: '홍길동',
  cardinal: 7,
};
const SCHEDULE = { ...DETAIL, type: 'EVENT' } as Schedule;
const SESSION = { ...DETAIL, sessionId: 3, type: 'SESSION' } as unknown as AdminSession;
const noop = () => {};

const FORMS: [string, ScheduleType, ReactElement][] = [
  [
    'PC 일반 일정 모달',
    'EVENT',
    <EditScheduleModal key="a" open onOpenChange={noop} schedule={SCHEDULE} />,
  ],
  [
    'PC 세션 모달',
    'SESSION',
    <EditSessionModal key="b" open onOpenChange={noop} target={SESSION} />,
  ],
  [
    '모바일 일반 일정 페이지',
    'EVENT',
    <MobileScheduleEditPage key="c" schedule={SCHEDULE} onClose={noop} onDelete={noop} />,
  ],
  [
    '모바일 세션 페이지',
    'SESSION',
    <MobileSessionEditPage
      key="d"
      sessionId={3}
      isRecurring={false}
      isChildOfRecurringGroup={false}
      groupId={null}
      recurrenceType="NONE"
      canChangeRecurrenceType
      onClose={noop}
    />,
  ],
];

/** 응답 시점을 직접 정하기 위해 반환한 함수를 부를 때까지 응답 보류 */
function mockDetail(title: string) {
  let respond = noop;
  let count = 0;
  const gate = new Promise<void>((resolve) => {
    respond = resolve;
  });
  server.use(
    http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', async () => {
      count += 1;
      await gate;
      return HttpResponse.json({ code: 200, message: '성공', data: { ...DETAIL, title } });
    }),
  );
  return { respond: () => respond(), getCount: () => count };
}

function open(form: ReactElement, queryClient = createQueryClient()) {
  return { queryClient, ...render(form, { wrapper: createWrapper(queryClient) }) };
}

async function close(unmount: () => void) {
  unmount();
  await act(async () => {});
}

describe('수정 폼 초기값', () => {
  it.each(FORMS)('%s: 상세 캐시가 있어도 최신 값을 받은 뒤 채운다', async (_, type, form) => {
    const { respond } = mockDetail('최신 제목');
    const queryClient = createQueryClient();
    queryClient.setQueryData(adminQueryKeys.scheduleDetail('club-1', type, 3), {
      ...DETAIL,
      title: '예전 제목',
    });

    open(form, queryClient);
    expect(screen.queryByDisplayValue('예전 제목')).not.toBeInTheDocument();

    respond();
    expect(await screen.findByDisplayValue('최신 제목')).toBeInTheDocument();
  });

  it.each(FORMS)('%s: 닫고 바로 다시 열면 새로 조회한 값으로 채운다', async (_, _type, form) => {
    mockDetail('첫 제목').respond();
    const first = open(form);
    await screen.findByDisplayValue('첫 제목');
    await close(first.unmount);

    mockDetail('바뀐 제목').respond();
    open(form, first.queryClient);

    expect(await screen.findByDisplayValue('바뀐 제목')).toBeInTheDocument();
  });

  it.each(FORMS)(
    '%s: 로딩 중에 닫고 다시 열면 이전 요청의 응답으로 채우지 않는다',
    async (_, _type, form) => {
      const stale = mockDetail('첫 제목');
      const first = open(form);
      await close(first.unmount);
      stale.respond();

      mockDetail('바뀐 제목').respond();
      open(form, first.queryClient);

      expect(await screen.findByDisplayValue('바뀐 제목')).toBeInTheDocument();
    },
  );

  it('저장 후 재조회가 끝나기 전에 닫고 다시 열어도 저장 전 값으로 채우지 않는다', async () => {
    const [, , form] = FORMS[0];
    mockDetail('저장 전').respond();
    const first = open(form);
    await screen.findByDisplayValue('저장 전');

    const { respond } = mockDetail('저장 후');
    act(() => {
      first.queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules('club-1') });
    });
    await close(first.unmount);
    open(form, first.queryClient);
    expect(screen.queryByDisplayValue('저장 전')).not.toBeInTheDocument();

    respond();
    expect(await screen.findByDisplayValue('저장 후')).toBeInTheDocument();
  });

  it('Strict Mode의 재마운트에서는 진행 중인 조회를 유지해 한 번만 조회한다', async () => {
    const { respond, getCount } = mockDetail('제목');
    function Form() {
      const { data } = useAdminScheduleDetail(3);
      return <p>{useState(data.title)[0]}</p>;
    }
    render(
      <ScheduleEditBoundary
        scheduleId={3}
        scheduleType="EVENT"
        fallback={null}
        renderError={(n) => n}
      >
        <Form />
      </ScheduleEditBoundary>,
      { wrapper: createWrapper(createQueryClient()), reactStrictMode: true },
    );
    await act(async () => {});

    respond();
    expect(await screen.findByText('제목')).toBeInTheDocument();
    expect(getCount()).toBe(1);
  });
});

describe('수정 폼 조회 실패', () => {
  const NOTICE = /정보를 불러오지 못했습니다\./;
  let consoleError: jest.SpyInstance;

  // React는 경계가 처리한 오류도 console.error로 출력
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(noop);
  });

  afterEach(() => {
    consoleError.mockRestore();
    onlineManager.setOnline(true);
  });

  function failDetail() {
    server.use(
      http.get(
        '/api/proxy/admin/clubs/:clubId/schedules/:id',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
  }

  it.each(FORMS)('%s: 폼 안에 안내하고 다시 시도하면 폼을 채운다', async (_, _type, form) => {
    failDetail();
    const user = userEvent.setup();
    open(form);

    expect(await screen.findByRole('alert')).toHaveTextContent(NOTICE);
    mockDetail('복구된 제목').respond();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByDisplayValue('복구된 제목')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('다시 시도도 실패하면 안내를 다시 표시한다', async () => {
    failDetail();
    const user = userEvent.setup();
    open(FORMS[0][2]);

    await user.click(await screen.findByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(NOTICE);
  });

  it.each(FORMS)('%s: 오프라인에서도 안내한다', async (_, _type, form) => {
    onlineManager.setOnline(false);
    failDetail();
    open(form);

    expect(await screen.findByRole('alert')).toHaveTextContent(NOTICE);
  });

  it('PC 모달은 실패 상태에서도 닫을 수 있다', async () => {
    failDetail();
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    open(<EditScheduleModal open onOpenChange={onOpenChange} schedule={SCHEDULE} />);
    await screen.findByRole('alert');

    await user.click(screen.getByRole('button', { name: '닫기' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('모바일 페이지는 실패 상태에서도 뒤로 갈 수 있다', async () => {
    failDetail();
    const onClose = jest.fn();
    const user = userEvent.setup();
    open(<MobileScheduleEditPage schedule={SCHEDULE} onClose={onClose} onDelete={noop} />);
    await screen.findByRole('alert');

    await user.click(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('조회가 아닌 렌더링 오류는 상위로 전달한다', () => {
    function Broken(): never {
      throw new Error('렌더링 오류');
    }

    expect(() =>
      open(
        <ScheduleEditBoundary
          scheduleId={3}
          scheduleType="EVENT"
          fallback={null}
          renderError={(notice) => notice}
        >
          <Broken />
        </ScheduleEditBoundary>,
      ),
    ).toThrow('렌더링 오류');
  });
});
