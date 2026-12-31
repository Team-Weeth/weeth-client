import { StrictMode, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { useReopenDraftForm } from '@/hooks/draft/useReopenDraftForm';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';

jest.mock('@/lib/auth/sessionExpired', () => ({ isLeavingForSessionExpired: jest.fn() }));

const getFormName = (id: number) => `edit:${id}`;

function EditForm({ id }: { id: number }) {
  const [value, setValue] = useState('');
  useFormDraft({ form: getFormName(id), value: value || null, onRestore: setValue });
  return <input aria-label={`${id}번`} value={value} onChange={(e) => setValue(e.target.value)} />;
}

function Owner() {
  const [target, setTarget] = useState<number | null>(null);
  useReopenDraftForm({ owner: 'sample', target, getFormName, onReopen: setTarget });
  return (
    <>
      <button onClick={() => setTarget(1)}>1번 열기</button>
      <button onClick={() => setTarget(2)}>2번 열기</button>
      <button onClick={() => setTarget(null)}>닫기</button>
      {target !== null && <EditForm key={target} id={target} />}
    </>
  );
}

describe('useReopenDraftForm', () => {
  beforeEach(resetDrafts);

  it.each([{ wrapper: undefined }, { wrapper: StrictMode }])(
    '입력 중이던 모달을 같은 대상으로 다시 열고 값을 복원한다',
    async ({ wrapper }) => {
      const user = userEvent.setup();
      const { unmount } = render(<Owner />);
      await user.click(screen.getByText('2번 열기'));
      await user.type(screen.getByRole('textbox'), '작성 중');
      leaveForSessionExpired(unmount);

      render(<Owner />, { wrapper });

      expect(screen.getByRole('textbox', { name: '2번' })).toHaveValue('작성 중');
    },
  );

  it('입력 없이 열어 둔 모달은 다시 열지 않는다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Owner />);
    await user.click(screen.getByText('1번 열기'));
    leaveForSessionExpired(unmount);

    render(<Owner />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('닫으면 삭제되고 다른 대상의 폼에 섞이지 않는다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Owner />);
    await user.click(screen.getByText('1번 열기'));
    await user.type(screen.getByRole('textbox'), '1번 내용');
    await user.click(screen.getByText('2번 열기'));
    expect(screen.getByRole('textbox', { name: '2번' })).toHaveValue('');
    await user.click(screen.getByText('닫기'));
    leaveForSessionExpired(unmount);

    render(<Owner />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
});
