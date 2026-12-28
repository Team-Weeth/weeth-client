'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CardinalDropdown } from '@/components/admin/CardinalDropdown';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { useNavigationGuard } from '@/hooks/useNavigationGuard';
import { useCardinalSelector } from '@/hooks/useCardinalSelector';
import { useFlattenedSessions } from '@/hooks/admin';
import { formatKoreanDate } from '@/lib/formatTime';

import { AttendanceSessionCard } from './AttendanceSessionCard';
import type { AttendanceEdit } from './useAttendanceCard';

function AttendancePageContent() {
  const {
    cardinals,
    setSelectedCardinalId,
    selectCardinalNumber,
    currentCardinalNumber,
    activeCardinal,
  } = useCardinalSelector();
  // 세션별로 저장하지 않은 변경 목록
  const [edits, setEdits] = useState<Record<number, AttendanceEdit[]>>({});
  // 복원하면 카드를 다시 마운트해 수정 상태로 시작
  const [restoreCount, setRestoreCount] = useState(0);
  const [pendingCardinalId, setPendingCardinalId] = useState<number | null>(null);
  const [cardinalDialogOpen, setCardinalDialogOpen] = useState(false);

  const isDirty = Object.keys(edits).length > 0;
  const { open, onConfirm, onCancel } = useNavigationGuard({
    enabled: isDirty,
    isDraftPreserved: true,
  });

  useFormDraft({
    form: 'attendance',
    // 다른 탭에서 기수를 바꿨어도 수정하던 세션이 보이도록 기수도 함께 보존
    value: isDirty ? { edits, cardinalNumber: currentCardinalNumber } : null,
    onRestore: (draft) => {
      selectCardinalNumber(draft.cardinalNumber);
      setEdits(draft.edits);
      setRestoreCount((count) => count + 1);
    },
  });

  const handleEditsChange = (sessionId: number, sessionEdits: AttendanceEdit[]) => {
    setEdits((prev) => {
      const next = { ...prev };
      if (sessionEdits.length > 0) next[sessionId] = sessionEdits;
      else delete next[sessionId];
      return next;
    });
  };

  const handleCardinalSelect = (id: number | null) => {
    if (isDirty) {
      setPendingCardinalId(id);
      setCardinalDialogOpen(true);
    } else {
      setSelectedCardinalId(id);
    }
  };

  const confirmCardinalChange = () => {
    setEdits({});
    setCardinalDialogOpen(false);
    if (pendingCardinalId !== null) {
      setSelectedCardinalId(pendingCardinalId);
      setPendingCardinalId(null);
    }
  };

  const cardinalNumber = activeCardinal?.cardinalNumber ?? null;
  const { sessions, isLoading } = useFlattenedSessions(cardinalNumber);

  const searchParams = useSearchParams();
  const targetSessionIdParam = searchParams.get('sessionId');
  const parsedSessionId = targetSessionIdParam ? Number(targetSessionIdParam) : NaN;
  const targetSessionId = Number.isFinite(parsedSessionId) ? parsedSessionId : null;
  const targetCardRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledRef = useRef(false);

  useEffect(() => {
    if (hasScrolledRef.current) return;
    if (targetSessionId === null) return;
    if (!sessions.some((s) => s.id === targetSessionId)) return;
    if (!targetCardRef.current) return;

    // 펼친 카드는 화면보다 길 수 있어 가운데 대신 카드 제목이 보이는 위쪽 기준으로 정렬
    targetCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    hasScrolledRef.current = true;
  }, [sessions, targetSessionId]);

  return (
    <div className="tablet:p-700 flex min-w-0 flex-col gap-400 p-400">
      <CardinalDropdown
        cardinals={cardinals}
        activeCardinal={activeCardinal}
        onSelect={handleCardinalSelect}
        onSelectAll={() => handleCardinalSelect(null)}
      />

      {isLoading ? (
        <Card className="tablet:px-600 tablet:pt-600 mt-400 gap-400 px-400 pt-400 pb-[64px]">
          <div className="w-full">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="mt-400 h-[72px] w-full rounded-md first:mt-0" />
            ))}
          </div>
        </Card>
      ) : sessions.length > 0 ? (
        <Card className="tablet:px-600 tablet:pt-600 mt-400 gap-400 px-400 pt-400 pb-[64px]">
          <div className="flex w-full flex-col gap-400">
            {sessions.map((session) => {
              const isTarget = session.id === targetSessionId;
              return (
                <div
                  key={`${session.id}-${restoreCount}`}
                  ref={isTarget ? targetCardRef : undefined}
                  className="scroll-mt-400"
                >
                  <AttendanceSessionCard
                    sessionId={session.id}
                    date={formatKoreanDate(new Date(session.start))}
                    title={session.title}
                    isCurrentWeek={session.isCurrentWeek}
                    defaultExpanded={isTarget}
                    initialEdits={edits[session.id]}
                    onEditsChange={handleEditsChange}
                  />
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="tablet:px-600 mt-400 flex items-center justify-center px-400 py-800">
          <div className="w-full text-center">
            <span className="typo-body1 text-text-alternative">등록된 정기모임이 없습니다.</span>
          </div>
        </Card>
      )}

      <AlertDialog
        open={open}
        onOpenChange={(isOpen: boolean) => {
          if (!isOpen) onCancel();
        }}
        title="변경 사항이 저장되지 않았어요"
        description={'지금 나가면 수정 중인 내용이 사라집니다.\n계속하시겠어요?'}
      >
        <AlertDialogAction onClick={onConfirm}>나가기</AlertDialogAction>
        <AlertDialogCancel onClick={onCancel}>계속 수정</AlertDialogCancel>
      </AlertDialog>

      <AlertDialog
        open={cardinalDialogOpen}
        onOpenChange={setCardinalDialogOpen}
        title="변경 사항이 저장되지 않았어요"
        description={'기수를 변경하면 수정 중인 내용이 사라집니다.\n계속하시겠어요?'}
      >
        <AlertDialogAction onClick={confirmCardinalChange}>변경하기</AlertDialogAction>
        <AlertDialogCancel>계속 수정</AlertDialogCancel>
      </AlertDialog>
    </div>
  );
}

export { AttendancePageContent };
