'use client';

import { useState } from 'react';
import { useScheduleFormDraftState } from '@/hooks/admin/useScheduleFormDraft';
import { useSessionMutations } from '@/hooks/admin/useSessionMutations';
import { useAdminSessionDetail } from '@/hooks/queries/admin/useAdminScheduleQueries';
import { RECURRENCE_PERIOD_MESSAGE } from '@/constants/admin/schedule.constants';
import { RECURRING_SESSION_DELETE_COPY } from '@/constants/admin/session.constants';
import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
import {
  isFormChanged,
  isRecurrencePeriodValid,
  isScheduleTitleValid,
  toInitialScheduleForm,
} from '@/utils/admin/scheduleFormUtils';
import { deriveSessionStatus } from '@/utils/admin/sessionUtils';
import type { DiscardSource } from '@/hooks/admin/useEditScheduleForm';
import type {
  ScheduleFormState,
  SessionDeleteType,
  SessionSaveType,
} from '@/components/admin/schedule/modal/types';
import type { AdminScheduleDetail } from '@/types/admin/schedule';
import type {
  SessionRecurrenceType,
  SessionUpdateScope,
  UpdateSessionBody,
} from '@/types/admin/session';

interface UseEditSessionFormOptions {
  sessionId: number;
  isRecurring: boolean;
  /**
   * 반복 그룹의 자식 세션을 수정 중인지 여부.
   * - true: "이후 모두 삭제"는 이 세션 + 이후 세션만 삭제 (THIS_AND_FUTURE)
   * - false: 묶음 자체를 수정 중. 저장은 전체 회차에 적용하고, 삭제는 그룹 전체 삭제 (submitDeleteGroup)
   */
  isChildOfRecurringGroup?: boolean;
  /** 반복 세션일 때만 값이 있음 (그룹 전체 삭제용) */
  groupId: number | null;
  onClose: () => void;
}

/** 기수·반복 설정 수정값 (WTH-84) */
interface SessionOptionsState {
  cardinal: number;
  recurrenceType: SessionRecurrenceType;
  /** YYYY-MM-DD */
  recurrenceEndDate: string;
}

function toInitialSessionOptions(detail: AdminScheduleDetail): SessionOptionsState {
  return {
    cardinal: detail.cardinal,
    recurrenceType: detail.recurrenceType ?? 'NONE',
    // 반복 종료일이 없으면 종료 일자를 기본값으로 사용 (반복을 새로 켤 때의 최소값)
    recurrenceEndDate: detail.recurrenceEndDate ?? detail.end.slice(0, 10),
  };
}

function isRecurrenceChanged(a: SessionOptionsState, b: SessionOptionsState): boolean {
  if (a.recurrenceType !== b.recurrenceType) return true;
  return a.recurrenceType !== 'NONE' && a.recurrenceEndDate !== b.recurrenceEndDate;
}

/** 기수·반복 설정은 바뀐 값만 전달 (생략 = 변경 없음) */
function toUpdateBody(
  form: ScheduleFormState,
  options: SessionOptionsState,
  initialOptions: SessionOptionsState,
): UpdateSessionBody {
  const body: UpdateSessionBody = {
    title: form.title.trim(),
    content: form.content,
    location: form.location,
    start: `${form.startDate}T${form.startTime}:00`,
    end: `${form.endDate}T${form.endTime}:00`,
  };
  if (options.cardinal !== initialOptions.cardinal) body.cardinal = options.cardinal;
  if (isRecurrenceChanged(options, initialOptions)) {
    if (options.recurrenceType === 'NONE') {
      body.recurrenceType = 'NONE';
    } else if (options.recurrenceType === initialOptions.recurrenceType) {
      // 주기는 그대로 두고 종료일만 변경
      body.recurrenceEndDate = options.recurrenceEndDate;
    } else {
      body.recurrenceType = options.recurrenceType;
      body.recurrenceEndDate = options.recurrenceEndDate;
    }
  }
  return body;
}

/**
 * 세션 수정의 폼 상태·검증·저장(반복 범위 선택)·삭제·변경사항 폐기 흐름.
 * PC 수정 모달(EditSessionModalContent)과 모바일 수정 페이지(MobileSessionEditPage)가 함께 쓴다.
 * 상세 조회가 useSuspenseQuery라 Suspense 경계 안에서 호출한다.
 */
