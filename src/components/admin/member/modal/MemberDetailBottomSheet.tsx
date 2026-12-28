'use client';

import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { BottomSheet } from '@/components/ui/bottom-sheet/BottomSheet';
import { Button } from '@/components/ui/Button';
import {
  getTopBarActions,
  hasBannedTarget,
  isMemberStateAction,
} from '@/constants/admin/memberTopBar.constants';
import { cn } from '@/lib/cn';
import type { TopBarAction } from '@/constants/admin/memberTopBar.constants';
import type { Member } from '@/types/admin/member';
import {
  MemberActivityInfoCard,
  MemberDetailSummary,
  MemberPersonalInfoCard,
} from './MemberDetailSections';

const ACTION_BUTTON_CLASS = 'bg-neutral-0 rounded-sm hover:bg-neutral-100 active:bg-neutral-100';

interface MemberDetailBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: Member | null;
  onApprove?: () => void;
  onChangeRole?: () => void;
  onBan?: () => void;
  onRestore?: () => void;
  onChangeCardinals?: () => void;
  onChangePosition?: () => void;
  onTransferLead?: () => void;
  onActionRequest?: (action: TopBarAction) => void;
}

function MemberDetailBottomSheet({
  open,
  onOpenChange,
  member,
  onApprove,
  onChangeRole,
  onBan,
  onRestore,
  onChangeCardinals,
  onChangePosition,
  onTransferLead,
  onActionRequest,
}: MemberDetailBottomSheetProps) {
  if (!member) return null;

  const targetRole = member.memberRole === 'ADMIN' ? 'USER' : 'ADMIN';
  const targetBanAction = member.status === 'BANNED' ? 'restore' : 'ban';
  // 추방된 멤버는 복구만 가능
  const isChangeDisabled = hasBannedTarget(targetBanAction);
  const actions = getTopBarActions({
    selectedCount: 1,
    targetRole,
    targetBanAction,
    onApprove,
    onChangeRole,
    onBan,
    onRestore,
    onTransferLead,
  });

  // 유저 추방/복구는 다른 변경 버튼과 구분해 마지막 줄 오른쪽 끝에 배치
  const memberStateAction = actions.find(isMemberStateAction);
  const mainActions = actions.filter((action) => action !== memberStateAction);

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="멤버 상세"
      expandable
      initialSnapHeight={620}
      topGap={40}
      closeThreshold={0.12}
      scrollLockTimeout={150}
      showCancelButton={false}
      bodyClassName="flex flex-col gap-400 px-400 py-400"
      footerClassName="border-line border-t bg-neutral-200 px-400 pt-300 pb-600"
      footer={
        <div className="flex flex-col gap-400">
          <div className="flex flex-wrap gap-200">
            {mainActions.map((action) => (
              <MemberDetailActionButton
                key={action.id}
                action={action}
                onActionRequest={onActionRequest}
              />
            ))}

            {onChangePosition && (
              <Button
                variant="secondary"
                size="md"
                className={ACTION_BUTTON_CLASS}
                disabled={isChangeDisabled}
                onClick={onChangePosition}
              >
                포지션 변경
              </Button>
            )}

            {onChangeCardinals && (
              <Button
                variant="secondary"
                size="md"
                className={ACTION_BUTTON_CLASS}
                disabled={isChangeDisabled}
                onClick={onChangeCardinals}
              >
                기수 변경
              </Button>
            )}

            {memberStateAction && (
              <MemberDetailActionButton
                action={memberStateAction}
                onActionRequest={onActionRequest}
                className="ml-auto"
              />
            )}
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full rounded-md"
            onClick={() => onOpenChange(false)}
          >
            완료
          </Button>
        </div>
      }
    >
      <MemberDetailSummary
        member={member}
        avatarSize={64}
        className="bg-neutral-200 px-400 py-300"
      />
      <MemberPersonalInfoCard member={member} />
      <MemberActivityInfoCard member={member} />
    </BottomSheet>
  );
}

interface MemberDetailActionButtonProps {
  action: TopBarAction;
  onActionRequest?: (action: TopBarAction) => void;
  className?: string;
}

function MemberDetailActionButton({
  action,
  onActionRequest,
  className,
}: MemberDetailActionButtonProps) {
  const button = (
    <Button
      variant="secondary"
      size="md"
      className={cn(ACTION_BUTTON_CLASS, action.id === 'ban' && 'text-state-error', className)}
      disabled={action.disabled}
      onClick={() => onActionRequest?.(action)}
    >
      {action.label}
    </Button>
  );

  if (onActionRequest) return button;

  return (
    <AlertDialog
      status={action.id === 'ban' ? 'danger' : 'default'}
      title={action.title}
      description={action.description}
      trigger={button}
    >
      <AlertDialogAction onClick={action.handler}>
        {action.id === 'ban' ? '추방' : '확인'}
      </AlertDialogAction>
      <AlertDialogCancel>취소</AlertDialogCancel>
    </AlertDialog>
  );
}

export { MemberDetailBottomSheet, type MemberDetailBottomSheetProps };
