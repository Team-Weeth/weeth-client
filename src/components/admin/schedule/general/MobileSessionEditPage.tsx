'use client';

import { CustomAlertDialog } from '@/components/alert';
import {
  MobileEditPageError,
  MobileEditPageLayout,
  MobileEditPageLoading,
  MobileEditSaveButton,
} from '@/components/admin/schedule/general/MobileEditPageLayout';
import { ScheduleDateRangeFields } from '@/components/admin/schedule/general/ScheduleDateRangeFields';
import { CardinalSelectField } from '@/components/admin/schedule/general/CardinalSelectField';
import { SessionRecurrenceFields } from '@/components/admin/schedule/general/SessionOptionFields';
import { ScheduleTextField } from '@/components/admin/schedule/general/ScheduleTextField';
import { ScheduleTextareaField } from '@/components/admin/schedule/general/ScheduleTextareaField';
import { ScheduleEditBoundary } from '@/components/admin/schedule/modal/ScheduleEditBoundary';
import { SESSION_OPTION_EDIT_ENABLED } from '@/constants/admin/session.constants';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import { SCHEDULE_FIELD_LIMITS } from '@/utils/admin/scheduleFormUtils';
import type { SessionRecurrenceType } from '@/types/admin/session';

const TITLE = '세션 수정';

interface MobileSessionEditPageProps {
  sessionId: number;
  isRecurring: boolean;
  isChildOfRecurringGroup: boolean;
  groupId: number | null;
  /** 저장된 반복 주기. 단일 세션이면 NONE */
  recurrenceType: SessionRecurrenceType;
  /** 반복 주기 변경 가능 여부. 이전 회차가 있는 반복 정기모임은 첫 회차에서만 변경 가능 */
  canChangeRecurrenceType: boolean;
  onClose: () => void;
  className?: string;
}

/** 모바일 세션 수정 페이지 (Figma 16149:104092). PC는 같은 로직의 EditSessionModal을 쓴다. */
function MobileSessionEditPage({ onClose, ...props }: MobileSessionEditPageProps) {
  return (
    <ScheduleEditBoundary
      scheduleId={props.sessionId}
      scheduleType="SESSION"
      fallback={<MobileEditPageLoading title={TITLE} onBack={onClose} />}
      renderError={(notice) => (
        <MobileEditPageError title={TITLE} onBack={onClose}>
          {notice}
        </MobileEditPageError>
      )}
    >
      <MobileSessionEditPageContent onClose={onClose} {...props} />
    </ScheduleEditBoundary>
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
  canChangeRecurrenceType,
  onClose,
  className,
}: MobileSessionEditPageContentProps) {
  const {
    detail,
    form,
    updateForm,
    sessionOptions,
    updateSessionOptions,
    isRecurrenceEndValid,
    dateRangeError,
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
    saveAllError,
  } = useEditSessionForm({
    sessionId,
    isRecurring,
    isChildOfRecurringGroup,
    groupId,
    recurrenceType,
    onClose,
  });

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
            description={saveAllError}
            actionLabel="이 세션 일정만 저장"
            onAction={() => confirmSave('this')}
            secondActionLabel={saveAllError ? undefined : '이후 모든 세션 일정에 대해 저장'}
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
          {SESSION_OPTION_EDIT_ENABLED && (
            <CardinalSelectField
              value={sessionOptions.cardinal}
              onChange={(cardinal) => updateSessionOptions({ cardinal })}
            />
          )}
          <ScheduleDateRangeFields
            form={form}
            onFormChange={updateForm}
            errorMessage={dateRangeError}
            variant="page"
          />
          {SESSION_OPTION_EDIT_ENABLED && (
            <SessionRecurrenceFields
              form={form}
              options={sessionOptions}
              onChange={updateSessionOptions}
              currentRecurrenceType={detail.recurrenceType ?? 'NONE'}
              canChangeRecurrenceType={canChangeRecurrenceType}
              isRecurrenceEndValid={isRecurrenceEndValid}
            />
          )}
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