function useEditSessionForm({
  sessionId,
  isRecurring,
  isChildOfRecurringGroup = false,
  groupId,
  onClose,
}: UseEditSessionFormOptions) {
  const { data: detail } = useAdminSessionDetail(sessionId);

  const [initialForm] = useScheduleFormDraftState<ScheduleFormState>('initialForm', () =>
    toInitialScheduleForm(detail),
  );
  const [form, setForm] = useScheduleFormDraftState<ScheduleFormState>('form', () => initialForm);
  const [initialOptions] = useScheduleFormDraftState<SessionOptionsState>('initialOptions', () =>
    toInitialSessionOptions(detail),
  );
  const [sessionOptions, setSessionOptions] = useScheduleFormDraftState<SessionOptionsState>(
    'sessionOptions',
    () => initialOptions,
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [discardSource, setDiscardSource] = useState<DiscardSource | null>(null);

  const { submitUpdate, submitDeleteSession, submitDeleteGroup, isUpdating, forceConfirmDialog } =
    useSessionMutations();

  const recurrenceChanged = isRecurrenceChanged(sessionOptions, initialOptions);
  const hasChanges =
    isFormChanged(form, initialForm) ||
    sessionOptions.cardinal !== initialOptions.cardinal ||
    recurrenceChanged;

  useFormDraft({
    form: getScheduleDraftForm('SESSION', sessionId),
    value: hasChanges ? { form, sessionOptions } : null,
    onRestore: (draft) => {
      setForm(draft.form);
      setSessionOptions(draft.sessionOptions);
    },
  });

  const isPeriodValid =
    !recurrenceChanged || sessionOptions.recurrenceType === 'NONE' || isRecurrencePeriodValid(form);
  // 반복 설정을 바꾸지 않았으면 전송하지 않으므로 검증에서 제외 (칸이 숨겨진 동안 저장이 막히는 것도 방지)
  const isRecurrenceEndValid =
    // 종료 일자가 1년을 넘은 오류는 일자 선택란에만 표시
    !isPeriodValid ||
    !recurrenceChanged ||
    sessionOptions.recurrenceType === 'NONE' ||
    sessionOptions.recurrenceEndDate >= form.endDate;
  const isValid =
    isScheduleTitleValid(form.title) &&
    isDateRangeValid(form) &&
    isPeriodValid &&
    isRecurrenceEndValid;

  const updateForm = (patch: Partial<ScheduleFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const updateSessionOptions = (patch: Partial<SessionOptionsState>) => {
    setSessionOptions((prev) => ({ ...prev, ...patch }));
  };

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

  const runUpdate = (type: SessionSaveType) => {
    const scope: SessionUpdateScope = type === 'all' ? 'THIS_AND_FUTURE' : 'THIS_ONLY';
    submitUpdate(sessionId, toUpdateBody(form, sessionOptions, initialOptions), scope, false, {
      onSuccess: onClose,
      // '이후 모두'는 이 회차가 가장 이르므로, 두 범위 모두 이 회차의 저장된 일시만 확인하면 충분
      includesEnded:
        deriveSessionStatus('OPEN', detail.start, detail.end, isRecurring) === 'COMPLETED',
    });
  };

  /**
   * 반복 세션의 한 회차를 수정하면 저장 범위를 묻고, 단일 세션이면 바로 저장.
   * 묶음 자체를 수정하면 `sessionId`가 첫 회차라 '이후 모두'가 전체 회차에 적용되므로 범위를 묻지 않음
   * 반복 세션의 반복 설정 변경은 '이 세션 및 이후'로만 가능해(서버 20312) 범위를 묻지 않음
   */
  const submit = () => {
    if (!isValid || isUpdating) return;
    if (isRecurring && (recurrenceChanged || !isChildOfRecurringGroup)) runUpdate('all');
    else if (isRecurring) setSaveConfirmOpen(true);
    else runUpdate('this');
  };

  const confirmSave = (type: SessionSaveType) => {
    setSaveConfirmOpen(false);
    runUpdate(type);
  };

  const confirmDelete = (type: SessionDeleteType) => {
    setDeleteConfirmOpen(false);
    if (isRecurring && type === 'all') {
      // 자식 세션이면 "이 세션 + 이후"만 삭제, 그룹 자체를 수정 중이면 그룹 전체 삭제
      if (isChildOfRecurringGroup) {
        submitDeleteSession(sessionId, 'THIS_AND_FUTURE', false, { onSuccess: onClose });
      } else if (groupId !== null) {
        submitDeleteGroup(groupId, false, { onSuccess: onClose });
      }
    } else {
      submitDeleteSession(sessionId, 'THIS_ONLY', false, { onSuccess: onClose });
    }
  };

  // 삭제 확인 다이얼로그 분기 — 자식 세션 / 반복 그룹 / 단일 세션
  const deleteDialogProps =
    isRecurring && isChildOfRecurringGroup
      ? {
          ...RECURRING_SESSION_DELETE_COPY,
          onAction: () => confirmDelete('this'),
          onSecondAction: () => confirmDelete('all'),
        }
      : isRecurring
        ? {
            title: '반복 설정이 되어있는 세션이에요.\n모든 세션 일정을 삭제하시겠어요?',
            actionLabel: '모든 세션 일정 삭제',
            onAction: () => confirmDelete('all'),
          }
        : {
            title: '해당 세션을 삭제하시겠어요?',
            description: '삭제된 세션은 복구가 불가능합니다.',
            actionLabel: '삭제',
            onAction: () => confirmDelete('this'),
          };

  return {
    detail,
    form,
    updateForm,
    sessionOptions,
    updateSessionOptions,
    isRecurrenceEndValid,
    dateRangeError: isPeriodValid ? undefined : RECURRENCE_PERIOD_MESSAGE,
    hasChanges,
    isValid,
    isPending: isUpdating,
    submit,
    saveConfirmOpen,
    setSaveConfirmOpen,
    confirmSave,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    deleteDialogProps,
    discardSource,
    tryClose,
    confirmDiscard,
    closeDiscardAlert,
    forceConfirmDialog,
  };
}

export { useEditSessionForm, type SessionOptionsState, type UseEditSessionFormOptions };
