'use client';

import { useRef, useState, type ReactNode } from 'react';

import AdminCheckboxIcon from '@/assets/icons/admin/ic_admin_checkbox.svg';
import AdminCloseIcon from '@/assets/icons/admin/ic_admin_close.svg';
import AdminUncheckboxIcon from '@/assets/icons/admin/ic_admin_uncheckbox.svg';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SuffixInput } from '@/components/ui/SuffixInput';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { useReopenDraftForm } from '@/hooks/draft/useReopenDraftForm';

const ADD_CARDINAL_DRAFT_FORM = 'cardinal-add';

interface AddCardinalModalProps {
  children: ReactNode;
  /** 추가에 성공하면 `onSuccess`를 호출해야 모달이 닫힘 */
  onSubmit?: (data: { cardinal: number; isCurrent: boolean }, onSuccess: () => void) => void;
  isSubmitting?: boolean;
}

function AddCardinalModal({ children, onSubmit, isSubmitting = false }: AddCardinalModalProps) {
  const [open, setOpen] = useState(false);
  const [cardinal, setCardinal] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);

  // 저장 응답이 늦게 와도 그 뒤에 다시 연 모달은 닫지 않기 위한 열기 회차
  const openSessionRef = useRef(0);

  const resetForm = () => {
    setCardinal('');
    setIsCurrent(false);
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) openSessionRef.current += 1;
    else resetForm();
  };

  useReopenDraftForm({
    owner: 'cardinal-add',
    target: open ? true : null,
    getFormName: () => ADD_CARDINAL_DRAFT_FORM,
    onReopen: () => setOpen(true),
  });
  useFormDraft({
    form: ADD_CARDINAL_DRAFT_FORM,
    enabled: open,
    value: cardinal || isCurrent ? { cardinal, isCurrent } : null,
    onRestore: (draft) => {
      setCardinal(draft.cardinal);
      setIsCurrent(draft.isCurrent);
    },
  });

  const isValid = cardinal !== '' && !isSubmitting;

  const handleSubmit = () => {
    if (!isValid) return;
    // 실패하면 입력값이 남도록 성공한 뒤에만 닫음
    const session = openSessionRef.current;
    onSubmit?.({ cardinal: Number(cardinal), isCurrent }, () => {
      if (openSessionRef.current === session) handleOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        showCloseButton={false}
        adminMobileFullscreen={false}
        className="bg-container-neutral max-tablet:w-[320px] flex w-[440px] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-lg p-0"
      >
        <div className="flex items-center justify-between px-500 py-400">
          <DialogTitle className="typo-sub1 text-text-strong">새로운 기수 추가</DialogTitle>
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="flex cursor-pointer items-center justify-center rounded-sm p-200"
            aria-label="닫기"
          >
            <Icon src={AdminCloseIcon} size={24} className="text-icon-normal" alt="닫기버튼" />
          </button>
        </div>

        <div className="flex flex-col gap-300 px-500 pb-600">
          <p className="typo-body1 text-text-normal">추가할 새로운 기수를 작성해주세요</p>
          <SuffixInput
            suffix="기"
            stepper
            min={1}
            aria-label="기수"
            type="text"
            inputMode="numeric"
            value={cardinal}
            onStepChange={(next) => setCardinal(String(next))}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              if (v === '' || Number(v) > 0) setCardinal(v);
            }}
          />

          <div className="flex items-center justify-between pt-400">
            <button
              aria-pressed={isCurrent}
              aria-label="현재 진행 중 여부 토글"
              type="button"
              className="flex cursor-pointer items-center gap-200"
              onClick={() => setIsCurrent(!isCurrent)}
            >
              <Icon
                src={isCurrent ? AdminCheckboxIcon : AdminUncheckboxIcon}
                alt={isCurrent ? '선택됨' : '선택 안됨'}
                size={24}
                className={!isCurrent ? 'text-icon-disabled' : undefined}
              />
              <span className="typo-body1 text-text-normal">현재 진행 중</span>
            </button>
            <Button
              variant="primary"
              size="md"
              className="rounded-md px-400"
              disabled={!isValid}
              onClick={handleSubmit}
            >
              저장
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { AddCardinalModal, type AddCardinalModalProps };
