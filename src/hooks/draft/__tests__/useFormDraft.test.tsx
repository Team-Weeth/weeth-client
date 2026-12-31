import { StrictMode, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isLeavingForSessionExpired } from '@/lib/auth/sessionExpired';
import { useToastStore } from '@/stores/useToastStore';
import { useUserStore } from '@/stores/useUserStore';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';

jest.mock('@/lib/auth/sessionExpired', () => ({ isLeavingForSessionExpired: jest.fn() }));

interface FormProps {
  form?: string;
  enabled?: boolean;
  scope?: string;
}

function Form({ form = 'sample', enabled = true, scope }: FormProps) {
  const [value, setValue] = useState('');
  useFormDraft({ form, enabled, scope, value: value || null, onRestore: setValue });
  return <input aria-label={form} value={value} onChange={(e) => setValue(e.target.value)} />;
}

const getInput = (name = 'sample') => screen.getByRole('textbox', { name });

async function typeAndLeave(props: FormProps = {}) {
  const user = userEvent.setup();
  const { unmount } = render(<Form {...props} />);
  await user.type(getInput(props.form), '작성 중');
  leaveForSessionExpired(unmount);
}

describe('useFormDraft', () => {
  beforeEach(() => {
    resetDrafts();
    useToastStore.setState({ toasts: [] });
    jest.mocked(isLeavingForSessionExpired).mockReturnValue(false);
    window.history.replaceState(null, '', '/club-1/form');
  });

  it('만료로 떠났다가 돌아오면 입력값을 복원하고 한 번만 안내한다', async () => {
    await typeAndLeave();

    render(
      <>
        <Form />
        <Form form="other" />
      </>,
    );

    expect(getInput()).toHaveValue('작성 중');
    expect(getInput('other')).toHaveValue('');
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it.each([
    ['비활성화되면', { form: 'sample' }],
    ['비활성화되면서 폼 이름도 바뀌면', { form: 'other' }],
  ])('입력값이 남은 채 %s 보존본을 다시 저장하지 않는다', async (_, { form }) => {
    const user = userEvent.setup();
    const { rerender } = render(<Form />);
    await user.type(getInput(), '작성 중');
    expect(sessionStorage).toHaveLength(1);

    rerender(<Form form={form} enabled={false} />);

    expect(sessionStorage).toHaveLength(0);
  });

  it('Strict Mode에서 effect가 다시 실행돼도 복원한 값과 보존본이 남는다', async () => {
    await typeAndLeave();

    const { unmount } = render(<Form />, { wrapper: StrictMode });
    expect(getInput()).toHaveValue('작성 중');

    leaveForSessionExpired(unmount);
    render(<Form />);
    expect(getInput()).toHaveValue('작성 중');
  });

  it('폼을 닫거나 화면을 떠나면 보존본을 삭제한다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Form />);
    await user.type(getInput(), '버릴 내용');
    unmount();

    expect(sessionStorage).toHaveLength(0);
  });

  it('입력값을 원래대로 되돌리면 보존본을 삭제한다', async () => {
    const user = userEvent.setup();
    render(<Form />);
    await user.type(getInput(), '내용');
    expect(sessionStorage).toHaveLength(1);
    await user.clear(getInput());

    expect(sessionStorage).toHaveLength(0);
  });

  it('만료로 떠나는 중에 폼이 비워져도 보존본을 유지한다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Form />);
    await user.type(getInput(), '작성 중');
    jest.mocked(isLeavingForSessionExpired).mockReturnValue(true);
    await user.clear(getInput());
    leaveForSessionExpired(unmount);

    render(<Form />);
    expect(getInput()).toHaveValue('작성 중');
  });

  it('폼이 열리기 전에는 보존본을 건드리지 않고, 열리면 복원한다', async () => {
    await typeAndLeave();

    const { rerender } = render(<Form enabled={false} />);
    expect(getInput()).toHaveValue('');
    rerender(<Form enabled />);

    expect(getInput()).toHaveValue('작성 중');
  });

  it('다른 계정에는 복원하지 않고 보존본을 삭제한다', async () => {
    await typeAndLeave();
    useUserStore.setState({ id: 2 });

    render(<Form />);

    expect(getInput()).toHaveValue('');
    expect(sessionStorage).toHaveLength(0);
  });

  it.each([
    { scope: undefined, expected: '' },
    { scope: 'club-1', expected: '작성 중' },
  ])('경로가 바뀌면 scope($scope)에 따라 복원 여부가 달라진다', async ({ scope, expected }) => {
    await typeAndLeave({ scope });
    window.history.replaceState(null, '', '/club-1/elsewhere');

    render(<Form scope={scope} />);

    expect(getInput()).toHaveValue(expected);
  });
});
