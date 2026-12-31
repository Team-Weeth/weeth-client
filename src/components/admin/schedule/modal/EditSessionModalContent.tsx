'use client';

import { useEffect } from 'react';
import type { RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { CustomAlertDialog } from '@/components/alert';
import AdminCloseIcon from '@/assets/icons/admin/ic_admin_close.svg';
import AdminMeatballIcon from '@/assets/icons/admin/ic_admin_meatball.svg';
import { ModalIconButton } from '@/components/admin/modal/ModalIconButton';
import { CardinalSelectField } from '@/components/admin/schedule/general/CardinalSelectField';
import { SessionRecurrenceFields } from '@/components/admin/schedule/general/SessionOptionFields';
import { SESSION_OPTION_EDIT_ENABLED } from '@/constants/admin/session.constants';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import type { SessionRecurrenceType } from '@/types/admin/session';
import { SCHEDULE_MODAL_FOOTER_CLASS } from './constants';
import { DiscardConfirmArea } from './DiscardConfirmArea';
import { ScheduleFormBody } from './ScheduleFormBody';

interface EditSessionModalContentProps {
  sessionId: number;
  isRecurring: boolean;
  /**
   * 반복 그룹의 자식 세션을 수정 중인지 여부.
   * - true: "이후 모두 삭제"는 이 세션 + 이후 세션만 삭제 (THIS_AND_FUTURE)
   * - false: "이후 모두 삭제"는 그룹 전체 삭제 (submitDeleteGroup)
   */
  isChildOfRecurringGroup?: boolean;
  /** 반복 세션일 때만 값이 있음 (그룹 전체 삭제용) */
  groupId: number | null;
  /** 저장된 반복 주기. 단일 세션이면 NONE */
  recurrenceType: SessionRecurrenceType;
  /** 반복 주기 변경 가능 여부. 이전 회차가 있는 반복 정기모임은 첫 회차에서만 변경 가능 */
  canChangeRecurrenceType?: boolean;
  onClose: () => void;
  hasChangesRef: RefObject<boolean>;
  requestCloseRef: RefObject<(() => void) | null>;
}

function EditSessionModalContent({
  sessionId,
  isRecurring,
  isChildOfRecurringGroup = false,
  groupId,
  recurrenceType,
  canChangeRecurrenceType = true,
  onClose,
  hasChangesRef,
  requestCloseRef,
}: EditSessionModalContentProps) {
  const {
    detail,
    hasChanges,
    form,
    updateForm,
    sessionOptions,
    updateSessionOptions,
    isRecurrenceEndValid,
    dateRangeError,
    isValid,
    isPending,
    submit: handleSubmit,
    saveConfirmOpen,
    setSaveConfirmOpen,
    confirmSave: handleSaveConfirm,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    deleteDialogProps,
    discardSource,
    tryClose: handleTryClose,
    confirmDiscard: handleDiscardConfirm,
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

  useEffect(() => {
    hasChangesRef.current = hasChanges;
    requestCloseRef.current = () => handleTryClose('close');
    return () => {
      hasChangesRef.current = false;
      requestCloseRef.current = null;
    };
  });

  return (
    <>
      {/* Header */}
      <div className="bg-background flex h-[96px] shrink-0 items-center justify-between pr-[10px] pl-700">
        <h2 className="typo-h3 text-text-normal m-0">세션 수정</h2>
        <div className="flex items-center gap-200">
          <CustomAlertDialog
            open={deleteConfirmOpen}
            onOpenChange={setDeleteConfirmOpen}
            placement="below-right"
            {...deleteDialogProps}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ModalIconButton icon={AdminMeatballIcon} label="메뉴" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem destructive onSelect={() => setDeleteConfirmOpen(true)}>
                  세션 삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CustomAlertDialog>

          <DiscardConfirmArea
            open={discardSource === 'close'}
            onOpenChange={closeDiscardAlert('close')}
            onConfirm={handleDiscardConfirm}
            placement="below-right"
          >
            <ModalIconButton
              icon={AdminCloseIcon}
              label="닫기"
              onClick={() => handleTryClose('close')}
            />
          </DiscardConfirmArea>
        </div>
      </div>

      {/* Body */}
      <div className="scrollbar-none tablet:px-700 min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-400 [-webkit-overflow-scrolling:touch]">
        <ScheduleFormBody
          form={form}
          onFormChange={updateForm}
          titleLabel="세션 제목"
          titlePlaceholder="예 : 7기 정기 모임"
          afterTitle={
            SESSION_OPTION_EDIT_ENABLED && (
              <CardinalSelectField
                value={sessionOptions.cardinal}
                onChange={(cardinal) => updateSessionOptions({ cardinal })}
              />
            )
          }
          dateRangeError={dateRangeError}
          afterDateRange={
            SESSION_OPTION_EDIT_ENABLED && (
              <SessionRecurrenceFields
                form={form}
                options={sessionOptions}
                onChange={updateSessionOptions}
                currentRecurrenceType={detail.recurrenceType ?? 'NONE'}
                canChangeRecurrenceType={canChangeRecurrenceType}
                isRecurrenceEndValid={isRecurrenceEndValid}
              />
            )
          }
        />
      </div>

      {/* Footer */}
      <div className={SCHEDULE_MODAL_FOOTER_CLASS}>
        <DiscardConfirmArea
          open={discardSource === 'cancel'}
          onOpenChange={closeDiscardAlert('cancel')}
          onConfirm={handleDiscardConfirm}
          placement="above-right"
        >
          <Button variant="secondary" size="lg" onClick={() => handleTryClose('cancel')}>
            취소
          </Button>
        </DiscardConfirmArea>
        {/* 저장 + 반복 세션 저장 확인 alert */}
        <CustomAlertDialog
          open={saveConfirmOpen}
          onOpenChange={setSaveConfirmOpen}
          title="이 변경사항을 어떻게 저장할까요?"
          description={saveAllError}
          actionLabel="이 세션 일정만 저장"
          onAction={() => handleSaveConfirm('this')}
          secondActionLabel={saveAllError ? undefined : '이후 모든 세션 일정에 대해 저장'}
          onSecondAction={() => handleSaveConfirm('all')}
          placement="above-right"
          tone="primary"
        >
          <Button
            variant="primary"
            size="lg"
            disabled={!isValid || isPending}
            onClick={handleSubmit}
          >
            저장
          </Button>
        </CustomAlertDialog>
      </div>

      {/* CLOSED 세션 포함 시 force=true 재요청 동의 (modal 위에 overlay) */}
      {forceConfirmDialog}
    </>
  );
}

export { EditSessionModalContent, type EditSessionModalContentProps };
