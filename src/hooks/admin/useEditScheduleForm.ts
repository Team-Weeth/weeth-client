'use client';

import { useState } from 'react';
import { useScheduleFormDraftState } from '@/hooks/admin/useScheduleFormDraft';
import {
  useAdminScheduleDetail,
  useUpdateSchedule,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
import {
  isFormChanged,
  isScheduleContentValid,
  isScheduleLocationValid,
  isScheduleTitleValid,
  toInitialScheduleForm,
} from '@/utils/admin/scheduleFormUtils';
import type { ScheduleFormState } from '@/components/admin/schedule/modal/types';
import type { Schedule } from '@/types/admin/schedule';

/** 변경사항 폐기 확인을 띄운 위치. 모달은 닫기·취소 두 곳, 모바일 페이지는 뒤로 가기 한 곳을 쓴다. */
type DiscardSource = 'close' | 'cancel';

interface UseEditScheduleFormOptions {
  scheduleId: number;
  onClose: () => void;
  onDelete?: (schedule: Schedule) => void;
}

/**
 * 일반 일정 수정의 폼 상태·검증·저장·삭제·변경사항 폐기 흐름.
 * PC 수정 모달(EditScheduleModal)과 모바일 수정 페이지(MobileScheduleEditPage)가 함께 쓴다.
 * 상세 조회가 useSuspenseQuery라 Suspense 경계 안에서 호출한다.
 */
function useEditScheduleForm({ scheduleId, onClose, onDelete }: UseEditScheduleFormOptions) {
  const { data: detail } = useAdminScheduleDetail(scheduleId);

  const [initialForm] = useScheduleFormDraftState<ScheduleFormState>('initialForm', () =>
    toInitialScheduleForm(detail),
  );
  const [form, setForm] = useScheduleFormDraftState<ScheduleFormState>('form', () => initialForm);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [discardSource, setDiscardSource] = useState<DiscardSource | null>(null);

  const { mutate, isPending } = useUpdateSchedule();

  const hasChanges = isFormChanged(form, initialForm);

  useFormDraft({
    form: getScheduleDraftForm('EVENT', scheduleId),
    value: hasChanges ? form : null,
    onRestore: setForm,
  });

  const isValid =
    isScheduleTitleValid(form.title) &&
    isScheduleLocationValid(form.location) &&
    isScheduleContentValid(form.content) &&
    isDateRangeValid(form);

  const updateForm = (patch: Partial<ScheduleFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  /** 변경사항이 있으면 폐기 확인을 띄우고, 없으면 바로 닫는다. */
  const tryClose = (source: DiscardSource) => {
    if (hasChanges) setDiscardSource(source);
    else onClose();
  };

  const confirmDiscard = () => {
    setDiscardSource(null);
    onClose();
  };

  const closeDiscardAlert = (source: DiscardSource) => (next: boolean) => {
    if (!next && discardSource === source) setDiscardSource(null);
  };

  const submit = () => {
    if (!isValid) return;
    mutate(
      {
        eventId: scheduleId,
        body: {
          title: form.title,
          content: form.content,
          location: form.location,
          start: `${form.startDate}T${form.startTime}:00`,
          end: `${form.endDate}T${form.endTime}:00`,
        },
      },
      { onSuccess: onClose },
    );
  };

  const confirmDelete = () => {
    setDeleteConfirmOpen(false);
    onClose();
    onDelete?.({
      id: detail.id,
      title: detail.title,
      type: detail.type,
      start: detail.start,
      end: detail.end,
      location: detail.location ?? '',
      cardinal: detail.cardinal,
    });
  };

  return {
    detail,
    form,
    updateForm,
    hasChanges,
    isValid,
    isPending,
    submit,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    confirmDelete,
    discardSource,
    tryClose,
    confirmDiscard,
    closeDiscardAlert,
  };
}

export { useEditScheduleForm, type UseEditScheduleFormOptions, type DiscardSource };
