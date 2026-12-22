'use client';

import type { RefObject } from 'react';
import { CardinalSelectField } from '@/components/admin/schedule/general/CardinalSelectField';
import { CreateModalLayout } from '@/components/admin/schedule/modal/CreateModalLayout';
import { ScheduleFormBody } from '@/components/admin/schedule/modal/ScheduleFormBody';
import { NO_CARDINAL_MESSAGE } from '@/constants/admin/schedule.constants';
import { useCreateScheduleForm } from '@/hooks/admin/useCreateScheduleForm';

interface CreateGeneralScheduleFormProps {
  cardinalNumber: number | null;
  onClose: () => void;
  hasChangesRef: RefObject<boolean>;
  requestCloseRef: RefObject<(() => void) | null>;
}

function CreateGeneralScheduleForm({
  cardinalNumber,
  onClose,
  hasChangesRef,
  requestCloseRef,
}: CreateGeneralScheduleFormProps) {
  const {
    form,
    updateForm,
    cardinal,
    setCardinal,
    hasChanges,
    hasNoCardinal,
    isValid,
    isPending,
    submit,
  } = useCreateScheduleForm({ cardinalNumber, onClose });

  return (
    <CreateModalLayout
      title="일반 일정 생성"
      hasChanges={hasChanges}
      onClose={onClose}
      saveDisabled={!isValid || isPending}
      onSave={submit}
      errorMessage={hasNoCardinal ? NO_CARDINAL_MESSAGE : undefined}
      hasChangesRef={hasChangesRef}
      requestCloseRef={requestCloseRef}
    >
      <ScheduleFormBody
        form={form}
        onFormChange={updateForm}
        titleLabel="일정 제목"
        titlePlaceholder="ex)중간고사 기간"
        afterTitle={<CardinalSelectField value={cardinal} onChange={setCardinal} />}
      />
    </CreateModalLayout>
  );
}

export { CreateGeneralScheduleForm, type CreateGeneralScheduleFormProps };
