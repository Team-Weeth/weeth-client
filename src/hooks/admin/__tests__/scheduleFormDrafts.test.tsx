import { Suspense, useState } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';

import { useCreateScheduleForm } from '@/hooks/admin/useCreateScheduleForm';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';
import {
  createScheduleFormDraftStore,
  ScheduleFormDraftContext,
  type ScheduleFormDraftStore,
} from '@/hooks/admin/useScheduleFormDraft';
import { useEditScheduleForm } from '@/hooks/admin/useEditScheduleForm';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import {
  getScheduleDraftForm,
  useReopenScheduleForm,
  type ScheduleFormTarget,
} from '@/hooks/admin/useReopenScheduleForm';
import { getDraftKey, saveDraft } from '@/lib/draft/sessionDraft';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

jest.mock('@/lib/auth/sessionExpired', () => ({ isLeavingForSessionExpired: jest.fn() }));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: [{ id: 1, cardinalNumber: 7 }] }),
}));

const mockDetail = {
  id: 3,
  title: '원본',
  start: '2026-07-18T10:00:00',
  end: '2026-07-18T12:00:00',
  cardinal: 7,
  recurrenceType: null,
  recurrenceEndDate: null,
};
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  ...jest.requireActual('@/hooks/queries/admin/useAdminScheduleQueries'),
  useAdminScheduleDetail: () => ({ data: mockDetail }),
  useAdminSessionDetail: () => ({ data: mockDetail }),
}));

function renderForm<T>(useForm: () => T, store: ScheduleFormDraftStore | null = null) {
  const QueryWrapper = createWrapper(createQueryClient());
  return renderHook(useForm, {
    wrapper: ({ children }) => (
      <QueryWrapper>
        <ScheduleFormDraftContext value={store}>
          <Suspense>{children}</Suspense>
        </ScheduleFormDraftContext>
      </QueryWrapper>
    ),
  });
}

const onClose = jest.fn();
const schedule = { ...mockDetail, type: 'EVENT', location: '' } as Schedule;
const session = { ...mockDetail, status: 'SCHEDULED' } as AdminSession;
const group = { groupId: 9, sessions: [session] } as AdminSessionGroup;

describe('일정·세션 폼 입력값 보존', () => {
  beforeEach(resetDrafts);

  it('일반 일정 생성', () => {
    const useForm = () => useCreateScheduleForm({ cardinalNumber: 7, onClose });
    const first = renderForm(useForm);
    act(() => first.result.current.updateForm({ title: '새 일정', location: '강당' }));
    leaveForSessionExpired(first.unmount);

    const { result } = renderForm(useForm);

    expect(result.current.form).toMatchObject({ title: '새 일정', location: '강당' });
    expect(result.current.hasChanges).toBe(true);
  });

  it('일반 일정 생성은 폼에서 고른 기수도 복원한다', () => {
    const useForm = () => useCreateScheduleForm({ cardinalNumber: null, onClose });
    const first = renderForm(useForm);
    act(() => first.result.current.setCardinal(7));
    leaveForSessionExpired(first.unmount);

    expect(renderForm(useForm).result.current.cardinal).toBe(7);
  });

  it('화면 폭이 바뀌어 폼이 교체된 뒤 만료돼도 입력값을 복원한다', () => {
    const useForm = () => useCreateScheduleForm({ cardinalNumber: 7, onClose });
    const store = createScheduleFormDraftStore();
    const page = renderForm(useForm, store);
    act(() => page.result.current.updateForm({ title: '새 일정' }));
    page.unmount();
    const modal = renderForm(useForm, store);
    leaveForSessionExpired(modal.unmount);

    expect(renderForm(useForm).result.current.form.title).toBe('새 일정');
  });

  it('세션 생성은 기수와 반복 설정까지 복원한다', () => {
    const useForm = () => useCreateSessionForm({ onClose });
    const first = renderForm(useForm);
    act(() => first.result.current.updateForm({ title: '새 세션' }));
    act(() =>
      first.result.current.updateSession({ selectedCardinalId: 1, recurrenceType: 'WEEKLY' }),
    );
    leaveForSessionExpired(first.unmount);

    const { result } = renderForm(useForm);

    expect(result.current.form.title).toBe('새 세션');
    expect(result.current.session).toMatchObject({
      selectedCardinalId: 1,
      recurrenceType: 'WEEKLY',
    });
  });

  it('일반 일정 수정은 원본 대신 수정하던 값으로 복원하고 변경 상태로 본다', () => {
    const useForm = () => useEditScheduleForm({ scheduleId: 3, onClose });
    const first = renderForm(useForm);
    act(() => first.result.current.updateForm({ title: '수정 중' }));
    leaveForSessionExpired(first.unmount);

    const { result } = renderForm(useForm);

    expect(result.current.form.title).toBe('수정 중');
    expect(result.current.hasChanges).toBe(true);
  });

  it('세션 수정은 반복 설정까지 복원하고, id가 같은 일반 일정과 섞이지 않는다', () => {
    const useForm = () =>
      useEditSessionForm({ sessionId: 3, isRecurring: false, groupId: null, onClose });
    const first = renderForm(useForm);
    act(() => first.result.current.updateForm({ title: '세션 수정 중' }));
    act(() => first.result.current.updateSessionOptions({ recurrenceType: 'WEEKLY' }));
    leaveForSessionExpired(first.unmount);

    const event = renderForm(() => useEditScheduleForm({ scheduleId: 3, onClose }));
    expect(event.result.current.form.title).toBe('원본');

    const { result } = renderForm(useForm);
    expect(result.current.form.title).toBe('세션 수정 중');
    expect(result.current.sessionOptions.recurrenceType).toBe('WEEKLY');
  });

  it.each<{ target: ScheduleFormTarget; form: string }>([
    {
      target: { kind: 'create', type: 'SESSION', cardinalNumber: 7 },
      form: getScheduleDraftForm('SESSION'),
    },
    {
      target: { kind: 'schedule', schedule },
      form: getScheduleDraftForm('EVENT', 3),
    },
    {
      target: { kind: 'session', session: group },
      form: getScheduleDraftForm('SESSION', 3),
    },
    {
      target: { kind: 'session', session, parentGroup: group },
      form: getScheduleDraftForm('SESSION', 3),
    },
  ])('입력 중이던 $target.kind 폼을 같은 대상으로 다시 연다', ({ target, form }) => {
    function Owner({ initial }: { initial: ScheduleFormTarget | null }) {
      const [current, setCurrent] = useState(initial);
      useReopenScheduleForm(current, setCurrent);
      return <output>{JSON.stringify(current)}</output>;
    }
    const { unmount } = render(<Owner initial={target} />);
    saveDraft(getDraftKey(`form:${form}`), { title: '입력 중' });
    leaveForSessionExpired(unmount);

    render(<Owner initial={null} />);

    expect(screen.getByRole('status')).toHaveTextContent(JSON.stringify(target));
  });
});
