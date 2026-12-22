'use client';

import { useState } from 'react';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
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
  cardinalNumber: number | null;
  onClose: () => void;
}

/** 일반 일정 생성의 폼 상태·검증·저장. PC 생성 모달과 모바일 생성 페이지 공용 */
function useCreateScheduleForm({ cardinalNumber, onClose }: UseCreateScheduleFormOptions) {
  const [initialForm] = useState<ScheduleFormState>(createEmptyScheduleForm);
  const [form, setForm] = useState<ScheduleFormState>(initialForm);
  const { mutate, isPending } = useCreateSchedule();
  const { data: cardinals } = useCardinals();

  const updateForm = (patch: Partial<ScheduleFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const isValid =
    isScheduleTitleValid(form.title) &&
    isScheduleLocationValid(form.location) &&
    isScheduleContentValid(form.content) &&
    isDateRangeValid(form) &&
    cardinalNumber !== null;

  const submit = () => {
    if (!isValid || cardinalNumber === null) return;
    mutate(
      {
        title: form.title,
        content: form.content,
        location: form.location,
        cardinal: cardinalNumber,
        start: `${form.startDate}T${form.startTime}:00`,
        end: `${form.endDate}T${form.endTime}:00`,
      },
      { onSuccess: onClose },
    );
  };

  return {
    form,
    updateForm,
    hasChanges: isFormChanged(form, initialForm),
    // 조회 중이거나 실패하면 undefined라 기수가 없는 것으로 보지 않음
    hasNoCardinal: cardinals?.length === 0,
    isValid,
    isPending,
    submit,
  };
}

export { useCreateScheduleForm, type UseCreateScheduleFormOptions };
