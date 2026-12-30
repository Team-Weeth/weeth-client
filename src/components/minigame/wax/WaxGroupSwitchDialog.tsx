'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/** 이미 팀이 있는 사람이 다른 팀 링크로 들어왔을 때 바꿀지 확인 */
export function WaxGroupSwitchDialog({
  open,
  currentName,
  invitedName,
  onSwitch,
  onKeep,
}: {
  open: boolean;
  /** 지금 팀의 이름을 아직 확인하지 못했으면 null */
  currentName: string | null;
  invitedName: string;
  onSwitch: () => void;
  onKeep: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onKeep()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>초대받은 팀으로 바꿀까요?</AlertDialogTitle>
          <AlertDialogDescription className="break-keep">
            {currentName && (
              <>
                지금 팀: <strong className="text-text-strong">{currentName}</strong>
                <br />
              </>
            )}
            초대받은 팀: <strong className="text-brand-primary">{invitedName}</strong>
            <br />
            바꿔도 지금 팀에 쌓은 기록은 그대로 남아요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={onSwitch}>팀 바꾸기</AlertDialogAction>
          <AlertDialogCancel>지금 팀 유지하기</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
