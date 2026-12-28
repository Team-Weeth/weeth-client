import { clearDraft, hasUnsavedDraft, saveDraft } from '@/lib/draft/sessionDraft';
import { resetDrafts } from '@/test-utils/draft';

describe('hasUnsavedDraft', () => {
  beforeEach(resetDrafts);
  afterEach(() => jest.restoreAllMocks());

  function failSave() {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    saveDraft('key', '값');
    setItem.mockRestore();
  }

  it.each([
    ['다시 저장에 성공하면', () => saveDraft('key', '값')],
    ['삭제하면', () => clearDraft('key')],
  ])('저장에 실패하면 true, %s false', (_, resolve) => {
    failSave();
    expect(hasUnsavedDraft()).toBe(true);

    resolve();
    expect(hasUnsavedDraft()).toBe(false);
  });
});
