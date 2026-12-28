import { useReopenDraftForm } from '@/hooks/draft/useReopenDraftForm';
import { resolveSessionEditContext } from '@/utils/admin/scheduleFormUtils';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

/** 일정·세션 폼의 보존 이름. 생성은 id 생략 */
function getScheduleDraftForm(type: ScheduleType, id?: number | null) {
  return `schedule-${type}:${id ?? 'create'}`;
}

/** 다시 열 폼. `inPage`는 모바일 페이지로 열었는지 여부, `cardinalNumber`는 저장 대상 기수(`null`은 전체) */
type ScheduleFormTarget =
  | { kind: 'create'; type: ScheduleType; inPage: boolean; cardinalNumber: number | null }
  | { kind: 'schedule'; schedule: Schedule; parentGroup?: AdminSessionGroup; inPage: boolean }
  | {
      kind: 'session';
      session: AdminSession | AdminSessionGroup;
      parentGroup?: AdminSessionGroup;
      inPage: boolean;
    };

function getTargetFormName(target: ScheduleFormTarget) {
  switch (target.kind) {
    case 'create':
      return getScheduleDraftForm(target.type);
    case 'schedule':
      return getScheduleDraftForm(target.schedule.type, target.schedule.id);
    case 'session':
      return getScheduleDraftForm(
        'SESSION',
        resolveSessionEditContext(target.session, target.parentGroup).sessionId,
      );
  }
}

/** 입력 중이던 일정·세션 생성·수정 폼을 로그인 후 같은 대상으로 다시 여는 훅 */
function useReopenScheduleForm(
  target: ScheduleFormTarget | null,
  onReopen: (target: ScheduleFormTarget) => void,
) {
  useReopenDraftForm({
    owner: 'schedule-form',
    target,
    getFormName: getTargetFormName,
    onReopen,
  });
}

export { getScheduleDraftForm, useReopenScheduleForm, type ScheduleFormTarget };
