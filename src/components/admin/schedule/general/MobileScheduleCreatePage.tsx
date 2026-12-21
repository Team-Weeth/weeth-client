'use client';

import { useState } from 'react';
import {
  BackButton,
  MobileEditPageFrame,
  MobileEditSaveButton,
} from '@/components/admin/schedule/general/MobileEditPageLayout';
import { DiscardConfirmArea } from '@/components/admin/schedule/modal/DiscardConfirmArea';
import { ScheduleFormBody } from '@/components/admin/schedule/modal/ScheduleFormBody';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
import { TourModalHold } from '@/components/tour/TourModalHold';
import { useCreateScheduleForm } from '@/hooks/admin/useCreateScheduleForm';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';
import { useTourContext } from '@/hooks/tour/useTourContext';
import type { ScheduleType } from '@/types/admin/schedule';

interface MobileScheduleCreatePageProps {
  type: ScheduleType;
  /** 일반 일정에 저장할 기수. 세션은 폼에서 직접 선택 */
  cardinalNumber: number | null;
  onClose: () => void;
  className?: string;
}

/** 모바일 일정·세션 생성 페이지. 틀은 수정 페이지와 같고, 폼 로직은 PC의 CreateScheduleModal과 공용 */
function MobileScheduleCreatePage({
  type,
  cardinalNumber,
  ...props
}: MobileScheduleCreatePageProps) {
  return type === 'SESSION' ? (
    <SessionCreatePage {...props} />
  ) : (
    <GeneralCreatePage cardinalNumber={cardinalNumber} {...props} />
  );
}

interface GeneralCreatePageProps {
  cardinalNumber: number | null;
  onClose: () => void;
  className?: string;
}

function GeneralCreatePage({ cardinalNumber, onClose, className }: GeneralCreatePageProps) {
  const { form, updateForm, hasChanges, isValid, isPending, submit } = useCreateScheduleForm({
    cardinalNumber,
    onClose,
  });

  return (
    <CreatePageLayout
      className={className}
      title="일반 일정 생성"
      hasChanges={hasChanges}
      onClose={onClose}
      saveDisabled={!isValid || isPending}
      onSave={submit}
    >
      <ScheduleFormBody
        className="py-0"
        variant="page"
        form={form}
        onFormChange={updateForm}
        titleLabel="일정 제목"
        titlePlaceholder="예 : 중간고사 기간"
      />
    </CreatePageLayout>
  );
}

interface SessionCreatePageProps {
  onClose: () => void;
  className?: string;
}

function SessionCreatePage({ onClose, className }: SessionCreatePageProps) {
  const {
    form,
    updateForm,
    session,
    updateSession,
    cardinals,
    selectedCardinal,
    isRecurrenceEndValid,
    hasChanges,
    isValid,
    isPending,
    submit,
  } = useCreateSessionForm({ onClose });
  useTourContext('session-create', true);

  return (
    <CreatePageLayout
      className={className}
      title="세션 생성"
      hasChanges={hasChanges}
      onClose={onClose}
      saveDisabled={!isValid || isPending}
      onSave={submit}
    >
      <SessionScheduleForm
        className="py-0"
        variant="page"
        form={form}
        onFormChange={updateForm}
        session={session}
        onSessionChange={updateSession}
        isRecurrenceEndValid={isRecurrenceEndValid}
        cardinals={cardinals}
        selectedCardinal={selectedCardinal}
      />
    </CreatePageLayout>
  );
}

interface CreatePageLayoutProps {
  title: string;
  hasChanges: boolean;
  onClose: () => void;
  saveDisabled: boolean;
  onSave: () => void;
  children: React.ReactNode;
  className?: string;
}

function CreatePageLayout({
  title,
  hasChanges,
  onClose,
  saveDisabled,
  onSave,
  children,
  className,
}: CreatePageLayoutProps) {
  const [discardOpen, setDiscardOpen] = useState(false);

  return (
    <MobileEditPageFrame
      className={className}
      title={title}
      back={
        <DiscardConfirmArea
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          onConfirm={onClose}
          placement="below-left"
        >
          <BackButton onClick={() => (hasChanges ? setDiscardOpen(true) : onClose())} />
        </DiscardConfirmArea>
      }
      footer={<MobileEditSaveButton disabled={saveDisabled} onClick={onSave} />}
    >
      {/* 목록 화면이 숨겨져 페이지 투어의 대상이 없으므로 모달처럼 보류 */}
      <TourModalHold />
      {children}
    </MobileEditPageFrame>
  );
}

export { MobileScheduleCreatePage, type MobileScheduleCreatePageProps };
