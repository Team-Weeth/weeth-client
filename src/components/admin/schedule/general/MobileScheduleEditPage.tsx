'use client';

import {
  MobileEditPageError,
  MobileEditPageLayout,
  MobileEditPageLoading,
  MobileEditSaveButton,
} from '@/components/admin/schedule/general/MobileEditPageLayout';
import { CardinalReadOnlyField } from '@/components/admin/schedule/general/SessionOptionFields';
import { ScheduleDeleteAlertDialog } from '@/components/admin/schedule/modal/ScheduleDeleteAlertDialog';
import { ScheduleEditBoundary } from '@/components/admin/schedule/modal/ScheduleEditBoundary';
import { ScheduleFormBody } from '@/components/admin/schedule/modal/ScheduleFormBody';
import { useEditScheduleForm } from '@/hooks/admin/useEditScheduleForm';
import type { Schedule } from '@/types/admin/schedule';

const TITLE = '일반 일정 수정';

interface MobileScheduleEditPageProps {
  schedule: Schedule;
  onClose: () => void;
  onDelete: (schedule: Schedule) => void;
  className?: string;
}

/** 모바일 일반 일정 수정 페이지 (Figma 16148:103709). PC는 같은 로직의 EditScheduleModal을 쓴다. */
function MobileScheduleEditPage({
  schedule,
  onClose,
  onDelete,
  className,
}: MobileScheduleEditPageProps) {
  return (
    <ScheduleEditBoundary
      scheduleId={schedule.id}
      scheduleType="EVENT"
      fallback={<MobileEditPageLoading title={TITLE} onBack={onClose} />}
      renderError={(notice) => (
        <MobileEditPageError title={TITLE} onBack={onClose}>
          {notice}
        </MobileEditPageError>
      )}
    >
      <MobileScheduleEditPageContent
        scheduleId={schedule.id}
        onClose={onClose}
        onDelete={onDelete}
        className={className}
      />
    </ScheduleEditBoundary>
  );
}

interface MobileScheduleEditPageContentProps {
  scheduleId: number;
  onClose: () => void;
  onDelete: (schedule: Schedule) => void;
  className?: string;
}

function MobileScheduleEditPageContent({
  scheduleId,
  onClose,
  onDelete,
  className,
}: MobileScheduleEditPageContentProps) {
  const {
    detail,
    form,
    updateForm,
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
  } = useEditScheduleForm({ scheduleId, onClose, onDelete });

  return (
    <MobileEditPageLayout
      className={className}
      title={TITLE}
      onBack={() => tryClose('close')}
      discardOpen={discardSource === 'close'}
      onDiscardOpenChange={closeDiscardAlert('close')}
      onDiscardConfirm={confirmDiscard}
      onDeleteSelect={() => setDeleteConfirmOpen(true)}
      renderMenu={(menu) => (
        <>
          {menu}
          <ScheduleDeleteAlertDialog
            open={deleteConfirmOpen}
            onOpenChange={setDeleteConfirmOpen}
            onConfirm={confirmDelete}
          />
        </>
      )}
      footer={<MobileEditSaveButton disabled={!isValid || isPending} onClick={submit} />}
    >
      <ScheduleFormBody
        className="py-0"
        variant="page"
        form={form}
        onFormChange={updateForm}
        titleLabel="일정 제목"
        titlePlaceholder="예 : 중간고사 기간"
        afterTitle={<CardinalReadOnlyField value={detail.cardinal} />}
      />
    </MobileEditPageLayout>
  );
}

export { MobileScheduleEditPage, type MobileScheduleEditPageProps };
