'use client';

import { useEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import AdminCloseIcon from '@/assets/icons/admin/ic_admin_close.svg';
import { ModalIconButton } from '@/components/admin/modal/ModalIconButton';
import type { DiscardSource } from '@/hooks/admin/useEditScheduleForm';
import { SCHEDULE_MODAL_FOOTER_CLASS } from './constants';
import { DiscardConfirmArea } from './DiscardConfirmArea';

interface CreateModalLayoutProps {
  title: string;
  hasChanges: boolean;
  onClose: () => void;
  saveDisabled: boolean;
  onSave: () => void;
  /** 저장할 수 없는 이유. 입력 영역 아래에 항상 보이도록 스크롤 영역 밖에 표시 */
  errorMessage?: string;
  /** 모달 바깥 클릭을 막을지 모달 셸에 알려주는 ref */
  hasChangesRef: RefObject<boolean>;
  /** ESC 등 모달 셸의 닫기 요청을 폐기 확인으로 연결하는 ref */
  requestCloseRef: RefObject<(() => void) | null>;
  children: ReactNode;
}

/** PC 일정·세션 생성 모달의 헤더·폼·하단 버튼. 입력한 내용이 있으면 닫기 전에 폐기 확인 */
function CreateModalLayout({
  title,
  hasChanges,
  onClose,
  saveDisabled,
  onSave,
  errorMessage,
  hasChangesRef,
  requestCloseRef,
  children,
}: CreateModalLayoutProps) {
  const [discardSource, setDiscardSource] = useState<DiscardSource | null>(null);

  const tryClose = (source: DiscardSource) => {
    if (hasChanges) setDiscardSource(source);
    else onClose();
  };

  const closeDiscardAlert = (source: DiscardSource) => (next: boolean) => {
    if (!next && discardSource === source) setDiscardSource(null);
  };

  const confirmDiscard = () => {
    setDiscardSource(null);
    onClose();
  };

  useEffect(() => {
    hasChangesRef.current = hasChanges;
    requestCloseRef.current = () => tryClose('close');
    return () => {
      hasChangesRef.current = false;
      requestCloseRef.current = null;
    };
  });

  return (
    <>
      <div className="bg-background flex h-[96px] shrink-0 items-center justify-between pr-[10px] pl-700">
        <h2 className="typo-h3 text-text-normal m-0">{title}</h2>
        <DiscardConfirmArea
          open={discardSource === 'close'}
          onOpenChange={closeDiscardAlert('close')}
          onConfirm={confirmDiscard}
          placement="below-right"
        >
          <ModalIconButton icon={AdminCloseIcon} label="닫기" onClick={() => tryClose('close')} />
        </DiscardConfirmArea>
      </div>

      <div className="scrollbar-none min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-700 [-webkit-overflow-scrolling:touch]">
        {children}
      </div>

      {errorMessage && (
        <p role="alert" className="typo-caption2 text-state-error shrink-0 px-700 pb-400">
          {errorMessage}
        </p>
      )}

      <div className={SCHEDULE_MODAL_FOOTER_CLASS}>
        <DiscardConfirmArea
          open={discardSource === 'cancel'}
          onOpenChange={closeDiscardAlert('cancel')}
          onConfirm={confirmDiscard}
          placement="above-right"
        >
          <Button variant="secondary" size="lg" onClick={() => tryClose('cancel')}>
            취소
          </Button>
        </DiscardConfirmArea>
        <Button variant="primary" size="lg" disabled={saveDisabled} onClick={onSave}>
          저장
        </Button>
      </div>
    </>
  );
}

export { CreateModalLayout, type CreateModalLayoutProps };
