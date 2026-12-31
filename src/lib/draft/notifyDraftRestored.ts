import { toastSuccess, useToastStore } from '@/stores/useToastStore';

// TODO: [기획] 복원 안내 문구 확정 필요 (WTH-134)
const DRAFT_RESTORED_MESSAGE = '작성 중이던 내용을 불러왔어요.';

/** 복원 안내. 한 화면에서 여러 폼이 함께 복원되면 한 번만 표시 */
function notifyDraftRestored() {
  const { toasts } = useToastStore.getState();
  if (toasts.some((item) => item.title === DRAFT_RESTORED_MESSAGE)) return;
  toastSuccess(DRAFT_RESTORED_MESSAGE);
}

export { notifyDraftRestored };
