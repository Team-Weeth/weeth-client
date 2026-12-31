'use client';

import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
import { useScheduleFormDraftState } from '@/hooks/admin/useScheduleFormDraft';
import { useCardinals } from '@/hooks/queries/useCardinalsQuery';
import { useCreateSession } from '@/hooks/queries/admin/useAdminScheduleQueries';
import {
  createEmptyScheduleForm,
  isFormChanged,
  isRecurrencePeriodValid,
  isScheduleTitleValid,
} from '@/utils/admin/scheduleFormUtils';
import { addYearsToDateInput } from '@/utils/shared/date';
import type { ScheduleFormState, SessionFormState } from '@/components/admin/schedule/modal/types';
import type { CreateSessionBody } from '@/types/admin/session';

interface UseCreateSessionFormOptions {
  onClose: () => void;
}

/** 세션 생성의 폼 상태·검증·저장. PC 생성 모달과 모바일 생성 페이지 공용 */
function useCreateSessionForm({ onClose }: UseCreateSessionFormOptions) {
  const [initialForm] = useScheduleFormDraftState<ScheduleFormState>(
    'initialForm',
    createEmptyScheduleForm,
  );
  const [form, setForm] = useScheduleFormDraftState<ScheduleFormState>('form', () => initialForm);
  const [session, setSession] = useScheduleFormDraftState<SessionFormState>('session', () => ({
    selectedCardinalId: null,
    recurrenceType: 'NONE',
    recurrenceEndDate: initialForm.endDate,
  }));
  const { mutate, isPending } = useCreateSession();

  const { data: loadedCardinals } = useCardinals();
  const cardinals = loadedCardinals ?? [];
  const selectedCardinal =
    session.selectedCardinalId !== null
      ? cardinals.find((c) => c.id === session.selectedCardinalId)
      : null;

  const hasRecurrence = session.recurrenceType !== 'NONE';
  // 반복 종료일은 반복을 켰을 때만 의미가 있고 자동 보정되므로 반복 설정 변경으로 판단
  const hasChanges =
    isFormChanged(form, initialForm) || session.selectedCardinalId !== null || hasRecurrence;

  useFormDraft({
    form: getScheduleDraftForm('SESSION'),
    value: hasChanges ? { form, session } : null,
    onRestore: (draft) => {
      setForm(draft.form);
      setSession(draft.session);
    },
  });

  const isRecurrenceEndValid = !hasRecurrence || session.recurrenceEndDate >= form.endDate;

  // recurrenceEndDate를 [endDate, startDate+1년] 범위 안으로 clamp
  const clampRecurrenceEndDate = (startDate: string, endDate: string) => {
    const minDate = endDate;
    const oneYearLater = addYearsToDateInput(startDate, 1);
    // 종료 일자가 1년을 넘으면 범위가 없으므로 종료 일자에 맞추고, 오류는 일자 선택란에만 표시
    const maxDate = oneYearLater < minDate ? minDate : oneYearLater;
    setSession((prev) => {
      if (prev.recurrenceEndDate < minDate) {
        return { ...prev, recurrenceEndDate: minDate };
      }
      if (prev.recurrenceEndDate > maxDate) {
        return { ...prev, recurrenceEndDate: maxDate };
      }
      return prev;
    });
  };

  const updateForm = (patch: Partial<ScheduleFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));

    // 시작/종료 일자 변경으로 반복 종료 유효 범위가 바뀌면 기존 값을 범위 내로 clamp
    if (hasRecurrence && (patch.startDate !== undefined || patch.endDate !== undefined)) {
      clampRecurrenceEndDate(patch.startDate ?? form.startDate, patch.endDate ?? form.endDate);
    }
  };

  const updateSession = (patch: Partial<SessionFormState>) => {
    setSession((prev) => ({ ...prev, ...patch }));

    // 반복 설정이 '안 함' → 반복으로 바뀌는 순간에도 clamp 필요
    if (patch.recurrenceType && patch.recurrenceType !== 'NONE') {
      clampRecurrenceEndDate(form.startDate, form.endDate);
    }
  };

  const isValid =
    isScheduleTitleValid(form.title) &&
    selectedCardinal != null &&
    isDateRangeValid(form) &&
    (!hasRecurrence || isRecurrencePeriodValid(form)) &&
    isRecurrenceEndValid;

  const submit = () => {
    if (!isValid || !selectedCardinal) return;

    const body: CreateSessionBody = {
      title: form.title.trim(),
      content: form.content.trim(),
      location: form.location.trim(),
      cardinal: selectedCardinal.cardinalNumber,
      start: `${form.startDate}T${form.startTime}:00`,
      end: `${form.endDate}T${form.endTime}:00`,
      recurrenceType: hasRecurrence ? session.recurrenceType : null,
      recurrenceEndDate: hasRecurrence ? session.recurrenceEndDate : null,
    };
    // 실패 시 입력값을 유지하도록 성공 응답 후에만 닫음
    mutate(body, { onSuccess: onClose });
  };

  return {
    form,
    updateForm,
    session,
    updateSession,
    cardinals,
    selectedCardinal,
    // 조회 중이거나 실패하면 undefined라 기수가 없는 것으로 보지 않음
    hasNoCardinal: loadedCardinals?.length === 0,
    isRecurrenceEndValid,
    hasChanges,
    isValid,
    isPending,
    submit,
  };
}

export { useCreateSessionForm, type UseCreateSessionFormOptions };
