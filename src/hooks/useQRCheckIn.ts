import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

import { trackAttendanceCheck, trackAttendanceFail } from '@/lib/analytics/attendanceEvents';
import { ATTENDANCE_ERROR_MESSAGE } from '@/constants/attendance';
import { attendanceApi } from '@/lib/apis/attendance';
import { useClubId } from '@/stores/useClubStore';
import { toastError } from '@/stores/useToastStore';
import { getApiErrorCode, getApiErrorMessage } from '@/utils/shared/getApiErrorCode';

interface UseQRCheckInParams {
  qrSessionId?: string;
  qrCode?: string;
  onSuccess?: () => void;
}

function useQRCheckIn({ qrSessionId, qrCode, onSuccess }: UseQRCheckInParams) {
  const router = useRouter();
  const { clubId: clubIdParam } = useParams<{ clubId: string }>();
  const clubId = useClubId();
  const [isChecked, setIsChecked] = useState(false);
  const checkedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!clubId || !qrSessionId || !qrCode) return;

    const key = `${qrSessionId}:${qrCode}`;
    if (checkedKey.current === key) return;

    const sessionId = Number(qrSessionId);

    const checkIn = async () => {
      try {
        await attendanceApi.checkIn(clubId, sessionId, Number(qrCode));
        checkedKey.current = key;
        setIsChecked(true);
        trackAttendanceCheck({ clubId, sessionId, method: 'qr' });
        onSuccess?.();
      } catch (error) {
        const errorCode = getApiErrorCode(error);
        trackAttendanceFail({ clubId, sessionId, method: 'qr', errorCode });
        const message =
          getApiErrorMessage(error)?.trim() ||
          (errorCode ? ATTENDANCE_ERROR_MESSAGE[errorCode] : undefined);
        toastError(message);
        router.replace(`/${clubIdParam}/attendance`);
      }
    };

    checkIn();
  }, [clubId, clubIdParam, qrSessionId, qrCode, router, onSuccess]);

  return { isChecked };
}

export { useQRCheckIn };
