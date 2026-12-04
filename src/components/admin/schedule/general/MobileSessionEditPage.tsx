'use client';

import { Suspense } from 'react';
import { Icon } from '@/components/ui/Icon';
import { CustomAlertDialog } from '@/components/alert';
import {
  MobileEditPageLayout,
  MobileEditPageLoading,
  MobileEditSaveButton,
} from '@/components/admin/schedule/general/MobileEditPageLayout';
import { ScheduleDateRangeFields } from '@/components/admin/schedule/general/ScheduleDateRangeFields';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import { ScheduleTextField } from '@/components/admin/schedule/general/ScheduleTextField';
import { ScheduleTextareaField } from '@/components/admin/schedule/general/ScheduleTextareaField';
import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import { SESSION_RECURRENCE_LABEL } from '@/constants/admin/session.constants';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import { SCHEDULE_FIELD_LIMITS } from '@/utils/admin/scheduleFormUtils';
import type { SessionRecurrenceType } from '@/types/admin/session';

const TITLE = '세션 수정';

interface MobileSessionEditPageProps {
  sessionId: number;
  isRecurring: boolean;
  isChildOfRecurringGroup: boolean;
  groupId: number | null;
  /** 반복 설정 칸에 보여줄 현재 값. 세션 상세 응답에는 없어 목록의 세션 그룹에서 받는다. */
  recurrenceType: SessionRecurrenceType;
  onClose: () => void;
  className?: string;
}

/** 모바일 세션 수정 페이지 (Figma 16149:104092). PC는 같은 로직의 EditSessionModal을 쓴다. */
function MobileSessionEditPage({ onClose, ...props }: MobileSessionEditPageProps) {
  return (
    <Suspense fallback={<MobileEditPageLoading title={TITLE} onBack={onClose} />}>
      <MobileSessionEditPageContent onClose={onClose} {...props} />
    </Suspense>
  );
}

/**
 * 수정할 수 없는 값을 시안의 드롭다운 모양 그대로 보여준다.
 * TODO: [백엔드] 세션 수정 API(PATCH /admin/clubs/{clubId}/sessions/{sessionId}, UpdateSessionBody)가
 * cardinal·recurrenceType·recurrenceEndDate를 받지 않는다. 지원되면 SessionScheduleForm의 드롭다운처럼
 * 선택 가능하게 바꾸고 UpdateSessionBody·useEditSessionForm의 toUpdateBody에 필드를 추가한다.
 */
function ReadOnlyDropdownField({ label, value }: { label: string; value: string }) {
  return (
    <ScheduleFormField label={label}>
      <button
        type="button"
        disabled
        className="bg-container-neutral flex w-30 cursor-not-allowed items-center gap-100 rounded-sm py-200 pr-200 pl-300"
      >
        <span className="typo-button2 text-text-normal flex-1 text-left">{value}</span>
        <Icon src={ArrowDownIcon} size={20} className="text-icon-normal" />
      </button>
    </ScheduleFormField>
  );
}

type MobileSessionEditPageContentProps = Omit<MobileSessionEditPageProps, 'onClose'> & {
  onClose: () => void;
};

function MobileSessionEditPageContent({
  sessionId,
  isRecurring,
  isChildOfRecurringGroup,
  groupId,
  recurrenceType,
  onClose,
  className,
}: MobileSessionEditPageContentProps) {
  const {
    detail,
    form,
    updateForm,
    isValid,
    isPending,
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
  } = useEditSessionForm({ sessionId, isRecurring, isChildOfRecurringGroup, groupId, onClose });

  return (
    <>
      <MobileEditPageLayout
        className={className}
        title={TITLE}
        onBack={() => tryClose('close')}
        discardOpen={discardSource === 'close'}
        onDiscardOpenChange={closeDiscardAlert('close')}
        onDiscardConfirm={confirmDiscard}
        onDeleteSelect={() => setDeleteConfirmOpen(true)}
        renderMenu={(menu) => (
          <CustomAlertDialog
            open={deleteConfirmOpen}
            onOpenChange={setDeleteConfirmOpen}
            placement="below-right"
            {...deleteDialogProps}
          >
            {menu}
          </CustomAlertDialog>
        )}
        footer={
          <CustomAlertDialog
            open={saveConfirmOpen}
            onOpenChange={setSaveConfirmOpen}
            title="이 변경사항을 어떻게 저장할까요?"
            actionLabel="이 세션 일정만 저장"
            onAction={() => confirmSave('this')}
            secondActionLabel="이후 모든 세션 일정에 대해 저장"
            onSecondAction={() => confirmSave('all')}
            placement="above-right"
            tone="primary"
          >
            <MobileEditSaveButton disabled={!isValid || isPending} onClick={submit} />
          </CustomAlertDialog>
        }
      >
        {/* 필드 순서는 시안(16149:104106): 제목 → 기수 → 시작·종료 일자 → 반복 설정 → 장소 → 설명 */}
        <div className="flex flex-col gap-400">
          <ScheduleTextField
            label="일정 제목"
            value={form.title}
            onChange={(v) => updateForm({ title: v })}
            placeholder="예 : 7기 정기 모임"
            maxLength={SCHEDULE_FIELD_LIMITS.title}
            variant="page"
          />
          <ReadOnlyDropdownField label="기수" value={`${detail.cardinal}기`} />
          <ScheduleDateRangeFields form={form} onFormChange={updateForm} variant="page" />
          <ReadOnlyDropdownField
            label="반복 설정"
            value={SESSION_RECURRENCE_LABEL[recurrenceType]}
          />
          <ScheduleTextField
            label="모임 장소 (선택)"
            value={form.location}
            onChange={(v) => updateForm({ location: v })}
            placeholder="장소를 입력해 주세요"
            maxLength={SCHEDULE_FIELD_LIMITS.location}
            variant="page"
          />
          <ScheduleTextareaField
            label="일정 설명 (선택)"
            value={form.content}
            onChange={(v) => updateForm({ content: v })}
            placeholder="일정에 대한 설명을 입력해 주세요"
            maxLength={SCHEDULE_FIELD_LIMITS.content}
            variant="page"
          />
        </div>
      </MobileEditPageLayout>

      {/* CLOSED 세션 포함 시 force=true 재요청 동의 */}
      {forceConfirmDialog}
    </>
  );
}

export { MobileSessionEditPage, type MobileSessionEditPageProps };
