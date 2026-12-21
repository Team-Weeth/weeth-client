'use client';

import { Button } from '@/components/ui/Button';
import { ScheduleFormBody } from '@/components/admin/schedule/modal/ScheduleFormBody';
import { useCreateScheduleForm } from '@/hooks/admin/useCreateScheduleForm';
import { SCHEDULE_MODAL_FOOTER_CLASS } from './constants';

interface CreateGeneralScheduleFormProps {
  cardinalNumber: number | null;
  onClose: () => void;
}

function CreateGeneralScheduleForm({ cardinalNumber, onClose }: CreateGeneralScheduleFormProps) {
  const { form, updateForm, isValid, isPending, submit } = useCreateScheduleForm({
    cardinalNumber,
    onClose,
  });

  return (
    <>
      <div className="scrollbar-none min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-700 [-webkit-overflow-scrolling:touch]">
        <ScheduleFormBody
          form={form}
          onFormChange={updateForm}
          titleLabel="일정 제목"
          titlePlaceholder="ex)중간고사 기간"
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

export { CreateGeneralScheduleForm, type CreateGeneralScheduleFormProps };
