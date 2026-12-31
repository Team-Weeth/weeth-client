'use client';

import Image, { type StaticImageData } from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import CompleteIcon from '@/assets/icons/complete.svg';
import RushIcon from '@/assets/icons/rush.svg';
import { Card } from '@/components/ui/card';
import { AttendanceCodeModal } from '@/components/attendance/AttendanceCodeModal';
import { useIsAdmin } from '@/hooks/shared';

interface AttendanceTodayCardProps {
  overline: string;
  title: string;
  description: string;
  start: string;
  location: string;
  sessionId?: number | null;
  isAdmin?: boolean;
  isChecked?: boolean;
  disabled?: boolean;
  onAttendanceComplete?: (code: string) => void;
}

interface AttendanceBannerProps {
  icon: StaticImageData;
  alt: string;
  title: string;
  description: string;
}

function AttendanceBanner({ icon, alt, title, description }: AttendanceBannerProps) {
  return (
    <div className="bg-background flex items-start gap-[10px] rounded-md p-300">
      <Image src={icon} alt={alt} width={40} height={40} />
      <div className="flex min-h-px min-w-px flex-1 flex-col gap-100">
        <p className="typo-sub3 text-text-normal">{title}</p>
        <p className="typo-body2 text-text-alternative">{description}</p>
      </div>
    </div>
  );
}

function AttendanceTodayCard({
  overline,
  title,
  description,
  start,
  location,
  sessionId,
  isChecked = false,
  disabled = false,
  onAttendanceComplete,
}: AttendanceTodayCardProps) {
  const router = useRouter();
  const { clubId } = useParams<{ clubId: string }>();
  const { isAdmin: isAdminUser } = useIsAdmin();
  const [codeModalOpen, setCodeModalOpen] = useState(false);

  function handleSecondaryClick() {
    if (sessionId == null) return;
    router.push(`/${clubId}/attendance/qr?sessionId=${sessionId}`);
  }

  return (
    <>
      <Card
        variant="buttonSet"
        overline={overline}
        title={title}
        description={description}
        showArrow={false}
        onPrimaryClick={() => setCodeModalOpen(true)}
        primaryButtonText={isChecked ? '출석 완료' : '출석하기'}
        primaryButtonDisabled={disabled || isChecked}
        {...(isAdminUser && {
          onSecondaryClick: handleSecondaryClick,
          secondaryButtonText: '출석코드 확인',
          secondaryButtonDisabled: disabled || sessionId == null,
        })}
      >
        {isChecked ? (
          <AttendanceBanner
            icon={CompleteIcon}
            alt="출석 완료"
            title="출석이 완료되었어요!"
            description="오늘도 즐거운 활동을 이어가세요."
          />
        ) : (
          !disabled && (
            <AttendanceBanner
              icon={RushIcon}
              alt="출석 진행"
              title="출석을 진행해주세요!"
              description="운영진이 공유한 코드를 통해 출석을 진행하세요. 출석은 모임 시작 10분 전부터 종료 10분 후까지 할 수 있어요."
            />
          )
        )}
      </Card>

      <AttendanceCodeModal
        open={codeModalOpen}
        onOpenChange={setCodeModalOpen}
        onConfirm={(code) => onAttendanceComplete?.(code)}
        title={title}
        start={start}
        location={location}
      />
    </>
  );
}

export { AttendanceTodayCard, type AttendanceTodayCardProps };
