'use client';

import type { RefObject } from 'react';
import { CreateModalLayout } from '@/components/admin/schedule/modal/CreateModalLayout';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';

interface CreateSessionScheduleFormProps {
  onClose: () => void;
  hasChangesRef: RefObject<boolean>;
  requestCloseRef: RefObject<(() => void) | null>;
}

function CreateSessionScheduleForm({
  onClose,
  hasChangesRef,
  requestCloseRef,
}: CreateSessionScheduleFormProps) {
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

  return (
    <CreateModalLayout
      title="세션 생성"
      hasChanges={hasChanges}
      onClose={onClose}
      saveDisabled={!isValid || isPending}
      onSave={submit}
      hasChangesRef={hasChangesRef}
      requestCloseRef={requestCloseRef}
    >
      <SessionScheduleForm
        form={form}
        onFormChange={updateForm}
        session={session}
        onSessionChange={updateSession}
        isRecurrenceEndValid={isRecurrenceEndValid}
        cardinals={cardinals}
        selectedCardinal={selectedCardinal}
      />
    </CreateModalLayout>
  );
}

export { CreateSessionScheduleForm, type CreateSessionScheduleFormProps };
