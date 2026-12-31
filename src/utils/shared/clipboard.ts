import { toastError, toastSuccess } from '@/stores/useToastStore';

interface CopyTextOptions {
  successMessage?: string;
  errorMessage?: string;
}

/** 복사에 성공했는지 반환 */
async function copyTextToClipboard(text: string, options: CopyTextOptions = {}) {
  const { successMessage = '클립보드에 복사되었습니다.', errorMessage = '복사에 실패했습니다.' } =
    options;

  try {
    await navigator.clipboard.writeText(text);
    toastSuccess(successMessage);
    return true;
  } catch {
    toastError(errorMessage);
    return false;
  }
}

export { copyTextToClipboard };
