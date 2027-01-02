'use client';

import { useEffect, useRef } from 'react';
import {
  trackProfileEditExit,
  trackProfileEditOpen,
  trackProfileEditSave,
  type ProfileEditEntryPoint,
  type ProfileEditScreen,
} from '@/lib/analytics/profileEditEvents';

interface UseProfileEditTrackingParams {
  clubId: string;
  screen: ProfileEditScreen;
  entryPoint: ProfileEditEntryPoint;
  /** 수정 화면이 열려 있고 프로필도 불러온 상태. true인 동안을 수정 한 번으로 계산 */
  active: boolean;
  /** 서버에 저장된 프로필 이름 */
  savedName: string;
  /** 입력 중인 프로필 이름 */
  name: string;
  hasChanges: boolean;
}

/** 화면을 열고 닫을 때까지의 수정 한 번 */
interface EditSession {
  finished: boolean;
  /** 저장·삭제 요청의 결과를 기다리는 중인지 */
  requesting: boolean;
  /** 요청 결과를 기다리느라 미뤄 둔 exit 전송 */
  sendDeferredExit: (() => void) | null;
}

const countEmptyName = (name: string) => (name.trim() ? 0 : 1);

/**
 * 프로필만 고치는 화면(PC 모달·모바일 페이지)의 open/save/exit 이벤트.
 * 수정 한 번마다 open 하나와 save 또는 exit 하나만 전송
 */
function useProfileEditTracking({
  clubId,
  screen,
  entryPoint,
  active,
  savedName,
  name,
  hasChanges,
}: UseProfileEditTrackingParams) {
  const snapshotRef = useRef({ savedName, name, hasChanges });
  const sessionRef = useRef<EditSession | null>(null);

  useEffect(() => {
    snapshotRef.current = { savedName, name, hasChanges };
  });

  const leave = () => {
    const session = sessionRef.current;
    if (!session || session.finished || session.sendDeferredExit) return;

    const snapshot = snapshotRef.current;
    const sendExit = () => {
      session.finished = true;
      trackProfileEditExit({
        clubId,
        screen,
        wasEditing: snapshot.hasChanges,
        emptyRequiredCount: countEmptyName(snapshot.name),
      });
    };

    // 요청 중에 나가면 저장·삭제 성공 여부에 따라 이탈인지가 갈리므로 결과가 나올 때까지 보류
    if (session.requesting) session.sendDeferredExit = sendExit;
    else sendExit();
  };

  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  useEffect(() => {
    if (!active) return;

    sessionRef.current = { finished: false, requesting: false, sendDeferredExit: null };
    trackProfileEditOpen({
      clubId,
      screen,
      entryPoint,
      personalInfoIncomplete: null,
      emptyRequiredCount: countEmptyName(snapshotRef.current.savedName),
    });

    const handlePageHide = () => leaveRef.current();
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      handlePageHide();
    };
  }, [active, clubId, entryPoint, screen]);

  /** 저장·삭제 요청 직전에 호출하고, 결과에 맞는 함수를 한 번 호출 */
  const startRequest = () => {
    // 요청 중에 닫고 다시 열어도 결과가 새 수정에 섞이지 않도록 시작 시점의 수정에 고정
    const session = sessionRef.current;
    if (session) session.requesting = true;

    return {
      saved: ({ bioAdded }: { bioAdded: boolean }) => {
        if (!session || session.finished) return;
        session.finished = true;
        trackProfileEditSave({
          clubId,
          screen,
          profileChanged: hasChanges,
          personalInfoChanged: false,
          bioAdded,
        });
      },
      /** 저장도 이탈도 아니므로 이벤트 없이 종료 */
      deleted: () => {
        if (session) session.finished = true;
      },
      failed: () => {
        if (!session) return;
        session.requesting = false;
        session.sendDeferredExit?.();
      },
    };
  };

  return { leave, startRequest };
}

export { useProfileEditTracking, type UseProfileEditTrackingParams };
