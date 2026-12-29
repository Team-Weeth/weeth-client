'use client';

import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
import { useScheduleFormDraftState } from '@/hooks/admin/useScheduleFormDraft';
import { useCardinals } from '@/hooks/queries/useCardinalsQuery';
import { useCreateSchedule } from '@/hooks/queries/admin/useAdminScheduleQueries';
import {
  createEmptyScheduleForm,
  isFormChanged,
  isScheduleContentValid,
  isScheduleLocationValid,
  isScheduleTitleValid,
} from '@/utils/admin/scheduleFormUtils';
import type { ScheduleFormState } from '@/components/admin/schedule/modal/types';

interface UseCreateScheduleFormOptions {
  /** 화면에서 보고 있던 기수. '전체'면 null이고 폼에서 직접 선택 */
  cardinalNumber: number | null;
  onClose: () => void;
}

/** 일반 일정 생성의 폼 상태·검증·저장. PC 생성 모달과 모바일 생성 페이지 공용 */
function useCreateScheduleForm({ cardinalNumber, onClose }: UseCreateScheduleFormOptions) {
  const [initialForm] = useScheduleFormDraftState<ScheduleFormState>(
    'initialForm',
    createEmptyScheduleForm,
  );
  const [form, setForm] = useScheduleFormDraftState<ScheduleFormState>('form', () => initialForm);
  const [selectedCardinal, setSelectedCardinal] = useScheduleFormDraftState<number | null>(
    'selectedCardinal',
    () => null,
  );
  const cardinal = selectedCardinal ?? cardinalNumber;
  const { mutate, isPending } = useCreateSchedule();
  const { data: cardinals } = useCardinals();

  const hasChanges = isFormChanged(form, initialForm) || cardinal !== cardinalNumber;

  useFormDraft({
    form: getScheduleDraftForm('EVENT'),
    value: hasChanges ? { form, selectedCardinal } : null,
    onRestore: (draft) => {
      setForm(draft.form);
      setSelectedCardinal(draft.selectedCardinal);
    },
  });

  const updateForm = (patch: Partial<ScheduleFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const isValid =
    isScheduleTitleValid(form.title) &&
    isScheduleLocationValid(form.location) &&
    isScheduleContentValid(form.content) &&
    isDateRangeValid(form) &&
    cardinal !== null;

  const submit = () => {
    if (!isValid || cardinal === null) return;
    mutate(
      {
        title: form.title,
        content: form.content,
        location: form.location,
        cardinal,
        start: `${form.startDate}T${form.startTime}:00`,
        end: `${form.endDate}T${form.endTime}:00`,
      },
      { onSuccess: onClose },
    );
  };

  return {
    form,
    updateForm,
    cardinal,
    setCardinal: setSelectedCardinal,
    hasChanges,
    // 조회 중이거나 실패하면 undefined라 기수가 없는 것으로 보지 않음
    hasNoCardinal: cardinals?.length === 0,
    isValid,
    isPending,
    submit,
  };
}

export { useCreateScheduleForm, type UseCreateScheduleFormOptions };
