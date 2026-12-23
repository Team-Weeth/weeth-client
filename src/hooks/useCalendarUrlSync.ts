import { useEffect, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { copyTextToClipboard } from '@/utils/shared/clipboard';
import { useCalendarSelectedSchedule } from '@/stores/useCalendarStore';
import type { ScheduleDetail } from '@/types/calendar';

function useCalendarUrlSync(
  openScheduleDetail: (s: ScheduleDetail) => void,
  closeScheduleDetail: () => void,
  reset: () => void,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedSchedule = useCalendarSelectedSchedule();
  // 닫은 뒤 주소가 바뀌기 전까지 이전 주소로 상세가 다시 열리지 않도록 닫은 시점의 쿼리 보관
  const closedQueryRef = useRef<string | null>(null);

  // 딥링크: searchParams 변경 시 URL 파라미터로 일정 상세 동기화
  useEffect(() => {
    if (closedQueryRef.current === searchParams.toString()) return;
    closedQueryRef.current = null;

    const idParam = searchParams.get('id');
    const typeParam = searchParams.get('type');
    if (idParam && (typeParam === 'SESSION' || typeParam === 'EVENT')) {
      const id = Number(idParam);
      if (!Number.isSafeInteger(id) || id <= 0) {
        closeScheduleDetail();
        return;
      }
      if (selectedSchedule?.id === id) return;
      openScheduleDetail({ id, type: typeParam, title: '', start: '', end: '' });
    } else {
      closeScheduleDetail();
    }
  }, [searchParams, openScheduleDetail, closeScheduleDetail, selectedSchedule]);

  const buildUrlWithoutSchedule = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('id');
    params.delete('type');
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const handleOpenScheduleDetail = (schedule: ScheduleDetail) => {
    openScheduleDetail(schedule);
    const params = new URLSearchParams(searchParams.toString());
    params.set('id', String(schedule.id));
    params.set('type', schedule.type);
    router.replace(`${pathname}?${params.toString()}`);
  };

  const keepClosedUntilUrlChanges = () => {
    if (searchParams.has('id')) closedQueryRef.current = searchParams.toString();
  };

  const handleCloseScheduleDetail = () => {
    keepClosedUntilUrlChanges();
    closeScheduleDetail();
    router.replace(buildUrlWithoutSchedule());
  };

  const handleReset = () => {
    keepClosedUntilUrlChanges();
    reset();
    router.replace(buildUrlWithoutSchedule());
  };

  const handleShare = () => {
    copyTextToClipboard(window.location.href, { successMessage: '일정 링크가 복사되었습니다.' });
  };

  return {
    handleOpenScheduleDetail,
    handleCloseScheduleDetail,
    handleReset,
    handleShare,
  };
}

export { useCalendarUrlSync };
