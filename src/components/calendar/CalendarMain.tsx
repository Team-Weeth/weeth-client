'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { useCardinalSelector } from '@/hooks/useCardinalSelector';
import { useScrollableList } from '@/hooks/useScrollableList';
import { useIsTablet } from '@/hooks/useIsTablet';
import { useCalendarUrlSync } from '@/hooks/useCalendarUrlSync';
import { useCalendarScheduleData } from '@/hooks/queries/schedule/useCalendarScheduleData';
import { CalendarMonthPicker } from '@/components/calendar/CalendarMonthPicker';
import { CalendarMobileScheduleDetailContent } from '@/components/calendar/CalendarMobileScheduleDetailContent';
import { CalendarAttendeeListContent } from '@/components/calendar/CalendarAttendeeListContent';
import { CalendarPageHeader } from '@/components/calendar/CalendarPageHeader';
import { CalendarMobileView } from '@/components/calendar/CalendarMobileView';
import { CalendarDesktopView } from '@/components/calendar/CalendarDesktopView';
import {
  useCalendarYear,
  useCalendarMonth,
  useCalendarSelectedDate,
  useCalendarMonthPickerOpen,
  useCalendarAttendeeListOpen,
  useCalendarSelectedSchedule,
  useCalendarMemberDetailId,
  useCalendarActions,
} from '@/stores/useCalendarStore';
import { useClubId } from '@/stores';
import { WAX_EVENT_BANNER_HEIGHT } from '@/constants/waxEvent';
import { useWaxEventBannerClosed } from '@/hooks/useWaxEventDismissal';
import { useClubFeatures } from '@/providers/club-feature-provider';
import { CalendarScheduleDetailError } from '@/components/calendar/CalendarScheduleDetailError';
import { CalendarScheduleModal } from '@/components/calendar/CalendarScheduleModal';
import { MemberDetailModal } from '@/components/member/MemberDetailModal';
import { Dialog } from '@/components/ui/dialog';
import { CalendarMobileScheduleDetailContentSkeleton } from '@/components/calendar/skeleton/CalendarMobileScheduleDetailContentSkeleton';
import type { AttendeeInfo } from '@/types/calendar';

interface CalendarMainProps {
  className?: string;
}

