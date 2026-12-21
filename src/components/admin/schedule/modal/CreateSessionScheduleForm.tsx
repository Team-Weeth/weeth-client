'use client';

import { Button } from '@/components/ui/Button';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';
import { SCHEDULE_MODAL_FOOTER_CLASS } from './constants';

interface CreateSessionScheduleFormProps {
  onClose: () => void;
}

function CreateSessionScheduleForm({ onClose }: CreateSessionScheduleFormProps) {
  const {
    form,
    updateForm,
    session,
    updateSession,
    cardinals,
    selectedCardinal,
    isRecurrenceEndValid,
    isValid,
    isPending,
    submit,
  } = useCreateSessionForm({ onClose });

  return (
    <>
      <div className="scrollbar-none min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-700 [-webkit-overflow-scrolling:touch]">
        <SessionScheduleForm
          form={form}
          onFormChange={updateForm}
          session={session}
          onSessionChange={updateSession}
          isRecurrenceEndValid={isRecurrenceEndValid}
          cardinals={cardinals}
          selectedCardinal={selectedCardinal}
        />
      </div>

      <div className={SCHEDULE_MODAL_FOOTER_CLASS}>
        <Button variant="secondary" size="lg" onClick={onClose}>
          취소
        </Button>
        <Button variant="primary" size="lg" disabled={!isValid || isPending} onClick={submit}>
          저장
        </Button>
      </div>
    </>
  );
}

export { CreateSessionScheduleForm, type CreateSessionScheduleFormProps };
