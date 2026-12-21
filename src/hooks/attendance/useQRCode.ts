import { useQuery } from '@tanstack/react-query';

import { attendanceApi } from '@/lib/apis/attendance';
import { ATTENDANCE_QR_GC_TIME } from '@/constants/attendance';

function useQRCode(clubId: string | null, sessionId: number | null) {
  return useQuery({
    queryKey: ['attendance', 'qr', clubId, sessionId],
    queryFn: async () => {
      const response = await attendanceApi.generateQR(clubId!, sessionId!);
      return response.data.data;
    },
    enabled: !!clubId && sessionId != null,
    // QR은 발급 시점부터 유효 시간이 흐르므로 캐시된 값을 다시 보여주면 이미 만료된 QR이 뜬다.
    // QR 화면에 다시 들어올 때마다 새로 발급받는다(WTH-87).
    staleTime: 0,
    refetchOnMount: 'always',
    gcTime: ATTENDANCE_QR_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export { useQRCode };
