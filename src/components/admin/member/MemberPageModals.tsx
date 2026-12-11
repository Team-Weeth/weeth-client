'use client';

import { useEffect, useRef, useState } from 'react';

import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import type { TopBarAction } from '@/constants/admin/memberTopBar.constants';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useLastTarget } from '@/hooks/useLastTarget';
import type { ClubMemberRole, Member } from '@/types/admin/member';
import {
  getMemberCardinalNumbers,
  type CardinalChangeRequest,
} from '@/utils/admin/memberPageUtils';
import { ChangeCardinalsModal } from './modal/ChangeCardinalsModal';
import { MemberDetailBottomSheet } from './modal/MemberDetailBottomSheet';
import { MemberDetailModal } from './modal/MemberDetailModal';
import { ChangePositionModal } from './modal/ChangePositionModal';
import { PositionOptionsEmptyDialog } from './modal/PositionOptionsEmptyDialog';
import { useUpdateMemberPosition } from '@/hooks/mutations/admin/useAdminPositionMutations';
import { usePositionChangeGuard } from './hooks/usePositionChangeGuard';

interface ForceConfirmState {
  requests: CardinalChangeRequest[];
}

/** 멤버 상세에서 이어서 여는 변경 화면 */
type DetailStep =
  | { type: 'position' }
  | { type: 'cardinals' }
  | { type: 'confirm'; action: TopBarAction };

const DETAIL_BOTTOM_SHEET_EXIT_DELAY_MS = 500;

interface MemberPageModalsProps {
  /** 상세를 볼 멤버. 변경 화면이 열려 있는 동안에도 유지해야 끝난 뒤 상세로 돌아올 수 있음 */
  detailMember: Member | null;
  forceConfirm: ForceConfirmState | null;
  isLead: boolean;
  onCloseDetail: () => void;
  onCloseForceConfirm: () => void;
  onConfirmForceChange: () => void;
  onBan: (clubMemberIds: number[]) => void;
  onRestore: (clubMemberIds: number[]) => void;
  onChangeRole: (clubMemberIds: number[], memberRole: ClubMemberRole) => void;
  onChangeCardinals: (clubMemberIds: number[], cardinalIds: number[]) => Promise<void>;
  onTransferLead: (clubMemberId: number) => void;
}

/**
 * 멤버 상세와, 상세에서 이어지는 권한·포지션·기수 변경 화면.
 * 변경 화면이 열리면 상세를 잠시 숨기고, 저장하거나 취소하면 다시 보여줌
 */