function CalendarMain({ className }: CalendarMainProps) {
  const clubId = useClubId();
  const year = useCalendarYear();
  const month = useCalendarMonth();
  const selectedDate = useCalendarSelectedDate();
  const monthPickerOpen = useCalendarMonthPickerOpen();
  const attendeeListOpen = useCalendarAttendeeListOpen();
  const selectedSchedule = useCalendarSelectedSchedule();
  const memberDetailId = useCalendarMemberDetailId();
  const {
    toggleDate,
    goToYearMonth,
    goToYearMonthDate,
    openMonthPicker,
    closeMonthPicker,
    openScheduleDetail,
    closeScheduleDetail,
    openAttendeeList,
    closeAttendeeList,
    openMemberDetail,
    closeMemberDetail,
    reset,
  } = useCalendarActions();

  const isTablet = useIsTablet();
  const { waxEventEnabled } = useClubFeatures();
  const { closed: isWaxBannerClosed } = useWaxEventBannerClosed();
  const mobileHeaderHeight =
    64 + (waxEventEnabled && !isWaxBannerClosed ? WAX_EVENT_BANNER_HEIGHT : 0);
  const [pickerYear, setPickerYear] = useState(year);

  const { cardinals, activeCardinal, setSelectedCardinalId } = useCardinalSelector({
    autoSelectLatest: true,
    scope: 'calendar',
  });

  const { handleOpenScheduleDetail, handleCloseScheduleDetail, handleReset, handleShare } =
    useCalendarUrlSync(openScheduleDetail, closeScheduleDetail, reset);

  const {
    filteredSchedules,
    eventDates,
    activeDateStr,
    selectedDateSchedules,
    scrollKey,
    fullDetail,
    isDetailLoading,
    detailError,
  } = useCalendarScheduleData(activeCardinal?.cardinalNumber);

  // 멤버 상세에는 DialogTrigger가 없어 닫을 때 포커스를 돌려줄 버튼을 직접 보관
  const memberButtonRef = useRef<Element | null>(null);

  const handleMemberClick = ({ clubMemberId }: AttendeeInfo) => {
    if (clubMemberId == null) return;
    memberButtonRef.current = document.activeElement;
    openMemberDetail(clubMemberId);
  };

  const restoreMemberButtonFocus = (event: Event) => {
    event.preventDefault();
    if (memberButtonRef.current instanceof HTMLElement) memberButtonRef.current.focus();
  };

  const { listRef, hasScrolled, onScroll } = useScrollableList(scrollKey);

  useEffect(() => {
    if (!monthPickerOpen) return;
    const mql = window.matchMedia('(min-width: 696px)');
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches) closeMonthPicker();
    };
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [monthPickerOpen, closeMonthPicker]);

  useEffect(() => {
    return () => {
      closeScheduleDetail();
      closeMonthPicker();
    };
  }, [closeScheduleDetail, closeMonthPicker]);

  return (
    <div
      className={cn(
        'flex flex-col self-stretch',
        monthPickerOpen ? 'tablet:hidden' : 'tablet:pb-20 tablet:px-16 gap-8.75 px-450 pt-450',
        className,
      )}
    >
      {monthPickerOpen ? (
        <CalendarMonthPicker
          year={pickerYear}
          selectedMonth={month}
          className="pt-0"
          onMonthSelect={(m) => {
            goToYearMonth(pickerYear, m);
            closeMonthPicker();
          }}
          onYearChange={setPickerYear}
          onGoToToday={() => {
            handleReset();
            closeMonthPicker();
          }}
        />
      ) : (
        <>
          <CalendarPageHeader
            year={year}
            month={month}
            cardinals={cardinals}
            activeCardinal={activeCardinal}
            onOpenMonthPicker={() => {
              setPickerYear(year);
              openMonthPicker();
            }}
            onReset={handleReset}
            onCardinalSelect={setSelectedCardinalId}
          />
          <CalendarMobileView
            filteredSchedules={filteredSchedules}
            activeDateStr={activeDateStr}
            selectedDateSchedules={selectedDateSchedules}
            hasScrolled={hasScrolled}
            listRef={listRef}
            onScroll={onScroll}
            onScheduleClick={handleOpenScheduleDetail}
          />
          <CalendarDesktopView
            year={year}
            month={month}
            filteredSchedules={filteredSchedules}
            selectedDate={selectedDate}
            eventDates={eventDates}
            clubId={clubId}
            onSelectDate={toggleDate}
            onScheduleClick={handleOpenScheduleDetail}
            onCrossMonthDateClick={(dateStr, y, m) => goToYearMonthDate(y, m, dateStr)}
          />
        </>
      )}

      {!isTablet && selectedSchedule && (
        <div
          className="bg-background fixed inset-0 z-[65] flex flex-col overflow-hidden"
          // 고정 헤더(z-[70]) 아래에서 시작해야 상단(일정 유형 태그)이 가려지지 않는다.
          // MobileNavSheet와 같은 기준: 헤더 64px + 왁뿌볼 띠배너(노출 시) + safe-area 상단.
          style={{ paddingTop: `calc(var(--safe-area-inset-top) + ${mobileHeaderHeight}px)` }}
        >
          {attendeeListOpen ? (
            <CalendarAttendeeListContent
              attendees={fullDetail?.attendees ?? []}
              onBack={closeAttendeeList}
              onMemberClick={handleMemberClick}
            />
          ) : isDetailLoading ? (
            <CalendarMobileScheduleDetailContentSkeleton />
          ) : detailError ? (
            <CalendarScheduleDetailError
              {...detailError}
              className="flex-1"
              onClose={handleCloseScheduleDetail}
            />
          ) : (
            <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <CalendarMobileScheduleDetailContent
                schedule={fullDetail ?? selectedSchedule}
                clubId={clubId}
                onViewAttendees={openAttendeeList}
                onMemberClick={handleMemberClick}
              />
            </div>
          )}
        </div>
      )}

      <CalendarScheduleModal
        open={isTablet && selectedSchedule !== null}
        onOpenChange={(open) => {
          if (!open) handleCloseScheduleDetail();
        }}
        schedule={fullDetail ?? selectedSchedule}
        clubId={clubId}
        isLoading={isDetailLoading}
        error={detailError}
        onShare={handleShare}
        onMemberClick={handleMemberClick}
      />

      <Dialog
        open={memberDetailId !== null}
        onOpenChange={(open) => {
          if (!open) closeMemberDetail();
        }}
      >
        {memberDetailId !== null && (
          <MemberDetailModal
            clubMemberId={memberDetailId}
            open
            onCloseAutoFocus={restoreMemberButtonFocus}
          />
        )}
      </Dialog>
    </div>
  );
}

export { CalendarMain, type CalendarMainProps };