function MemberPageModals({
  detailMember,
  forceConfirm,
  isLead,
  onCloseDetail,
  onCloseForceConfirm,
  onConfirmForceChange,
  onBan,
  onRestore,
  onChangeRole,
  onChangeCardinals,
  onTransferLead,
}: MemberPageModalsProps) {
  const {
    options: positionOptions,
    ensureOptions: ensurePositionOptions,
    emptyDialogProps: positionEmptyDialogProps,
  } = usePositionChangeGuard();
  const { mutate: updatePosition } = useUpdateMemberPosition();
  const isMobile = useIsMobile();
  const [step, setStep] = useState<DetailStep | null>(null);
  const [isDetailHidden, setIsDetailHidden] = useState(false);
  const [isSavingCardinals, setIsSavingCardinals] = useState(false);
  const stepTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 바텀시트가 닫히는 애니메이션 동안에도 내용 유지
  const displayedMember = useLastTarget(detailMember);

  const isDetailOpen =
    detailMember !== null &&
    !isDetailHidden &&
    !isSavingCardinals &&
    forceConfirm === null &&
    !positionEmptyDialogProps.open;

  useEffect(
    () => () => {
      if (stepTimeoutRef.current) clearTimeout(stepTimeoutRef.current);
    },
    [],
  );

  const hideDetailThen = (openStep: () => void) => {
    setIsDetailHidden(true);
    if (!isMobile) {
      openStep();
      return;
    }
    // 바텀시트는 다이얼로그보다 위 레이어라 완전히 닫힌 뒤에 열어야 가려지지 않음
    if (stepTimeoutRef.current) clearTimeout(stepTimeoutRef.current);
    stepTimeoutRef.current = setTimeout(openStep, DETAIL_BOTTOM_SHEET_EXIT_DELAY_MS);
  };

  const returnToDetail = () => {
    setStep(null);
    setIsDetailHidden(false);
  };

  const handleCardinalsSubmit = async (cardinalIds: number[]) => {
    if (!detailMember) return;
    // 출석 기록 확인창이 이어서 뜰 수 있어 응답을 받은 뒤에 상세 표시
    setIsSavingCardinals(true);
    await onChangeCardinals([detailMember.clubMemberId], cardinalIds);
    setIsSavingCardinals(false);
  };

  const nextDetailRole: ClubMemberRole = detailMember?.memberRole === 'ADMIN' ? 'USER' : 'ADMIN';
  const DetailView = isMobile ? MemberDetailBottomSheet : MemberDetailModal;

  return (
    <>
      <DetailView
        open={isDetailOpen}
        onOpenChange={(open) => {
          if (!open) onCloseDetail();
        }}
        member={displayedMember}
        onBan={detailMember ? () => onBan([detailMember.clubMemberId]) : undefined}
        onRestore={detailMember ? () => onRestore([detailMember.clubMemberId]) : undefined}
        onChangeRole={
          detailMember ? () => onChangeRole([detailMember.clubMemberId], nextDetailRole) : undefined
        }
        onTransferLead={
          isLead && detailMember ? () => onTransferLead(detailMember.clubMemberId) : undefined
        }
        onChangePosition={() =>
          hideDetailThen(() => {
            // 옵션이 없거나 불러오지 못하면 안내만 띄우고 상세로 복귀
            if (ensurePositionOptions()) setStep({ type: 'position' });
            else setIsDetailHidden(false);
          })
        }
        onChangeCardinals={() => hideDetailThen(() => setStep({ type: 'cardinals' }))}
        onActionRequest={(action) => hideDetailThen(() => setStep({ type: 'confirm', action }))}
      />

      <ChangePositionModal
        open={step?.type === 'position' && detailMember !== null}
        onOpenChange={(open) => {
          if (!open) returnToDetail();
        }}
        memberCount={1}
        memberName={detailMember?.name}
        currentOption={detailMember?.positionOption}
        options={positionOptions}
        onSubmit={(option) => {
          if (detailMember) updatePosition({ clubMemberId: detailMember.clubMemberId, option });
        }}
      />

      <PositionOptionsEmptyDialog {...positionEmptyDialogProps} />

      <ChangeCardinalsModal
        open={step?.type === 'cardinals' && detailMember !== null}
        onOpenChange={(open) => {
          if (!open) returnToDetail();
        }}
        overline={detailMember ? `'${detailMember.name}'의 기수를 선택하세요` : '멤버 기수 변경'}
        memberCardinals={detailMember ? [getMemberCardinalNumbers(detailMember.cardinal)] : []}
        onSubmit={handleCardinalsSubmit}
      />

      <AlertDialog
        open={forceConfirm !== null}
        onOpenChange={(open) => {
          if (!open) onCloseForceConfirm();
        }}
        status="danger"
        title={`출석 기록이 있는\n기수가 포함되어 있습니다.`}
        description={'그래도 변경하시겠어요?\n출석/결석 기록도 함께 삭제됩니다.'}
      >
        <AlertDialogAction onClick={onConfirmForceChange}>변경</AlertDialogAction>
        <AlertDialogCancel>취소</AlertDialogCancel>
      </AlertDialog>

      {step?.type === 'confirm' && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) returnToDetail();
          }}
          status={step.action.id === 'ban' ? 'danger' : 'default'}
          title={step.action.title}
          description={step.action.description}
        >
          <AlertDialogAction onClick={step.action.handler}>
            {step.action.id === 'ban' ? '추방' : '확인'}
          </AlertDialogAction>
          <AlertDialogCancel>취소</AlertDialogCancel>
        </AlertDialog>
      )}
    </>
  );
}

export { MemberPageModals, type ForceConfirmState, type MemberPageModalsProps };
